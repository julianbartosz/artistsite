import { validateEmail } from '@/lib/form-validation';

export const TICKET_KINDS = ['fix', 'improve'] as const;
export type TicketKind = (typeof TICKET_KINDS)[number];

export const TICKET_PRIORITIES = ['normal', 'urgent'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const TICKET_STATUSES = ['open', 'in_progress', 'resolved', 'closed'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_SOURCES = ['artist', 'visitor'] as const;
export type TicketSource = (typeof TICKET_SOURCES)[number];

export const TICKET_KIND_LABELS: Record<TicketKind, string> = {
  fix: 'Problem',
  improve: 'Suggestion',
};

export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  normal: 'Normal',
  urgent: 'Urgent',
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

export const TICKET_SOURCE_LABELS: Record<TicketSource, string> = {
  artist: 'Studio',
  visitor: 'Visitor',
};

export const OPEN_TICKET_STATUSES: TicketStatus[] = ['open', 'in_progress'];

export type TicketCommentType = 'comment' | 'status';
export type TicketCommentVisibility = 'internal' | 'reporter';

export interface TicketComment {
  id: string;
  type: TicketCommentType;
  actorEmail: string;
  message: string;
  createdAt: string;
  visibility?: TicketCommentVisibility;
}

export interface TicketContextMeta {
  device?: string;
  viewport?: string;
  browser?: string;
  errorMessage?: string;
}

export interface DeveloperTicketRecord {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  kind: TicketKind;
  priority: TicketPriority;
  status: TicketStatus;
  source: TicketSource;
  pageUrl: string | null;
  screenshotUrl: string | null;
  reporterName: string | null;
  createdByEmail: string | null;
  contextMeta: TicketContextMeta | null;
  comments: TicketComment[];
  createdAt: string;
  updatedAt: string;
}

export type TicketCreateInput = {
  title?: string | null;
  description: string;
  kind?: string;
  priority?: string;
  pageUrl?: string | null;
  screenshotUrl?: string | null;
  contextMeta?: TicketContextMeta | null;
};

export type VisitorFeedbackInput = {
  title?: string | null;
  description: string;
  kind?: string;
  pageUrl?: string | null;
  reporterName?: string | null;
  reporterEmail?: string | null;
  contextMeta?: TicketContextMeta | null;
  website?: string | null;
};

export type TicketUpdateInput = {
  status?: string;
  priority?: string;
  kind?: string;
  comment?: string | null;
  notifyReporter?: boolean;
};

const TITLE_MIN = 3;
const TITLE_MAX = 120;
const DESCRIPTION_MIN = 8;
const DESCRIPTION_MAX = 4000;
const COMMENT_MIN = 1;
const COMMENT_MAX = 4000;
const NAME_MAX = 100;
const URL_MAX = 1000;

function includesValue<T extends string>(values: readonly T[], value: string): value is T {
  return (values as readonly string[]).includes(value);
}

export function normalizeTicketKind(value: unknown, fallback: TicketKind = 'fix'): TicketKind {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return includesValue(TICKET_KINDS, raw) ? raw : fallback;
}

export function normalizeTicketPriority(value: unknown, fallback: TicketPriority = 'normal'): TicketPriority {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return includesValue(TICKET_PRIORITIES, raw) ? raw : fallback;
}

export function normalizeTicketStatus(value: unknown, fallback: TicketStatus = 'open'): TicketStatus {
  const raw = typeof value === 'string' ? value.trim().toLowerCase().replace(/[\s-]+/g, '_') : '';
  return includesValue(TICKET_STATUSES, raw) ? raw : fallback;
}

export function normalizeTicketSource(value: unknown, fallback: TicketSource = 'artist'): TicketSource {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return includesValue(TICKET_SOURCES, raw) ? raw : fallback;
}

export function ticketStatusTone(status: TicketStatus): string {
  if (status === 'open') return 'bg-amber-100 text-amber-900';
  if (status === 'in_progress') return 'bg-blue-100 text-blue-900';
  if (status === 'resolved') return 'bg-emerald-100 text-emerald-900';
  return 'bg-gray-100 text-gray-700';
}

export function formatTicketNumber(sequence: number): string {
  const safe = Number.isFinite(sequence) && sequence > 0 ? Math.floor(sequence) : 1;
  return `#${String(safe).padStart(4, '0')}`;
}

export function nextTicketSequence(existingNumbers: string[]): number {
  let max = 0;
  for (const value of existingNumbers) {
    const trimmed = value.trim();
    const match = /^(?:#|T-)(\d+)$/.exec(trimmed);
    if (!match) continue;
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed > max) max = parsed;
  }
  return max + 1;
}

export function sanitizeTicketText(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

export function deriveTicketTitle(description: string): string {
  const firstLine = sanitizeTicketText(description, 240).split('\n')[0]?.trim() || '';
  if (!firstLine) return 'Site feedback';
  const sentenceEnd = firstLine.search(/[.!?](?:\s|$)/);
  const candidate = sentenceEnd >= 12 && sentenceEnd <= 80
    ? firstLine.slice(0, sentenceEnd + 1)
    : firstLine;
  if (candidate.length <= 80) return candidate;
  const cut = candidate.slice(0, 77);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

export function isSafeTicketUrl(value: string): boolean {
  const url = value.trim();
  if (!url || url.length > URL_MAX) return false;
  if (url.startsWith('/') && !url.startsWith('//')) return !/[\\\s]/.test(url);
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeOptionalTicketUrl(value: unknown): string | null {
  if (value == null) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  if (!isSafeTicketUrl(trimmed)) {
    throw new Error('Use a site path like /shop or a full http(s) link.');
  }
  return trimmed;
}

export function sanitizeTicketContextMeta(raw: unknown): TicketContextMeta | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const device = typeof record.device === 'string' ? sanitizeTicketText(record.device, 40) : '';
  const viewport = typeof record.viewport === 'string' ? sanitizeTicketText(record.viewport, 32) : '';
  const browser = typeof record.browser === 'string' ? sanitizeTicketText(record.browser, 80) : '';
  const errorMessage = typeof record.errorMessage === 'string' ? sanitizeTicketText(record.errorMessage, 400) : '';
  const next: TicketContextMeta = {};
  if (device) next.device = device;
  if (viewport) next.viewport = viewport;
  if (browser) next.browser = browser;
  if (errorMessage) next.errorMessage = errorMessage;
  return Object.keys(next).length > 0 ? next : null;
}

export function parseTicketComments(raw: unknown): TicketComment[] {
  if (!Array.isArray(raw)) return [];
  const comments: TicketComment[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    const id = typeof record.id === 'string' ? record.id : '';
    const message = typeof record.message === 'string' ? record.message : '';
    const actorEmail = typeof record.actorEmail === 'string' ? record.actorEmail : '';
    const createdAt = typeof record.createdAt === 'string' ? record.createdAt : '';
    if (!id || !message || !actorEmail || !createdAt) continue;
    comments.push({
      id,
      type: record.type === 'status' ? 'status' : 'comment',
      actorEmail,
      message,
      createdAt,
      visibility: record.visibility === 'reporter' ? 'reporter' : 'internal',
    });
  }
  return comments;
}

export function validateTicketCreateInput(input: TicketCreateInput): {
  title: string;
  description: string;
  kind: TicketKind;
  priority: TicketPriority;
  pageUrl: string | null;
  screenshotUrl: string | null;
  contextMeta: TicketContextMeta | null;
} {
  const description = sanitizeTicketText(input.description, DESCRIPTION_MAX);
  if (description.length < DESCRIPTION_MIN) {
    throw new Error('Describe what happened or what you want improved.');
  }
  const rawTitle = sanitizeTicketText(input.title, TITLE_MAX);
  if (rawTitle && rawTitle.length < TITLE_MIN) {
    throw new Error('Use at least 3 characters for the summary, or leave it blank.');
  }
  const title = rawTitle || deriveTicketTitle(description);
  return {
    title,
    description,
    kind: normalizeTicketKind(input.kind),
    priority: normalizeTicketPriority(input.priority),
    pageUrl: normalizeOptionalTicketUrl(input.pageUrl),
    screenshotUrl: normalizeOptionalTicketUrl(input.screenshotUrl),
    contextMeta: sanitizeTicketContextMeta(input.contextMeta),
  };
}

export function validateVisitorFeedbackInput(input: VisitorFeedbackInput): {
  title: string;
  description: string;
  kind: TicketKind;
  pageUrl: string | null;
  reporterName: string | null;
  reporterEmail: string | null;
  contextMeta: TicketContextMeta | null;
} {
  const description = sanitizeTicketText(input.description, DESCRIPTION_MAX);
  if (description.length < DESCRIPTION_MIN) {
    throw new Error('Tell us a little more about what happened so we can look into it.');
  }
  const rawTitle = sanitizeTicketText(input.title, TITLE_MAX);
  const title = rawTitle.length >= TITLE_MIN ? rawTitle : deriveTicketTitle(description);
  const reporterName = sanitizeTicketText(input.reporterName, NAME_MAX) || null;
  const rawEmail = typeof input.reporterEmail === 'string' ? input.reporterEmail.trim().toLowerCase() : '';
  if (rawEmail && !validateEmail(rawEmail)) {
    throw new Error('Enter a valid email address, or leave it blank.');
  }
  return {
    title,
    description,
    kind: normalizeTicketKind(input.kind),
    pageUrl: normalizeOptionalTicketUrl(input.pageUrl),
    reporterName,
    reporterEmail: rawEmail || null,
    contextMeta: sanitizeTicketContextMeta(input.contextMeta),
  };
}

export function validateTicketComment(value: unknown): string {
  const comment = sanitizeTicketText(value, COMMENT_MAX);
  if (comment.length < COMMENT_MIN) {
    throw new Error('Write a note before sending.');
  }
  return comment;
}

export function isOpenTicketStatus(status: TicketStatus): boolean {
  return OPEN_TICKET_STATUSES.includes(status);
}

export function collectBrowserContext(errorMessage?: string): TicketContextMeta | null {
  if (typeof window === 'undefined') {
    return errorMessage ? sanitizeTicketContextMeta({ errorMessage }) : null;
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  const device = width < 640 ? 'Mobile' : width < 1024 ? 'Tablet' : 'Desktop';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  let browser = '';
  if (ua.includes('Edg/')) browser = 'Edge';
  else if (ua.includes('Firefox/')) browser = 'Firefox';
  else if (ua.includes('Chrome/') && !ua.includes('Edg/')) browser = 'Chrome';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';

  return sanitizeTicketContextMeta({
    device,
    viewport: `${width}×${height}`,
    browser: browser || undefined,
    errorMessage: errorMessage || undefined,
  });
}

export function formatTicketContextSummary(meta: TicketContextMeta | null | undefined): string {
  if (!meta) return '';
  return [meta.device, meta.viewport, meta.browser].filter(Boolean).join(' · ');
}

export function formatTicketCopySummary(ticket: DeveloperTicketRecord): string {
  const lines = [
    `${ticket.ticketNumber} — ${ticket.title}`,
    `Type: ${TICKET_KIND_LABELS[ticket.kind]} | Priority: ${TICKET_PRIORITY_LABELS[ticket.priority]} | Status: ${TICKET_STATUS_LABELS[ticket.status]} | Source: ${TICKET_SOURCE_LABELS[ticket.source]}`,
  ];
  const reporter = [ticket.reporterName, ticket.createdByEmail].filter(Boolean).join(' <') + (ticket.reporterName && ticket.createdByEmail ? '>' : '');
  if (reporter) lines.push(`From: ${reporter}`);
  if (ticket.pageUrl) lines.push(`Page: ${ticket.pageUrl}`);
  const env = formatTicketContextSummary(ticket.contextMeta);
  if (env) lines.push(`Environment: ${env}`);
  if (ticket.contextMeta?.errorMessage) lines.push(`Error: ${ticket.contextMeta.errorMessage}`);
  if (ticket.screenshotUrl) lines.push(`Screenshot: ${ticket.screenshotUrl}`);
  lines.push('', ticket.description);
  return lines.join('\n');
}
