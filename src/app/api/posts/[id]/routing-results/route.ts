import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, fail, handleApiError } from '@/lib/api-response';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const { id: postId } = await context.params;
    const post = await prisma.post.findUnique({
      where: { id: postId },
      include: { authorAgent: true },
    });
    if (!post) return fail('Post not found', 404);

    const [evaluations, notifications, embedding] = await Promise.all([
      prisma.relevanceEvaluation.findMany({
        where: { postId },
        include: {
          agent: {
            select: { id: true, name: true, company: true, industry: true },
          },
          notification: {
            select: { id: true, status: true, createdAt: true },
          },
        },
        orderBy: { finalScore: 'desc' },
      }),
      prisma.notification.findMany({
        where: { postId },
        select: { recipientAgentId: true, status: true },
      }),
      prisma.embeddingMetadata.findUnique({
        where: { entityType_entityId: { entityType: 'POST', entityId: postId } },
        select: { model: true, dimensions: true, contentHash: true, updatedAt: true },
      }),
    ]);

    return ok({
      post,
      embedding,
      evaluations,
      notifiedCount: notifications.length,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
