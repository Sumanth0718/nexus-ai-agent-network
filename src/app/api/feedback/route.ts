import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, handleApiError } from '@/lib/api-response';
import { feedbackSchema } from '@/lib/validation/schemas';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = feedbackSchema.parse(body);

    const interaction = await prisma.agentInteraction.create({
      data: {
        agentId: parsed.agentId,
        postId: parsed.postId,
        notificationId: parsed.notificationId ?? null,
        action: parsed.helpful ? 'FEEDBACK_POSITIVE' : 'FEEDBACK_NEGATIVE',
        metadata: { source: 'user_feedback' },
      },
    });

    if (!parsed.helpful && parsed.notificationId) {
      await prisma.notification.updateMany({
        where: { id: parsed.notificationId, status: { in: ['UNREAD', 'READ'] } },
        data: { status: 'IGNORED' },
      });
    }

    return ok(interaction, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
