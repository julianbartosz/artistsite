import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { ApiError } from '@/lib/api-error-handler';
import {
  getOwnershipHandoffSnapshot,
  inviteArtistToStudio,
  saveOwnershipHandoffState,
  verifyAndSyncStripeWebhook,
} from '@/lib/ownership-handoff';
import {
  EXTERNAL_SERVICE_IDS,
  HANDOFF_CHECKLIST_IDS,
  HandoffStageSchema,
} from '@/lib/ownership-handoff-shared';

const PutOwnershipSchema = z.object({
  targetOwnerName: z.string().trim().max(120).optional(),
  targetOwnerEmail: z.string().trim().max(160).optional(),
  serviceUpdate: z
    .object({
      id: z.enum(EXTERNAL_SERVICE_IDS),
      status: HandoffStageSchema,
      ownerLabel: z.string().trim().max(160).optional(),
      note: z.string().trim().max(400).optional(),
    })
    .optional(),
  checklistUpdate: z
    .object({
      id: z.enum(HANDOFF_CHECKLIST_IDS),
      completed: z.boolean(),
    })
    .optional(),
});

const PostOwnershipSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('verify_stripe'),
    syncWebhook: z.boolean().optional().default(true),
    rotateWebhook: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal('refresh_live_checks'),
  }),
  z.object({
    action: z.literal('invite_owner'),
    name: z.string().trim().max(120).optional(),
    email: z.string().trim().min(3).max(160),
  }),
]);

export async function GET(request: NextRequest) {
  try {
    const session = await requireAdmin();
    const verify = request.nextUrl.searchParams.get('verify') === '1';
    const snapshot = await getOwnershipHandoffSnapshot(session.user.email || null, {
      runLiveStripeCheck: verify,
      runDnsCheck: true,
    });
    return NextResponse.json(snapshot);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load ownership handoff status' },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireAdmin();
    const payload = PutOwnershipSchema.parse(await request.json());
    await saveOwnershipHandoffState(payload, session.user.email || null);
    const snapshot = await getOwnershipHandoffSnapshot(session.user.email || null, {
      runLiveStripeCheck: false,
      runDnsCheck: true,
    });
    return NextResponse.json(snapshot);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid ownership update payload', details: error.issues }, { status: 400 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update ownership handoff status' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin();
    const payload = PostOwnershipSchema.parse(await request.json());

    if (payload.action === 'invite_owner') {
      const originFallback = request.nextUrl.origin;
      const result = await inviteArtistToStudio(
        {
          name: payload.name,
          email: payload.email,
          originFallback,
        },
        session.user.email || null,
      );
      const snapshot = await getOwnershipHandoffSnapshot(session.user.email || null, {
        runLiveStripeCheck: false,
        runDnsCheck: true,
      });
      return NextResponse.json({
        snapshot,
        inviteUrl: result.inviteUrl,
        emailSent: result.emailSent,
        emailMode: result.emailMode,
        alreadyHasAccount: result.alreadyHasAccount,
      });
    }

    if (payload.action === 'verify_stripe') {
      const verification = await verifyAndSyncStripeWebhook({
        syncWebhook: payload.syncWebhook,
        rotateWebhook: payload.rotateWebhook,
      });
      const snapshot = await getOwnershipHandoffSnapshot(session.user.email || null, {
        runLiveStripeCheck: false,
        runDnsCheck: true,
      });
      snapshot.payments.verification = verification;
      return NextResponse.json(snapshot, { status: verification.verified ? 200 : 400 });
    }

    const snapshot = await getOwnershipHandoffSnapshot(session.user.email || null, {
      runLiveStripeCheck: true,
      runDnsCheck: true,
    });
    return NextResponse.json(snapshot);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid ownership action payload', details: error.issues }, { status: 400 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to run ownership check' },
      { status: 500 },
    );
  }
}
