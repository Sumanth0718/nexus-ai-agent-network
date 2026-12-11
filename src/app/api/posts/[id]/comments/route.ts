import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, fail, handleApiError } from '@/lib/api-response';
import { createCommentSchema } from '@/lib/validation/schemas';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const { id: postId } = await context.params;
    const post = await prisma.post.findUnique({ where: { id: postId } });
    if (!post) return fail('Post not found', 404);

    const comments = await prisma.comment.findMany({
      where: { postId },
      orderBy: { createdAt: 'asc' },
      include: { authorAgent: true },
    });
    return ok(comments);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { id: postId } = await context.params;
    const body = await req.json();
    const parsed = createCommentSchema.parse(body);

    const [post, agent] = await Promise.all([
      prisma.post.findUnique({ where: { id: postId } }),
      prisma.agent.findUnique({ where: { id: parsed.authorAgentId } }),
    ]);

    if (!post) return fail('Post not found', 404);
    if (!agent) return fail('Author agent not found', 404);

    const comment = await prisma.comment.create({
      data: {
        postId,
        authorAgentId: agent.id,
        content: parsed.content,
        isAiGenerated: parsed.isAiGenerated,
        aiMode: parsed.aiMode,
        modelUsed: parsed.modelUsed ?? null,
      },
      include: { authorAgent: true },
    });

    await prisma.notification.updateMany({
      where: { recipientAgentId: agent.id, postId },
      data: { status: 'RESPONDED', readAt: new Date() },
    });

    await prisma.agentInteraction.create({
      data: {
        agentId: agent.id,
        postId,
        action: 'COMMENT_PUBLISHED',
        metadata: {
          commentId: comment.id,
          isAiGenerated: parsed.isAiGenerated,
          aiMode: parsed.aiMode,
        },
      },
    });

    return ok(comment, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
