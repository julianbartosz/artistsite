import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { db } from '@/lib/db';
import { createVisitorFeedback } from '@/lib/developer-tickets';

const RATE_LIMIT_WINDOW_MS = 5 * 60_000;
const RATE_LIMIT_MAX_REQUESTS = 4;

function ipHash(ip: string): string {
  return createHash('sha256').update(ip).digest('hex');
}

function parseProperties(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value !== 'string') return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

async function isRateLimited(ip: string): Promise<boolean> {
  const hashedIp = ipHash(ip);
  const since = new Date(Date.now() - RATE_LIMIT_WINDOW_MS);
  const attempts = await db.analyticsEvent.findMany({
    where: {
      eventName: 'site_feedback_attempt',
      timestamp: { gte: since },
    },
    select: { properties: true },
    take: 100,
  });

  const recentAttempts = attempts.filter((event) => parseProperties(event.properties).ip_hash === hashedIp).length;
  if (recentAttempts >= RATE_LIMIT_MAX_REQUESTS) return true;

  await db.analyticsEvent.create({
    data: {
      eventName: 'site_feedback_attempt',
      properties: JSON.stringify({ ip_hash: hashedIp }),
      timestamp: new Date(),
    },
  });

  return false;
}

async function resolveSessionUser(): Promise<{ name?: string | null; email?: string | null } | null> {
  try {
    const { getServerSession } = await import('next-auth');
    const { authOptions } = await import('@/lib/auth');
    const session = await getServerSession(authOptions);
    return session?.user ?? null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const forwarded = request.headers.get('x-forwarded-for');
    const ip = forwarded ? forwarded.split(',')[0].trim() : request.headers.get('x-real-ip') || 'unknown';
    const skipRateLimit = process.env.PLAYWRIGHT_E2E === 'true'
      || (process.env.NODE_ENV !== 'production' && request.headers.get('x-e2e-test') === 'true');

    if (!skipRateLimit && await isRateLimited(ip)) {
      return NextResponse.json(
        { error: 'Too many reports sent recently. Please wait a few minutes and try again.' },
        { status: 429 },
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    // Silent honeypot for automated bots
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      return NextResponse.json({ ok: true, referenceNumber: '#0000' });
    }

    const sessionUser = await resolveSessionUser();
    const reporterName = typeof body.reporterName === 'string' && body.reporterName.trim()
      ? body.reporterName
      : sessionUser?.name || null;
    const reporterEmail = typeof body.reporterEmail === 'string' && body.reporterEmail.trim()
      ? body.reporterEmail
      : sessionUser?.email || null;

    const { ticket } = await createVisitorFeedback({
      title: body.title,
      description: body.description,
      kind: body.kind,
      pageUrl: body.pageUrl,
      reporterName,
      reporterEmail,
      contextMeta: body.contextMeta,
    });

    return NextResponse.json({
      ok: true,
      referenceNumber: ticket.ticketNumber,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not send your report right now.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
