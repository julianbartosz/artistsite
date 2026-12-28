'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import useSWR, { mutate } from 'swr';
import { Check, Copy, ExternalLink, MessageSquareWarning, Plus, Trash2 } from 'lucide-react';
import { VariantImg } from '@/components/OptimizedImage';
import MediaImageField from '@/components/admin/MediaImageField';
import { SelectField, TextAreaField, TextField } from '@/components/admin/EditorFields';
import {
  collectBrowserContext,
  formatTicketContextSummary,
  formatTicketCopySummary,
  TICKET_KIND_LABELS,
  TICKET_KINDS,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_LABELS,
  TICKET_SOURCE_LABELS,
  TICKET_STATUS_LABELS,
  TICKET_STATUSES,
  ticketStatusTone,
  type DeveloperTicketRecord,
  type TicketKind,
  type TicketPriority,
  type TicketSource,
  type TicketStatus,
} from '@/lib/developer-tickets-shared';

type AdminTicketsProps = {
  initialTicketId?: string | null;
  hideIntro?: boolean;
  refreshKey?: number;
  onOpenTicket?: (ticketId: string | null) => void;
  onOpenSettings?: (settingKey: 'DEVELOPER_EMAIL' | 'EMAIL_DELIVERY_MODE') => void;
};

type TicketListResponse = {
  tickets: DeveloperTicketRecord[];
  developerEmailConfigured: boolean;
  emailDeliveryMode?: 'smtp' | 'log' | 'unconfigured';
};

const STATUS_FILTERS: Array<{ value: 'open_work' | 'all' | TicketStatus; label: string }> = [
  { value: 'open_work', label: 'Needs attention' },
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

const SOURCE_FILTERS: Array<{ value: 'all' | TicketSource; label: string }> = [
  { value: 'all', label: 'Everyone' },
  { value: 'visitor', label: 'Visitors' },
  { value: 'artist', label: 'Studio' },
];

function emptyForm() {
  return {
    title: '',
    description: '',
    kind: 'fix' as TicketKind,
    priority: 'normal' as TicketPriority,
    pageUrl: '',
    screenshotUrl: '',
  };
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
    hour: 'numeric',
    minute: '2-digit',
  });
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy (e.g. HTTP localhost or restricted clipboard context)
    }
  }
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.top = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return ok;
}

function lastPublicPage(): string {
  if (typeof document === 'undefined' || typeof window === 'undefined') return '';
  try {
    if (!document.referrer) return '';
    const url = new URL(document.referrer);
    if (url.origin !== window.location.origin) return '';
    if (url.pathname.startsWith('/admin')) return '';
    return `${url.pathname}${url.search}`;
  } catch {
    return '';
  }
}

const ticketsSwrFetcher = async (url: string) => {
  const res = await fetch(url);
  const data = await res.json().catch(() => null) as (TicketListResponse & { error?: string }) | null;
  if (!res.ok) throw new Error(data?.error || 'Could not load site feedback.');
  return data;
};

export default function AdminTickets({
  initialTicketId = null,
  hideIntro = false,
  refreshKey = 0,
  onOpenTicket,
  onOpenSettings,
}: AdminTicketsProps) {
  const {
    data: ticketsData,
    error: ticketsSwrError,
    isLoading: ticketsSwrLoading,
    mutate: mutateTickets,
  } = useSWR('/api/admin/tickets', ticketsSwrFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 10_000,
  });
  const tickets = useMemo<DeveloperTicketRecord[]>(
    () => (Array.isArray(ticketsData?.tickets) ? ticketsData.tickets : []),
    [ticketsData],
  );
  const developerEmailConfigured = ticketsData ? Boolean(ticketsData.developerEmailConfigured) : true;
  const emailDeliveryMode: 'smtp' | 'log' | 'unconfigured' = ticketsData?.emailDeliveryMode || 'log';
  const loading = ticketsSwrLoading && !ticketsData;
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]['value']>('open_work');
  const [sourceFilter, setSourceFilter] = useState<(typeof SOURCE_FILTERS)[number]['value']>('all');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(initialTicketId);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [comment, setComment] = useState('');
  const [notifyReporter, setNotifyReporter] = useState(false);
  const [updatingMeta, setUpdatingMeta] = useState(false);
  const [postingNote, setPostingNote] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const selectedTicket = tickets.find((ticket) => ticket.id === selectedId) ?? null;

  const showError = useCallback((message: string) => {
    setFeedback(null);
    setError(message);
  }, []);

  const showFeedback = useCallback((message: string) => {
    setError(null);
    setFeedback(message);
  }, []);

  useEffect(() => {
    if (ticketsSwrError) {
      setError(ticketsSwrError instanceof Error ? ticketsSwrError.message : 'Could not load site feedback.');
    }
  }, [ticketsSwrError]);

  const loadTickets = useCallback(async () => {
    setError(null);
    try {
      await mutateTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load site feedback.');
    }
  }, [mutateTickets]);

  useEffect(() => {
    if (refreshKey > 0) {
      void mutateTickets();
    }
  }, [mutateTickets, refreshKey]);

  useEffect(() => {
    setSelectedId(initialTicketId);
    if (initialTicketId) {
      setCreating(false);
      setConfirmDelete(false);
    }
  }, [initialTicketId]);

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tickets.filter((ticket) => {
      if (statusFilter === 'open_work' && ticket.status !== 'open' && ticket.status !== 'in_progress') return false;
      if (statusFilter !== 'open_work' && statusFilter !== 'all' && ticket.status !== statusFilter) return false;
      if (sourceFilter !== 'all' && ticket.source !== sourceFilter) return false;
      if (!query) return true;
      return (
        ticket.title.toLowerCase().includes(query)
        || ticket.ticketNumber.toLowerCase().includes(query)
        || ticket.description.toLowerCase().includes(query)
        || (ticket.createdByEmail || '').toLowerCase().includes(query)
        || (ticket.reporterName || '').toLowerCase().includes(query)
        || (ticket.pageUrl || '').toLowerCase().includes(query)
      );
    });
  }, [tickets, search, statusFilter, sourceFilter]);

  function openTicket(id: string | null) {
    setSelectedId(id);
    setCreating(false);
    setComment('');
    setNotifyReporter(false);
    setConfirmDelete(false);
    setCopiedSummary(false);
    setFeedback(null);
    setError(null);
    onOpenTicket?.(id);
  }

  function startCreate() {
    setCreating(true);
    setSelectedId(null);
    setFeedback(null);
    setError(null);
    setForm({ ...emptyForm(), pageUrl: lastPublicPage() });
    onOpenTicket?.(null);
  }

  async function submitCreate(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          title: form.title.trim() || undefined,
          contextMeta: collectBrowserContext(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Could not send report.');
      const ticket = data.ticket as DeveloperTicketRecord;
      void mutateTickets(
        (current) => ({
          tickets: [ticket, ...(current?.tickets ?? []).filter((row) => row.id !== ticket.id)],
          developerEmailConfigured: Boolean(data.developerEmailConfigured),
          emailDeliveryMode: data.emailDeliveryMode || current?.emailDeliveryMode || 'log',
        }),
        { revalidate: false },
      );
      setCreating(false);
      setSelectedId(ticket.id);
      onOpenTicket?.(ticket.id);
      setFeedback(
        data.emailed
          ? `Report ${ticket.ticketNumber} saved and emailed to the developer.`
          : `Report ${ticket.ticketNumber} saved.`,
      );
      void mutate('/api/admin/stats');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send report.');
    } finally {
      setSaving(false);
    }
  }

  async function updateSelected(payload: {
    status?: TicketStatus;
    priority?: TicketPriority;
    kind?: TicketKind;
    comment?: string;
    notifyReporter?: boolean;
  }) {
    if (!selectedTicket) return;
    const isCommentUpdate = Boolean(payload.comment);
    if (isCommentUpdate) setPostingNote(true);
    else setUpdatingMeta(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/tickets/${encodeURIComponent(selectedTicket.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Could not update report.');
      const ticket = data.ticket as DeveloperTicketRecord;
      void mutateTickets(
        (current) => (current ? { ...current, tickets: current.tickets.map((row) => (row.id === ticket.id ? ticket : row)) } : current),
        { revalidate: false },
      );
      if (payload.comment) {
        setComment('');
        setNotifyReporter(false);
      }
      showFeedback(
        data?.visitorEmailed
          ? 'Updated and emailed the visitor.'
          : 'Report updated.',
      );
      void mutate('/api/admin/stats');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not update report.');
    } finally {
      if (isCommentUpdate) setPostingNote(false);
      else setUpdatingMeta(false);
    }
  }

  async function handleDeleteSelected() {
    if (!selectedTicket) return;
    setUpdatingMeta(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/tickets/${encodeURIComponent(selectedTicket.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Could not delete report.');
      const deletedNumber = selectedTicket.ticketNumber;
      void mutateTickets(
        (current) => (current ? { ...current, tickets: current.tickets.filter((row) => row.id !== selectedTicket.id) } : current),
        { revalidate: false },
      );
      openTicket(null);
      showFeedback(`Deleted report ${deletedNumber}.`);
      void mutate('/api/admin/stats');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not delete report.');
    } finally {
      setUpdatingMeta(false);
    }
  }

  async function handleCopySummary() {
    if (!selectedTicket) return;
    const copied = await copyTextToClipboard(formatTicketCopySummary(selectedTicket));
    if (copied) {
      setError(null);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
    } else {
      showError('Could not copy to clipboard.');
    }
  }

  const reporterDisplay = selectedTicket
    ? [selectedTicket.reporterName, selectedTicket.createdByEmail].filter(Boolean).join(' · ') || 'Anonymous visitor'
    : '';
  const envSummary = selectedTicket ? formatTicketContextSummary(selectedTicket.contextMeta) : '';

  return (
    <div className="space-y-4 pb-8 md:pb-0">
      {!hideIntro && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Site feedback</h2>
            <p className="mt-0.5 text-sm text-gray-600">
              Problems and improvement ideas reported by visitors or from Studio.
            </p>
          </div>
          {!creating && (
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md bg-gray-900 px-3.5 text-sm font-medium text-white hover:bg-gray-800"
            >
              <Plus size={16} aria-hidden="true" />
              Report a problem
            </button>
          )}
        </div>
      )}

      {!selectedTicket && !developerEmailConfigured && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Reports are saved here, but no developer email is set for alerts.{' '}
          {onOpenSettings ? (
            <button
              type="button"
              className="font-medium underline underline-offset-2"
              onClick={() => onOpenSettings('DEVELOPER_EMAIL')}
            >
              Add developer email in Settings
            </button>
          ) : (
            'Add a developer email in Settings.'
          )}
        </div>
      )}

      {!selectedTicket && developerEmailConfigured && emailDeliveryMode !== 'smtp' && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
          Developer email is saved, and email delivery is currently turned off (log mode) — reports stay in Studio until SMTP is enabled.{' '}
          {onOpenSettings && (
            <button
              type="button"
              className="font-medium text-gray-900 underline underline-offset-2"
              onClick={() => onOpenSettings('EMAIL_DELIVERY_MODE')}
            >
              Configure email delivery
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
          {feedback}
        </div>
      )}

      {creating ? (
        <form onSubmit={submitCreate} className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
          <div>
            <p className="text-sm font-medium text-gray-800">What are you reporting?</p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {([
                ['fix', "Something isn't working", 'A bug, broken page, or unexpected behavior.'],
                ['improve', 'Idea or improvement', 'A change that would make the site or Studio better.'],
              ] as const).map(([value, label, help]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={form.kind === value}
                  onClick={() => setForm((current) => ({ ...current, kind: value }))}
                  className={`rounded-lg border px-3 py-3 text-left transition-colors ${
                    form.kind === value ? 'border-gray-900 bg-gray-50 ring-1 ring-gray-900' : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <span className="block text-sm font-medium text-gray-900">{label}</span>
                  <span className="mt-1 block text-xs text-gray-600">{help}</span>
                </button>
              ))}
            </div>
          </div>
          <TextAreaField
            label="What happened or what would you like improved?"
            value={form.description}
            onChange={(description) => setForm((current) => ({ ...current, description }))}
            rows={5}
            placeholder="Describe what you expected, what happened, and any steps to reproduce."
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label="Short summary (optional)"
              value={form.title}
              onChange={(title) => setForm((current) => ({ ...current, title }))}
              placeholder="Auto-filled from details if left blank"
              maxLength={120}
            />
            <SelectField
              label="Priority"
              value={form.priority}
              onChange={(priority) => setForm((current) => ({ ...current, priority: priority as TicketPriority }))}
              options={[
                { value: 'normal', label: 'Normal' },
                { value: 'urgent', label: 'Urgent — blocking visitors or sales' },
              ]}
            />
          </div>
          <TextField
            label="Page or Studio screen (optional)"
            value={form.pageUrl}
            onChange={(pageUrl) => setForm((current) => ({ ...current, pageUrl }))}
            placeholder="/shop or /admin?tab=pages"
            help="A site path like /portfolio is enough."
          />
          <MediaImageField
            label="Screenshot (optional)"
            value={form.screenshotUrl}
            onChange={(screenshotUrl) => setForm((current) => ({ ...current, screenshotUrl }))}
            help="A photo of the issue helps the developer see it quickly."
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-10 items-center rounded-md bg-gray-900 px-4 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
            >
              {saving ? 'Sending…' : 'Send report'}
            </button>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="inline-flex min-h-10 items-center rounded-md border border-gray-300 bg-white px-3.5 text-sm font-medium text-gray-800 hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : selectedTicket ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
            <button
              type="button"
              onClick={() => openTicket(null)}
              className="text-sm font-medium text-gray-600 hover:text-gray-900"
            >
              ← Back to Site feedback
            </button>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {selectedTicket.ticketNumber}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      selectedTicket.source === 'visitor'
                        ? 'bg-violet-100 text-violet-900'
                        : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {TICKET_SOURCE_LABELS[selectedTicket.source]}
                  </span>
                  {selectedTicket.priority === 'urgent' && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                      Urgent
                    </span>
                  )}
                </div>
                <h3 className="mt-1 text-lg font-semibold text-gray-900">{selectedTicket.title}</h3>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${ticketStatusTone(selectedTicket.status)}`}>
                {TICKET_STATUS_LABELS[selectedTicket.status]}
              </span>
            </div>

            <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800">{selectedTicket.description}</p>

            <dl className="grid grid-cols-1 gap-3 rounded-lg bg-gray-50/80 p-3 text-sm text-gray-700 sm:grid-cols-2">
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-gray-500">From</dt>
                <dd className="mt-0.5 break-all">{reporterDisplay}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-gray-500">Updated</dt>
                <dd className="mt-0.5">{formatWhen(selectedTicket.updatedAt)}</dd>
              </div>
              {selectedTicket.pageUrl && (
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-gray-500">Page</dt>
                  <dd className="mt-0.5">
                    <a
                      href={selectedTicket.pageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 break-all font-medium text-blue-700 hover:underline"
                    >
                      <span>{selectedTicket.pageUrl}</span>
                      <ExternalLink size={13} aria-hidden="true" className="shrink-0" />
                    </a>
                  </dd>
                </div>
              )}
              {envSummary && (
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-gray-500">Environment</dt>
                  <dd className="mt-0.5">{envSummary}</dd>
                </div>
              )}
              {selectedTicket.contextMeta?.errorMessage && (
                <div className="sm:col-span-2">
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-gray-500">Captured error</dt>
                  <dd className="mt-0.5 font-mono text-xs text-red-800 break-words">
                    {selectedTicket.contextMeta.errorMessage}
                  </dd>
                </div>
              )}
            </dl>

            {selectedTicket.screenshotUrl && (
              <VariantImg
                src={selectedTicket.screenshotUrl}
                alt="Attached screenshot"
                variantSize="md"
                className="max-h-80 rounded-lg border border-gray-200 object-contain"
              />
            )}

            <div className="space-y-3 border-t border-gray-100 pt-4">
              <h4 className="text-sm font-semibold text-gray-900">Notes &amp; updates</h4>
              {selectedTicket.comments.length === 0 ? (
                <p className="text-sm text-gray-500">No notes yet.</p>
              ) : (
                <ol className="space-y-2.5">
                  {selectedTicket.comments.map((entry) => (
                    <li key={entry.id} className="rounded-lg border border-gray-100 bg-gray-50/70 p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-gray-700">{entry.actorEmail}</span>
                          {entry.visibility === 'reporter' && (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                              Sent to visitor
                            </span>
                          )}
                        </div>
                        <span>{formatWhen(entry.createdAt)}</span>
                      </div>
                      <p className={`mt-1 whitespace-pre-wrap ${entry.type === 'status' ? 'italic text-gray-600' : 'text-gray-800'}`}>
                        {entry.message}
                      </p>
                    </li>
                  ))}
                </ol>
              )}

              <form
                className="space-y-2.5"
                onSubmit={(event) => {
                  event.preventDefault();
                  void updateSelected({
                    comment,
                    notifyReporter: selectedTicket.source === 'visitor' && notifyReporter,
                  });
                }}
              >
                <TextAreaField
                  label="Add a note"
                  value={comment}
                  onChange={setComment}
                  rows={3}
                  placeholder={
                    selectedTicket.source === 'visitor'
                      ? 'Add an internal note for the developer, or check below to email the visitor.'
                      : 'Add a note for the developer or artist.'
                  }
                />
                {selectedTicket.source === 'visitor' && selectedTicket.createdByEmail && (
                  <label className="flex items-start gap-2 text-xs text-gray-700">
                    <input
                      type="checkbox"
                      checked={notifyReporter}
                      onChange={(event) => setNotifyReporter(event.target.checked)}
                      className="mt-0.5 rounded border-gray-300 text-gray-900 focus:ring-gray-900"
                    />
                    <span>
                      Also email this reply to <strong>{selectedTicket.createdByEmail}</strong> (unchecked stays private between Studio &amp; developer)
                    </span>
                  </label>
                )}
                <button
                  type="submit"
                  disabled={postingNote || !comment.trim()}
                  className="inline-flex min-h-10 items-center rounded-md bg-gray-900 px-4 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                >
                  {postingNote ? 'Sending…' : notifyReporter ? 'Send reply & email visitor' : 'Post note'}
                </button>
              </form>
            </div>
          </div>

          <aside className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 self-start">
            <SelectField
              label="Status"
              value={selectedTicket.status}
              disabled={updatingMeta}
              onChange={(status) => void updateSelected({ status: status as TicketStatus })}
              options={TICKET_STATUSES.map((status) => ({ value: status, label: TICKET_STATUS_LABELS[status] }))}
            />
            <SelectField
              label="Priority"
              value={selectedTicket.priority}
              disabled={updatingMeta}
              onChange={(priority) => void updateSelected({ priority: priority as TicketPriority })}
              options={TICKET_PRIORITIES.map((priority) => ({ value: priority, label: TICKET_PRIORITY_LABELS[priority] }))}
            />
            <SelectField
              label="Type"
              value={selectedTicket.kind}
              disabled={updatingMeta}
              onChange={(kind) => void updateSelected({ kind: kind as TicketKind })}
              options={TICKET_KINDS.map((kind) => ({ value: kind, label: TICKET_KIND_LABELS[kind] }))}
            />

            <div className="space-y-2 border-t border-gray-100 pt-3">
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 text-xs font-medium text-gray-800 hover:bg-gray-50"
              >
                {copiedSummary ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                {copiedSummary ? 'Copied summary' : 'Copy summary for developer'}
              </button>

              {confirmDelete ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 space-y-2">
                  <p className="text-xs text-red-900">Delete this report permanently?</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={updatingMeta}
                      onClick={handleDeleteSelected}
                      className="flex-1 rounded bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      disabled={updatingMeta}
                      onClick={() => setConfirmDelete(false)}
                      className="flex-1 rounded border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md px-3 text-xs font-medium text-gray-500 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Delete report
                </button>
              )}
            </div>
          </aside>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search reports"
                className="h-10 w-full rounded-md border border-gray-300 px-3 text-sm text-gray-900 sm:w-56"
              />
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Report status filters">
                {STATUS_FILTERS.map((filter) => (
                  <button
                    key={filter.value}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === filter.value}
                    onClick={() => setStatusFilter(filter.value)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      statusFilter === filter.value ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1 self-start rounded-lg bg-gray-100 p-0.5 lg:self-auto" role="group" aria-label="Filter by source">
              {SOURCE_FILTERS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={sourceFilter === filter.value}
                  onClick={() => setSourceFilter(filter.value)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    sourceFilter === filter.value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-500">Loading site feedback…</div>
          ) : filteredTickets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center">
              <MessageSquareWarning className="mx-auto h-8 w-8 text-gray-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-gray-900">
                {tickets.length === 0 ? 'No site feedback yet' : 'No reports match this filter'}
              </p>
              <p className="mt-1 text-sm text-gray-600">
                {tickets.length === 0
                  ? 'Problems or ideas reported from Studio or by visitors on your site will appear here.'
                  : 'Try another status, source, or search.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white">
              {filteredTickets.map((ticket) => (
                <li key={ticket.id}>
                  <button
                    type="button"
                    onClick={() => openTicket(ticket.id)}
                    className="flex w-full flex-col gap-2 px-4 py-3 text-left hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          {ticket.ticketNumber}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            ticket.source === 'visitor'
                              ? 'bg-violet-100 text-violet-900'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {TICKET_SOURCE_LABELS[ticket.source]}
                        </span>
                        {ticket.priority === 'urgent' && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                            Urgent
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-sm font-medium text-gray-900">{ticket.title}</p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {TICKET_KIND_LABELS[ticket.kind]}
                        {ticket.pageUrl ? ` · ${ticket.pageUrl}` : ''}
                        {' · '}
                        {formatWhen(ticket.updatedAt)}
                      </p>
                    </div>
                    <span className={`self-start rounded-full px-2.5 py-1 text-xs font-semibold sm:self-auto ${ticketStatusTone(ticket.status)}`}>
                      {TICKET_STATUS_LABELS[ticket.status]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
