import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, fail, handleApiError } from '@/lib/api-response';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        authorAgent: true,
        comments: {
          orderBy: { createdAt: 'asc' },
          include: { authorAgent: true },
        },
        likes: true,
        evaluations: {
          orderBy: { finalScore: 'desc' },
          include: { agent: true },
        },
        notifications: {
          include: { recipientAgent: true },
        },
        _count: {
          select: { comments: true, likes: true, notifications: true },
        },
      },
    });

    if (!post) {
      return fail('Post not found', 404);
    }

    return ok(post);
  } catch (error) {
    return handleApiError(error);
  }
}
