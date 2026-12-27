import 'server-only';

import dns from 'node:dns/promises';
import Stripe from 'stripe';
import { prisma } from '@/lib/db';
import { getConfig, getConfigBool, setConfig } from '@/lib/config';
import { brandedEmailHtml, getEmailBrand, getEmailDeliveryStatus, sendTemplateEmail } from '@/lib/email';
import { escapeHtml } from '@/lib/email-shell';
import { resolveCheckoutMode } from '@/lib/stripe';
import {
  buildArtistInviteUrl,
  ChecklistRecord,
  classifyStripeKeyMode,
  computeOwnershipProgress,
  EXTERNAL_SERVICE_IDS,
  ExternalServiceId,
  ExternalServiceRecord,
  HANDOFF_CHECKLIST_IDS,
  HandoffChecklistId,
  HandoffStage,
  isValidEmailAddress,
  OWNERSHIP_HANDOFF_SETTING_KEY,
  OwnershipHandoffSnapshot,
  OwnershipHandoffState,
  parseDnsSummary,
  parseEmailList,
  parseInfrastructureSummary,
  parseOwnershipHandoffState,
  resolveDnsTargetDomain,
  StripeLiveVerification,
  validateStripeKeyPair,
} from '@/lib/ownership-handoff-shared';

const STRIPE_API_VERSION = '2025-06-30.basil' as const;
const REQUIRED_WEBHOOK_EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
  'checkout.session.completed',
  'checkout.session.expired',
];
const DNS_TIMEOUT_MS = 3500;

function extractEmailFromHeader(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const angleMatch = trimmed.match(/<([^>]+)>/);
  return (angleMatch ? angleMatch[1] : trimmed).trim().toLowerCase();
}

function extractDomainFromEmail(email: string): string | null {
  const at = email.indexOf('@');
  if (at <= 0 || at === email.length - 1) return null;
  return email.slice(at + 1).toLowerCase();
}

async function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isPublicHostname(host: string | null): host is string {
  if (!host) return false;
  const normalized = host.trim().toLowerCase();
  if (!normalized || !normalized.includes('.')) return false;
  if (normalized === 'localhost' || normalized.endsWith('.localhost') || normalized.endsWith('.local')) {
    return false;
  }
  // Skip raw IPv4/IPv6 addresses
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(normalized) || normalized.includes(':')) {
    return false;
  }
  return true;
}

export async function checkDomainDns(domain: string | null) {
  const checkedAt = new Date().toISOString();
  if (!isPublicHostname(domain)) {
    return parseDnsSummary(
      domain || '',
      {
        error: domain
          ? `Skipped DNS lookup for local host "${domain}".`
          : 'Set NEXT_PUBLIC_SITE_URL to a public domain to check DNS.',
      },
      checkedAt,
    );
  }

  const [mxRecords, txtRecords, dmarcRecords, nsRecords] = await Promise.all([
    withTimeout(
      dns.resolveMx(domain).then((rows) => rows.sort((a, b) => a.priority - b.priority).map((r) => r.exchange)).catch(() => [] as string[]),
      DNS_TIMEOUT_MS,
      [] as string[],
    ),
    withTimeout(
      dns.resolveTxt(domain).then((rows) => rows.map((chunks) => chunks.join(''))).catch(() => [] as string[]),
      DNS_TIMEOUT_MS,
      [] as string[],
    ),
    withTimeout(
      dns.resolveTxt(`_dmarc.${domain}`).then((rows) => rows.map((chunks) => chunks.join(''))).catch(() => [] as string[]),
      DNS_TIMEOUT_MS,
      [] as string[],
    ),
    withTimeout(
      dns.resolveNs(domain).catch(() => [] as string[]),
      DNS_TIMEOUT_MS,
      [] as string[],
    ),
  ]);

  return parseDnsSummary(
    domain,
    {
      mx: mxRecords,
      txt: txtRecords,
      dmarcTxt: dmarcRecords,
      ns: nsRecords,
    },
    checkedAt,
  );
}

export async function verifyAndSyncStripeWebhook(options: {
  syncWebhook: boolean;
  rotateWebhook?: boolean;
}): Promise<StripeLiveVerification> {
  const checkedAt = new Date().toISOString();
  const [publishableKey, secretKey, existingWebhookSecret, rawSiteUrl] = await Promise.all([
    getConfig('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY'),
    getConfig('STRIPE_SECRET_KEY'),
    getConfig('STRIPE_WEBHOOK_SECRET'),
    getConfig('NEXT_PUBLIC_SITE_URL'),
  ]);

  if (!secretKey) {
    return {
      verified: false,
      checkedAt,
      webhookStatus: 'missing',
      error: 'Save a Stripe secret key (sk_live_... or sk_test_...) before verifying.',
    };
  }

  const pairCheck = validateStripeKeyPair(publishableKey, secretKey);
  if (!pairCheck.ok) {
    return {
      verified: false,
      checkedAt,
      webhookStatus: 'error',
      error: pairCheck.error,
    };
  }

  const siteUrl = (rawSiteUrl || '').trim().replace(/\/+$/, '');
  const webhookUrl = siteUrl ? `${siteUrl}/api/webhooks/stripe` : '';
  let isHttpsPublic = false;
  try {
    if (siteUrl) {
      const parsed = new URL(siteUrl);
      isHttpsPublic = parsed.protocol === 'https:' && isPublicHostname(parsed.hostname);
    }
  } catch {
    isHttpsPublic = false;
  }

  try {
    const stripe = new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
    const account = await stripe.accounts.retrieve();
    const livemode = classifyStripeKeyMode(secretKey) === 'live';
    const accountName =
      account.business_profile?.name
      || account.settings?.dashboard?.display_name
      || account.email
      || account.id;

    if (!isHttpsPublic) {
      return {
        verified: true,
        checkedAt,
        accountId: account.id,
        accountName,
        livemode,
        chargesEnabled: Boolean(account.charges_enabled),
        payoutsEnabled: Boolean(account.payouts_enabled),
        webhookStatus: 'skipped_non_https',
        webhookUrl: webhookUrl || undefined,
        webhookSecretSaved: Boolean(existingWebhookSecret),
      };
    }

    const endpoints = await stripe.webhookEndpoints.list({ limit: 50 });
    const matching = endpoints.data.filter(
      (endpoint) => endpoint.url.replace(/\/+$/, '') === webhookUrl,
    );
    const activeMatch = matching.find(
      (endpoint) =>
        endpoint.status === 'enabled'
        && REQUIRED_WEBHOOK_EVENTS.every((ev) => endpoint.enabled_events.includes(ev)),
    );

    if (!options.syncWebhook) {
      if (activeMatch && existingWebhookSecret) {
        return {
          verified: true,
          checkedAt,
          accountId: account.id,
          accountName,
          livemode,
          chargesEnabled: Boolean(account.charges_enabled),
          payoutsEnabled: Boolean(account.payouts_enabled),
          webhookStatus: 'active',
          webhookUrl,
          webhookEndpointId: activeMatch.id,
          webhookSecretSaved: true,
        };
      }
      if (activeMatch && !existingWebhookSecret) {
        return {
          verified: true,
          checkedAt,
          accountId: account.id,
          accountName,
          livemode,
          chargesEnabled: Boolean(account.charges_enabled),
          payoutsEnabled: Boolean(account.payouts_enabled),
          webhookStatus: 'needs_secret',
          webhookUrl,
          webhookEndpointId: activeMatch.id,
          webhookSecretSaved: false,
        };
      }
      return {
        verified: true,
        checkedAt,
        accountId: account.id,
        accountName,
        livemode,
        chargesEnabled: Boolean(account.charges_enabled),
        payoutsEnabled: Boolean(account.payouts_enabled),
        webhookStatus: 'missing',
        webhookUrl,
        webhookSecretSaved: Boolean(existingWebhookSecret),
      };
    }

    // Sync mode: reuse existing active endpoint if secret already saved and rotation not requested
    if (activeMatch && existingWebhookSecret && !options.rotateWebhook) {
      return {
        verified: true,
        checkedAt,
        accountId: account.id,
        accountName,
        livemode,
        chargesEnabled: Boolean(account.charges_enabled),
        payoutsEnabled: Boolean(account.payouts_enabled),
        webhookStatus: 'active',
        webhookUrl,
        webhookEndpointId: activeMatch.id,
        webhookSecretSaved: true,
      };
    }

    // Create a fresh endpoint so Stripe returns the signing secret, save it first,
    // and then remove older duplicate endpoints pointing to the exact same URL.
    const created = await stripe.webhookEndpoints.create({
      url: webhookUrl,
      enabled_events: REQUIRED_WEBHOOK_EVENTS,
      description: 'Studio storefront checkout fulfillment webhook',
    });

    if (!created.secret) {
      return {
        verified: true,
        checkedAt,
        accountId: account.id,
        accountName,
        livemode,
        chargesEnabled: Boolean(account.charges_enabled),
        payoutsEnabled: Boolean(account.payouts_enabled),
        webhookStatus: 'needs_secret',
        webhookUrl,
        webhookEndpointId: created.id,
        webhookSecretSaved: false,
        error: 'Stripe created the webhook endpoint but did not return a signing secret.',
      };
    }

    await setConfig('STRIPE_WEBHOOK_SECRET', created.secret, { encrypt: true });

    // Clean up older duplicate endpoints after the new secret is safely persisted
    for (const oldEndpoint of matching) {
      if (oldEndpoint.id !== created.id) {
        try {
          await stripe.webhookEndpoints.del(oldEndpoint.id);
        } catch {
          // Best-effort cleanup; the new endpoint is already live and saved.
        }
      }
    }

    return {
      verified: true,
      checkedAt,
      accountId: account.id,
      accountName,
      livemode,
      chargesEnabled: Boolean(account.charges_enabled),
      payoutsEnabled: Boolean(account.payouts_enabled),
      webhookStatus: 'active',
      webhookUrl,
      webhookEndpointId: created.id,
      webhookSecretSaved: true,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach Stripe with the saved key.';
    return {
      verified: false,
      checkedAt,
      webhookStatus: 'error',
      webhookUrl: webhookUrl || undefined,
      error: message,
    };
  }
}

async function checkMediaStorageHealth(samplePublicUrl: string | null): Promise<{ healthy: boolean; note?: string }> {
  const conn = (process.env.AZURE_STORAGE_CONNECTION_STRING || '').trim();
  if (!conn) {
    return { healthy: true, note: 'Using local disk storage' };
  }

  const hasAccountName = /(?:^|;)AccountName=[^;]+/i.test(conn);
  const hasAccountKey = /(?:^|;)(?:AccountKey|SharedAccessSignature)=[^;]+/i.test(conn);
  if (!hasAccountName || !hasAccountKey) {
    return {
      healthy: false,
      note: 'Azure storage connection string is missing AccountName or credentials.',
    };
  }

  if (samplePublicUrl && /^https:\/\//i.test(samplePublicUrl)) {
    const ok = await withTimeout(
      fetch(samplePublicUrl, { method: 'HEAD' })
        .then((res) => res.ok)
        .catch(() => false),
      2500,
      false,
    );
    if (!ok) {
      return {
        healthy: false,
        note: 'Sample artwork image could not be reached from cloud storage.',
      };
    }
    return { healthy: true, note: 'Verified live image delivery' };
  }

  return { healthy: true, note: 'Cloud storage configured' };
}

export async function getOwnershipHandoffSnapshot(
  currentUserEmail: string | null,
  options?: { runLiveStripeCheck?: boolean; runDnsCheck?: boolean },
): Promise<OwnershipHandoffSnapshot> {
  const [
    siteName,
    rawSiteUrl,
    checkoutMode,
    publishableKey,
    secretKey,
    webhookSecret,
    automaticTaxEnabled,
    deliveryModeRaw,
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPassword,
    smtpFrom,
    contactEmail,
    artistEmail,
    supportEmail,
    newsletterFooterAddress,
    developerEmail,
    savedAdminRow,
    handoffStateRow,
    ga4MeasurementId,
    facebookPixelId,
  ] = await Promise.all([
    getEmailBrand().then((brand) => brand.siteName).catch(() => 'Studio'),
    getConfig('NEXT_PUBLIC_SITE_URL'),
    resolveCheckoutMode(),
    getConfig('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY'),
    getConfig('STRIPE_SECRET_KEY'),
    getConfig('STRIPE_WEBHOOK_SECRET'),
    getConfigBool('STRIPE_AUTOMATIC_TAX_ENABLED'),
    getConfig('EMAIL_DELIVERY_MODE'),
    getConfig('SMTP_HOST'),
    getConfig('SMTP_PORT'),
    getConfig('SMTP_USER'),
    getConfig('SMTP_PASSWORD'),
    getConfig('SMTP_FROM'),
    getConfig('CONTACT_EMAIL'),
    getConfig('ARTIST_EMAIL'),
    getConfig('SUPPORT_EMAIL'),
    getConfig('NEWSLETTER_FOOTER_ADDRESS'),
    getConfig('DEVELOPER_EMAIL'),
    prisma.siteSetting.findUnique({ where: { key: 'ADMIN_EMAILS' } }).catch(() => null),
    prisma.siteSetting.findUnique({ where: { key: OWNERSHIP_HANDOFF_SETTING_KEY } }).catch(() => null),
    getConfig('NEXT_PUBLIC_GA4_MEASUREMENT_ID'),
    getConfig('NEXT_PUBLIC_FACEBOOK_PIXEL_ID'),
  ]);

  const savedAdminEmails = parseEmailList(savedAdminRow?.value);
  const envAdminEmails = parseEmailList(process.env.ADMIN_EMAILS);
  const mergedAdmins = Array.from(new Set([...savedAdminEmails, ...envAdminEmails]));

  // Database health, admin account existence, and storefront counts
  let databaseHealthy = true;
  let existingUserEmails = new Set<string>();
  const existingUserNames = new Map<string, string>();
  let totalProducts = 0;
  let unfulfilledOrders = 0;
  let lowStockCount = 0;
  let publishedPosts = 0;
  let mediaAssetCount: number | null = null;
  let sampleStorageImageUrl: string | null = null;

  try {
    const [users, productCount, artworkCount, openOrderCount, lowAlertCount, postCount, sampleArtwork] = await Promise.all([
      mergedAdmins.length > 0
        ? prisma.user.findMany({
            where: {
              OR: mergedAdmins.map((email) => ({
                email: { equals: email, mode: 'insensitive' as const },
              })),
            },
            select: { email: true, name: true, firstName: true, lastName: true },
          })
        : Promise.resolve([]),
      prisma.product.count(),
      prisma.artwork.count(),
      prisma.order.count({
        where: {
          status: { notIn: ['delivered', 'cancelled', 'refunded'] },
        },
      }),
      prisma.stockAlert.count({ where: { isActive: true } }),
      prisma.blogPost.count({ where: { isDraft: false } }),
      prisma.artwork.findMany({
        select: { images: true },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);
    existingUserEmails = new Set(users.map((u) => u.email.trim().toLowerCase()));
    for (const user of users) {
      const name = user.name?.trim() || [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
      existingUserNames.set(user.email.trim().toLowerCase(), name);
    }
    totalProducts = productCount;
    unfulfilledOrders = openOrderCount;
    lowStockCount = lowAlertCount;
    publishedPosts = postCount;
    mediaAssetCount = productCount + artworkCount;
    for (const row of sampleArtwork) {
      const raw = row.images;
      const candidates: unknown[] = Array.isArray(raw)
        ? raw
        : raw && typeof raw === 'object'
          ? [
              (raw as Record<string, unknown>).main,
              (raw as Record<string, unknown>).thumbnail,
              ...(Array.isArray((raw as Record<string, unknown>).gallery)
                ? ((raw as Record<string, unknown>).gallery as unknown[])
                : []),
            ]
          : [];
      const found = candidates.find(
        (item): item is string => typeof item === 'string' && item.startsWith('https://'),
      );
      if (found) {
        sampleStorageImageUrl = found;
        break;
      }
    }
  } catch {
    databaseHealthy = false;
  }

  const state = parseOwnershipHandoffState(handoffStateRow?.value);
  const normalizedDevEmail = (developerEmail || '').trim().toLowerCase();
  const normalizedCurrentUser = (currentUserEmail || '').trim().toLowerCase();
  const normalizedTargetOwner = (state.targetOwnerEmail || '').trim().toLowerCase();

  const accessEntries = mergedAdmins.map((email) => ({
    email,
    hasUserAccount: existingUserEmails.has(email),
    inSavedSetting: savedAdminEmails.includes(email),
    inEnvFallback: envAdminEmails.includes(email),
    isDeveloperEmail: Boolean(normalizedDevEmail && email === normalizedDevEmail),
    isCurrentUser: Boolean(normalizedCurrentUser && email === normalizedCurrentUser),
    name: existingUserNames.get(email) || '',
  }));

  const artistAccountReady = normalizedTargetOwner
    ? accessEntries.some((entry) => entry.email === normalizedTargetOwner && entry.hasUserAccount)
    : accessEntries.some(
        (entry) => entry.hasUserAccount && (!entry.isDeveloperEmail || accessEntries.length === 1),
      );
  // Suggest an existing owner without writing handoff state or granting access.
  const ownerCandidates = accessEntries.filter((entry) => !entry.isDeveloperEmail);
  const matchingOwners = ownerCandidates.filter((entry) =>
    [artistEmail, contactEmail].some((email) => email?.trim().toLowerCase() === entry.email),
  );
  const suggestedOwner = normalizedTargetOwner
    ? accessEntries.find((entry) => entry.email === normalizedTargetOwner)
    : normalizedDevEmail && ownerCandidates.length === 1
      ? ownerCandidates[0]
      : normalizedDevEmail && matchingOwners.length === 1
        ? matchingOwners[0]
        : undefined;
  const ownerProfile = normalizedTargetOwner || suggestedOwner
    ? {
        email: normalizedTargetOwner || suggestedOwner!.email,
        name: (normalizedTargetOwner && state.targetOwnerName) || suggestedOwner?.name || '',
      }
    : null;
  const hasEnvOnlyAdmins = accessEntries.some(
    (entry) => entry.inEnvFallback && !entry.inSavedSetting,
  );

  // Payment readiness
  const publishableKeyMode = classifyStripeKeyMode(publishableKey);
  const secretKeyMode = classifyStripeKeyMode(secretKey);
  const pairCheck = validateStripeKeyPair(publishableKey, secretKey);
  const keyPairMismatch = !pairCheck.ok;
  const webhookSecretConfigured = Boolean(webhookSecret?.trim());

  const siteUrl = (rawSiteUrl || process.env.NEXT_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  const storageHealth = await checkMediaStorageHealth(sampleStorageImageUrl);
  const infrastructure = parseInfrastructureSummary({
    siteUrl,
    smtpHost: smtpHost || '',
    env: process.env as Record<string, string | undefined>,
    databaseHealthy,
    storageAssetCount: mediaAssetCount,
    storageHealthy: storageHealth.healthy,
    storageHealthNote: storageHealth.note,
  });

  // Live Stripe verification (optional)
  let stripeVerification: StripeLiveVerification | undefined;
  if (options?.runLiveStripeCheck && checkoutMode === 'stripe' && secretKey) {
    stripeVerification = await verifyAndSyncStripeWebhook({ syncWebhook: false });
  }

  const liveReady =
    checkoutMode === 'manual'
    || (
      publishableKeyMode === 'live'
      && secretKeyMode === 'live'
      && !keyPairMismatch
      && (webhookSecretConfigured || !infrastructure.isHttpsPublicSite)
    );

  // Email & DNS readiness
  const deliveryMode: 'smtp' | 'log' =
    (deliveryModeRaw || '').trim().toLowerCase() === 'log'
      ? 'log'
      : (deliveryModeRaw || '').trim().toLowerCase() === 'smtp' || process.env.NODE_ENV === 'production'
        ? 'smtp'
        : 'log';

  const fromAddress = extractEmailFromHeader(smtpFrom || smtpUser || '');
  const fromDomain = extractDomainFromEmail(fromAddress);
  const isSandboxSender = fromDomain === 'resend.dev' || fromDomain === 'example.com';

  const contactNorm = (contactEmail || '').trim().toLowerCase();
  const artistNorm = (artistEmail || '').trim().toLowerCase();
  const contactMatchesDeveloper = Boolean(
    normalizedDevEmail && (contactNorm === normalizedDevEmail || artistNorm === normalizedDevEmail),
  );

  const dnsTargetDomain = resolveDnsTargetDomain(infrastructure.siteDomain, fromDomain);

  const dnsSummary = options?.runDnsCheck === false
    ? parseDnsSummary(dnsTargetDomain || '', { error: 'DNS check not yet run.' })
    : await checkDomainDns(dnsTargetDomain);

  const emailReady = Boolean(
    smtpHost?.trim()
    && smtpUser?.trim()
    && smtpPassword?.trim()
    && fromAddress
    && !isSandboxSender
    && contactEmail?.trim()
    && newsletterFooterAddress?.trim()
    && !contactMatchesDeveloper,
  );

  const progress = computeOwnershipProgress({
    paymentsReady: liveReady,
    emailReady,
    accessReady: artistAccountReady,
    analyticsConfigured: Boolean(ga4MeasurementId?.trim()),
    services: state.services,
  });

  return {
    generatedAt: new Date().toISOString(),
    siteName: siteName?.trim() || 'Studio',
    currentUserEmail,
    state,
    infrastructure,
    payments: {
      checkoutMode,
      publishableKey: publishableKey || '',
      publishableKeyMode,
      secretKeyConfigured: Boolean(secretKey?.trim()),
      secretKeyMode,
      webhookSecretConfigured,
      automaticTaxEnabled,
      keyPairMismatch,
      liveReady,
      ...(stripeVerification ? { verification: stripeVerification } : {}),
    },
    email: {
      deliveryMode,
      smtpHost: smtpHost || '',
      smtpPort: smtpPort || '587',
      smtpUser: smtpUser || '',
      smtpPasswordConfigured: Boolean(smtpPassword?.trim()),
      smtpFrom: smtpFrom || '',
      fromAddress,
      fromDomain,
      isSandboxSender,
      contactEmail: contactEmail || '',
      artistEmail: artistEmail || '',
      supportEmail: supportEmail || '',
      newsletterFooterAddress: newsletterFooterAddress || '',
      developerEmail: developerEmail || '',
      contactMatchesDeveloper,
      ready: emailReady,
      dns: dnsSummary,
    },
    access: {
      savedAdminEmails,
      envAdminEmails,
      developerEmail: developerEmail || '',
      entries: accessEntries,
      ownerProfile,
      artistAccountReady,
      hasEnvOnlyAdmins,
    },
    analytics: {
      ga4MeasurementId: ga4MeasurementId || '',
      facebookPixelId: facebookPixelId || '',
    },
    catalog: {
      totalProducts,
      unfulfilledOrders,
      lowStockCount,
      publishedPosts,
    },
    progress,
  };
}

export async function saveOwnershipHandoffState(
  patch: {
    targetOwnerName?: string;
    targetOwnerEmail?: string;
    invitedAt?: string;
    serviceUpdate?: {
      id: ExternalServiceId;
      status: HandoffStage;
      ownerLabel?: string;
      note?: string;
    };
    checklistUpdate?: {
      id: HandoffChecklistId;
      completed: boolean;
    };
  },
  updatedBy: string | null,
): Promise<OwnershipHandoffState> {
  const existingRow = await prisma.siteSetting
    .findUnique({ where: { key: OWNERSHIP_HANDOFF_SETTING_KEY } })
    .catch(() => null);
  const current = parseOwnershipHandoffState(existingRow?.value);

  const nextChecklist: Partial<Record<HandoffChecklistId, ChecklistRecord>> = {
    ...(current.checklist || {}),
  };

  if (patch.checklistUpdate && HANDOFF_CHECKLIST_IDS.includes(patch.checklistUpdate.id)) {
    nextChecklist[patch.checklistUpdate.id] = {
      completed: patch.checklistUpdate.completed,
      updatedAt: new Date().toISOString(),
      updatedBy: updatedBy || undefined,
    };
  }

  const next: OwnershipHandoffState = {
    ...(patch.targetOwnerName !== undefined
      ? { targetOwnerName: patch.targetOwnerName.trim() || undefined }
      : current.targetOwnerName
        ? { targetOwnerName: current.targetOwnerName }
        : {}),
    ...(patch.targetOwnerEmail !== undefined
      ? { targetOwnerEmail: patch.targetOwnerEmail.trim().toLowerCase() || undefined }
      : current.targetOwnerEmail
        ? { targetOwnerEmail: current.targetOwnerEmail }
        : {}),
    ...(patch.invitedAt !== undefined
      ? { invitedAt: patch.invitedAt || undefined }
      : current.invitedAt
        ? { invitedAt: current.invitedAt }
        : {}),
    services: { ...current.services },
    ...(Object.keys(nextChecklist).length > 0 ? { checklist: nextChecklist } : {}),
  };

  if (patch.serviceUpdate && EXTERNAL_SERVICE_IDS.includes(patch.serviceUpdate.id)) {
    const prevRecord = current.services[patch.serviceUpdate.id];
    const nextRecord: ExternalServiceRecord = {
      status: patch.serviceUpdate.status,
      ownerLabel:
        patch.serviceUpdate.ownerLabel !== undefined
          ? patch.serviceUpdate.ownerLabel.trim() || undefined
          : prevRecord?.ownerLabel,
      note:
        patch.serviceUpdate.note !== undefined
          ? patch.serviceUpdate.note.trim() || undefined
          : prevRecord?.note,
      updatedAt: new Date().toISOString(),
      updatedBy: updatedBy || undefined,
    };
    next.services[patch.serviceUpdate.id] = nextRecord;
  }

  await setConfig(OWNERSHIP_HANDOFF_SETTING_KEY, JSON.stringify(next), { encrypt: false });
  return next;
}

/**
 * Adds the studio owner's email to ADMIN_EMAILS, records them as the target owner,
 * builds a personalized sign-up/sign-in link straight to the Artist Setup Guide,
 * and sends a warm plain-English welcome email when email delivery is available.
 */
export async function inviteArtistToStudio(
  input: { name?: string; email: string; originFallback?: string },
  invitedBy: string | null,
): Promise<{
  inviteUrl: string;
  emailSent: boolean;
  emailMode: 'smtp' | 'log';
  alreadyHasAccount: boolean;
}> {
  const email = input.email.trim().toLowerCase();
  if (!isValidEmailAddress(email)) {
    throw new Error('Please enter a valid email address for the studio owner.');
  }

  const name = (input.name || '').trim();
  const [savedAdminRow, rawSiteUrl, existingUser] = await Promise.all([
    prisma.siteSetting.findUnique({ where: { key: 'ADMIN_EMAILS' } }).catch(() => null),
    getConfig('NEXT_PUBLIC_SITE_URL'),
    prisma.user
      .findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        select: { id: true },
      })
      .catch(() => null),
  ]);

  const mergedAdmins = Array.from(
    new Set([
      ...parseEmailList(savedAdminRow?.value),
      ...parseEmailList(process.env.ADMIN_EMAILS),
      ...(invitedBy ? [invitedBy.trim().toLowerCase()] : []),
      email,
    ]),
  );

  await setConfig('ADMIN_EMAILS', mergedAdmins.join(', '), { encrypt: false });
  await saveOwnershipHandoffState(
    {
      targetOwnerName: name || undefined,
      targetOwnerEmail: email,
      invitedAt: new Date().toISOString(),
    },
    invitedBy,
  );

  const siteUrl = (rawSiteUrl || process.env.NEXT_PUBLIC_SITE_URL || input.originFallback || '')
    .trim()
    .replace(/\/+$/, '');
  const alreadyHasAccount = Boolean(existingUser);
  const inviteUrl = buildArtistInviteUrl(siteUrl, email, alreadyHasAccount);

  const deliveryStatus = await getEmailDeliveryStatus().catch(() => ({
    mode: 'log' as const,
    configured: false,
  }));
  let emailSent = false;

  try {
    const brand = await getEmailBrand();
    const greeting = name ? `Hi ${escapeHtml(name)},` : 'Hello,';
    const actionLabel = alreadyHasAccount ? 'Sign In & Open Setup Guide' : 'Create Your Login & Open Setup Guide';
    const html = brandedEmailHtml(brand, {
      title: `Your ${brand.siteName} Studio is ready for you`,
      intro: `${greeting} you've been invited as the owner of <strong>${escapeHtml(brand.siteName)}</strong>. Click the button below to ${alreadyHasAccount ? 'sign in' : 'choose your password'} and walk through the quick, step-by-step setup guide to connect your bank payouts and email.`,
      sections: [
        {
          heading: 'What takes just a few minutes',
          html: '<ol style="margin:0;padding-left:20px;line-height:1.7;color:#374151;"><li>Sign into your private Studio account</li><li>Connect Stripe so art sales deposit directly into your bank account</li><li>Confirm where order notifications and collector messages should go</li></ol>',
        },
      ],
      cta: {
        label: actionLabel,
        href: inviteUrl,
      },
      closing: 'No technical background is needed — every step explains exactly what to click, and your developer can help with any behind-the-scenes transfers.',
    });

    emailSent = await sendTemplateEmail(email, {
      subject: `Welcome to your ${brand.siteName} Studio`,
      html,
      text: `${name ? `Hi ${name},` : 'Hello,'}\n\nYou've been invited as the owner of ${brand.siteName}.\n\nOpen your Studio setup guide:\n${inviteUrl}\n`,
    });
  } catch {
    emailSent = false;
  }

  return {
    inviteUrl,
    emailSent,
    emailMode: deliveryStatus.mode === 'smtp' ? 'smtp' : 'log',
    alreadyHasAccount,
  };
}
