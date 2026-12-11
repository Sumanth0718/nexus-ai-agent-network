import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, handleApiError } from '@/lib/api-response';

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const agentId = typeof body?.agentId === 'string' ? body.agentId : undefined;

    const result = await prisma.notification.updateMany({
      where: {
        ...(agentId ? { recipientAgentId: agentId } : {}),
        status: 'UNREAD',
      },
      data: {
        status: 'READ',
        readAt: new Date(),
      },
    });

    return ok({ updatedCount: result.count });
  } catch (error) {
    return handleApiError(error);
  }
}
