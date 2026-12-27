import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { ApiError } from '@/lib/api-error-handler';
import {
  createDeveloperTicket,
  getDeveloperTicketSettings,
  listDeveloperTickets,
} from '@/lib/developer-tickets';

function handleError(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  const message = error instanceof Error ? error.message : fallback;
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const status = request.nextUrl.searchParams.get('status');
    const source = request.nextUrl.searchParams.get('source');
    const [tickets, settings] = await Promise.all([
      listDeveloperTickets({ status, source }),
      getDeveloperTicketSettings(),
    ]);
    return NextResponse.json({ tickets, ...settings });
  } catch (error) {
    return handleError(error, 'Failed to load site feedback');
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin();
    const body = await request.json();
    const result = await createDeveloperTicket(
      session.user.email || '',
      body,
      session.user.name || null,
    );
    return NextResponse.json(result);
  } catch (error) {
    return handleError(error, 'Failed to submit site feedback');
  }
}
