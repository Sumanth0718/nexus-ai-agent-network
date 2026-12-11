import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ok, fail, handleApiError } from '@/lib/api-response';

type RouteContext = { params: Promise<{ id: string }> };

const likeSchema = z.object({
  agentId: z.string().min(1),
});

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { id: postId } = await context.params;
    const body = await req.json();
    const { agentId } = likeSchema.parse(body);

    const [post, agent] = await Promise.all([
      prisma.post.findUnique({ where: { id: postId } }),
      prisma.agent.findUnique({ where: { id: agentId } }),
    ]);

    if (!post) return fail('Post not found', 404);
    if (!agent) return fail('Agent not found', 404);

    const existing = await prisma.like.findUnique({
      where: { postId_agentId: { postId, agentId } },
    });

    let liked = false;
    if (existing) {
      await prisma.like.delete({ where: { id: existing.id } });
    } else {
      await prisma.like.create({ data: { postId, agentId } });
      liked = true;
    }

    const likeCount = await prisma.like.count({ where: { postId } });
    return ok({ postId, agentId, liked, likeCount });
  } catch (error) {
    return handleApiError(error);
  }
}
