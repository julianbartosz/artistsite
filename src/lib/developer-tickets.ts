import 'server-only';
import { randomBytes } from 'crypto';
import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { getConfig } from '@/lib/config';
import {
  brandedEmailHtml,
  emailDetailRows,
  emailQuoteHtml,
  getEmailBrand,
  getEmailDeliveryStatus,
  sendTemplateEmail,
} from '@/lib/email';
import { escapeHtml } from '@/lib/email-shell';
import {
  formatTicketContextSummary,
  formatTicketNumber,
  isOpenTicketStatus,
  nextTicketSequence,
  normalizeTicketKind,
  normalizeTicketPriority,
  normalizeTicketSource,
  normalizeTicketStatus,
  parseTicketComments,
  sanitizeTicketContextMeta,
  TICKET_KIND_LABELS,
  TICKET_PRIORITY_LABELS,
  TICKET_SOURCE_LABELS,
  TICKET_STATUS_LABELS,
  validateTicketComment,
  validateTicketCreateInput,
  validateVisitorFeedbackInput,
  type DeveloperTicketRecord,
  type TicketComment,
  type TicketCommentVisibility,
  type TicketCreateInput,
  type TicketKind,
  type TicketPriority,
  type TicketStatus,
  type TicketUpdateInput,
  type VisitorFeedbackInput,
} from '@/lib/developer-tickets-shared';

function serializeTicket(row: {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  kind: string;
  priority: string;
  status: string;
  source: string;
  pageUrl: string | null;
  screenshotUrl: string | null;
  reporterName: string | null;
  createdByEmail: string | null;
  contextMeta: unknown;
  comments: unknown;
  createdAt: Date;
  updatedAt: Date;
}): DeveloperTicketRecord {
  return {
    id: row.id,
    ticketNumber: row.ticketNumber,
    title: row.title,
    description: row.description,
    kind: normalizeTicketKind(row.kind),
    priority: normalizeTicketPriority(row.priority),
    status: normalizeTicketStatus(row.status),
    source: normalizeTicketSource(row.source),
    pageUrl: row.pageUrl,
    screenshotUrl: row.screenshotUrl,
    reporterName: row.reporterName,
    createdByEmail: row.createdByEmail,
    contextMeta: sanitizeTicketContextMeta(row.contextMeta),
    comments: parseTicketComments(row.comments),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function makeComment(
  actorEmail: string,
  message: string,
  type: TicketComment['type'] = 'comment',
  visibility: TicketCommentVisibility = 'internal',
): TicketComment {
  return {
    id: `c_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`,
    type,
    actorEmail,
    message,
    createdAt: new Date().toISOString(),
    visibility,
  };
}

async function developerEmail(): Promise<string> {
  return (await getConfig('DEVELOPER_EMAIL') || '').trim().toLowerCase();
}

async function fallbackSiteOwnerEmail(): Promise<string> {
  const [artist, contact] = await Promise.all([
    getConfig('ARTIST_EMAIL'),
    getConfig('CONTACT_EMAIL'),
  ]);
  return (artist || contact || '').trim().toLowerCase();
}

export async function getDeveloperTicketSettings(): Promise<{
  developerEmailConfigured: boolean;
  emailDeliveryMode: 'smtp' | 'log' | 'unconfigured';
}> {
  const [email, delivery] = await Promise.all([developerEmail(), getEmailDeliveryStatus()]);
  return {
    developerEmailConfigured: Boolean(email),
    emailDeliveryMode: delivery.mode,
  };
}

export async function countOpenDeveloperTickets(): Promise<number> {
  try {
    return await db.developerTicket.count({
      where: { status: { in: ['open', 'in_progress'] } },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2021') return 0;
    throw error;
  }
}

export async function listDeveloperTickets(filters?: {
  status?: string | null;
  source?: string | null;
}): Promise<DeveloperTicketRecord[]> {
  const requestedStatus = (filters?.status || '').trim().toLowerCase();
  const requestedSource = (filters?.source || '').trim().toLowerCase();
  const where: Prisma.DeveloperTicketWhereInput = {};
  if (requestedStatus && requestedStatus !== 'all') {
    where.status = normalizeTicketStatus(requestedStatus);
  }
  if (requestedSource === 'artist' || requestedSource === 'visitor') {
    where.source = requestedSource;
  }
  const rows = await db.developerTicket.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
  });
  return rows.map(serializeTicket).sort((a, b) => {
    const aOpen = isOpenTicketStatus(a.status) ? 0 : 1;
    const bOpen = isOpenTicketStatus(b.status) ? 0 : 1;
    if (aOpen !== bOpen) return aOpen - bOpen;
    if (a.priority !== b.priority) return a.priority === 'urgent' ? -1 : 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export async function getDeveloperTicket(id: string): Promise<DeveloperTicketRecord> {
  const row = await db.developerTicket.findUnique({ where: { id } });
  if (!row) throw new Error('Report not found.');
  return serializeTicket(row);
}

async function allocateTicketNumber(): Promise<string> {
  const existing = await db.developerTicket.findMany({ select: { ticketNumber: true } });
  return formatTicketNumber(nextTicketSequence(existing.map((row) => row.ticketNumber)));
}

async function notifyStudioParty(options: {
  to: string;
  replyTo?: string;
  ticket: DeveloperTicketRecord;
  title: string;
  intro: string;
  extra?: string;
}): Promise<boolean> {
  const recipient = options.to.trim();
  if (!recipient) return false;
  try {
    const [brand, delivery] = await Promise.all([getEmailBrand(), getEmailDeliveryStatus()]);
    if (delivery.mode !== 'smtp') return false;
    const studioUrl = `${brand.siteUrl.replace(/\/$/, '')}/admin?tab=inbox&view=feedback&report=${encodeURIComponent(options.ticket.id)}`;
    const senderLabel = [options.ticket.reporterName, options.ticket.createdByEmail].filter(Boolean).join(' · ') || 'Anonymous visitor';
    const rows: Array<[string, string]> = [
      ['Reference', escapeHtml(options.ticket.ticketNumber)],
      ['Source', escapeHtml(TICKET_SOURCE_LABELS[options.ticket.source])],
      ['Type', escapeHtml(TICKET_KIND_LABELS[options.ticket.kind])],
      ['Priority', escapeHtml(TICKET_PRIORITY_LABELS[options.ticket.priority])],
      ['Status', escapeHtml(TICKET_STATUS_LABELS[options.ticket.status])],
      ['From', escapeHtml(senderLabel)],
    ];
    if (options.ticket.pageUrl) rows.push(['Page', escapeHtml(options.ticket.pageUrl)]);
    const env = formatTicketContextSummary(options.ticket.contextMeta);
    if (env) rows.push(['Environment', escapeHtml(env)]);
    const sections = [
      { html: emailDetailRows(rows) },
      { heading: 'Details', html: emailQuoteHtml(options.extra || options.ticket.description, brand) },
    ];
    if (options.ticket.contextMeta?.errorMessage) {
      sections.push({
        heading: 'Error message',
        html: emailQuoteHtml(options.ticket.contextMeta.errorMessage, brand),
      });
    }
    if (options.ticket.screenshotUrl) {
      sections.push({
        heading: 'Screenshot',
        html: `<p style="margin:0;"><a href="${escapeHtml(options.ticket.screenshotUrl)}">${escapeHtml(options.ticket.screenshotUrl)}</a></p>`,
      });
    }
    return await sendTemplateEmail(recipient, {
      subject: `Site feedback ${options.ticket.ticketNumber}: ${options.ticket.title}`,
      html: brandedEmailHtml(brand, {
        title: options.title,
        intro: options.intro,
        sections,
        cta: { label: 'Open in Studio', href: studioUrl },
      }),
      text: `${options.title}\n\n${options.ticket.ticketNumber} · ${options.ticket.title}\n${options.extra || options.ticket.description}\n\n${studioUrl}`,
    }, { replyTo: options.replyTo });
  } catch (error) {
    console.error('Failed to email site feedback notification:', error);
    return false;
  }
}

async function notifyVisitorUpdate(options: {
  to: string;
  replyTo?: string;
  ticket: DeveloperTicketRecord;
  message: string;
}): Promise<boolean> {
  const recipient = options.to.trim();
  if (!recipient) return false;
  try {
    const [brand, delivery] = await Promise.all([getEmailBrand(), getEmailDeliveryStatus()]);
    if (delivery.mode !== 'smtp') return false;
    const greeting = options.ticket.reporterName ? `Hi ${escapeHtml(options.ticket.reporterName)},` : 'Hi,';
    const siteHref = brand.siteUrl.replace(/\/$/, '') || '/';
    return await sendTemplateEmail(recipient, {
      subject: `Update on your report (${options.ticket.ticketNumber})`,
      html: brandedEmailHtml(brand, {
        title: 'Thanks for letting us know',
        intro: `${greeting}<br><br>We have an update on the site feedback you shared (${escapeHtml(options.ticket.ticketNumber)}):`,
        sections: [
          {
            html: emailDetailRows([
              ['Reference', escapeHtml(options.ticket.ticketNumber)],
              ['Status', escapeHtml(TICKET_STATUS_LABELS[options.ticket.status])],
            ]),
          },
          { heading: 'Update', html: emailQuoteHtml(options.message, brand) },
        ],
        cta: { label: `Visit ${brand.siteName}`, href: siteHref },
        closing: 'Reply to this email if you still run into trouble.',
      }),
      text: `Update on your report (${options.ticket.ticketNumber})\nStatus: ${TICKET_STATUS_LABELS[options.ticket.status]}\n\n${options.message}\n\n${siteHref}`,
    }, { replyTo: options.replyTo });
  } catch (error) {
    console.error('Failed to email visitor feedback update:', error);
    return false;
  }
}

async function insertTicketWithNumber(data: Omit<Prisma.DeveloperTicketCreateInput, 'ticketNumber'>) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const ticketNumber = await allocateTicketNumber();
    try {
      return await db.developerTicket.create({
        data: { ...data, ticketNumber },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002' && attempt < 2) {
        continue;
      }
      throw error;
    }
  }
  throw new Error('Could not assign a reference number. Try again.');
}

export async function createDeveloperTicket(
  actorEmail: string,
  input: TicketCreateInput,
  actorName?: string | null,
): Promise<{
  ticket: DeveloperTicketRecord;
  emailed: boolean;
  developerEmailConfigured: boolean;
  emailDeliveryMode: 'smtp' | 'log' | 'unconfigured';
}> {
  const payload = validateTicketCreateInput(input);
  const email = actorEmail.trim().toLowerCase();
  if (!email) throw new Error('Sign in with an email address to submit feedback.');

  const created = await insertTicketWithNumber({
    title: payload.title,
    description: payload.description,
    kind: payload.kind,
    priority: payload.priority,
    status: 'open',
    source: 'artist',
    pageUrl: payload.pageUrl,
    screenshotUrl: payload.screenshotUrl,
    reporterName: actorName?.trim() || null,
    createdByEmail: email,
    contextMeta: payload.contextMeta ? (payload.contextMeta as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
    comments: [],
  });

  const ticket = serializeTicket(created);
  const [to, delivery] = await Promise.all([developerEmail(), getEmailDeliveryStatus()]);
  const emailed = to
    ? await notifyStudioParty({
      to,
      replyTo: email,
      ticket,
      title: `New site ${TICKET_KIND_LABELS[ticket.kind].toLowerCase()} from Studio`,
      intro: `${escapeHtml(email)} reported something from Studio. Open it in Inbox → Site feedback to reply or update the status.`,
    })
    : false;

  return {
    ticket,
    emailed,
    developerEmailConfigured: Boolean(to),
    emailDeliveryMode: delivery.mode,
  };
}

export async function createVisitorFeedback(
  input: VisitorFeedbackInput,
): Promise<{ ticket: DeveloperTicketRecord; emailed: boolean }> {
  const payload = validateVisitorFeedbackInput(input);

  const created = await insertTicketWithNumber({
    title: payload.title,
    description: payload.description,
    kind: payload.kind,
    priority: 'normal',
    status: 'open',
    source: 'visitor',
    pageUrl: payload.pageUrl,
    screenshotUrl: null,
    reporterName: payload.reporterName,
    createdByEmail: payload.reporterEmail,
    contextMeta: payload.contextMeta ? (payload.contextMeta as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
    comments: [],
  });

  const ticket = serializeTicket(created);
  const to = (await developerEmail()) || (await fallbackSiteOwnerEmail());
  const emailed = to
    ? await notifyStudioParty({
      to,
      replyTo: payload.reporterEmail || undefined,
      ticket,
      title: `Visitor reported a site ${TICKET_KIND_LABELS[ticket.kind].toLowerCase()}`,
      intro: 'A visitor submitted feedback from the public site. Review it in Studio → Inbox → Site feedback.',
    })
    : false;

  return { ticket, emailed };
}

export async function updateDeveloperTicket(
  id: string,
  actorEmail: string,
  input: TicketUpdateInput,
): Promise<{ ticket: DeveloperTicketRecord; emailed: boolean; visitorEmailed: boolean }> {
  const existing = await db.developerTicket.findUnique({ where: { id } });
  if (!existing) throw new Error('Report not found.');

  const actor = actorEmail.trim().toLowerCase();
  if (!actor) throw new Error('Sign in with an email address to update a report.');

  const comments = parseTicketComments(existing.comments);
  const source = normalizeTicketSource(existing.source);
  let nextStatus: TicketStatus = normalizeTicketStatus(existing.status);
  let nextPriority: TicketPriority = normalizeTicketPriority(existing.priority);
  let nextKind: TicketKind = normalizeTicketKind(existing.kind);
  let changed = false;

  const requestedStatus = input.status != null && String(input.status).trim()
    ? normalizeTicketStatus(input.status)
    : null;
  if (requestedStatus && requestedStatus !== nextStatus) {
    nextStatus = requestedStatus;
    changed = true;
    comments.push(makeComment(actor, `Marked ${TICKET_STATUS_LABELS[nextStatus].toLowerCase()}.`, 'status', 'internal'));
  }

  const requestedPriority = input.priority != null && String(input.priority).trim()
    ? normalizeTicketPriority(input.priority)
    : null;
  if (requestedPriority && requestedPriority !== nextPriority) {
    nextPriority = requestedPriority;
    changed = true;
    comments.push(makeComment(actor, `Priority set to ${TICKET_PRIORITY_LABELS[nextPriority].toLowerCase()}.`, 'status', 'internal'));
  }

  const requestedKind = input.kind != null && String(input.kind).trim()
    ? normalizeTicketKind(input.kind)
    : null;
  if (requestedKind && requestedKind !== nextKind) {
    nextKind = requestedKind;
    changed = true;
  }

  const commentText = input.comment == null || String(input.comment).trim() === ''
    ? ''
    : validateTicketComment(input.comment);

  const shouldEmailVisitor = source === 'visitor' && Boolean(input.notifyReporter) && Boolean(existing.createdByEmail);

  if (commentText) {
    changed = true;
    comments.push(makeComment(actor, commentText, 'comment', shouldEmailVisitor ? 'reporter' : 'internal'));
  }

  if (!changed) {
    throw new Error('Add a note or change a field before saving.');
  }

  const updated = await db.developerTicket.update({
    where: { id },
    data: {
      status: nextStatus,
      priority: nextPriority,
      kind: nextKind,
      comments: comments as unknown as Prisma.InputJsonValue,
    },
  });
  const ticket = serializeTicket(updated);

  const developer = await developerEmail();
  const notifyDeveloper = Boolean(developer) && actor !== developer;
  let emailed = false;
  let visitorEmailed = false;

  if (notifyDeveloper) {
    emailed = await notifyStudioParty({
      to: developer,
      replyTo: actor,
      ticket,
      title: commentText ? 'New note on site feedback' : 'Site feedback updated',
      intro: `${escapeHtml(actor)} updated ${escapeHtml(ticket.ticketNumber)}.`,
      extra: commentText || `Status: ${TICKET_STATUS_LABELS[ticket.status]} · Priority: ${TICKET_PRIORITY_LABELS[ticket.priority]}`,
    }) || emailed;
  }

  if (source === 'artist' && ticket.createdByEmail && actor !== ticket.createdByEmail) {
    emailed = await notifyStudioParty({
      to: ticket.createdByEmail,
      replyTo: actor,
      ticket,
      title: commentText ? 'Reply on your site feedback' : 'Your site feedback was updated',
      intro: `${escapeHtml(actor)} updated ${escapeHtml(ticket.ticketNumber)}.`,
      extra: commentText || `Status is now ${TICKET_STATUS_LABELS[ticket.status]}.`,
    }) || emailed;
  }

  if (shouldEmailVisitor && ticket.createdByEmail) {
    const visitorMessage = commentText || `Your report has been marked ${TICKET_STATUS_LABELS[ticket.status].toLowerCase()}.`;
    visitorEmailed = await notifyVisitorUpdate({
      to: ticket.createdByEmail,
      replyTo: (await fallbackSiteOwnerEmail()) || actor,
      ticket,
      message: visitorMessage,
    });
  }

  return { ticket, emailed, visitorEmailed };
}

export async function deleteDeveloperTicket(id: string): Promise<void> {
  try {
    await db.developerTicket.delete({ where: { id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      throw new Error('Report not found.');
    }
    throw error;
  }
}
