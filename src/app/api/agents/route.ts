import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, fail, handleApiError } from '@/lib/api-response';
import { createAgentSchema } from '@/lib/validation/schemas';
import { slugify } from '@/lib/utils';
import {
  buildAgentProfileText,
  getOrCreateEmbedding,
} from '@/lib/ai/embeddings';

export async function GET(req: NextRequest) {
  try {
    const search = req.nextUrl.searchParams.get('search')?.trim() ?? '';
    const industry = req.nextUrl.searchParams.get('industry')?.trim() ?? '';
    const status = req.nextUrl.searchParams.get('status')?.trim() ?? '';

    const agents = await prisma.agent.findMany({
      where: {
        ...(status === 'ACTIVE' || status === 'INACTIVE' ? { status } : {}),
        ...(industry ? { industry: { contains: industry, mode: 'insensitive' } } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { company: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        interests: true,
        subscriptions: true,
        _count: {
          select: {
            posts: true,
            comments: true,
            notifications: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return ok(agents);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createAgentSchema.parse(body);

    const baseSlug = slugify(parsed.name) || 'agent';
    const existingSlug = await prisma.agent.findUnique({
      where: { slug: baseSlug },
    });
    const slug = existingSlug
      ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`
      : baseSlug;

    const agent = await prisma.agent.create({
      data: {
        name: parsed.name,
        slug,
        company: parsed.company,
        industry: parsed.industry,
        description: parsed.description,
        avatarUrl: parsed.avatarUrl || null,
        keywords: parsed.keywords,
        status: parsed.status,
        interests: {
          create: parsed.interests.map((i) => ({
            topic: i.topic,
            weight: i.weight,
            isExcluded: i.isExcluded,
          })),
        },
        subscriptions: {
          create: parsed.subscriptions.map((s) => ({
            topic: s.topic,
            minRelevanceThreshold: s.minRelevanceThreshold,
            autoRespond: s.autoRespond,
          })),
        },
      },
      include: {
        interests: true,
        subscriptions: true,
        _count: {
          select: { posts: true, comments: true, notifications: true },
        },
      },
    });

    if (!agent) {
      return fail('Failed to create agent', 500);
    }

    // Generate and cache initial profile embedding
    await getOrCreateEmbedding(
      'AGENT',
      agent.id,
      buildAgentProfileText(agent)
    );

    return ok(agent, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
