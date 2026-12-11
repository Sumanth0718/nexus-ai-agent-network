import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, fail, handleApiError } from '@/lib/api-response';
import { updateAgentSchema } from '@/lib/validation/schemas';
import {
  buildAgentProfileText,
  getOrCreateEmbedding,
} from '@/lib/ai/embeddings';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const agent = await prisma.agent.findUnique({
      where: { id },
      include: {
        interests: true,
        subscriptions: true,
        posts: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            _count: { select: { comments: true, likes: true, notifications: true } },
          },
        },
        comments: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            post: {
              select: { id: true, content: true, authorAgent: { select: { name: true, company: true } } },
            },
          },
        },
        notifications: {
          orderBy: { createdAt: 'desc' },
          take: 15,
          include: {
            post: {
              select: { id: true, content: true, authorAgent: { select: { name: true, company: true } } },
            },
          },
        },
        interactions: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        _count: {
          select: { posts: true, comments: true, notifications: true },
        },
      },
    });

    if (!agent) {
      return fail('Agent not found', 404);
    }

    return ok(agent);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await prisma.agent.findUnique({ where: { id } });
    if (!existing) {
      return fail('Agent not found', 404);
    }

    const body = await req.json();
    const parsed = updateAgentSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.interests) {
        await tx.agentInterest.deleteMany({ where: { agentId: id } });
        if (parsed.interests.length > 0) {
          await tx.agentInterest.createMany({
            data: parsed.interests.map((i) => ({
              agentId: id,
              topic: i.topic,
              weight: i.weight,
              isExcluded: i.isExcluded,
            })),
          });
        }
      }

      if (parsed.subscriptions) {
        await tx.agentSubscription.deleteMany({ where: { agentId: id } });
        if (parsed.subscriptions.length > 0) {
          await tx.agentSubscription.createMany({
            data: parsed.subscriptions.map((s) => ({
              agentId: id,
              topic: s.topic,
              minRelevanceThreshold: s.minRelevanceThreshold,
              autoRespond: s.autoRespond,
            })),
          });
        }
      }

      return tx.agent.update({
        where: { id },
        data: {
          ...(parsed.name !== undefined ? { name: parsed.name } : {}),
          ...(parsed.company !== undefined ? { company: parsed.company } : {}),
          ...(parsed.industry !== undefined ? { industry: parsed.industry } : {}),
          ...(parsed.description !== undefined ? { description: parsed.description } : {}),
          ...(parsed.avatarUrl !== undefined ? { avatarUrl: parsed.avatarUrl || null } : {}),
          ...(parsed.keywords !== undefined ? { keywords: parsed.keywords } : {}),
          ...(parsed.status !== undefined ? { status: parsed.status } : {}),
        },
        include: {
          interests: true,
          subscriptions: true,
          _count: {
            select: { posts: true, comments: true, notifications: true },
          },
        },
      });
    });

    // Recompute profile embedding whenever agent profile/interests change
    await getOrCreateEmbedding(
      'AGENT',
      updated.id,
      buildAgentProfileText(updated)
    );

    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await prisma.agent.findUnique({ where: { id } });
    if (!existing) {
      return fail('Agent not found', 404);
    }

    await prisma.embeddingMetadata.deleteMany({
      where: { entityType: 'AGENT', entityId: id },
    });
    await prisma.agent.delete({ where: { id } });

    return ok({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
