import { z } from 'zod';

export const OWNERSHIP_HANDOFF_SETTING_KEY = 'OWNERSHIP_HANDOFF_STATE';

export type StripeKeyMode = 'live' | 'test' | 'unknown' | 'missing';

export type HandoffStage = 'developer' | 'in_progress' | 'transferred';

export const EXTERNAL_SERVICE_IDS = [
  'domain_dns',
  'hosting',
  'database',
  'media_storage',
  'email_provider',
  'code_repo',
] as const;

export type ExternalServiceId = (typeof EXTERNAL_SERVICE_IDS)[number];

export const HANDOFF_CHECKLIST_IDS = [
  'live_checkout',
  'email_received',
  'media_verified',
  'owner_login',
] as const;

export type HandoffChecklistId = (typeof HANDOFF_CHECKLIST_IDS)[number];

export const HandoffStageSchema = z.enum(['developer', 'in_progress', 'transferred']);

export const ExternalServiceRecordSchema = z.object({
  status: HandoffStageSchema.default('developer'),
  ownerLabel: z.string().trim().max(160).optional(),
  note: z.string().trim().max(400).optional(),
  updatedAt: z.string().optional(),
  updatedBy: z.string().trim().max(160).optional(),
});

export type ExternalServiceRecord = z.infer<typeof ExternalServiceRecordSchema>;

export const ChecklistRecordSchema = z.object({
  completed: z.boolean().default(false),
  updatedAt: z.string().optional(),
  updatedBy: z.string().trim().max(160).optional(),
});

export type ChecklistRecord = z.infer<typeof ChecklistRecordSchema>;

export const OwnershipHandoffStateSchema = z.object({
  targetOwnerName: z.string().trim().max(120).optional(),
  targetOwnerEmail: z.string().trim().max(160).optional(),
  invitedAt: z.string().optional(),
  services: z.record(z.string(), ExternalServiceRecordSchema).default({}),
  checklist: z.record(z.string(), ChecklistRecordSchema).optional(),
});

export type OwnershipHandoffState = {
  targetOwnerName?: string;
  targetOwnerEmail?: string;
  invitedAt?: string;
  services: Partial<Record<ExternalServiceId, ExternalServiceRecord>>;
  checklist?: Partial<Record<HandoffChecklistId, ChecklistRecord>>;
};

export interface StripeLiveVerification {
  verified: boolean;
  checkedAt: string;
  accountId?: string;
  accountName?: string;
  livemode?: boolean;
  chargesEnabled?: boolean;
  payoutsEnabled?: boolean;
  webhookStatus: 'active' | 'missing' | 'needs_secret' | 'skipped_non_https' | 'error';
  webhookUrl?: string;
  webhookEndpointId?: string;
  webhookSecretSaved?: boolean;
  error?: string;
}

export interface DnsHealthSummary {
  domain: string;
  checked: boolean;
  checkedAt?: string;
  nameserverProvider: string | null;
  nameservers: string[];
  hasMx: boolean;
  mxHosts: string[];
  hasSpf: boolean;
  spfRecord: string | null;
  hasDmarc: boolean;
  dmarcPolicy: 'none' | 'quarantine' | 'reject' | 'unknown' | null;
  dmarcRecord: string | null;
  error?: string;
}

export interface AdminAccessEntry {
  email: string;
  hasUserAccount: boolean;
  inSavedSetting: boolean;
  inEnvFallback: boolean;
  isDeveloperEmail: boolean;
  isCurrentUser: boolean;
  name?: string;
}

export interface InfrastructureSummary {
  siteUrl: string;
  siteDomain: string | null;
  isHttpsPublicSite: boolean;
  hosting: {
    provider: string;
    detail: string;
    dashboardUrl: string;
  };
  database: {
    provider: string;
    hostHint: string;
    healthy: boolean;
    dashboardUrl: string;
  };
  mediaStorage: {
    provider: 'azure_blob' | 'local';
    providerLabel: string;
    accountName: string | null;
    containerName: string | null;
    publicBaseUrl: string | null;
    assetCount: number | null;
    healthy: boolean;
    healthNote?: string;
    dashboardUrl: string;
  };
  emailProvider: {
    provider: string;
    smtpHost: string;
    dashboardUrl: string;
  };
}

export interface OwnershipHandoffSnapshot {
  generatedAt: string;
  siteName: string;
  currentUserEmail: string | null;
  state: OwnershipHandoffState;
  infrastructure: InfrastructureSummary;
  payments: {
    checkoutMode: 'stripe' | 'manual';
    publishableKey: string;
    publishableKeyMode: StripeKeyMode;
    secretKeyConfigured: boolean;
    secretKeyMode: StripeKeyMode;
    webhookSecretConfigured: boolean;
    automaticTaxEnabled: boolean;
    keyPairMismatch: boolean;
    liveReady: boolean;
    verification?: StripeLiveVerification;
  };
  email: {
    deliveryMode: 'smtp' | 'log';
    smtpHost: string;
    smtpPort: string;
    smtpUser: string;
    smtpPasswordConfigured: boolean;
    smtpFrom: string;
    fromAddress: string;
    fromDomain: string | null;
    isSandboxSender: boolean;
    contactEmail: string;
    artistEmail: string;
    supportEmail: string;
    newsletterFooterAddress: string;
    developerEmail: string;
    contactMatchesDeveloper: boolean;
    ready: boolean;
    dns: DnsHealthSummary;
  };
  access: {
    savedAdminEmails: string[];
    envAdminEmails: string[];
    developerEmail: string;
    entries: AdminAccessEntry[];
    ownerProfile: { email: string; name: string } | null;
    artistAccountReady: boolean;
    hasEnvOnlyAdmins: boolean;
  };
  analytics: {
    ga4MeasurementId: string;
    facebookPixelId: string;
  };
  catalog: {
    totalProducts: number;
    unfulfilledOrders: number;
    lowStockCount: number;
    publishedPosts: number;
  };
  progress: {
    siteReadyCount: number;
    siteTotalCount: number;
    externalTransferredCount: number;
    externalTotalCount: number;
    requiredExternalTransferredCount: number;
    requiredExternalTotalCount: number;
    percent: number;
    allComplete: boolean;
    artistCoreComplete: boolean;
  };
}

export interface ExternalServiceMeta {
  id: ExternalServiceId;
  title: string;
  shortTitle: string;
  artistTitle: string;
  artistWhatItDoes: string;
  estimatedCost: string;
  optionalForArtist?: boolean;
  billingImpact: string;
  criticalWarning?: string;
  artistSteps: string[];
  developerSteps: string[];
}

export const EXTERNAL_SERVICE_META: readonly ExternalServiceMeta[] = [
  {
    id: 'domain_dns',
    title: 'Domain, DNS & Inbound Email',
    shortTitle: 'Domain & DNS',
    artistTitle: 'Your Website Address (Domain)',
    artistWhatItDoes: 'Renews your web address each year and routes emails sent to your domain into your inbox.',
    estimatedCost: '~$10–$15 / year',
    billingImpact: 'Annual domain renewal & DNS routing',
    criticalWarning: 'Move the domain last so DNS, TLS certificates, and email routing stay uninterrupted while hosting cuts over.',
    artistSteps: [
      'Click "Open" below to create an account with your domain provider and add a card for annual renewal.',
      'Check your email for an email-routing verification message and click the verify button.',
      'When your developer sends the domain transfer invite, open that email and click Accept.',
    ],
    developerSteps: [
      'Verify inbound forwarding points to the artist’s verified email (not your developer address).',
      'Invite the artist as Super Admin / Owner on the DNS account and transfer domain registration to their account.',
      'Remove your access and payment method once renewal ownership is confirmed.',
    ],
  },
  {
    id: 'hosting',
    title: 'App Hosting & Compute',
    shortTitle: 'Hosting',
    artistTitle: 'Website Hosting',
    artistWhatItDoes: 'Keeps your live website running 24/7 so visitors and collectors can browse and buy anytime.',
    estimatedCost: '~$5–$10 / month',
    billingImpact: 'Monthly always-on web server bill',
    criticalWarning: 'Keep SETTINGS_ENCRYPTION_KEY identical during transfer — all saved Stripe and email secrets depend on it.',
    artistSteps: [
      'Click "Open" below to create a hosting account with your email and add a payment card.',
      'Watch your email for an invite from your developer to take over the live site, then click Accept.',
    ],
    developerSteps: [
      'Invite the artist to the hosting org or transfer the live app to their billing org.',
      'Generate a deploy token from the artist’s hosting account and update CI deploy secrets.',
      'Confirm the live URL responds normally before removing your billing card.',
    ],
  },
  {
    id: 'database',
    title: 'Production Database',
    shortTitle: 'Database',
    artistTitle: 'Artwork, Orders & Newsletter Data',
    artistWhatItDoes: 'Safely stores your artwork catalog, customer orders, messages, and subscriber list.',
    estimatedCost: 'Free to start (~$19/mo as traffic grows)',
    billingImpact: 'Monthly database usage & storage',
    criticalWarning: 'Upgrade off any free compute-hour cap before real sales so checkout cannot suspend mid-month.',
    artistSteps: [
      'Click "Open" below to create a database account with your email and add a card so it never pauses mid-month.',
      'Accept the ownership transfer invite your developer sends to your email.',
    ],
    developerSteps: [
      'Transfer project ownership to the artist’s organization, or pg_dump and restore into their new project.',
      'Update DATABASE_URL and DATABASE_URL_UNPOOLED in hosting secrets and run a smoke check.',
      'Keep the old database intact for at least 24 hours before deleting it.',
    ],
  },
  {
    id: 'media_storage',
    title: 'Artwork & Media Storage',
    shortTitle: 'Media Storage',
    artistTitle: 'Artwork Photos & Videos',
    artistWhatItDoes: 'Stores all of your high-resolution painting photos and studio videos so pages load fast.',
    estimatedCost: 'Typically under $2 / month',
    billingImpact: 'Monthly image & video storage/bandwidth',
    criticalWarning: 'Existing artwork URLs reference the current storage host. Either transfer the storage account directly or copy every blob and update URLs before cancelling.',
    artistSteps: [
      'Click "Open" below to create a storage account with billing enabled so your artwork photos stay online.',
      'Accept the account transfer invite from your developer (they will handle moving any settings).',
    ],
    developerSteps: [
      'Transfer the storage account/resource group to the artist’s billing subscription (simplest, preserves every URL).',
      'If creating a new storage account instead, copy all images/videos, update stored URLs, and update AZURE_STORAGE_CONNECTION_STRING.',
      'Upload a test image in Studio to confirm writes work before deleting the old storage account.',
    ],
  },
  {
    id: 'email_provider',
    title: 'Transactional Email Provider',
    shortTitle: 'Email Sending',
    artistTitle: 'Automated Order Receipts & Newsletters',
    artistWhatItDoes: 'Sends order confirmations, shipping updates, and newsletters from your studio email address.',
    estimatedCost: 'Free up to 3,000 emails / month',
    billingImpact: 'Email sending quota / monthly plan',
    artistSteps: [
      'Click "Open" below to create an email-sending account under your studio email.',
      'Accept the team transfer invite from your developer (or let them verify your domain on a quick call).',
    ],
    developerSteps: [
      'Either transfer team ownership to the artist or add their new provider DKIM/SPF DNS records during domain handoff.',
      'Send a test email from Studio after updating the SMTP password and confirm it lands in Inbox.',
    ],
  },
  {
    id: 'code_repo',
    title: 'Code Repository & Deploys',
    shortTitle: 'Code & Deploys',
    artistTitle: 'Website Code & Updates (Optional)',
    artistWhatItDoes: 'Stores the site’s source code. Most artists leave this with their developer unless switching developers.',
    estimatedCost: 'Free (optional)',
    optionalForArtist: true,
    billingImpact: 'Usually free (public repo); controls who can deploy changes',
    artistSteps: [
      'Optional — skip this if your developer still helps with updates. Otherwise create a free GitHub account and let them transfer the repo.',
    ],
    developerSteps: [
      'Transfer the repository (or add the artist/new maintainer as owner) and replace FLY_API_TOKEN with a token from the artist’s hosting account.',
      'Remove any personal developer API keys (such as PR review keys) from repository secrets.',
    ],
  },
];

export function classifyStripeKeyMode(rawKey: string | undefined | null): StripeKeyMode {
  const key = (rawKey || '').trim();
  if (!key) return 'missing';
  if (/^(pk|sk|rk)_live_/.test(key)) return 'live';
  if (/^(pk|sk|rk)_test_/.test(key)) return 'test';
  return 'unknown';
}

export function validateStripeKeyPair(
  publishableKey: string | undefined | null,
  secretKey: string | undefined | null,
): { ok: true } | { ok: false; error: string } {
  const pk = (publishableKey || '').trim();
  const sk = (secretKey || '').trim();

  if (pk && !pk.startsWith('pk_live_') && !pk.startsWith('pk_test_')) {
    return {
      ok: false,
      error: 'Publishable key should start with pk_live_ (or pk_test_ when testing).',
    };
  }
  if (sk && !sk.startsWith('sk_live_') && !sk.startsWith('sk_test_') && !sk.startsWith('rk_live_') && !sk.startsWith('rk_test_')) {
    return {
      ok: false,
      error: 'Secret key should start with sk_live_ (or sk_test_ when testing).',
    };
  }

  const pkMode = classifyStripeKeyMode(pk);
  const skMode = classifyStripeKeyMode(sk);
  if (
    (pkMode === 'live' && skMode === 'test')
    || (pkMode === 'test' && skMode === 'live')
  ) {
    return {
      ok: false,
      error: 'Your two Stripe keys do not match — one is a Live key and one is a Test key. Make sure "Test mode" is turned OFF in Stripe and copy both keys from the same page.',
    };
  }

  return { ok: true };
}

export function isValidEmailAddress(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 254 || /\s/.test(trimmed)) return false;
  const at = trimmed.indexOf('@');
  if (at <= 0 || at !== trimmed.lastIndexOf('@')) return false;
  const domain = trimmed.slice(at + 1);
  return domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.') && !domain.includes('..');
}

export function parseEmailList(raw: string | undefined | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const email = part.trim().toLowerCase();
    if (email && !seen.has(email)) {
      seen.add(email);
      result.push(email);
    }
  }
  return result;
}

/**
 * Builds a personalized onboarding link that prefills the artist's email
 * and lands them directly on the Ownership & Handoff guide after sign-up/sign-in.
 */
export function buildArtistInviteUrl(
  siteUrl: string,
  email: string,
  hasExistingAccount: boolean,
): string {
  const base = (siteUrl || '').trim().replace(/\/+$/, '');
  const path = hasExistingAccount ? '/auth/signin' : '/auth/signup';
  const params = new URLSearchParams();
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail) {
    params.set('email', normalizedEmail);
  }
  params.set('callbackUrl', '/admin/ownership');
  return `${base}${path}?${params.toString()}`;
}

/**
 * Automatically selects the Artist Guide for the studio owner and the
 * Developer Checklist when the configured developer is signed in.
 */
export function resolveDefaultHandoffView(input: {
  currentUserEmail: string | null;
  developerEmail?: string;
  targetOwnerEmail?: string;
}): 'artist' | 'developer' {
  const current = (input.currentUserEmail || '').trim().toLowerCase();
  const dev = (input.developerEmail || '').trim().toLowerCase();
  const owner = (input.targetOwnerEmail || '').trim().toLowerCase();

  if (current && owner && current === owner && current !== dev) {
    return 'artist';
  }
  if (current && dev && current === dev) {
    return 'developer';
  }
  return 'artist';
}

export function parseOwnershipHandoffState(raw: string | undefined | null): OwnershipHandoffState {
  if (!raw || !raw.trim()) return { services: {} };
  try {
    const parsed = OwnershipHandoffStateSchema.parse(JSON.parse(raw));
    const filteredServices: Partial<Record<ExternalServiceId, ExternalServiceRecord>> = {};
    for (const id of EXTERNAL_SERVICE_IDS) {
      if (parsed.services[id]) {
        filteredServices[id] = parsed.services[id];
      }
    }
    const filteredChecklist: Partial<Record<HandoffChecklistId, ChecklistRecord>> = {};
    if (parsed.checklist) {
      for (const id of HANDOFF_CHECKLIST_IDS) {
        if (parsed.checklist[id]) {
          filteredChecklist[id] = parsed.checklist[id];
        }
      }
    }
    return {
      ...(parsed.targetOwnerName ? { targetOwnerName: parsed.targetOwnerName } : {}),
      ...(parsed.targetOwnerEmail ? { targetOwnerEmail: parsed.targetOwnerEmail } : {}),
      ...(parsed.invitedAt ? { invitedAt: parsed.invitedAt } : {}),
      services: filteredServices,
      ...(Object.keys(filteredChecklist).length > 0 ? { checklist: filteredChecklist } : {}),
    };
  } catch {
    return { services: {} };
  }
}

export function extractAzureAccountName(connectionString: string | undefined | null): string | null {
  if (!connectionString) return null;
  for (const segment of connectionString.split(';')) {
    const idx = segment.indexOf('=');
    if (idx <= 0) continue;
    const key = segment.slice(0, idx).trim().toLowerCase();
    if (key === 'accountname') {
      const value = segment.slice(idx + 1).trim();
      return value || null;
    }
  }
  return null;
}

const CONSUMER_OR_SANDBOX_MAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'ymail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'resend.dev',
  'example.com',
]);

export function isPublicCustomDomain(host: string | null | undefined): host is string {
  if (!host) return false;
  const normalized = host.trim().toLowerCase();
  if (!normalized || !normalized.includes('.')) return false;
  if (normalized === 'localhost' || normalized.endsWith('.localhost') || normalized.endsWith('.local')) {
    return false;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(normalized) || normalized.includes(':')) {
    return false;
  }
  return !CONSUMER_OR_SANDBOX_MAIL_DOMAINS.has(normalized);
}

/**
 * Picks the studio's own custom domain for DNS ownership checks.
 * Prefers the public site domain, falling back to the From domain only when it is
 * a custom domain (never consumer webmail like gmail.com or sandbox domains like resend.dev).
 */
export function resolveDnsTargetDomain(
  siteDomain: string | null | undefined,
  fromDomain: string | null | undefined,
): string | null {
  if (isPublicCustomDomain(siteDomain)) return siteDomain.trim().toLowerCase();
  if (isPublicCustomDomain(fromDomain)) return fromDomain.trim().toLowerCase();
  return null;
}

export function detectNameserverProvider(nameservers: string[]): string | null {
  const joined = nameservers.map((ns) => ns.toLowerCase()).join(' ');
  if (!joined) return null;
  if (joined.includes('cloudflare.com')) return 'Cloudflare';
  if (joined.includes('awsdns')) return 'AWS Route 53';
  if (joined.includes('registrar-servers.com')) return 'Namecheap';
  if (joined.includes('domaincontrol.com')) return 'GoDaddy';
  if (joined.includes('googledomains.com') || joined.includes('google.com')) return 'Google Cloud DNS';
  if (joined.includes('vercel-dns.com')) return 'Vercel DNS';
  if (joined.includes('squarespacedns.com')) return 'Squarespace';
  if (joined.includes('digitalocean.com')) return 'DigitalOcean';
  return nameservers[0] || null;
}

export function parseDnsSummary(
  domain: string,
  records: {
    mx?: string[];
    txt?: string[];
    dmarcTxt?: string[];
    ns?: string[];
    error?: string;
  },
  checkedAt?: string,
): DnsHealthSummary {
  const mxHosts = (records.mx || []).filter(Boolean);
  const txtRecords = records.txt || [];
  const dmarcRecords = records.dmarcTxt || [];
  const nameservers = (records.ns || []).filter(Boolean);

  const spfRecord = txtRecords.find((entry) => entry.toLowerCase().startsWith('v=spf1')) || null;
  const dmarcRecord = dmarcRecords.find((entry) => entry.toLowerCase().startsWith('v=dmarc1')) || null;

  let dmarcPolicy: DnsHealthSummary['dmarcPolicy'] = null;
  if (dmarcRecord) {
    const match = dmarcRecord.match(/(?:^|;\s*)p=(none|quarantine|reject)(?:;|$|\s)/i);
    dmarcPolicy = match ? (match[1].toLowerCase() as 'none' | 'quarantine' | 'reject') : 'unknown';
  }

  return {
    domain,
    checked: !records.error,
    ...(checkedAt ? { checkedAt } : {}),
    nameserverProvider: detectNameserverProvider(nameservers),
    nameservers,
    hasMx: mxHosts.length > 0,
    mxHosts,
    hasSpf: Boolean(spfRecord),
    spfRecord,
    hasDmarc: Boolean(dmarcRecord),
    dmarcPolicy,
    dmarcRecord,
    ...(records.error ? { error: records.error } : {}),
  };
}

export function parseInfrastructureSummary(input: {
  siteUrl: string;
  smtpHost?: string;
  env: Record<string, string | undefined>;
  databaseHealthy: boolean;
  storageAssetCount?: number | null;
  storageHealthy?: boolean;
  storageHealthNote?: string;
}): InfrastructureSummary {
  const siteUrl = (input.siteUrl || '').replace(/\/+$/, '');
  let siteDomain: string | null = null;
  let isHttpsPublicSite = false;
  try {
    if (siteUrl) {
      const parsed = new URL(siteUrl);
      siteDomain = parsed.hostname;
      isHttpsPublicSite = parsed.protocol === 'https:'
        && !['localhost', '127.0.0.1', '0.0.0.0'].includes(parsed.hostname);
    }
  } catch {
    siteDomain = null;
  }

  // Hosting detection (strictly non-secret runtime metadata)
  let hostingProvider = 'Self-hosted / Local';
  let hostingDetail = 'Running outside a detected managed host';
  let hostingDashboardUrl = 'https://fly.io/dashboard';
  if (input.env.FLY_APP_NAME) {
    hostingProvider = 'Fly.io';
    hostingDetail = input.env.FLY_REGION
      ? `App ${input.env.FLY_APP_NAME} (${input.env.FLY_REGION})`
      : `App ${input.env.FLY_APP_NAME}`;
    hostingDashboardUrl = `https://fly.io/apps/${encodeURIComponent(input.env.FLY_APP_NAME)}`;
  } else if (input.env.VERCEL) {
    hostingProvider = 'Vercel';
    hostingDetail = input.env.VERCEL_URL || 'Vercel deployment';
    hostingDashboardUrl = 'https://vercel.com/dashboard';
  } else if (input.env.WEBSITE_SITE_NAME) {
    hostingProvider = 'Azure App Service';
    hostingDetail = input.env.WEBSITE_SITE_NAME;
    hostingDashboardUrl = 'https://portal.azure.com';
  }

  // Database host detection (never leaks credentials)
  let dbProvider = 'PostgreSQL';
  let dbHostHint = 'Not configured';
  let dbDashboardUrl = 'https://console.neon.tech';
  const rawDbUrl = input.env.DATABASE_URL || '';
  if (rawDbUrl) {
    try {
      const parsedDb = new URL(rawDbUrl);
      const host = parsedDb.hostname;
      dbHostHint = host;
      if (host.includes('neon.tech')) {
        dbProvider = 'Neon Postgres';
        dbDashboardUrl = 'https://console.neon.tech';
      } else if (host.includes('supabase.co') || host.includes('supabase.com')) {
        dbProvider = 'Supabase Postgres';
        dbDashboardUrl = 'https://supabase.com/dashboard';
      } else if (host.includes('amazonaws.com')) {
        dbProvider = 'AWS RDS Postgres';
        dbDashboardUrl = 'https://console.aws.amazon.com/rds';
      } else if (['localhost', '127.0.0.1'].includes(host)) {
        dbProvider = 'Local Postgres';
        dbDashboardUrl = 'https://console.neon.tech';
      }
    } catch {
      dbHostHint = 'Configured via DATABASE_URL';
    }
  }

  // Media storage detection (never reads AccountKey value)
  const hasAzureConn = Boolean(input.env.AZURE_STORAGE_CONNECTION_STRING?.trim());
  const containerName = input.env.AZURE_STORAGE_CONTAINER || input.env.AZURE_BLOB_CONTAINER || 'artist-site-assets';
  const accountName = input.env.AZURE_STORAGE_ACCOUNT_NAME?.trim()
    || extractAzureAccountName(input.env.AZURE_STORAGE_CONNECTION_STRING)
    || null;
  const publicBaseUrl = input.env.AZURE_STORAGE_PUBLIC_BASE_URL?.trim()?.replace(/\/$/, '')
    || (accountName ? `https://${accountName}.blob.core.windows.net/${containerName}` : null);

  // Email provider detection from SMTP host
  const smtpHost = (input.smtpHost || '').trim();
  let emailProviderName = smtpHost ? `SMTP (${smtpHost})` : 'Not configured';
  let emailDashboardUrl = 'https://resend.com/domains';
  if (smtpHost.toLowerCase().includes('resend.com')) {
    emailProviderName = 'Resend';
    emailDashboardUrl = 'https://resend.com/domains';
  } else if (smtpHost.toLowerCase().includes('postmarkapp.com')) {
    emailProviderName = 'Postmark';
    emailDashboardUrl = 'https://account.postmarkapp.com';
  } else if (smtpHost.toLowerCase().includes('sendgrid.net')) {
    emailProviderName = 'SendGrid';
    emailDashboardUrl = 'https://app.sendgrid.com';
  } else if (smtpHost.toLowerCase().includes('gmail.com')) {
    emailProviderName = 'Google / Gmail SMTP';
    emailDashboardUrl = 'https://myaccount.google.com';
  }

  return {
    siteUrl,
    siteDomain,
    isHttpsPublicSite,
    hosting: {
      provider: hostingProvider,
      detail: hostingDetail,
      dashboardUrl: hostingDashboardUrl,
    },
    database: {
      provider: dbProvider,
      hostHint: dbHostHint,
      healthy: input.databaseHealthy,
      dashboardUrl: dbDashboardUrl,
    },
    mediaStorage: {
      provider: hasAzureConn ? 'azure_blob' : 'local',
      providerLabel: hasAzureConn ? 'Azure Blob Storage' : 'Local disk (dev only)',
      accountName,
      containerName: hasAzureConn ? containerName : null,
      publicBaseUrl,
      assetCount: input.storageAssetCount ?? null,
      healthy: input.storageHealthy ?? true,
      ...(input.storageHealthNote ? { healthNote: input.storageHealthNote } : {}),
      dashboardUrl: 'https://portal.azure.com',
    },
    emailProvider: {
      provider: emailProviderName,
      smtpHost,
      dashboardUrl: emailDashboardUrl,
    },
  };
}

export function computeOwnershipProgress(input: {
  paymentsReady: boolean;
  emailReady: boolean;
  accessReady: boolean;
  analyticsConfigured: boolean;
  services: Partial<Record<ExternalServiceId, ExternalServiceRecord>>;
}): OwnershipHandoffSnapshot['progress'] {
  // Site-controlled core items (3 live-verified items: Payments, Email/Newsletter, Studio Access)
  const siteChecks = [input.paymentsReady, input.emailReady, input.accessReady];
  const siteReadyCount = siteChecks.filter(Boolean).length;
  const siteTotalCount = siteChecks.length;

  const externalTotalCount = EXTERNAL_SERVICE_IDS.length;
  const externalTransferredCount = EXTERNAL_SERVICE_IDS.filter(
    (id) => input.services[id]?.status === 'transferred',
  ).length;

  const requiredExternalIds = EXTERNAL_SERVICE_META.filter((m) => !m.optionalForArtist).map((m) => m.id);
  const requiredExternalTotalCount = requiredExternalIds.length;
  const requiredExternalTransferredCount = requiredExternalIds.filter(
    (id) => input.services[id]?.status === 'transferred',
  ).length;

  const totalSteps = siteTotalCount + externalTotalCount;
  const completedSteps = siteReadyCount + externalTransferredCount;
  const percent = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;

  return {
    siteReadyCount,
    siteTotalCount,
    externalTransferredCount,
    externalTotalCount,
    requiredExternalTransferredCount,
    requiredExternalTotalCount,
    percent,
    allComplete: siteReadyCount === siteTotalCount && externalTransferredCount === externalTotalCount,
    artistCoreComplete:
      siteReadyCount === siteTotalCount && requiredExternalTransferredCount === requiredExternalTotalCount,
  };
}

/**
 * Generates a strictly non-secret cutover summary for developer/artist coordination.
 */
export function formatHandoffPacket(snapshot: OwnershipHandoffSnapshot): string {
  const lines: string[] = [
    `${snapshot.siteName} — Ownership & Billing Handoff Packet`,
    `Site URL: ${snapshot.infrastructure.siteUrl || '(not set)'}`,
    ...(snapshot.state.targetOwnerEmail
      ? [
          `Target Owner: ${snapshot.state.targetOwnerName ? `${snapshot.state.targetOwnerName} <${snapshot.state.targetOwnerEmail}>` : snapshot.state.targetOwnerEmail}`,
        ]
      : []),
    `Progress: ${snapshot.progress.percent}% (${snapshot.progress.siteReadyCount}/${snapshot.progress.siteTotalCount} live-verified studio items ready, ${snapshot.progress.externalTransferredCount}/${snapshot.progress.externalTotalCount} external accounts transferred)`,
    '',
    '== Studio Setup (Live Verified) ==',
    `- Payments: ${
      snapshot.payments.checkoutMode === 'manual'
        ? 'Manual purchase requests'
        : snapshot.payments.liveReady
          ? 'Stripe Live & ready'
          : snapshot.payments.publishableKeyMode === 'test'
            ? 'Stripe in TEST mode (needs live pk_live_ / sk_live_ keys)'
            : 'Stripe setup incomplete'
    }`,
    `- Webhook endpoint: ${snapshot.infrastructure.siteUrl ? `${snapshot.infrastructure.siteUrl}/api/webhooks/stripe` : '/api/webhooks/stripe'} (secret ${snapshot.payments.webhookSecretConfigured ? 'saved' : 'not set'})`,
    `- Email sender: ${snapshot.email.smtpFrom || '(not set)'} via ${snapshot.infrastructure.emailProvider.provider}`,
    `- Contact / Artist / Support: ${snapshot.email.contactEmail || '(unset)'} / ${snapshot.email.artistEmail || '(unset)'} / ${snapshot.email.supportEmail || '(unset)'}`,
    `- Newsletter postal address: ${snapshot.email.newsletterFooterAddress ? 'Configured' : 'MISSING (required before sending newsletters)'}`,
    `- Domain DNS (${snapshot.email.dns.domain || 'n/a'}): MX ${snapshot.email.dns.hasMx ? 'OK' : 'Missing'} · SPF ${snapshot.email.dns.hasSpf ? 'OK' : 'Missing'} · DMARC ${snapshot.email.dns.hasDmarc ? `OK (p=${snapshot.email.dns.dmarcPolicy})` : 'Missing'}`,
    `- Studio admins: ${snapshot.access.entries.map((entry) => `${entry.email} (${entry.hasUserAccount ? 'account active' : 'not signed up'}${entry.inEnvFallback && !entry.inSavedSetting ? ', env fallback only' : ''})`).join(', ') || '(none)'}`,
    '',
    '== External Billed Accounts ==',
  ];

  const resourceByService: Record<ExternalServiceId, string> = {
    domain_dns: `${snapshot.infrastructure.siteDomain || 'Custom domain'}${snapshot.email.dns.nameserverProvider ? ` (${snapshot.email.dns.nameserverProvider})` : ''}`,
    hosting: `${snapshot.infrastructure.hosting.provider} — ${snapshot.infrastructure.hosting.detail}`,
    database: `${snapshot.infrastructure.database.provider} — ${snapshot.infrastructure.database.hostHint}`,
    media_storage: `${snapshot.infrastructure.mediaStorage.providerLabel}${snapshot.infrastructure.mediaStorage.accountName ? ` — ${snapshot.infrastructure.mediaStorage.accountName}/${snapshot.infrastructure.mediaStorage.containerName}` : ''}`,
    email_provider: snapshot.infrastructure.emailProvider.provider,
    code_repo: 'GitHub repository & CI deploy token',
  };

  for (const meta of EXTERNAL_SERVICE_META) {
    const rec = snapshot.state.services[meta.id];
    const statusLabel =
      rec?.status === 'transferred'
        ? 'TRANSFERRED'
        : rec?.status === 'in_progress'
          ? 'WAITING ON ARTIST'
          : 'BILLED TO DEVELOPER';
    const ownerSuffix = rec?.ownerLabel ? ` (owner: ${rec.ownerLabel})` : '';
    const noteSuffix = rec?.note ? ` — ${rec.note}` : '';
    lines.push(`- [${statusLabel}] ${meta.title}: ${resourceByService[meta.id]}${ownerSuffix}${noteSuffix}`);
  }

  lines.push(
    '',
    'Note: Never include passwords or secret keys in this packet. Keep SETTINGS_ENCRYPTION_KEY unchanged when moving hosting.',
  );

  return lines.join('\n');
}
