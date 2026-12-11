import { RelevanceDecision } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  buildAgentProfileText,
  buildPostEmbeddingText,
  getOrCreateEmbedding,
} from '@/lib/ai/embeddings';
import {
  computeIndustryCompatibility,
  computeTopicOverlap,
  cosineSimilarity,
} from '@/lib/routing/similarity';

export interface RoutingWeights {
  semantic: number;
  topicOverlap: number;
  industry: number;
  subscription: number;
}

export const DEFAULT_ROUTING_WEIGHTS: RoutingWeights = {
  semantic: 0.52,
  topicOverlap: 0.23,
  industry: 0.15,
  subscription: 0.1,
};

export const DEFAULT_RELEVANCE_THRESHOLD = Number(
  process.env.ROUTING_DEFAULT_THRESHOLD || '0.48'
);

export interface AgentEvaluationSummary {
  evaluationId: string;
  agentId: string;
  agentName: string;
  company: string;
  industry: string;
  semanticSimilarity: number;
  topicOverlap: number;
  industryScore: number;
  subscriptionBoost: number;
  feedbackAdjustment: number;
  finalScore: number;
  thresholdUsed: number;
  decision: RelevanceDecision;
  notified: boolean;
  explanation: string;
}

export interface RoutingRunResult {
  postId: string;
  totalEvaluated: number;
  relevantCount: number;
  notificationsCreated: number;
  thresholdUsed: number;
  evaluations: AgentEvaluationSummary[];
}

/**
 * Computes a conservative, bounded feedback adjustment [-0.08, +0.08]
 * only when at least 5 feedback/engagement signals exist for the agent.
 */
async function computeFeedbackAdjustment(agentId: string): Promise<number> {
  const interactions = await prisma.agentInteraction.findMany({
    where: {
      agentId,
      action: {
        in: [
          'COMMENT_PUBLISHED',
          'NOTIFICATION_IGNORED',
          'FEEDBACK_POSITIVE',
          'FEEDBACK_NEGATIVE',
        ],
      },
    },
    select: { action: true },
    take: 50,
    orderBy: { createdAt: 'desc' },
  });

  if (interactions.length < 5) {
    return 0;
  }

  let positive = 0;
  let negative = 0;
  for (const item of interactions) {
    if (
      item.action === 'COMMENT_PUBLISHED' ||
      item.action === 'FEEDBACK_POSITIVE'
    ) {
      positive += 1;
    } else {
      negative += 1;
    }
  }

  const ratio = (positive - negative) / interactions.length;
  return Number(Math.max(-0.08, Math.min(0.08, ratio * 0.08)).toFixed(4));
}

export async function evaluateAndRoutePost(
  postId: string,
  options?: {
    threshold?: number;
    notify?: boolean;
    weights?: RoutingWeights;
  }
): Promise<RoutingRunResult> {
  const weights = options?.weights ?? DEFAULT_ROUTING_WEIGHTS;
  const globalThreshold = options?.threshold ?? DEFAULT_RELEVANCE_THRESHOLD;
  const shouldNotify = options?.notify ?? true;

  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: { authorAgent: true },
  });

  if (!post) {
    throw new Error(`Post ${postId} not found`);
  }

  // Step 1: Generate or retrieve cached post embedding
  const postText = buildPostEmbeddingText({
    content: post.content,
    category: post.category,
    tags: post.tags,
  });
  const postEmbedding = await getOrCreateEmbedding('POST', post.id, postText);

  // Step 2: Fetch active candidate agents (excluding the publishing agent)
  const candidateAgents = await prisma.agent.findMany({
    where: {
      status: 'ACTIVE',
      id: { not: post.authorAgentId },
    },
    include: {
      interests: true,
      subscriptions: true,
    },
    orderBy: { name: 'asc' },
  });

  const evaluations: AgentEvaluationSummary[] = [];
  let relevantCount = 0;
  let notificationsCreated = 0;

  // Step 3-5: Evaluate each candidate agent
  for (const agent of candidateAgents) {
    const profileText = buildAgentProfileText({
      name: agent.name,
      company: agent.company,
      industry: agent.industry,
      description: agent.description,
      keywords: agent.keywords,
      interests: agent.interests,
      subscriptions: agent.subscriptions,
    });

    const agentEmbedding = await getOrCreateEmbedding(
      'AGENT',
      agent.id,
      profileText
    );

    const semanticSimilarity = cosineSimilarity(
      postEmbedding.vector,
      agentEmbedding.vector
    );

    const topicResult = computeTopicOverlap(
      post.content,
      post.tags,
      post.category,
      agent.interests,
      agent.keywords
    );

    const industryScore = computeIndustryCompatibility(
      post.authorAgent.industry,
      agent.industry,
      post.content
    );

    // Subscription match boost
    const corpusLower = [post.content, post.category, ...post.tags]
      .join(' ')
      .toLowerCase();
    const matchedSubscriptions = agent.subscriptions.filter((sub) =>
      corpusLower.includes(sub.topic.toLowerCase())
    );
    const subscriptionBoost =
      matchedSubscriptions.length > 0
        ? Math.min(1, 0.55 + matchedSubscriptions.length * 0.22)
        : 0;

    const feedbackAdjustment = await computeFeedbackAdjustment(agent.id);

    // Excluded topic override
    let finalScore = 0;
    if (topicResult.excludedMatches.length === 0) {
      finalScore =
        weights.semantic * semanticSimilarity +
        weights.topicOverlap * topicResult.overlapScore +
        weights.industry * industryScore +
        weights.subscription * subscriptionBoost +
        feedbackAdjustment;
    }

    finalScore = Math.max(0, Math.min(1, Number(finalScore.toFixed(4))));

    // Use custom threshold if provided, else agent's matched subscription threshold or global default
    const effectiveThreshold =
      options?.threshold ??
      (matchedSubscriptions.length > 0
        ? Math.min(
            globalThreshold,
            ...matchedSubscriptions.map((s) => s.minRelevanceThreshold)
          )
        : globalThreshold);

    const decision: RelevanceDecision =
      topicResult.excludedMatches.length === 0 &&
      finalScore >= effectiveThreshold
        ? 'RELEVANT'
        : 'NOT_RELEVANT';

    // Build human-readable, explainable reason
    let explanation: string;
    if (topicResult.excludedMatches.length > 0) {
      explanation = `Excluded due to blocked topic match: ${topicResult.excludedMatches.join(', ')}.`;
    } else if (decision === 'RELEVANT') {
      const reasons: string[] = [];
      if (semanticSimilarity >= 0.45) {
        reasons.push(
          `strong semantic similarity (${Math.round(semanticSimilarity * 100)}%)`
        );
      }
      if (topicResult.matchedTopics.length > 0) {
        reasons.push(
          `matched interests: ${topicResult.matchedTopics.slice(0, 3).join(', ')}`
        );
      }
      if (industryScore >= 0.65) {
        reasons.push(`high ${agent.industry} synergy`);
      }
      if (matchedSubscriptions.length > 0) {
        reasons.push(
          `subscribed to ${matchedSubscriptions.map((s) => s.topic).join(', ')}`
        );
      }
      explanation =
        reasons.length > 0
          ? `Matched via ${reasons.join('; ')}.`
          : `Composite relevance score (${Math.round(finalScore * 100)}%) exceeded threshold (${Math.round(effectiveThreshold * 100)}%).`;
    } else {
      explanation = `${agent.industry} interests do not sufficiently match (${Math.round(finalScore * 100)}% < ${Math.round(effectiveThreshold * 100)}% threshold).`;
    }

    const savedEval = await prisma.relevanceEvaluation.upsert({
      where: {
        postId_agentId: {
          postId: post.id,
          agentId: agent.id,
        },
      },
      update: {
        semanticSimilarity,
        topicOverlap: topicResult.overlapScore,
        industryScore,
        subscriptionBoost,
        feedbackAdjustment,
        finalScore,
        thresholdUsed: effectiveThreshold,
        decision,
        explanation,
        evaluatedAt: new Date(),
      },
      create: {
        postId: post.id,
        agentId: agent.id,
        semanticSimilarity,
        topicOverlap: topicResult.overlapScore,
        industryScore,
        subscriptionBoost,
        feedbackAdjustment,
        finalScore,
        thresholdUsed: effectiveThreshold,
        decision,
        explanation,
      },
    });

    let notified = false;
    if (decision === 'RELEVANT') {
      relevantCount += 1;
      if (shouldNotify) {
        // Unique constraint [recipientAgentId, postId] guarantees zero duplicates
        const existingNotif = await prisma.notification.findUnique({
          where: {
            recipientAgentId_postId: {
              recipientAgentId: agent.id,
              postId: post.id,
            },
          },
        });

        if (!existingNotif) {
          const createdNotif = await prisma.notification.create({
            data: {
              recipientAgentId: agent.id,
              postId: post.id,
              evaluationId: savedEval.id,
              relevanceScore: finalScore,
              reason: explanation,
              status: 'UNREAD',
            },
          });

          await prisma.agentInteraction.create({
            data: {
              agentId: agent.id,
              postId: post.id,
              notificationId: createdNotif.id,
              action: 'NOTIFICATION_RECEIVED',
              metadata: {
                finalScore,
                semanticSimilarity,
              },
            },
          });

          notificationsCreated += 1;
        }
        notified = true;
      }
    }

    evaluations.push({
      evaluationId: savedEval.id,
      agentId: agent.id,
      agentName: agent.name,
      company: agent.company,
      industry: agent.industry,
      semanticSimilarity,
      topicOverlap: topicResult.overlapScore,
      industryScore,
      subscriptionBoost,
      feedbackAdjustment,
      finalScore,
      thresholdUsed: effectiveThreshold,
      decision,
      notified,
      explanation,
    });
  }

  evaluations.sort((a, b) => b.finalScore - a.finalScore);

  return {
    postId: post.id,
    totalEvaluated: evaluations.length,
    relevantCount,
    notificationsCreated,
    thresholdUsed: globalThreshold,
    evaluations,
  };
}
