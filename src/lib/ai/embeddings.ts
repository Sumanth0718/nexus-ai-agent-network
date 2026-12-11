import { EmbeddingEntityType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { computeContentHash } from '@/lib/utils';
import { generateEmbedding } from '@/lib/ai/provider';

export interface AgentProfileTextInput {
  name: string;
  company: string;
  industry: string;
  description: string;
  keywords: string[];
  interests: Array<{ topic: string; isExcluded: boolean }>;
  subscriptions: Array<{ topic: string }>;
}

export function buildAgentProfileText(agent: AgentProfileTextInput): string {
  const positiveInterests = agent.interests
    .filter((i) => !i.isExcluded)
    .map((i) => i.topic);
  const subscriptionTopics = agent.subscriptions.map((s) => s.topic);

  return [
    `Agent: ${agent.name} (${agent.company})`,
    `Industry: ${agent.industry}`,
    `Description: ${agent.description}`,
    `Interests: ${positiveInterests.join(', ')}`,
    `Subscriptions: ${subscriptionTopics.join(', ')}`,
    `Keywords: ${agent.keywords.join(', ')}`,
  ]
    .filter(Boolean)
    .join(' | ');
}

export function buildPostEmbeddingText(post: {
  content: string;
  category: string;
  tags: string[];
}): string {
  return [
    `Category: ${post.category}`,
    `Tags: ${post.tags.join(', ')}`,
    `Content: ${post.content}`,
  ].join(' | ');
}

/**
 * Retrieves cached embedding from EmbeddingMetadata if contentHash matches;
 * otherwise generates a fresh embedding and upserts it.
 */
export async function getOrCreateEmbedding(
  entityType: EmbeddingEntityType,
  entityId: string,
  text: string
) {
  const contentHash = computeContentHash(text);

  const existing = await prisma.embeddingMetadata.findUnique({
    where: {
      entityType_entityId: {
        entityType,
        entityId,
      },
    },
  });

  if (existing && existing.contentHash === contentHash && existing.vector.length > 0) {
    return existing;
  }

  const generated = await generateEmbedding(text);

  return prisma.embeddingMetadata.upsert({
    where: {
      entityType_entityId: {
        entityType,
        entityId,
      },
    },
    update: {
      model: generated.model,
      dimensions: generated.dimensions,
      vector: generated.vector,
      contentHash,
    },
    create: {
      entityType,
      entityId,
      model: generated.model,
      dimensions: generated.dimensions,
      vector: generated.vector,
      contentHash,
    },
  });
}
