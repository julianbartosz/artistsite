'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  HardDrive,
  HelpCircle,
  Mail,
  RefreshCw,
  Send,
  Server,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  buildArtistInviteUrl,
  EXTERNAL_SERVICE_META,
  ExternalServiceId,
  formatHandoffPacket,
  HandoffChecklistId,
  HandoffStage,
  isValidEmailAddress,
  OwnershipHandoffSnapshot,
  resolveDefaultHandoffView,
  validateStripeKeyPair,
} from '@/lib/ownership-handoff-shared';

type ViewMode = 'artist' | 'developer';

interface AdminOwnershipHandoffProps {
  onSettingsUpdated?: () => void;
  onJumpToSettingsTab?: (tab: 'general' | 'commerce' | 'email' | 'integrations') => void;
}

const fetcher = async (url: string): Promise<OwnershipHandoffSnapshot> => {
  const response = await fetch(url, { cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Failed to load ownership handoff status');
  }
  return data as OwnershipHandoffSnapshot;
};

const STAGE_OPTIONS: Array<{ value: HandoffStage; label: string }> = [
  { value: 'developer', label: 'Developer' },
  { value: 'in_progress', label: 'Waiting on artist' },
  { value: 'transferred', label: 'Transferred' },
];

const ARTIST_STEPS = [
  { id: 0, shortLabel: '1. Studio Login', title: 'Your Private Studio Login' },
  { id: 1, shortLabel: '2. Bank & Payouts', title: 'Connect Your Bank & Payouts' },
  { id: 2, shortLabel: '3. Email & Orders', title: 'Where Orders & Messages Go' },
  { id: 3, shortLabel: '4. Monthly Bills', title: 'Move Website Bills to Your Name' },
  { id: 4, shortLabel: '5. Go-Live Check', title: 'Final Go-Live Verification' },
] as const;

function StatusPill({
  tone,
  children,
}: {
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  children: React.ReactNode;
}) {
  const styles = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-800',
    danger: 'border-red-200 bg-red-50 text-red-800',
    neutral: 'border-gray-200 bg-gray-100 text-gray-700',
  }[tone];

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles}`}>
      {children}
    </span>
  );
}

function formatShortDate(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function AdminOwnershipHandoff({
  onSettingsUpdated,
  onJumpToSettingsTab,
}: AdminOwnershipHandoffProps) {
  const {
    data: snapshot,
    error: swrError,
    isLoading,
    mutate,
  } = useSWR<OwnershipHandoffSnapshot>('/api/admin/ownership', fetcher, {
    revalidateOnFocus: false,
  });

  const [viewMode, setViewMode] = useState<ViewMode | null>(null);
  const [artistStep, setArtistStep] = useState<number>(0);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [cardFeedback, setCardFeedback] = useState<
    Partial<Record<'invite' | 'payments' | 'email' | 'access' | 'analytics', { type: 'success' | 'error'; text: string }>>
  >({});
  const [runningLiveChecks, setRunningLiveChecks] = useState(false);

  const setSectionMessage = useCallback(
    (
      section: 'invite' | 'payments' | 'email' | 'access' | 'analytics',
      msg: { type: 'success' | 'error'; text: string } | null,
    ) => {
      setCardFeedback((prev) => {
        const next = { ...prev };
        if (msg) {
          next[section] = msg;
        } else {
          delete next[section];
        }
        return next;
      });
    },
    [],
  );

  const [copiedPacket, setCopiedPacket] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Invite owner form state
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitingOwner, setInvitingOwner] = useState(false);
  const [lastInviteUrl, setLastInviteUrl] = useState('');

  // Payment inline form state
  const [checkoutMode, setCheckoutMode] = useState<'stripe' | 'manual'>('stripe');
  const [stripePk, setStripePk] = useState('');
  const [stripeSk, setStripeSk] = useState('');
  const [autoTax, setAutoTax] = useState(false);
  const [showArtistTaxOption, setShowArtistTaxOption] = useState(false);
  const [savingPayments, setSavingPayments] = useState(false);
  const [syncingWebhook, setSyncingWebhook] = useState(false);

  // Email inline form state
  const [primaryStudioEmail, setPrimaryStudioEmail] = useState('');
  const [useSeparateEmails, setUseSeparateEmails] = useState(false);
  const [contactEmail, setContactEmail] = useState('');
  const [artistEmail, setArtistEmail] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('');
  const [newsletterAddress, setNewsletterAddress] = useState('');
  const [showSmtpDrawer, setShowSmtpDrawer] = useState(false);
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPassword, setSmtpPassword] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  // Access inline form state (developer view)
  const [adminEmailsInput, setAdminEmailsInput] = useState('');
  const [developerEmailInput, setDeveloperEmailInput] = useState('');
  const [savingAccess, setSavingAccess] = useState(false);

  // Analytics inline form state
  const [ga4Input, setGa4Input] = useState('');
  const [savingAnalytics, setSavingAnalytics] = useState(false);

  // External services UI state
  const [expandedService, setExpandedService] = useState<ExternalServiceId | null>(null);
  const [serviceNotes, setServiceNotes] = useState<Partial<Record<ExternalServiceId, string>>>({});
  const [serviceOwners, setServiceOwners] = useState<Partial<Record<ExternalServiceId, string>>>({});
  const [savingServiceId, setSavingServiceId] = useState<ExternalServiceId | null>(null);
  const [savingChecklistId, setSavingChecklistId] = useState<HandoffChecklistId | null>(null);

  const hydrateFromSnapshot = useCallback((next: OwnershipHandoffSnapshot) => {
    setInviteName(next.access.ownerProfile?.name || next.state.targetOwnerName || '');
    setInviteEmail(next.access.ownerProfile?.email || next.state.targetOwnerEmail || '');

    setCheckoutMode(next.payments.checkoutMode);
    setStripePk(next.payments.publishableKey);
    setStripeSk('');
    setAutoTax(next.payments.automaticTaxEnabled);

    const unified = next.email.artistEmail || next.email.contactEmail || next.email.supportEmail || '';
    setPrimaryStudioEmail(unified);
    const hasDistinct = Boolean(
      next.email.contactEmail
      && next.email.artistEmail
      && next.email.contactEmail.toLowerCase() !== next.email.artistEmail.toLowerCase(),
    );
    setUseSeparateEmails(hasDistinct);
    setContactEmail(next.email.contactEmail);
    setArtistEmail(next.email.artistEmail);
    setSupportEmail(next.email.supportEmail);
    setSmtpFrom(next.email.smtpFrom);
    setNewsletterAddress(next.email.newsletterFooterAddress);
    setSmtpHost(next.email.smtpHost);
    setSmtpPort(next.email.smtpPort || '587');
    setSmtpUser(next.email.smtpUser);
    setSmtpPassword('');

    const effectiveAdmins = next.access.savedAdminEmails.length > 0
      ? next.access.savedAdminEmails
      : next.access.envAdminEmails;
    setAdminEmailsInput(effectiveAdmins.join(', '));
    setDeveloperEmailInput(next.access.developerEmail);

    setGa4Input(next.analytics.ga4MeasurementId);

    const defaultOwner = next.access.ownerProfile?.email || next.state.targetOwnerEmail || next.email.artistEmail || next.currentUserEmail || '';
    const nextNotes: Partial<Record<ExternalServiceId, string>> = {};
    const nextOwners: Partial<Record<ExternalServiceId, string>> = {};
    for (const meta of EXTERNAL_SERVICE_META) {
      nextNotes[meta.id] = next.state.services[meta.id]?.note || '';
      nextOwners[meta.id] = next.state.services[meta.id]?.ownerLabel || defaultOwner;
    }
    setServiceNotes(nextNotes);
    setServiceOwners(nextOwners);
  }, []);

  const [hydratedAt, setHydratedAt] = useState<string | null>(null);
  useEffect(() => {
    if (snapshot && !hydratedAt) {
      hydrateFromSnapshot(snapshot);
      const defaultView = resolveDefaultHandoffView({
        currentUserEmail: snapshot.currentUserEmail,
        developerEmail: snapshot.access.developerEmail,
        targetOwnerEmail: snapshot.state.targetOwnerEmail,
      });
      setViewMode(defaultView);

      // Jump artist directly to their first incomplete step so they never stare at completed steps
      if (!snapshot.access.artistAccountReady) {
        setArtistStep(0);
      } else if (!snapshot.payments.liveReady) {
        setArtistStep(1);
      } else if (!snapshot.email.ready) {
        setArtistStep(2);
      } else if (snapshot.progress.requiredExternalTransferredCount < snapshot.progress.requiredExternalTotalCount) {
        setArtistStep(3);
      } else {
        setArtistStep(4);
      }

      setHydratedAt(snapshot.generatedAt);
    }
  }, [snapshot, hydratedAt, hydrateFromSnapshot]);

  const effectiveView: ViewMode = viewMode || 'artist';

  const computedInviteUrl = useMemo(() => {
    if (lastInviteUrl) return lastInviteUrl;
    const targetEmail = (inviteEmail || snapshot?.state.targetOwnerEmail || '').trim().toLowerCase();
    const base =
      snapshot?.infrastructure.siteUrl
      || (typeof window !== 'undefined' ? window.location.origin : '');
    if (!base) return '';
    const existingEntry = snapshot?.access.entries.find((entry) => entry.email === targetEmail);
    return buildArtistInviteUrl(base, targetEmail, Boolean(existingEntry?.hasUserAccount));
  }, [lastInviteUrl, inviteEmail, snapshot]);

  async function savePartialSettings(settings: Record<string, string | boolean>) {
    const response = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || 'Failed to save settings');
    }
    onSettingsUpdated?.();
  }

  async function handleRunLiveChecks() {
    setRunningLiveChecks(true);
    setBanner(null);
    try {
      const response = await fetch('/api/admin/ownership', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'refresh_live_checks' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Live check failed');
      await mutate(data as OwnershipHandoffSnapshot, { revalidate: false });
      setBanner({
        type: 'success',
        text:
          effectiveView === 'artist'
            ? 'Automatic site check complete — statuses below are live.'
            : 'Live Stripe, storage, DNS, and access checks refreshed.',
      });
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Live check failed' });
    } finally {
      setRunningLiveChecks(false);
    }
  }

  async function handleCopyPacket() {
    if (!snapshot) return;
    try {
      await navigator.clipboard?.writeText(formatHandoffPacket(snapshot));
      setCopiedPacket(true);
      window.setTimeout(() => setCopiedPacket(false), 2200);
    } catch {
      setBanner({ type: 'error', text: 'Could not copy to clipboard in this browser.' });
    }
  }

  async function handleCopyInviteLink(urlOverride?: string) {
    const url = urlOverride || computedInviteUrl;
    if (!url) return;
    try {
      await navigator.clipboard?.writeText(url);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      setBanner({ type: 'error', text: 'Could not copy invite link.' });
    }
  }

  async function handleInviteOwner(e: React.FormEvent) {
    e.preventDefault();
    setSectionMessage('invite', null);
    const trimmedEmail = inviteEmail.trim().toLowerCase();
    if (!isValidEmailAddress(trimmedEmail)) {
      setSectionMessage('invite', { type: 'error', text: 'Please enter a valid email address for the artist.' });
      return;
    }

    setInvitingOwner(true);
    try {
      const response = await fetch('/api/admin/ownership', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'invite_owner',
          name: inviteName.trim() || undefined,
          email: trimmedEmail,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Could not send invite');
      }
      if (data.snapshot) {
        await mutate(data.snapshot as OwnershipHandoffSnapshot, { revalidate: false });
        hydrateFromSnapshot(data.snapshot as OwnershipHandoffSnapshot);
      }
      if (data.inviteUrl) {
        setLastInviteUrl(data.inviteUrl);
      }
      onSettingsUpdated?.();

      setSectionMessage('invite', {
        type: 'success',
        text: data.emailSent && data.emailMode === 'smtp'
          ? `Added ${trimmedEmail} as Studio admin and emailed their personal setup link.`
          : `Added ${trimmedEmail} as Studio admin! Copy the personal invite link below and send it to them directly.`,
      });
    } catch (err) {
      setSectionMessage('invite', {
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not send invite',
      });
    } finally {
      setInvitingOwner(false);
    }
  }

  async function handleSavePayments(e: React.FormEvent) {
    e.preventDefault();
    setSectionMessage('payments', null);

    if (checkoutMode === 'stripe') {
      const pairCheck = validateStripeKeyPair(stripePk, stripeSk);
      if (!pairCheck.ok) {
        setSectionMessage('payments', { type: 'error', text: pairCheck.error });
        return;
      }
    }

    setSavingPayments(true);
    try {
      const payload: Record<string, string> = {
        CHECKOUT_MODE: checkoutMode,
        STRIPE_AUTOMATIC_TAX_ENABLED: autoTax ? 'true' : 'false',
      };
      if (checkoutMode === 'stripe') {
        payload.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = stripePk.trim();
        if (stripeSk.trim()) {
          payload.STRIPE_SECRET_KEY = stripeSk.trim();
        }
      }
      await savePartialSettings(payload);

      if (checkoutMode === 'stripe' && (stripeSk.trim() || snapshot?.payments.secretKeyConfigured)) {
        const verifyRes = await fetch('/api/admin/ownership', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'verify_stripe',
            syncWebhook: true,
            rotateWebhook: Boolean(stripeSk.trim()),
          }),
        });
        const nextSnap = await verifyRes.json().catch(() => null);
        if (nextSnap?.progress) {
          await mutate(nextSnap as OwnershipHandoffSnapshot, { revalidate: false });
          hydrateFromSnapshot(nextSnap as OwnershipHandoffSnapshot);
        }
        if (!verifyRes.ok) {
          setSectionMessage('payments', {
            type: 'error',
            text: nextSnap?.payments?.verification?.error || 'Keys saved, but we could not verify your Stripe account yet. Double-check both keys.',
          });
          return;
        }
        const whStatus = nextSnap?.payments?.verification?.webhookStatus;
        setSectionMessage('payments', {
          type: 'success',
          text:
            effectiveView === 'artist'
              ? 'Your Stripe account is connected and verified! Card sales will deposit straight to your bank.'
              : whStatus === 'active'
                ? 'Stripe keys saved, account verified, and live webhook connected automatically.'
                : whStatus === 'skipped_non_https'
                  ? 'Stripe keys saved and verified. Webhook auto-registration runs automatically on a public HTTPS site.'
                  : 'Stripe payment settings saved.',
        });
      } else {
        const refreshed = await mutate();
        if (refreshed) hydrateFromSnapshot(refreshed);
        setSectionMessage('payments', {
          type: 'success',
          text:
            checkoutMode === 'manual'
              ? 'Saved! Collectors can now send purchase requests for you to invoice manually.'
              : 'Payment settings saved.',
        });
      }
    } catch (err) {
      setSectionMessage('payments', {
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save payment settings',
      });
    } finally {
      setSavingPayments(false);
    }
  }

  async function handleVerifyWebhook(rotateWebhook: boolean) {
    setSyncingWebhook(true);
    setSectionMessage('payments', null);
    try {
      const response = await fetch('/api/admin/ownership', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_stripe', syncWebhook: true, rotateWebhook }),
      });
      const data = await response.json().catch(() => null);
      if (data?.progress) {
        await mutate(data as OwnershipHandoffSnapshot, { revalidate: false });
      }
      if (!response.ok) {
        throw new Error(data?.payments?.verification?.error || data?.error || 'Stripe verification failed');
      }
      const status = data?.payments?.verification?.webhookStatus;
      setSectionMessage('payments', {
        type: 'success',
        text:
          status === 'active'
            ? 'Stripe account verified and webhook signing secret is synced.'
            : status === 'skipped_non_https'
              ? 'Stripe account verified. Auto-webhook registration requires a public HTTPS NEXT_PUBLIC_SITE_URL.'
              : 'Stripe account verified.',
      });
    } catch (err) {
      setSectionMessage('payments', {
        type: 'error',
        text: err instanceof Error ? err.message : 'Stripe verification failed',
      });
    } finally {
      setSyncingWebhook(false);
    }
  }

  async function handleSaveEmail(e: React.FormEvent, mode: 'artist' | 'developer') {
    e.preventDefault();
    setSavingEmail(true);
    setSectionMessage('email', null);
    try {
      const payload: Record<string, string> = {};
      if (mode === 'artist' && !useSeparateEmails) {
        const cleanEmail = primaryStudioEmail.trim();
        if (cleanEmail && !isValidEmailAddress(cleanEmail)) {
          setSectionMessage('email', { type: 'error', text: 'Please enter a valid email address.' });
          setSavingEmail(false);
          return;
        }
        payload.CONTACT_EMAIL = cleanEmail;
        payload.ARTIST_EMAIL = cleanEmail;
        payload.SUPPORT_EMAIL = cleanEmail;
        payload.NEWSLETTER_FOOTER_ADDRESS = newsletterAddress.trim();
      } else {
        payload.CONTACT_EMAIL = contactEmail.trim();
        payload.ARTIST_EMAIL = artistEmail.trim();
        payload.SUPPORT_EMAIL = supportEmail.trim();
        payload.NEWSLETTER_FOOTER_ADDRESS = newsletterAddress.trim();
        if (mode === 'developer') {
          payload.SMTP_FROM = smtpFrom.trim();
          if (showSmtpDrawer) {
            payload.SMTP_HOST = smtpHost.trim();
            payload.SMTP_PORT = smtpPort.trim() || '587';
            payload.SMTP_USER = smtpUser.trim();
            if (smtpPassword.trim()) {
              payload.SMTP_PASSWORD = smtpPassword.trim();
            }
            if (smtpHost.trim() && smtpUser.trim()) {
              payload.EMAIL_DELIVERY_MODE = 'smtp';
            }
          }
        }
      }
      await savePartialSettings(payload);
      const refreshed = await mutate();
      if (refreshed) hydrateFromSnapshot(refreshed);
      setSectionMessage('email', {
        type: 'success',
        text:
          mode === 'artist'
            ? 'Saved! Order notifications and collector messages will now go to your inbox.'
            : 'Email, reply routing, and newsletter address saved.',
      });
    } catch (err) {
      setSectionMessage('email', {
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save email settings',
      });
    } finally {
      setSavingEmail(false);
    }
  }

  async function handleSendTestEmail() {
    setSendingTestEmail(true);
    setSectionMessage('email', null);
    try {
      const target =
        (effectiveView === 'artist' && !useSeparateEmails ? primaryStudioEmail.trim() : '')
        || artistEmail.trim()
        || contactEmail.trim()
        || snapshot?.currentUserEmail
        || '';
      const response = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send_test_email', ...(target ? { to: target } : {}) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to send test email');
      setSectionMessage('email', {
        type: 'success',
        text: `Test email sent to ${data.to}! Check your Inbox (and Spam folder just in case).`,
      });
    } catch (err) {
      setSectionMessage('email', {
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to send test email',
      });
    } finally {
      setSendingTestEmail(false);
    }
  }

  async function handleSaveAccess(e: React.FormEvent) {
    e.preventDefault();
    setSavingAccess(true);
    setSectionMessage('access', null);
    try {
      await savePartialSettings({
        ADMIN_EMAILS: adminEmailsInput.trim(),
        DEVELOPER_EMAIL: developerEmailInput.trim(),
      });
      const refreshed = await mutate();
      if (refreshed) hydrateFromSnapshot(refreshed);
      setSectionMessage('access', { type: 'success', text: 'Studio access emails updated.' });
    } catch (err) {
      setSectionMessage('access', {
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save Studio access',
      });
    } finally {
      setSavingAccess(false);
    }
  }

  async function handleSaveAnalytics(e: React.FormEvent) {
    e.preventDefault();
    setSavingAnalytics(true);
    setSectionMessage('analytics', null);
    try {
      await savePartialSettings({
        NEXT_PUBLIC_GA4_MEASUREMENT_ID: ga4Input.trim(),
      });
      const refreshed = await mutate();
      if (refreshed) hydrateFromSnapshot(refreshed);
      setSectionMessage('analytics', { type: 'success', text: 'Analytics measurement ID saved.' });
    } catch (err) {
      setSectionMessage('analytics', {
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save analytics ID',
      });
    } finally {
      setSavingAnalytics(false);
    }
  }

  async function handleUpdateService(
    id: ExternalServiceId,
    status: HandoffStage,
    options?: { noteOverride?: string; ownerOverride?: string },
  ) {
    setSavingServiceId(id);
    setBanner(null);
    try {
      const ownerValue =
        options?.ownerOverride !== undefined ? options.ownerOverride : (serviceOwners[id] || '');
      const shouldSendOwner = options?.ownerOverride !== undefined || status === 'transferred';
      const response = await fetch('/api/admin/ownership', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceUpdate: {
            id,
            status,
            ...(shouldSendOwner ? { ownerLabel: ownerValue } : {}),
            note: options?.noteOverride !== undefined ? options.noteOverride : (serviceNotes[id] || ''),
          },
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to update transfer status');
      await mutate(data as OwnershipHandoffSnapshot, { revalidate: false });
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update transfer status' });
    } finally {
      setSavingServiceId(null);
    }
  }

  async function handleToggleChecklist(id: HandoffChecklistId, completed: boolean) {
    setSavingChecklistId(id);
    setBanner(null);
    try {
      const response = await fetch('/api/admin/ownership', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checklistUpdate: { id, completed },
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to save checklist item');
      await mutate(data as OwnershipHandoffSnapshot, { revalidate: false });
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Failed to save checklist item' });
    } finally {
      setSavingChecklistId(null);
    }
  }

  if (isLoading && !snapshot) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-6 text-sm text-gray-600">
        Loading your Studio handoff status...
      </div>
    );
  }

  if (swrError && !snapshot) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-sm text-red-800">
        {swrError instanceof Error ? swrError.message : 'Unable to load Ownership & Handoff status.'}
      </div>
    );
  }

  if (!snapshot) return null;

  const serviceResourceInfo: Record<
    ExternalServiceId,
    { label: string; detail: string; url: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    domain_dns: {
      label: snapshot.email.dns.nameserverProvider || 'Domain & DNS Provider',
      detail: snapshot.infrastructure.siteDomain || 'Custom domain not configured',
      url:
        snapshot.email.dns.nameserverProvider === 'Cloudflare'
          ? 'https://dash.cloudflare.com'
          : snapshot.infrastructure.siteUrl || 'https://dash.cloudflare.com',
      icon: Globe,
    },
    hosting: {
      label: snapshot.infrastructure.hosting.provider,
      detail: snapshot.infrastructure.hosting.detail,
      url: snapshot.infrastructure.hosting.dashboardUrl,
      icon: Server,
    },
    database: {
      label: snapshot.infrastructure.database.provider,
      detail: `${snapshot.infrastructure.database.hostHint} · ${snapshot.infrastructure.database.healthy ? 'Connected' : 'Unreachable'}`,
      url: snapshot.infrastructure.database.dashboardUrl,
      icon: HardDrive,
    },
    media_storage: {
      label: snapshot.infrastructure.mediaStorage.providerLabel,
      detail: snapshot.infrastructure.mediaStorage.accountName
        ? `${snapshot.infrastructure.mediaStorage.accountName} / ${snapshot.infrastructure.mediaStorage.containerName}`
        : 'Local filesystem',
      url: snapshot.infrastructure.mediaStorage.dashboardUrl,
      icon: HardDrive,
    },
    email_provider: {
      label: snapshot.infrastructure.emailProvider.provider,
      detail: snapshot.email.fromAddress || 'Sender not configured',
      url: snapshot.infrastructure.emailProvider.dashboardUrl,
      icon: Mail,
    },
    code_repo: {
      label: 'GitHub & CI Deploys',
      detail: 'Repository ownership & deploy token',
      url: 'https://github.com',
      icon: ShieldCheck,
    },
  };

  const paymentsBadge =
    snapshot.payments.checkoutMode === 'manual'
      ? { tone: 'success' as const, label: 'Manual invoicing' }
      : snapshot.payments.keyPairMismatch
        ? { tone: 'danger' as const, label: 'Keys mismatch' }
        : snapshot.payments.liveReady
          ? { tone: 'success' as const, label: 'Live payouts ready' }
          : snapshot.payments.publishableKeyMode === 'test' || snapshot.payments.secretKeyMode === 'test'
            ? { tone: 'warning' as const, label: 'Test mode' }
            : { tone: 'warning' as const, label: 'Not connected' };

  const requiredExternalServices = EXTERNAL_SERVICE_META.filter((meta) => !meta.optionalForArtist);
  const optionalExternalServices = EXTERNAL_SERVICE_META.filter((meta) => meta.optionalForArtist);

  const checklistState = snapshot.state.checklist || {};
  const checklistItems: Array<{
    id: HandoffChecklistId;
    title: string;
    artistHelp: string;
    devHelp: string;
    hidden?: boolean;
  }> = [
    {
      id: 'email_received',
      title: 'Received a test email in the artist’s inbox',
      artistHelp: 'Click "Send me a test email" and make sure it lands in your inbox.',
      devHelp: 'Confirm Contact form & test email land in the studio owner’s inbox (not developer’s).',
    },
    {
      id: 'live_checkout',
      title: 'Completed a small live test purchase and refunded it',
      artistHelp: 'Buy a small item on your live site, confirm the order appears in Studio Orders, then refund it in Stripe.',
      devHelp: 'Complete a live Stripe checkout, confirm webhook creates the order in Studio, then refund.',
      hidden: snapshot.payments.checkoutMode === 'manual',
    },
    {
      id: 'media_verified',
      title: 'Confirmed artwork photos load & upload cleanly',
      artistHelp: 'Open your shop or upload one test photo in Studio to verify everything looks crisp.',
      devHelp: 'Upload and preview one test image in Studio after storage transfer.',
    },
    {
      id: 'owner_login',
      title: 'Signed into Studio independently in a private window',
      artistHelp: 'Confirm you can sign into Studio on your own email and password before developer access is removed.',
      devHelp: 'Owner signs in via incognito window before removing developer email from ADMIN_EMAILS.',
    },
  ];
  const visibleChecklistItems = checklistItems.filter((item) => !item.hidden);
  const checklistDoneCount = visibleChecklistItems.filter((item) => checklistState[item.id]?.completed).length;

  // Artist step completion flags (strictly backed by live server checks or confirmed state)
  const artistStepDone = [
    snapshot.access.artistAccountReady,
    snapshot.payments.liveReady,
    snapshot.email.ready,
    snapshot.progress.requiredExternalTransferredCount === snapshot.progress.requiredExternalTotalCount,
    snapshot.progress.artistCoreComplete
      && snapshot.infrastructure.database.healthy
      && snapshot.infrastructure.mediaStorage.healthy
      && checklistDoneCount === visibleChecklistItems.length,
  ];

  const artistPercent = Math.round(
    ((snapshot.progress.siteReadyCount + snapshot.progress.requiredExternalTransferredCount)
      / (snapshot.progress.siteTotalCount + snapshot.progress.requiredExternalTotalCount))
      * 100,
  );

  const artistNameGreeting = snapshot.state.targetOwnerName
    ? `Welcome, ${snapshot.state.targetOwnerName}`
    : 'Your Step-by-Step Studio Handoff';

  return (
    <div className="space-y-6">
      {banner && (
        <div
          role={banner.type === 'error' ? 'alert' : 'status'}
          className={`rounded-lg border p-3.5 text-sm ${
            banner.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Unified Calm Header Card */}
      <section className="rounded-lg border border-gray-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-base font-semibold text-gray-900">
                {effectiveView === 'artist' ? artistNameGreeting : 'Ownership & Billing Handoff'}
              </h3>
              <StatusPill
                tone={
                  (effectiveView === 'artist' ? snapshot.progress.artistCoreComplete : snapshot.progress.allComplete)
                    ? 'success'
                    : 'warning'
                }
              >
                {effectiveView === 'artist'
                  ? snapshot.progress.artistCoreComplete
                    ? 'Core setup complete'
                    : `${artistPercent}% ready`
                  : snapshot.progress.allComplete
                    ? 'Handoff complete'
                    : `${snapshot.progress.percent}% complete`}
              </StatusPill>
            </div>
            <p className="max-w-2xl text-sm text-gray-600">
              {effectiveView === 'artist'
                ? 'Follow these 5 simple steps to connect your bank payouts, email, and website accounts — no technical background needed.'
                : 'Invite the artist, verify live Stripe/email/storage health, and coordinate external billed account cutovers with zero downtime.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Role-tailored Mode Switcher */}
            <div
              className="inline-flex rounded-md border border-gray-200 bg-gray-50 p-0.5 text-xs"
              role="group"
              aria-label="Handoff guide mode"
            >
              <button
                type="button"
                onClick={() => setViewMode('artist')}
                className={`whitespace-nowrap rounded px-3 py-1.5 font-medium transition-colors ${
                  effectiveView === 'artist'
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Artist Guide
              </button>
              <button
                type="button"
                onClick={() => setViewMode('developer')}
                className={`whitespace-nowrap rounded px-3 py-1.5 font-medium transition-colors ${
                  effectiveView === 'developer'
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Developer Checklist
              </button>
            </div>

            <button
              type="button"
              onClick={handleRunLiveChecks}
              disabled={runningLiveChecks}
              className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${runningLiveChecks ? 'animate-spin' : ''}`} />
              {runningLiveChecks ? 'Checking...' : effectiveView === 'artist' ? 'Check status' : 'Run live checks'}
            </button>

            {effectiveView === 'developer' && (
              <button
                type="button"
                onClick={handleCopyPacket}
                className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50"
              >
                {copiedPacket ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedPacket ? 'Copied summary' : 'Copy handoff summary'}
              </button>
            )}
          </div>
        </div>

        {/* Honest Dual-Metric Progress Bar */}
        <div className="mt-4 space-y-2.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                (effectiveView === 'artist' ? snapshot.progress.artistCoreComplete : snapshot.progress.allComplete)
                  ? 'bg-emerald-600'
                  : 'bg-gray-900'
              }`}
              style={{
                width: `${effectiveView === 'artist' ? artistPercent : snapshot.progress.percent}%`,
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-gray-600">
            <span>
              <strong className="font-semibold text-gray-900">
                {snapshot.progress.siteReadyCount}/{snapshot.progress.siteTotalCount}
              </strong>{' '}
              verified live in Studio
            </span>
            <span>
              <strong className="font-semibold text-gray-900">
                {effectiveView === 'artist'
                  ? `${snapshot.progress.requiredExternalTransferredCount}/${snapshot.progress.requiredExternalTotalCount}`
                  : `${snapshot.progress.externalTransferredCount}/${snapshot.progress.externalTotalCount}`}
              </strong>{' '}
              {effectiveView === 'artist' ? 'monthly accounts confirmed yours' : 'external billed accounts transferred'}
            </span>
            {snapshot.infrastructure.siteDomain && (
              <span>
                Site: <strong className="font-medium text-gray-900">{snapshot.infrastructure.siteDomain}</strong>
              </span>
            )}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* ARTIST GUIDE MODE — Calm, Jargon-Free, Linear 5-Step Guided Flow  */}
      {/* ================================================================= */}
      {effectiveView === 'artist' ? (
        <div className="space-y-5">
          {/* 5-Step Clickable Progress Rail */}
          <nav aria-label="Artist handoff steps" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {ARTIST_STEPS.map((step) => {
              const done = artistStepDone[step.id];
              const active = artistStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setArtistStep(step.id)}
                  aria-current={active ? 'step' : undefined}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'border-gray-900 bg-gray-900 text-white'
                      : done
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-50'
                        : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-300' : 'text-emerald-600'}`} />
                  ) : (
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
                        active ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {step.id + 1}
                    </span>
                  )}
                  <span className="truncate">{step.shortLabel.replace(/^\d+\.\s*/, '')}</span>
                </button>
              );
            })}
          </nav>

          {/* Focused Active Step Card */}
          <section className="rounded-lg border border-gray-200 bg-white p-6">
            {/* STEP 1: Studio Login */}
            {artistStep === 0 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Step 1 of 5</p>
                    <h4 className="mt-0.5 text-lg font-semibold text-gray-900">Your Private Studio Login</h4>
                    <p className="mt-1 text-sm text-gray-600">
                      This makes sure you can sign into your Studio anytime with your own email and password.
                    </p>
                  </div>
                  <StatusPill tone={snapshot.access.artistAccountReady ? 'success' : 'warning'}>
                    {snapshot.access.artistAccountReady ? 'Login active' : 'Invite needed'}
                  </StatusPill>
                </div>

                {snapshot.access.artistAccountReady ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                      <div className="space-y-1">
                        <p className="font-semibold">
                          {snapshot.access.ownerProfile && snapshot.access.ownerProfile.email !== snapshot.currentUserEmail?.trim().toLowerCase()
                            ? 'The studio owner already has an active login.'
                            : 'You’re all set to sign into Studio on your own.'}
                        </p>
                        <p className="text-xs text-emerald-900/90">
                          {snapshot.access.ownerProfile ? (
                            <>Studio owner: <strong>{snapshot.access.ownerProfile.name ? `${snapshot.access.ownerProfile.name} (${snapshot.access.ownerProfile.email})` : snapshot.access.ownerProfile.email}</strong>. </>
                          ) : (
                            <>Signed in as <strong>{snapshot.currentUserEmail}</strong>. </>
                          )}
                          Once all steps are finished, developer access can be removed safely.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950">
                    <p className="font-medium">The studio owner hasn’t created their own Studio login yet.</p>
                    <p className="mt-1 text-xs text-amber-900">
                      Enter the artist’s name and email below to grant access and send a one-click welcome link that brings them right back to this guide.
                    </p>
                  </div>
                )}

                <form onSubmit={handleInviteOwner} className="rounded-lg border border-gray-200 bg-gray-50/60 p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {snapshot.access.ownerProfile ? 'Studio owner' : 'Invite the studio owner'}
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-gray-700">
                      <span className="mb-1 block text-xs">Artist name</span>
                      <input
                        type="text"
                        value={inviteName}
                        onChange={(e) => setInviteName(e.target.value)}
                        placeholder="e.g. Michal Elena"
                        className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                      />
                    </label>
                    <label className="block text-sm font-medium text-gray-700">
                      <span className="mb-1 block text-xs">Artist email</span>
                      <input
                        type="email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="artist@example.com"
                        className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                      />
                    </label>
                  </div>

                  {cardFeedback.invite && (
                    <div
                      role={cardFeedback.invite.type === 'error' ? 'alert' : 'status'}
                      className={`rounded-md border px-3 py-2 text-xs ${
                        cardFeedback.invite.type === 'error'
                          ? 'border-red-200 bg-red-50 text-red-800'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      }`}
                    >
                      {cardFeedback.invite.text}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={invitingOwner}
                      className="inline-flex items-center gap-1.5 rounded-md bg-gray-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {invitingOwner ? 'Sending invite...' : 'Grant access & email invite'}
                    </button>
                    {computedInviteUrl && (
                      <button
                        type="button"
                        onClick={() => handleCopyInviteLink()}
                        className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-800 hover:bg-gray-50"
                      >
                        {copiedInvite ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedInvite ? 'Copied personal link' : 'Copy personal invite link'}
                      </button>
                    )}
                  </div>
                  {computedInviteUrl && (lastInviteUrl || snapshot.state.invitedAt) && (
                    <div className="rounded-md border border-gray-200 bg-white px-3 py-2">
                      <p className="text-[11px] font-medium text-gray-600">Personal welcome link (prefills email &amp; opens this guide):</p>
                      <code className="mt-1 block truncate font-mono text-[11px] text-gray-900">{computedInviteUrl}</code>
                    </div>
                  )}
                </form>
              </div>
            )}

            {/* STEP 2: Bank & Payouts (Stripe) */}
            {artistStep === 1 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Step 2 of 5</p>
                    <h4 className="mt-0.5 text-lg font-semibold text-gray-900">Connect Your Bank &amp; Payouts</h4>
                    <p className="mt-1 text-sm text-gray-600">
                      Choose how collectors pay you. With Stripe, card and Apple Pay sales go directly to your bank account — no monthly fee (~2.9% + 30¢ per sale).
                    </p>
                  </div>
                  <StatusPill tone={paymentsBadge.tone}>{paymentsBadge.label}</StatusPill>
                </div>

                {/* Friendly 2-option choice cards */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="How collectors pay you">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={checkoutMode === 'stripe'}
                    onClick={() => setCheckoutMode('stripe')}
                    className={`rounded-lg border p-4 text-left transition-colors ${
                      checkoutMode === 'stripe'
                        ? 'border-gray-900 bg-gray-50 ring-1 ring-gray-900'
                        : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-gray-900">Accept cards &amp; Apple Pay</span>
                      <span className="rounded bg-gray-900 px-1.5 py-0.5 text-[10px] font-medium text-white">
                        Recommended
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-gray-600">
                      Automatic checkout via your own Stripe account, deposited directly to your bank.
                    </p>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={checkoutMode === 'manual'}
                    onClick={() => setCheckoutMode('manual')}
                    className={`rounded-lg border p-4 text-left transition-colors ${
                      checkoutMode === 'manual'
                        ? 'border-gray-900 bg-gray-50 ring-1 ring-gray-900'
                        : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}
                  >
                    <span className="text-sm font-semibold text-gray-900">Handle payment manually</span>
                    <p className="mt-1 text-xs text-gray-600">
                      Collectors send purchase requests; you follow up with an invoice, Venmo, or Zelle.
                    </p>
                  </button>
                </div>

                {snapshot.payments.verification && checkoutMode === 'stripe' && (
                  <div
                    className={`rounded-lg border px-4 py-3 text-xs ${
                      snapshot.payments.verification.verified
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                        : 'border-red-200 bg-red-50 text-red-800'
                    }`}
                  >
                    {snapshot.payments.verification.verified ? (
                      <div className="space-y-1">
                        <p className="font-semibold">
                          Connected to {snapshot.payments.verification.accountName} (
                          {snapshot.payments.verification.livemode ? 'Live payouts' : 'Test mode'})
                        </p>
                        <p>
                          {snapshot.payments.verification.chargesEnabled && snapshot.payments.verification.payoutsEnabled
                            ? 'Card payments and bank payouts are both active.'
                            : 'Almost done — sign into Stripe and finish verifying your identity and bank account so payouts can start.'}
                        </p>
                      </div>
                    ) : (
                      <p>{snapshot.payments.verification.error}</p>
                    )}
                  </div>
                )}

                <form onSubmit={handleSavePayments} className="space-y-4">
                  {checkoutMode === 'stripe' && (
                    <>
                      {/* Calm click-by-click walkthrough */}
                      <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 space-y-2.5 text-xs text-gray-700">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-gray-900">How to find your two Stripe keys (takes ~2 minutes):</p>
                          <div className="flex flex-wrap items-center gap-3">
                            <a
                              href="https://dashboard.stripe.com/register"
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-gray-600 hover:text-gray-900 hover:underline"
                            >
                              New to Stripe? Create account <ExternalLink className="h-3 w-3" />
                            </a>
                            <a
                              href="https://dashboard.stripe.com/apikeys"
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-gray-900 hover:underline"
                            >
                              Open Stripe API keys <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                        <ol className="list-decimal space-y-1.5 pl-4">
                          <li>
                            Open Stripe and make sure the <strong>“Test mode”</strong> switch in the top-right corner is turned <strong>OFF</strong>.
                          </li>
                          <li>
                            Copy the <strong>Publishable key</strong> (starts with <code className="rounded bg-white px-1 py-0.5 border border-gray-200">pk_live_</code>) and paste it in the first box below.
                          </li>
                          <li>
                            Click <strong>Reveal live key</strong> next to <strong>Secret key</strong> (starts with <code className="rounded bg-white px-1 py-0.5 border border-gray-200">sk_live_</code>), paste it in the second box, and click <strong>Save &amp; Connect</strong>. We handle all technical order-sync setup automatically.
                          </li>
                        </ol>
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <label className="block text-sm font-medium text-gray-700">
                          <div className="mb-1 flex items-center justify-between">
                            <span>Publishable key</span>
                            <span className="text-xs font-normal text-gray-500">
                              {stripePk.startsWith('pk_live_')
                                ? 'Live key ✓'
                                : stripePk.startsWith('pk_test_')
                                  ? 'Test key (turn off Test mode)'
                                  : 'Starts with pk_live_'}
                            </span>
                          </div>
                          <input
                            type="text"
                            value={stripePk}
                            onChange={(e) => setStripePk(e.target.value)}
                            placeholder="pk_live_..."
                            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono text-gray-900"
                          />
                        </label>

                        <label className="block text-sm font-medium text-gray-700">
                          <div className="mb-1 flex items-center justify-between">
                            <span>Secret key</span>
                            <span className={`text-xs font-normal ${snapshot.payments.secretKeyConfigured ? 'text-emerald-700' : 'text-gray-500'}`}>
                              {snapshot.payments.secretKeyConfigured
                                ? `Saved (${snapshot.payments.secretKeyMode === 'live' ? 'Live ✓' : 'Test'})`
                                : 'Starts with sk_live_'}
                            </span>
                          </div>
                          <input
                            type="password"
                            value={stripeSk}
                            onChange={(e) => setStripeSk(e.target.value)}
                            placeholder={snapshot.payments.secretKeyConfigured ? 'Saved — leave blank to keep, or paste new sk_live_...' : 'sk_live_...'}
                            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono text-gray-900"
                          />
                        </label>
                      </div>

                      <div>
                        <button
                          type="button"
                          onClick={() => setShowArtistTaxOption((prev) => !prev)}
                          className="text-xs font-medium text-gray-600 hover:text-gray-900 hover:underline"
                        >
                          {showArtistTaxOption ? 'Hide sales tax option' : 'Optional: automatic sales tax calculation'}
                        </button>
                        {showArtistTaxOption && (
                          <label className="mt-2 flex items-center gap-2 text-xs text-gray-700">
                            <input
                              type="checkbox"
                              checked={autoTax}
                              onChange={(e) => setAutoTax(e.target.checked)}
                              className="h-4 w-4 rounded border-gray-300"
                            />
                            <span>Calculate sales tax automatically (only turn on after enabling Stripe Tax inside Stripe)</span>
                          </label>
                        )}
                      </div>
                    </>
                  )}

                  {cardFeedback.payments && (
                    <div
                      role={cardFeedback.payments.type === 'error' ? 'alert' : 'status'}
                      className={`rounded-md border px-3 py-2 text-xs ${
                        cardFeedback.payments.type === 'error'
                          ? 'border-red-200 bg-red-50 text-red-800'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      }`}
                    >
                      {cardFeedback.payments.text}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingPayments}
                      className="rounded-md bg-gray-900 px-4 py-2 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                    >
                      {savingPayments
                        ? 'Saving & checking Stripe...'
                        : checkoutMode === 'stripe'
                          ? 'Save & Connect My Bank Account'
                          : 'Save Manual Payment Mode'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* STEP 3: Email & Orders */}
            {artistStep === 2 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Step 3 of 5</p>
                    <h4 className="mt-0.5 text-lg font-semibold text-gray-900">Where Orders &amp; Messages Go</h4>
                    <p className="mt-1 text-sm text-gray-600">
                      Confirm your email inbox so every art sale, collector message, and reply reaches you directly.
                    </p>
                  </div>
                  <StatusPill tone={snapshot.email.ready ? 'success' : 'warning'}>
                    {snapshot.email.ready
                      ? 'Email ready'
                      : snapshot.email.contactEmail && !snapshot.email.newsletterFooterAddress
                        ? 'Needs mailing address'
                        : 'Needs attention'}
                  </StatusPill>
                </div>

                {/* Plain-English behind-the-scenes sending status (no DNS/SMTP jargon!) */}
                <div
                  className={`rounded-lg border px-4 py-3 text-xs ${
                    snapshot.email.smtpHost && snapshot.email.smtpPasswordConfigured && !snapshot.email.isSandboxSender
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                      : 'border-gray-200 bg-gray-50 text-gray-700'
                  }`}
                >
                  {snapshot.email.smtpHost && snapshot.email.smtpPasswordConfigured && !snapshot.email.isSandboxSender
                    ? 'Behind-the-scenes email sending is verified and active. Just confirm your inbox and mailing address below.'
                    : 'Your developer is finishing behind-the-scenes email sending setup. You can still save your inbox and mailing address below right now.'}
                </div>

                {snapshot.email.contactMatchesDeveloper && (
                  <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>Messages are still pointed at your developer’s email. Enter your own studio email below and click Save.</span>
                  </div>
                )}

                <form onSubmit={(e) => handleSaveEmail(e, 'artist')} className="space-y-4">
                  {!useSeparateEmails ? (
                    <label className="block text-sm font-medium text-gray-700">
                      <span className="mb-1 block">Your studio email address</span>
                      <input
                        type="email"
                        value={primaryStudioEmail}
                        onChange={(e) => setPrimaryStudioEmail(e.target.value)}
                        placeholder="you@yourdomain.com"
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
                      />
                      <span className="mt-1 block text-xs font-normal text-gray-500">
                        Receives order notifications, contact form messages, and collector replies.
                      </span>
                    </label>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <label className="block text-sm font-medium text-gray-700">
                        <span className="mb-1 block text-xs">Contact form messages</span>
                        <input
                          type="email"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="hello@yourdomain.com"
                          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
                        />
                      </label>
                      <label className="block text-sm font-medium text-gray-700">
                        <span className="mb-1 block text-xs">Order notifications</span>
                        <input
                          type="email"
                          value={artistEmail}
                          onChange={(e) => setArtistEmail(e.target.value)}
                          placeholder="orders@yourdomain.com"
                          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
                        />
                      </label>
                      <label className="block text-sm font-medium text-gray-700">
                        <span className="mb-1 block text-xs">Customer replies</span>
                        <input
                          type="email"
                          value={supportEmail}
                          onChange={(e) => setSupportEmail(e.target.value)}
                          placeholder="support@yourdomain.com"
                          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
                        />
                      </label>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (!useSeparateEmails) {
                        setContactEmail(contactEmail || primaryStudioEmail);
                        setArtistEmail(artistEmail || primaryStudioEmail);
                        setSupportEmail(supportEmail || primaryStudioEmail);
                      } else {
                        setPrimaryStudioEmail(artistEmail || contactEmail || primaryStudioEmail);
                      }
                      setUseSeparateEmails((prev) => !prev);
                    }}
                    className="text-xs font-medium text-gray-600 hover:text-gray-900 hover:underline"
                  >
                    {useSeparateEmails
                      ? 'Use one email for everything (simpler)'
                      : 'Use separate emails for contact, orders, or replies'}
                  </button>

                  <label className="block text-sm font-medium text-gray-700">
                    <span className="mb-1 block">Mailing address for newsletter footer</span>
                    <input
                      type="text"
                      value={newsletterAddress}
                      onChange={(e) => setNewsletterAddress(e.target.value)}
                      placeholder="Studio Name, PO Box 123, City, ST 12345"
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                    <span className="mt-1 block text-xs font-normal text-gray-500">
                      Required by anti-spam law at the bottom of newsletters. A PO Box or studio address works great (you don’t need to use your home address).
                    </span>
                  </label>

                  {cardFeedback.email && (
                    <div
                      role={cardFeedback.email.type === 'error' ? 'alert' : 'status'}
                      className={`rounded-md border px-3 py-2 text-xs ${
                        cardFeedback.email.type === 'error'
                          ? 'border-red-200 bg-red-50 text-red-800'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      }`}
                    >
                      {cardFeedback.email.text}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleSendTestEmail}
                      disabled={sendingTestEmail || savingEmail}
                      className="rounded-md border border-gray-300 bg-white px-3.5 py-2 text-xs font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
                    >
                      {sendingTestEmail ? 'Sending...' : 'Send me a test email'}
                    </button>
                    <button
                      type="submit"
                      disabled={savingEmail || sendingTestEmail}
                      className="rounded-md bg-gray-900 px-4 py-2 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                    >
                      {savingEmail ? 'Saving...' : 'Save email settings'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* STEP 4: Monthly Website Bills */}
            {artistStep === 3 && (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Step 4 of 5</p>
                    <h4 className="mt-0.5 text-lg font-semibold text-gray-900">Move Website Bills to Your Name</h4>
                    <p className="mt-1 text-sm text-gray-600">
                      Your website relies on 5 behind-the-scenes services (usually ~$15–$35/month total). Your developer does the technical moving — you just create an account, add a card, and click Accept on each transfer email.
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusPill
                      tone={
                        snapshot.progress.requiredExternalTransferredCount === snapshot.progress.requiredExternalTotalCount
                          ? 'success'
                          : 'warning'
                      }
                    >
                      {snapshot.progress.requiredExternalTransferredCount}/{snapshot.progress.requiredExternalTotalCount} confirmed yours
                    </StatusPill>
                  </div>
                </div>

                <div className="divide-y divide-gray-200 rounded-lg border border-gray-200">
                  {requiredExternalServices.map((meta) => {
                    const record = snapshot.state.services[meta.id];
                    const currentStage: HandoffStage = record?.status || 'developer';
                    const resource = serviceResourceInfo[meta.id];
                    const isExpanded = expandedService === meta.id;
                    const isSavingThis = savingServiceId === meta.id;
                    const ownerEmailDraft = serviceOwners[meta.id] || '';

                    return (
                      <div key={meta.id} className="p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setExpandedService(isExpanded ? null : meta.id)}
                            className="flex flex-1 items-start gap-3 text-left"
                          >
                            <div
                              className={`mt-0.5 rounded-md p-2 ${
                                currentStage === 'transferred'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : currentStage === 'in_progress'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              {currentStage === 'transferred' ? (
                                <CheckCircle2 className="h-4 w-4" />
                              ) : (
                                <resource.icon className="h-4 w-4" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-gray-900">{meta.artistTitle}</span>
                                <span className="text-xs text-gray-500">· {resource.label}</span>
                                <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-600">
                                  {meta.estimatedCost}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-gray-600">{meta.artistWhatItDoes}</p>
                              {currentStage === 'transferred' && record?.ownerLabel && (
                                <p className="mt-1 text-[11px] text-emerald-700">
                                  Confirmed billed to <strong>{record.ownerLabel}</strong>
                                  {record.updatedAt ? ` on ${formatShortDate(record.updatedAt)}` : ''}
                                </p>
                              )}
                              {currentStage === 'in_progress' && (
                                <p className="mt-1 text-xs font-medium text-amber-800">
                                  Action needed: Your developer sent a transfer invite — check your email and click Accept.
                                </p>
                              )}
                            </div>
                          </button>

                          <div className="flex items-center gap-2">
                            <StatusPill
                              tone={
                                currentStage === 'transferred'
                                  ? 'success'
                                  : currentStage === 'in_progress'
                                    ? 'warning'
                                    : 'neutral'
                              }
                            >
                              {currentStage === 'transferred'
                                ? 'Confirmed yours'
                                : currentStage === 'in_progress'
                                  ? 'Check your email'
                                  : 'With developer'}
                            </StatusPill>
                            <button
                              type="button"
                              onClick={() => setExpandedService(isExpanded ? null : meta.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                            >
                              {isExpanded ? 'Close' : 'Steps'}
                              {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-4 space-y-3 rounded-md border border-gray-200 bg-gray-50/70 p-4 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="font-semibold text-gray-900">What you need to do:</p>
                              <a
                                href={resource.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1 font-medium text-gray-800 hover:bg-gray-50"
                              >
                                Open {resource.label} <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>

                            <ol className="list-decimal space-y-1.5 pl-4 text-gray-700">
                              {meta.artistSteps.map((step) => (
                                <li key={step}>{step}</li>
                              ))}
                            </ol>

                            {meta.id === 'domain_dns' && (
                              <p className="rounded bg-amber-50 px-2.5 py-2 text-amber-900 border border-amber-200">
                                Tip: Move your domain name <strong>last</strong>, after your developer moves hosting and email, so your site never goes offline.
                              </p>
                            )}

                            {/* Real confirmation requiring billing email (not a blind 1-click toggle) */}
                            <div className="border-t border-gray-200 pt-3">
                              <label className="block font-medium text-gray-800">
                                <span className="mb-1 block">Once you’ve accepted the invite &amp; added your card, confirm the email on that account:</span>
                                <div className="flex flex-col gap-2 sm:flex-row">
                                  <input
                                    type="email"
                                    value={ownerEmailDraft}
                                    onChange={(e) =>
                                      setServiceOwners((prev) => ({ ...prev, [meta.id]: e.target.value }))
                                    }
                                    placeholder="your-billing-email@example.com"
                                    className="flex-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-900"
                                  />
                                  <button
                                    type="button"
                                    disabled={isSavingThis || !isValidEmailAddress(ownerEmailDraft)}
                                    onClick={() =>
                                      handleUpdateService(meta.id, 'transferred', {
                                        ownerOverride: ownerEmailDraft.trim().toLowerCase(),
                                      })
                                    }
                                    className="rounded-md bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                                  >
                                    {isSavingThis
                                      ? 'Saving...'
                                      : currentStage === 'transferred'
                                        ? 'Update billing email'
                                        : 'Confirm I’m now billed for this'}
                                  </button>
                                </div>
                              </label>
                              {currentStage === 'transferred' && (
                                <button
                                  type="button"
                                  disabled={isSavingThis}
                                  onClick={() => handleUpdateService(meta.id, 'developer', { ownerOverride: '' })}
                                  className="mt-2 text-[11px] font-medium text-gray-500 hover:text-gray-800 hover:underline disabled:opacity-50"
                                >
                                  Undo — still billed to developer
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Quiet optional section for GitHub so novices aren't intimidated */}
                {optionalExternalServices.map((meta) => (
                  <div key={meta.id} className="rounded-lg border border-dashed border-gray-300 bg-gray-50/50 px-4 py-3 text-xs text-gray-600">
                    <span className="font-semibold text-gray-800">{meta.artistTitle}:</span>{' '}
                    {meta.artistWhatItDoes}
                  </div>
                ))}
              </div>
            )}

            {/* STEP 5: Final Go-Live Check */}
            {artistStep === 4 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Step 5 of 5</p>
                    <h4 className="mt-0.5 text-lg font-semibold text-gray-900">Final Go-Live Verification</h4>
                    <p className="mt-1 text-sm text-gray-600">
                      Run this quick check before your developer cancels their old billing cards so you know 100% of your site is working smoothly.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunLiveChecks}
                    disabled={runningLiveChecks}
                    className="inline-flex items-center gap-1.5 rounded-md bg-gray-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${runningLiveChecks ? 'animate-spin' : ''}`} />
                    {runningLiveChecks ? 'Running checks...' : 'Run automatic check'}
                  </button>
                </div>

                {/* Live Server-Verified Health Grid */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Verified automatically by your site</p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {[
                      {
                        label: 'Website & artwork database',
                        ok: snapshot.infrastructure.database.healthy,
                        detail: snapshot.infrastructure.database.healthy
                          ? `${snapshot.catalog.totalProducts} products online`
                          : 'Database connection needs attention',
                      },
                      {
                        label: 'Artwork photos & media storage',
                        ok: snapshot.infrastructure.mediaStorage.healthy,
                        detail: snapshot.infrastructure.mediaStorage.healthNote || 'Ready',
                      },
                      {
                        label: 'Bank & payouts',
                        ok: snapshot.payments.liveReady,
                        detail: snapshot.payments.liveReady
                          ? snapshot.payments.checkoutMode === 'manual'
                            ? 'Manual invoicing active'
                            : 'Live Stripe connected'
                          : 'Finish Step 2 to connect live payouts',
                      },
                      {
                        label: 'Your Studio login',
                        ok: snapshot.access.artistAccountReady,
                        detail: snapshot.access.artistAccountReady
                          ? 'Owner account active'
                          : 'Finish Step 1 to activate your login',
                      },
                    ].map((check) => (
                      <div
                        key={check.label}
                        className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-xs ${
                          check.ok
                            ? 'border-emerald-200 bg-emerald-50/50 text-emerald-950'
                            : 'border-amber-200 bg-amber-50/60 text-amber-950'
                        }`}
                      >
                        {check.ok ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        )}
                        <div>
                          <p className="font-semibold">{check.label}</p>
                          <p className="mt-0.5 opacity-85">{check.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Persisted Human Verification Checklist */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Quick real-world confirmations ({checklistDoneCount}/{visibleChecklistItems.length})
                    </p>
                    <button
                      type="button"
                      onClick={handleSendTestEmail}
                      disabled={sendingTestEmail}
                      className="text-xs font-medium text-gray-700 hover:text-gray-900 hover:underline disabled:opacity-50"
                    >
                      {sendingTestEmail ? 'Sending test email...' : 'Send test email now'}
                    </button>
                  </div>
                  <div className="divide-y divide-gray-100 rounded-lg border border-gray-200">
                    {visibleChecklistItems.map((item) => {
                      const rec = checklistState[item.id];
                      const checked = Boolean(rec?.completed);
                      return (
                        <label
                          key={item.id}
                          className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-gray-50/70"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={savingChecklistId === item.id}
                            onChange={(e) => handleToggleChecklist(item.id, e.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-gray-900"
                          />
                          <div className="min-w-0 flex-1 text-xs">
                            <p className={`font-medium ${checked ? 'text-gray-500 line-through' : 'text-gray-900'}`}>
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-gray-600">{item.artistHelp}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Store Policies review */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md bg-gray-50 px-3.5 py-2.5 text-xs text-gray-600">
                  <span className="font-medium text-gray-800">Review your public policies:</span>
                  <Link href="/privacy" target="_blank" className="hover:text-gray-900 hover:underline">
                    Privacy ↗
                  </Link>
                  <Link href="/terms" target="_blank" className="hover:text-gray-900 hover:underline">
                    Terms ↗
                  </Link>
                  <Link href="/shipping-returns" target="_blank" className="hover:text-gray-900 hover:underline">
                    Shipping &amp; Returns ↗
                  </Link>
                </div>

                {artistStepDone[4] && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                    <p className="font-semibold">Congratulations — your studio website is fully in your hands!</p>
                    <p className="mt-1 text-xs text-emerald-900">
                      Payments, emails, monthly billing accounts, and live health checks are all verified.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Step Navigation Footer */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
              <button
                type="button"
                disabled={artistStep === 0}
                onClick={() => setArtistStep((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Previous step
              </button>

              {artistStep < ARTIST_STEPS.length - 1 && (
                <button
                  type="button"
                  onClick={() => setArtistStep((prev) => Math.min(ARTIST_STEPS.length - 1, prev + 1))}
                  className="inline-flex items-center gap-1.5 rounded-md bg-gray-900 px-4 py-2 text-xs font-medium text-white hover:bg-gray-800"
                >
                  Continue to {ARTIST_STEPS[artistStep + 1].shortLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </section>

          {/* Quiet "Need help?" safety net bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50/70 px-4 py-3 text-xs text-gray-600">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 shrink-0 text-gray-500" />
              <span>Unsure about a step? Share your live status with your developer — no passwords or keys are ever included.</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {snapshot.access.developerEmail && (
                <a
                  href={`mailto:${snapshot.access.developerEmail}?subject=${encodeURIComponent(`${snapshot.siteName} Handoff Question`)}`}
                  className="rounded-md border border-gray-300 bg-white px-3 py-1.5 font-medium text-gray-800 hover:bg-gray-50"
                >
                  Email developer
                </a>
              )}
              <button
                type="button"
                onClick={handleCopyPacket}
                className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 font-medium text-gray-800 hover:bg-gray-50"
              >
                {copiedPacket ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedPacket ? 'Copied status' : 'Copy status for developer'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ================================================================= */
        /* DEVELOPER CHECKLIST MODE — Full Technical Cutover Console         */
        /* ================================================================= */
        <div className="space-y-6">
          {/* Quick Invite Studio Owner Bar */}
          <section className="rounded-lg border border-gray-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-gray-900">Invite Studio Owner</h4>
                <p className="mt-0.5 text-xs text-gray-600">
                  Adds the artist to <code className="font-mono">ADMIN_EMAILS</code> and creates a prefilled link that drops them straight into the plain-English Artist Guide.
                </p>
              </div>
              {snapshot.state.invitedAt && (
                <StatusPill tone="success">
                  Invited {formatShortDate(snapshot.state.invitedAt)}
                </StatusPill>
              )}
            </div>

            <form onSubmit={handleInviteOwner} className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-end">
              <label className="block flex-1 text-xs font-medium text-gray-700">
                <span className="mb-1 block">Artist name</span>
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Michal Elena"
                  className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-900"
                />
              </label>
              <label className="block flex-1 text-xs font-medium text-gray-700">
                <span className="mb-1 block">Artist email</span>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="artist@example.com"
                  className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-900"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={invitingOwner}
                  className="inline-flex items-center gap-1.5 rounded-md bg-gray-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {invitingOwner ? 'Inviting...' : 'Add & send invite'}
                </button>
                {computedInviteUrl && (
                  <button
                    type="button"
                    onClick={() => handleCopyInviteLink()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-800 hover:bg-gray-50"
                  >
                    {copiedInvite ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedInvite ? 'Copied link' : 'Copy personal link'}
                  </button>
                )}
              </div>
            </form>

            {cardFeedback.invite && (
              <div
                role={cardFeedback.invite.type === 'error' ? 'alert' : 'status'}
                className={`mt-3 rounded-md border px-3 py-2 text-xs ${
                  cardFeedback.invite.type === 'error'
                    ? 'border-red-200 bg-red-50 text-red-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                }`}
              >
                {cardFeedback.invite.text}
              </div>
            )}
          </section>

          {/* Section 1: In-Studio Configuration */}
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
                1. Complete directly in Studio
              </h4>
              <p className="mt-0.5 text-sm text-gray-600">
                Changes saved here apply immediately to the live storefront and stay synced with Settings.
              </p>
            </div>

            {/* 1A. Live Payments (Stripe) */}
            <section className="rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-md bg-gray-100 p-2 text-gray-700">
                    <CreditCard className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h5 className="text-base font-semibold text-gray-900">Live Payments &amp; Payouts</h5>
                      <StatusPill tone={paymentsBadge.tone}>{paymentsBadge.label}</StatusPill>
                      {snapshot.payments.checkoutMode === 'stripe' && (
                        <StatusPill
                          tone={
                            snapshot.payments.verification
                              ? snapshot.payments.verification.webhookStatus === 'active' ? 'success' : 'warning'
                              : snapshot.payments.webhookSecretConfigured ? 'success' : 'warning'
                          }
                        >
                          {snapshot.payments.verification
                            ? snapshot.payments.verification.webhookStatus === 'active' ? 'Webhook synced' : 'Webhook not synced'
                            : snapshot.payments.webhookSecretConfigured ? 'Webhook secret saved' : 'Webhook not configured'}
                        </StatusPill>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-gray-600">
                      Connect the studio owner’s own Stripe account. Saving live keys automatically registers the order-fulfillment webhook.
                    </p>
                  </div>
                </div>
                <a
                  href="https://dashboard.stripe.com/apikeys"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-gray-700 hover:text-gray-900 hover:underline"
                >
                  Stripe API keys <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              {snapshot.payments.verification && (
                <div
                  className={`mt-4 rounded-md border px-3.5 py-2.5 text-xs ${
                    snapshot.payments.verification.verified
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  {snapshot.payments.verification.verified ? (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="font-semibold">
                        Connected to {snapshot.payments.verification.accountName} ({snapshot.payments.verification.livemode ? 'Live' : 'Test'})
                      </span>
                      <span>Charges: {snapshot.payments.verification.chargesEnabled ? 'Enabled' : 'Pending Stripe verification'}</span>
                      <span>Payouts: {snapshot.payments.verification.payoutsEnabled ? 'Enabled' : 'Pending bank setup'}</span>
                      <span>
                        Webhook:{' '}
                        {snapshot.payments.verification.webhookStatus === 'active'
                          ? 'Active'
                          : snapshot.payments.verification.webhookStatus === 'skipped_non_https'
                            ? 'Skipped on local HTTP'
                            : 'Needs sync'}
                      </span>
                    </div>
                  ) : (
                    <span>{snapshot.payments.verification.error}</span>
                  )}
                </div>
              )}

              <form onSubmit={handleSavePayments} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="block text-sm font-medium text-gray-700">
                    <span className="mb-1 block">Checkout mode</span>
                    <select
                      value={checkoutMode}
                      onChange={(e) => setCheckoutMode(e.target.value as 'stripe' | 'manual')}
                      className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                    >
                      <option value="stripe">Stripe Checkout (cards, Apple Pay, Google Pay)</option>
                      <option value="manual">Manual purchase requests (invoice / Venmo / Zelle)</option>
                    </select>
                  </label>

                  {checkoutMode === 'stripe' && (
                    <label className="block text-sm font-medium text-gray-700">
                      <span className="mb-1 block">Automatic Stripe Tax</span>
                      <select
                        value={autoTax ? 'true' : 'false'}
                        onChange={(e) => setAutoTax(e.target.value === 'true')}
                        className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                      >
                        <option value="false">No — keep tax off until Stripe Tax is enabled</option>
                        <option value="true">Yes — calculate sales tax automatically in Stripe</option>
                      </select>
                    </label>
                  )}

                  {checkoutMode === 'stripe' && (
                    <>
                      <label className="block text-sm font-medium text-gray-700">
                        <div className="mb-1 flex items-center justify-between">
                          <span>Stripe publishable key</span>
                          <span className="text-xs font-normal text-gray-500">
                            {stripePk.startsWith('pk_live_')
                              ? 'Live key'
                              : stripePk.startsWith('pk_test_')
                                ? 'Test key'
                                : 'Starts with pk_live_'}
                          </span>
                        </div>
                        <input
                          type="text"
                          value={stripePk}
                          onChange={(e) => setStripePk(e.target.value)}
                          placeholder="pk_live_..."
                          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono text-gray-900"
                        />
                      </label>

                      <label className="block text-sm font-medium text-gray-700">
                        <div className="mb-1 flex items-center justify-between">
                          <span>Stripe secret key</span>
                          <span className={`text-xs font-normal ${snapshot.payments.secretKeyConfigured ? 'text-emerald-700' : 'text-gray-500'}`}>
                            {snapshot.payments.secretKeyConfigured
                              ? `Saved (${snapshot.payments.secretKeyMode === 'live' ? 'Live' : snapshot.payments.secretKeyMode === 'test' ? 'Test' : 'Configured'})`
                              : 'Not set'}
                          </span>
                        </div>
                        <input
                          type="password"
                          value={stripeSk}
                          onChange={(e) => setStripeSk(e.target.value)}
                          placeholder={snapshot.payments.secretKeyConfigured ? 'Leave blank to keep saved key, or paste sk_live_...' : 'sk_live_...'}
                          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono text-gray-900"
                        />
                      </label>
                    </>
                  )}
                </div>

                {cardFeedback.payments && (
                  <div
                    role={cardFeedback.payments.type === 'error' ? 'alert' : 'status'}
                    className={`rounded-md border px-3 py-2 text-xs ${
                      cardFeedback.payments.type === 'error'
                        ? 'border-red-200 bg-red-50 text-red-800'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    }`}
                  >
                    {cardFeedback.payments.text}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3">
                  <p className="text-xs text-gray-500">
                    Webhook URL:{' '}
                    <code className="rounded bg-gray-100 px-1.5 py-0.5 text-gray-700">
                      {snapshot.infrastructure.siteUrl
                        ? `${snapshot.infrastructure.siteUrl}/api/webhooks/stripe`
                        : '/api/webhooks/stripe'}
                    </code>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {checkoutMode === 'stripe' && snapshot.payments.secretKeyConfigured && (
                      <button
                        type="button"
                        onClick={() => handleVerifyWebhook(false)}
                        disabled={syncingWebhook || savingPayments}
                        className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
                      >
                        {syncingWebhook ? 'Syncing...' : 'Verify & sync webhook'}
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={savingPayments || syncingWebhook}
                      className="rounded-md bg-gray-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                    >
                      {savingPayments
                        ? 'Saving & connecting...'
                        : checkoutMode === 'stripe'
                          ? 'Save & connect webhook'
                          : 'Save checkout mode'}
                    </button>
                  </div>
                </div>
              </form>
            </section>

            {/* 1B. Email, DNS & SMTP */}
            <section className="rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-md bg-gray-100 p-2 text-gray-700">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h5 className="text-base font-semibold text-gray-900">Email, Replies &amp; Newsletter</h5>
                      <StatusPill tone={snapshot.email.ready ? 'success' : 'warning'}>
                        {snapshot.email.ready ? 'Ready' : 'Needs attention'}
                      </StatusPill>
                      {snapshot.email.isSandboxSender && (
                        <StatusPill tone="danger">Sandbox sender (resend.dev)</StatusPill>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-gray-600">
                      Verify live domain DNS records, reply routing, sender identity, and postal compliance.
                    </p>
                  </div>
                </div>
              </div>

              {/* Live DNS bar */}
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-md border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs">
                <span className="font-medium text-gray-700">
                  Domain DNS{snapshot.email.dns.domain ? ` (${snapshot.email.dns.domain})` : ''}:
                </span>
                {snapshot.email.dns.checked ? (
                  <>
                    <StatusPill tone={snapshot.email.dns.hasMx ? 'success' : 'warning'}>
                      MX {snapshot.email.dns.hasMx ? 'OK' : 'Missing'}
                    </StatusPill>
                    <StatusPill tone={snapshot.email.dns.hasSpf ? 'success' : 'warning'}>
                      SPF {snapshot.email.dns.hasSpf ? 'OK' : 'Missing'}
                    </StatusPill>
                    <StatusPill tone={snapshot.email.dns.hasDmarc ? 'success' : 'warning'}>
                      DMARC {snapshot.email.dns.hasDmarc ? `p=${snapshot.email.dns.dmarcPolicy}` : 'Missing'}
                    </StatusPill>
                    {snapshot.email.dns.nameserverProvider && (
                      <span className="text-gray-500">· DNS host: {snapshot.email.dns.nameserverProvider}</span>
                    )}
                  </>
                ) : (
                  <span className="text-gray-500">{snapshot.email.dns.error || 'Not checked yet'}</span>
                )}
              </div>

              {(snapshot.email.contactMatchesDeveloper || !snapshot.email.newsletterFooterAddress) && (
                <div className="mt-3 space-y-2">
                  {snapshot.email.contactMatchesDeveloper && (
                    <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>Contact or Artist email still matches the developer address. Update it to the studio owner’s inbox.</span>
                    </div>
                  )}
                  {!snapshot.email.newsletterFooterAddress && (
                    <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>Add a newsletter mailing address (studio address or PO Box) before sending marketing emails (CAN-SPAM / GDPR).</span>
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={(e) => handleSaveEmail(e, 'developer')} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="block text-sm font-medium text-gray-700">
                    <span className="mb-1 block">Contact email</span>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="artist@example.com"
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                  </label>
                  <label className="block text-sm font-medium text-gray-700">
                    <span className="mb-1 block">Artist inbox (order &amp; message notifications)</span>
                    <input
                      type="email"
                      value={artistEmail}
                      onChange={(e) => setArtistEmail(e.target.value)}
                      placeholder="artist@example.com"
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                  </label>
                  <label className="block text-sm font-medium text-gray-700">
                    <span className="mb-1 block">Support email</span>
                    <input
                      type="email"
                      value={supportEmail}
                      onChange={(e) => setSupportEmail(e.target.value)}
                      placeholder="artist@example.com"
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                  </label>
                  <label className="block text-sm font-medium text-gray-700">
                    <span className="mb-1 block">From address (SMTP_FROM)</span>
                    <input
                      type="text"
                      value={smtpFrom}
                      onChange={(e) => setSmtpFrom(e.target.value)}
                      placeholder="Studio Name <hello@yourdomain.com>"
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                  </label>
                  <label className="block text-sm font-medium text-gray-700 md:col-span-2">
                    <span className="mb-1 block">Newsletter postal address (footer)</span>
                    <input
                      type="text"
                      value={newsletterAddress}
                      onChange={(e) => setNewsletterAddress(e.target.value)}
                      placeholder="Studio Name, PO Box 123, City, ST 12345"
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                  </label>
                </div>

                {/* SMTP credential swap drawer */}
                <div className="rounded-md border border-gray-200 bg-gray-50/70">
                  <button
                    type="button"
                    onClick={() => setShowSmtpDrawer((prev) => !prev)}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-gray-700 hover:text-gray-900"
                  >
                    <span>
                      Switch email provider / SMTP API key ({snapshot.infrastructure.emailProvider.provider}
                      {snapshot.email.smtpPasswordConfigured ? ' · Password saved' : ' · Password not set'})
                    </span>
                    {showSmtpDrawer ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  {showSmtpDrawer && (
                    <div className="grid grid-cols-1 gap-3 border-t border-gray-200 p-3.5 md:grid-cols-2">
                      <label className="block text-xs font-medium text-gray-700">
                        <span className="mb-1 block">SMTP host</span>
                        <input
                          type="text"
                          value={smtpHost}
                          onChange={(e) => setSmtpHost(e.target.value)}
                          placeholder="smtp.resend.com"
                          className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-900"
                        />
                      </label>
                      <label className="block text-xs font-medium text-gray-700">
                        <span className="mb-1 block">SMTP port</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={smtpPort}
                          onChange={(e) => setSmtpPort(e.target.value.replace(/\D/g, '').slice(0, 5))}
                          placeholder="587"
                          className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-900"
                        />
                      </label>
                      <label className="block text-xs font-medium text-gray-700">
                        <span className="mb-1 block">SMTP username</span>
                        <input
                          type="text"
                          value={smtpUser}
                          onChange={(e) => setSmtpUser(e.target.value)}
                          placeholder="resend"
                          className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-900"
                        />
                      </label>
                      <label className="block text-xs font-medium text-gray-700">
                        <span className="mb-1 block">New SMTP password / API key</span>
                        <input
                          type="password"
                          value={smtpPassword}
                          onChange={(e) => setSmtpPassword(e.target.value)}
                          placeholder="Leave blank to keep existing key"
                          className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm font-mono text-gray-900"
                        />
                      </label>
                    </div>
                  )}
                </div>

                {cardFeedback.email && (
                  <div
                    role={cardFeedback.email.type === 'error' ? 'alert' : 'status'}
                    className={`rounded-md border px-3 py-2 text-xs ${
                      cardFeedback.email.type === 'error'
                        ? 'border-red-200 bg-red-50 text-red-800'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    }`}
                  >
                    {cardFeedback.email.text}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
                  <button
                    type="button"
                    onClick={handleSendTestEmail}
                    disabled={sendingTestEmail || savingEmail}
                    className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
                  >
                    {sendingTestEmail ? 'Sending...' : 'Send test email'}
                  </button>
                  <button
                    type="submit"
                    disabled={savingEmail || sendingTestEmail}
                    className="rounded-md bg-gray-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                  >
                    {savingEmail ? 'Saving...' : 'Save email settings'}
                  </button>
                </div>
              </form>
            </section>

            {/* 1C. Studio Access & Admin Accounts */}
            <section className="rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-md bg-gray-100 p-2 text-gray-700">
                    <UserCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h5 className="text-base font-semibold text-gray-900">Studio Access &amp; Admin Accounts</h5>
                      <StatusPill tone={snapshot.access.artistAccountReady ? 'success' : 'warning'}>
                        {snapshot.access.artistAccountReady ? 'Owner account active' : 'Owner sign-up needed'}
                      </StatusPill>
                    </div>
                    <p className="mt-1 text-sm text-gray-600">
                      Confirm the studio owner has an active Studio account before revoking developer access.
                    </p>
                  </div>
                </div>
              </div>

              {snapshot.access.entries.length > 0 && (
                <ul className="mt-4 divide-y divide-gray-100 rounded-md border border-gray-200">
                  {snapshot.access.entries.map((entry) => (
                    <li key={entry.email} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-gray-900">{entry.email}</span>
                        {entry.isCurrentUser && <StatusPill tone="neutral">You</StatusPill>}
                        {entry.isDeveloperEmail && <StatusPill tone="neutral">Developer</StatusPill>}
                        {snapshot.state.targetOwnerEmail === entry.email && (
                          <StatusPill tone="success">Target Owner</StatusPill>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill tone={entry.hasUserAccount ? 'success' : 'warning'}>
                          {entry.hasUserAccount ? 'Has Studio account' : 'Not signed up yet'}
                        </StatusPill>
                        {entry.inEnvFallback && !entry.inSavedSetting && (
                          <StatusPill tone="warning">Server env fallback</StatusPill>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {snapshot.access.hasEnvOnlyAdmins && (
                <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    One or more emails are still granted access via the hosting environment variable{' '}
                    <code className="font-mono">ADMIN_EMAILS</code>. Clear or update that hosting secret when revoking developer access.
                  </span>
                </div>
              )}

              <form onSubmit={handleSaveAccess} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="block text-sm font-medium text-gray-700">
                    <span className="mb-1 block">Studio admin emails (comma-separated)</span>
                    <input
                      type="text"
                      value={adminEmailsInput}
                      onChange={(e) => setAdminEmailsInput(e.target.value)}
                      placeholder="artist@example.com"
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                  </label>
                  <label className="block text-sm font-medium text-gray-700">
                    <span className="mb-1 block">Developer email (site bug reports)</span>
                    <input
                      type="email"
                      value={developerEmailInput}
                      onChange={(e) => setDeveloperEmailInput(e.target.value)}
                      placeholder="Optional — receives Studio problem reports"
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                  </label>
                </div>

                {cardFeedback.access && (
                  <div
                    role={cardFeedback.access.type === 'error' ? 'alert' : 'status'}
                    className={`rounded-md border px-3 py-2 text-xs ${
                      cardFeedback.access.type === 'error'
                        ? 'border-red-200 bg-red-50 text-red-800'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    }`}
                  >
                    {cardFeedback.access.text}
                  </div>
                )}

                <div className="flex justify-end border-t border-gray-100 pt-3">
                  <button
                    type="submit"
                    disabled={savingAccess}
                    className="rounded-md bg-gray-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                  >
                    {savingAccess ? 'Saving...' : 'Save Studio access'}
                  </button>
                </div>
              </form>
            </section>

            {/* 1D. Analytics & Policies */}
            <section className="rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <form onSubmit={handleSaveAnalytics} className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-end">
                  <label className="block flex-1 text-sm font-medium text-gray-700">
                    <span className="mb-1 block">Google Analytics 4 ID (optional)</span>
                    <input
                      type="text"
                      value={ga4Input}
                      onChange={(e) => setGa4Input(e.target.value)}
                      placeholder="G-XXXXXXXXXX"
                      className="w-full max-w-xs rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-900"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={savingAnalytics}
                    className="self-start rounded-md border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50 sm:self-end"
                  >
                    {savingAnalytics ? 'Saving...' : 'Save GA4'}
                  </button>
                  {cardFeedback.analytics && (
                    <span
                      role={cardFeedback.analytics.type === 'error' ? 'alert' : 'status'}
                      className={`text-xs font-medium sm:pb-1.5 ${
                        cardFeedback.analytics.type === 'error' ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {cardFeedback.analytics.text}
                    </span>
                  )}
                </form>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                  <span className="font-medium text-gray-800">Policies:</span>
                  <Link href="/privacy" target="_blank" className="hover:text-gray-900 hover:underline">
                    Privacy ↗
                  </Link>
                  <Link href="/terms" target="_blank" className="hover:text-gray-900 hover:underline">
                    Terms ↗
                  </Link>
                  <Link href="/shipping-returns" target="_blank" className="hover:text-gray-900 hover:underline">
                    Shipping &amp; Returns ↗
                  </Link>
                  {onJumpToSettingsTab && (
                    <button
                      type="button"
                      onClick={() => onJumpToSettingsTab('commerce')}
                      className="font-medium text-gray-800 hover:underline"
                    >
                      Edit shipping settings →
                    </button>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Section 2: External Billed Accounts (Developer Technical Board) */}
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
                2. Billed account transfers (outside Studio)
              </h4>
              <p className="mt-0.5 text-sm text-gray-600">
                Mark a service <strong>Waiting on artist</strong> after sending the transfer invite — the Artist Guide will immediately prompt them to check their email and confirm.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {EXTERNAL_SERVICE_META.map((meta) => {
                const record = snapshot.state.services[meta.id];
                const currentStage: HandoffStage = record?.status || 'developer';
                const resource = serviceResourceInfo[meta.id];
                const Icon = resource.icon;
                const isExpanded = expandedService === meta.id;
                const isSavingThis = savingServiceId === meta.id;

                return (
                  <section
                    key={meta.id}
                    className={`flex flex-col justify-between rounded-lg border bg-white p-5 transition-colors ${
                      currentStage === 'transferred' ? 'border-emerald-200/90' : 'border-gray-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <div
                            className={`mt-0.5 rounded-md p-2 ${
                              currentStage === 'transferred'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {currentStage === 'transferred' ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              <Icon className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <h5 className="text-sm font-semibold text-gray-900">{meta.title}</h5>
                            <p className="mt-0.5 text-xs text-gray-600">
                              <span className="font-medium text-gray-800">{resource.label}</span>
                              {' · '}
                              <span className="break-all">{resource.detail}</span>
                            </p>
                          </div>
                        </div>
                        <a
                          href={resource.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900 hover:underline"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>

                      <p className="mt-2 text-xs text-gray-500">
                        {meta.billingImpact} ({meta.estimatedCost})
                      </p>

                      {meta.criticalWarning && (
                        <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50/80 px-2.5 py-2 text-xs text-amber-900">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{meta.criticalWarning}</span>
                        </div>
                      )}

                      <div className="mt-3 text-xs text-gray-700">
                        <p className="font-semibold text-gray-900">Developer steps</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4">
                          {meta.developerSteps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2.5 border-t border-gray-100 pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div
                          className="inline-flex rounded-md border border-gray-200 bg-gray-50 p-0.5 text-xs"
                          role="group"
                          aria-label={`${meta.title} transfer status`}
                        >
                          {STAGE_OPTIONS.map((opt) => {
                            const selected = currentStage === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={isSavingThis}
                                onClick={() => handleUpdateService(meta.id, opt.value)}
                                className={`rounded px-2.5 py-1 font-medium transition-colors disabled:opacity-60 ${
                                  selected
                                    ? opt.value === 'transferred'
                                      ? 'bg-emerald-600 text-white'
                                      : opt.value === 'in_progress'
                                        ? 'bg-amber-500 text-white'
                                        : 'bg-gray-900 text-white'
                                    : 'text-gray-600 hover:text-gray-900'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpandedService(isExpanded ? null : meta.id)}
                          className="text-xs font-medium text-gray-600 hover:text-gray-900 hover:underline"
                        >
                          {isExpanded ? 'Hide details' : record?.note || record?.ownerLabel ? 'Edit details' : 'Add owner / note'}
                        </button>
                      </div>

                      {!isExpanded && (record?.ownerLabel || record?.note) && (
                        <p className="text-xs text-gray-600">
                          {record.ownerLabel ? `Owner: ${record.ownerLabel}` : ''}
                          {record.ownerLabel && record.note ? ' · ' : ''}
                          {record.note ? record.note : ''}
                        </p>
                      )}

                      {isExpanded && (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={serviceOwners[meta.id] || ''}
                            onChange={(e) =>
                              setServiceOwners((prev) => ({ ...prev, [meta.id]: e.target.value }))
                            }
                            placeholder="Billing owner email (e.g. artist@example.com)"
                            className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-xs text-gray-900"
                          />
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={serviceNotes[meta.id] || ''}
                              onChange={(e) =>
                                setServiceNotes((prev) => ({ ...prev, [meta.id]: e.target.value }))
                              }
                              placeholder="Note (e.g. Invite sent, waiting on confirmation)"
                              className="flex-1 rounded-md border border-gray-300 px-2.5 py-1.5 text-xs text-gray-900"
                            />
                            <button
                              type="button"
                              disabled={isSavingThis}
                              onClick={() =>
                                handleUpdateService(meta.id, currentStage, {
                                  noteOverride: serviceNotes[meta.id] || '',
                                  ownerOverride: serviceOwners[meta.id] || '',
                                })
                              }
                              className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      )}

                      {record?.updatedAt && (
                        <p className="text-[11px] text-gray-400">
                          Updated {formatShortDate(record.updatedAt)}
                          {record.updatedBy ? ` by ${record.updatedBy}` : ''}
                        </p>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>

          {/* Section 3: Final Pre-Cancellation Smoke Check (persisted) */}
          <section className="rounded-lg border border-gray-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-gray-900">
                  3. Final verification before cancelling developer billing ({checklistDoneCount}/{visibleChecklistItems.length})
                </h4>
                <p className="mt-0.5 text-xs text-gray-600">
                  Store snapshot: {snapshot.catalog.totalProducts} products · {snapshot.catalog.unfulfilledOrders} open orders · {snapshot.catalog.publishedPosts} published updates · Storage: {snapshot.infrastructure.mediaStorage.healthy ? (snapshot.infrastructure.mediaStorage.healthNote || 'OK') : 'Needs check'}
                </p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {visibleChecklistItems.map((item) => {
                const checked = Boolean(checklistState[item.id]?.completed);
                return (
                  <label
                    key={item.id}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5 text-xs ${
                      checked ? 'border-emerald-200 bg-emerald-50/50 text-emerald-950' : 'border-gray-200 bg-gray-50 text-gray-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={savingChecklistId === item.id}
                      onChange={(e) => handleToggleChecklist(item.id, e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-gray-300"
                    />
                    <span>
                      <strong className="text-gray-900">{item.title}:</strong> {item.devHelp}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
