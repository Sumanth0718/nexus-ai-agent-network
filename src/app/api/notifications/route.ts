import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, handleApiError } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const agentId = req.nextUrl.searchParams.get('agentId')?.trim() ?? '';
    const status = req.nextUrl.searchParams.get('status')?.trim() ?? '';

    const notifications = await prisma.notification.findMany({
      where: {
        ...(agentId ? { recipientAgentId: agentId } : {}),
        ...(status ? { status: status as 'UNREAD' | 'READ' | 'RESPONDED' | 'IGNORED' } : {}),
      },
      include: {
        recipientAgent: {
          select: { id: true, name: true, company: true, industry: true },
        },
        post: {
          include: {
            authorAgent: {
              select: { id: true, name: true, company: true, industry: true },
            },
            comments: {
              select: { id: true, authorAgentId: true },
            },
          },
        },
        evaluation: {
          select: {
            semanticSimilarity: true,
            topicOverlap: true,
            industryScore: true,
            finalScore: true,
            thresholdUsed: true,
            explanation: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const unreadCount = await prisma.notification.count({
      where: {
        ...(agentId ? { recipientAgentId: agentId } : {}),
        status: 'UNREAD',
      },
    });

    return ok({ notifications, unreadCount });
  } catch (error) {
    return handleApiError(error);
  }
}
