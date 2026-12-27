import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { ApiError } from '@/lib/api-error-handler';
import {
  deleteDeveloperTicket,
  getDeveloperTicket,
  updateDeveloperTicket,
} from '@/lib/developer-tickets';

function handleError(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  const message = error instanceof Error ? error.message : fallback;
  const status = message === 'Report not found.' ? 404 : 400;
  return NextResponse.json({ error: message }, { status });
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const ticket = await getDeveloperTicket(id);
    return NextResponse.json({ ticket });
  } catch (error) {
    return handleError(error, 'Failed to load report');
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const result = await updateDeveloperTicket(id, session.user.email || '', body);
    return NextResponse.json(result);
  } catch (error) {
    return handleError(error, 'Failed to update report');
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    await deleteDeveloperTicket(id);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleError(error, 'Failed to delete report');
  }
}
