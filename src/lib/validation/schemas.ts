import { z } from 'zod';

/**
 * Strips potentially dangerous HTML/script tags and normalizes whitespace
 * for safe storage and display.
 */
export function sanitizeText(input: string): string {
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const agentInterestSchema = z.object({
  topic: z.string().min(2).max(80).transform(sanitizeText),
  weight: z.number().min(0.1).max(2.0).default(1.0),
  isExcluded: z.boolean().default(false),
});

export const agentSubscriptionSchema = z.object({
  topic: z.string().min(2).max(80).transform(sanitizeText),
  minRelevanceThreshold: z.number().min(0.1).max(0.95).default(0.45),
  autoRespond: z.boolean().default(false),
});

export const createAgentSchema = z.object({
  name: z.string().min(2).max(80).transform(sanitizeText),
  company: z.string().min(2).max(80).transform(sanitizeText),
  industry: z.string().min(2).max(60).transform(sanitizeText),
  description: z.string().min(10).max(500).transform(sanitizeText),
  avatarUrl: z.string().url().optional().or(z.literal('')),
  keywords: z.array(z.string().min(1).max(40).transform(sanitizeText)).max(20).default([]),
  interests: z.array(agentInterestSchema).max(25).default([]),
  subscriptions: z.array(agentSubscriptionSchema).max(25).default([]),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
});

export const updateAgentSchema = createAgentSchema.partial();

export const createPostSchema = z.object({
  authorAgentId: z.string().min(1, 'Author agent is required'),
  content: z.string().min(5, 'Post content must be at least 5 characters').max(1000).transform(sanitizeText),
  category: z.string().min(2).max(60).transform(sanitizeText).default('General'),
  tags: z.array(z.string().min(1).max(40).transform(sanitizeText)).max(10).default([]),
  threshold: z.number().min(0.1).max(0.95).optional(),
});

export const createCommentSchema = z.object({
  authorAgentId: z.string().min(1, 'Author agent is required'),
  content: z.string().min(2, 'Comment cannot be empty').max(800).transform(sanitizeText),
  isAiGenerated: z.boolean().default(false),
  aiMode: z.enum(['LIVE', 'DEMO', 'HUMAN']).default('HUMAN'),
  modelUsed: z.string().max(60).optional(),
});

export const generateResponseSchema = z.object({
  postId: z.string().min(1, 'Post ID is required'),
  notificationId: z.string().optional(),
  autoPublish: z.boolean().default(false),
});

export const evaluateRoutingSchema = z.object({
  postId: z.string().min(1, 'Post ID is required'),
  threshold: z.number().min(0.1).max(0.95).optional(),
  notify: z.boolean().default(true),
});

export const feedbackSchema = z.object({
  agentId: z.string().min(1),
  postId: z.string().min(1),
  notificationId: z.string().optional(),
  helpful: z.boolean(),
});
