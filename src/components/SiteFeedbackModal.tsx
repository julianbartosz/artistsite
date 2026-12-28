'use client';

import React, { useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { SessionContext } from 'next-auth/react';
import { CheckCircle2, Image as ImageIcon, X } from 'lucide-react';
import {
  collectBrowserContext,
  formatTicketContextSummary,
  type TicketKind,
  type TicketPriority,
} from '@/lib/developer-tickets-shared';

const MediaImageField = dynamic(() => import('@/components/admin/MediaImageField'), { ssr: false });

const FALLBACK_SESSION_CONTEXT = React.createContext<{
  data?: { user?: { name?: string | null; email?: string | null; isAdmin?: boolean } } | null;
} | undefined>(undefined);

export type SiteFeedbackModalProps = {
  open: boolean;
  onClose: () => void;
  /** Override mode explicitly; defaults to 'artist' for signed-in admins, 'visitor' otherwise. */
  mode?: 'artist' | 'visitor';
  initialKind?: TicketKind;
  initialErrorMessage?: string;
  onSubmitted?: (referenceNumber: string) => void;
  onOpenFeedbackList?: () => void;
};

function currentPagePath(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.pathname}${window.location.search}`;
}

export default function SiteFeedbackModal(props: SiteFeedbackModalProps) {
  if (!props.open || typeof document === 'undefined') return null;
  return <SiteFeedbackModalDialog {...props} />;
}

function SiteFeedbackModalDialog({
  open,
  onClose,
  mode,
  initialKind = 'fix',
  initialErrorMessage,
  onSubmitted,
  onOpenFeedbackList,
}: SiteFeedbackModalProps) {
  const session = useContext(SessionContext ?? FALLBACK_SESSION_CONTEXT)?.data ?? null;
  const isAdmin = Boolean(session?.user?.isAdmin);
  const effectiveMode: 'artist' | 'visitor' = mode ?? (isAdmin ? 'artist' : 'visitor');

  const titleId = useId();
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  const [kind, setKind] = useState<TicketKind>(initialKind);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TicketPriority>('normal');
  const [pageUrl, setPageUrl] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [showScreenshot, setShowScreenshot] = useState(false);
  const [reporterName, setReporterName] = useState('');
  const [reporterEmail, setReporterEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submittedNote, setSubmittedNote] = useState<string | null>(null);
  const [contextSummary, setContextSummary] = useState('');

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setTitle('');
    setDescription('');
    setPriority('normal');
    setPageUrl(currentPagePath());
    setScreenshotUrl('');
    setShowScreenshot(false);
    setReporterName(session?.user?.name?.trim() || '');
    setReporterEmail(session?.user?.email?.trim() || '');
    setHoneypot('');
    setError(null);
    setSubmittedRef(null);
    setSubmittedNote(null);
    setContextSummary(formatTicketContextSummary(collectBrowserContext(initialErrorMessage)));

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frame = window.requestAnimationFrame(() => {
      descriptionRef.current?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
    // Intentionally reset form state only when modal transitions to open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const isArtist = effectiveMode === 'artist';
  const headingText = isArtist
    ? 'Report a site issue or idea'
    : kind === 'fix'
      ? 'Report a problem'
      : 'Share a suggestion';

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const contextMeta = collectBrowserContext(initialErrorMessage);
      if (isArtist) {
        const res = await fetch('/api/admin/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim() || undefined,
            description,
            kind,
            priority,
            pageUrl: pageUrl.trim() || null,
            screenshotUrl: screenshotUrl.trim() || null,
            contextMeta,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error || 'Could not send your report.');
        const refNumber = data?.ticket?.ticketNumber || '';
        setSubmittedRef(refNumber);
        setSubmittedNote(
          data?.emailed
            ? 'Saved in Inbox → Site feedback and emailed to your developer.'
            : 'Saved in Studio under Inbox → Site feedback.',
        );
        void import('swr').then(({ mutate }) => mutate('/api/admin/stats')).catch(() => undefined);
        onSubmitted?.(refNumber);
      } else {
        const res = await fetch('/api/site-feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description,
            kind,
            pageUrl: pageUrl.trim() || null,
            reporterName: reporterName.trim() || null,
            reporterEmail: reporterEmail.trim() || null,
            contextMeta,
            website: honeypot,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error || 'Could not send your report right now.');
        const refNumber = data?.referenceNumber || '';
        setSubmittedRef(refNumber);
        setSubmittedNote(
          reporterEmail.trim()
            ? 'Thanks for letting us know. If we need more details or have an update, we can reach out by email.'
            : 'Thanks for letting us know. Our team will take a look.',
        );
        onSubmitted?.(refNumber);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while sending.');
    } finally {
      setSubmitting(false);
    }
  }

  const portalTarget = document.getElementById('studio-root') || document.body;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-gray-200 bg-white text-gray-900 shadow-2xl sm:max-w-lg sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold text-gray-900">
              {headingText}
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              {isArtist
                ? 'This page is attached automatically so your developer can jump right to it.'
                : 'Spot a broken link, layout issue, or checkout snag? Tell us what happened.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800 disabled:opacity-40"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {submittedRef ? (
          <div className="space-y-4 px-5 py-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  Report {submittedRef} received
                </p>
                <p className="mt-1 text-sm text-gray-600">{submittedNote}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {isArtist && (
                onOpenFeedbackList ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenFeedbackList();
                    }}
                    className="inline-flex min-h-10 items-center rounded-lg border border-gray-300 bg-white px-3.5 text-sm font-medium text-gray-800 hover:bg-gray-50"
                  >
                    Open Site feedback
                  </button>
                ) : (
                  <Link
                    href="/admin?tab=inbox&view=feedback"
                    onClick={onClose}
                    className="inline-flex min-h-10 items-center rounded-lg border border-gray-300 bg-white px-3.5 text-sm font-medium text-gray-800 hover:bg-gray-50"
                  >
                    Open Site feedback
                  </Link>
                )
              )}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-10 items-center rounded-lg bg-gray-900 px-4 text-sm font-medium text-white hover:bg-gray-800"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
            {/* Honeypot for public bot filtering */}
            {!isArtist && (
              <div className="hidden" aria-hidden="true">
                <label>
                  Website
                  <input
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(event) => setHoneypot(event.target.value)}
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Feedback type">
              {([
                ['fix', "Something isn't working"],
                ['improve', isArtist ? 'Idea or improvement' : 'Suggest an improvement'],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={kind === value}
                  onClick={() => setKind(value)}
                  className={`min-h-10 rounded-lg border px-3 py-2 text-xs font-medium transition-colors sm:text-sm ${
                    kind === value
                      ? 'border-gray-900 bg-gray-900 text-white'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800" role="alert">
                {error}
              </div>
            )}

            <label className="block text-sm font-medium text-gray-800">
              {kind === 'fix' ? 'What happened?' : 'What would you like improved?'}
              <textarea
                ref={descriptionRef}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={4}
                required
                placeholder={
                  kind === 'fix'
                    ? 'Tell us what you tried to do and what went wrong.'
                    : 'Share your idea or what would make this easier to use.'
                }
                className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-normal text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
              />
            </label>

            {isArtist ? (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-gray-800">
                    Short summary <span className="font-normal text-gray-400">(optional)</span>
                    <input
                      type="text"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      maxLength={120}
                      placeholder="Auto-filled from details"
                      className="mt-1 block h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm font-normal text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
                    />
                  </label>
                  <label className="block text-sm font-medium text-gray-800">
                    Priority
                    <select
                      value={priority}
                      onChange={(event) => setPriority(event.target.value as TicketPriority)}
                      className="mt-1 block h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm font-normal text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
                    >
                      <option value="normal">Normal</option>
                      <option value="urgent">Urgent — blocking visitors or sales</option>
                    </select>
                  </label>
                </div>

                <div>
                  {showScreenshot ? (
                    <MediaImageField
                      label="Screenshot"
                      value={screenshotUrl}
                      onChange={setScreenshotUrl}
                      help="Optional. Upload a screenshot or pick one from your library."
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowScreenshot(true)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 text-xs font-medium text-gray-700 hover:bg-gray-100"
                    >
                      <ImageIcon size={14} aria-hidden="true" />
                      Attach a screenshot
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium text-gray-800">
                  Your email <span className="font-normal text-gray-400">(optional)</span>
                  <input
                    type="email"
                    value={reporterEmail}
                    onChange={(event) => setReporterEmail(event.target.value)}
                    placeholder="If you'd like a reply"
                    className="mt-1 block h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm font-normal text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
                  />
                </label>
                <label className="block text-sm font-medium text-gray-800">
                  Your name <span className="font-normal text-gray-400">(optional)</span>
                  <input
                    type="text"
                    value={reporterName}
                    onChange={(event) => setReporterName(event.target.value)}
                    maxLength={100}
                    placeholder="Jane"
                    className="mt-1 block h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm font-normal text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
                  />
                </label>
              </div>
            )}

            {(pageUrl || contextSummary || initialErrorMessage) && (
              <div className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500">
                <span className="font-medium text-gray-700">Attached automatically:</span>{' '}
                {[pageUrl && `Page ${pageUrl}`, contextSummary].filter(Boolean).join(' · ')}
                {initialErrorMessage && (
                  <p className="mt-1 truncate text-red-700">Error: {initialErrorMessage}</p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
              {isArtist ? (
                onOpenFeedbackList ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenFeedbackList();
                    }}
                    className="text-xs font-medium text-gray-600 underline underline-offset-2 hover:text-gray-900"
                  >
                    View all site feedback
                  </button>
                ) : (
                  <Link
                    href="/admin?tab=inbox&view=feedback"
                    onClick={onClose}
                    className="text-xs font-medium text-gray-600 underline underline-offset-2 hover:text-gray-900"
                  >
                    View all site feedback
                  </Link>
                )
              ) : (
                <span className="text-xs text-gray-400">No account required</span>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="inline-flex min-h-10 items-center rounded-lg border border-gray-300 bg-white px-3.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-10 items-center rounded-lg bg-gray-900 px-4 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                >
                  {submitting ? 'Sending…' : 'Send report'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>,
    portalTarget,
  );
}
