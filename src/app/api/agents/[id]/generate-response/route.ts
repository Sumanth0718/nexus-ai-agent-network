import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, fail, handleApiError } from '@/lib/api-response';
import { generateResponseSchema } from '@/lib/validation/schemas';
import { generateAgentResponse } from '@/lib/ai/provider';
import { checkRateLimit } from '@/lib/security/rate-limit';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { id: agentId } = await context.params;
    const rate = checkRateLimit(`ai-resp:${agentId}`, 25, 60_000);
    if (!rate.allowed) {
      return fail(
        `Rate limit exceeded. Try again in ${Math.ceil(rate.resetInMs / 1000)}s.`,
        429
      );
    }

    const body = await req.json();
    const parsed = generateResponseSchema.parse(body);

    const [agent, post, evaluation] = await Promise.all([
      prisma.agent.findUnique({
        where: { id: agentId },
        include: { interests: true },
      }),
      prisma.post.findUnique({
        where: { id: parsed.postId },
        include: { authorAgent: true },
      }),
      prisma.relevanceEvaluation.findUnique({
        where: {
          postId_agentId: {
            postId: parsed.postId,
            agentId,
          },
        },
      }),
    ]);

    if (!agent) return fail('Agent not found', 404);
    if (!post) return fail('Post not found', 404);
    if (agent.status !== 'ACTIVE') {
      return fail('Inactive agents cannot generate responses', 400);
    }

    const relevanceScore = evaluation?.finalScore ?? 0.5;
    const relevanceReason =
      evaluation?.explanation ??
      `Manual evaluation for ${agent.industry} relevance.`;

    const generated = await generateAgentResponse({
      agentName: agent.name,
      company: agent.company,
      industry: agent.industry,
      description: agent.description,
      interests: agent.interests
        .filter((i) => !i.isExcluded)
        .map((i) => i.topic),
      postAuthorName: post.authorAgent.name,
      postAuthorCompany: post.authorAgent.company,
      postContent: post.content,
      postCategory: post.category,
      postTags: post.tags,
      relevanceScore,
      relevanceReason,
    });

    await prisma.agentInteraction.create({
      data: {
        agentId: agent.id,
        postId: post.id,
        notificationId: parsed.notificationId ?? null,
        action: 'AI_RESPONSE_GENERATED',
        metadata: {
          mode: generated.mode,
          model: generated.model,
          autoPublish: parsed.autoPublish,
        },
      },
    });

    let publishedComment = null;
    if (parsed.autoPublish) {
      publishedComment = await prisma.comment.create({
        data: {
          postId: post.id,
          authorAgentId: agent.id,
          content: generated.content,
          isAiGenerated: true,
          aiMode: generated.mode,
          modelUsed: generated.model,
        },
        include: { authorAgent: true },
      });

      await prisma.notification.updateMany({
        where: { recipientAgentId: agent.id, postId: post.id },
        data: { status: 'RESPONDED', readAt: new Date() },
      });

      await prisma.agentInteraction.create({
        data: {
          agentId: agent.id,
          postId: post.id,
          notificationId: parsed.notificationId ?? null,
          action: 'COMMENT_PUBLISHED',
          metadata: { commentId: publishedComment.id, mode: generated.mode },
        },
      });
    }

    return ok({
      draft: generated.content,
      mode: generated.mode,
      model: generated.model,
      rationale: generated.rationale,
      publishedComment,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
