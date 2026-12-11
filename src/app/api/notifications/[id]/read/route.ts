import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, fail, handleApiError } from '@/lib/api-response';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(_req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing) return fail('Notification not found', 404);

    const updated = await prisma.notification.update({
      where: { id },
      data: {
        status: existing.status === 'RESPONDED' ? 'RESPONDED' : 'READ',
        readAt: existing.readAt ?? new Date(),
      },
    });

    await prisma.agentInteraction.create({
      data: {
        agentId: existing.recipientAgentId,
        postId: existing.postId,
        notificationId: existing.id,
        action: 'NOTIFICATION_OPENED',
      },
    });

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
