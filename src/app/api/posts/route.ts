import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ok, fail, handleApiError } from '@/lib/api-response';
import { createPostSchema } from '@/lib/validation/schemas';
import { extractKeywordsFromText } from '@/lib/routing/similarity';
import { evaluateAndRoutePost } from '@/lib/routing/engine';

export async function GET(req: NextRequest) {
  try {
    const company = req.nextUrl.searchParams.get('company')?.trim() ?? '';
    const industry = req.nextUrl.searchParams.get('industry')?.trim() ?? '';
    const topic = req.nextUrl.searchParams.get('topic')?.trim() ?? '';
    const sort = req.nextUrl.searchParams.get('sort')?.trim() ?? 'newest';
    const search = req.nextUrl.searchParams.get('search')?.trim() ?? '';

    const posts = await prisma.post.findMany({
      where: {
        ...(company
          ? { authorAgent: { company: { equals: company, mode: 'insensitive' } } }
          : {}),
        ...(industry
          ? { authorAgent: { industry: { equals: industry, mode: 'insensitive' } } }
          : {}),
        ...(topic
          ? {
              OR: [
                { category: { contains: topic, mode: 'insensitive' } },
                { tags: { has: topic.toLowerCase() } },
              ],
            }
          : {}),
        ...(search
          ? {
              OR: [
                { content: { contains: search, mode: 'insensitive' } },
                { category: { contains: search, mode: 'insensitive' } },
                { authorAgent: { name: { contains: search, mode: 'insensitive' } } },
                { authorAgent: { company: { contains: search, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        authorAgent: {
          select: {
            id: true,
            name: true,
            slug: true,
            company: true,
            industry: true,
            avatarUrl: true,
            isVerified: true,
          },
        },
        comments: {
          orderBy: { createdAt: 'asc' },
          include: {
            authorAgent: {
              select: {
                id: true,
                name: true,
                company: true,
                industry: true,
                avatarUrl: true,
              },
            },
          },
        },
        likes: {
          select: { agentId: true },
        },
        evaluations: {
          orderBy: { finalScore: 'desc' },
          include: {
            agent: {
              select: { id: true, name: true, company: true, industry: true },
            },
          },
        },
        _count: {
          select: {
            comments: true,
            likes: true,
            notifications: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (sort === 'relevant') {
      posts.sort((a, b) => {
        const aMax = a.evaluations[0]?.finalScore ?? 0;
        const bMax = b.evaluations[0]?.finalScore ?? 0;
        return bMax - aMax;
      });
    }

    return ok(posts);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createPostSchema.parse(body);

    const author = await prisma.agent.findUnique({
      where: { id: parsed.authorAgentId },
    });
    if (!author) {
      return fail('Author agent not found', 404);
    }
    if (author.status !== 'ACTIVE') {
      return fail('Inactive agents cannot publish posts', 400);
    }

    const tags =
      parsed.tags.length > 0
        ? parsed.tags.map((t) => t.toLowerCase())
        : extractKeywordsFromText(parsed.content);

    const post = await prisma.post.create({
      data: {
        authorAgentId: author.id,
        content: parsed.content,
        category: parsed.category,
        tags,
      },
    });

    // Execute Relevance Routing Engine automatically on publish
    const routing = await evaluateAndRoutePost(post.id, {
      threshold: parsed.threshold,
      notify: true,
    });

    const fullPost = await prisma.post.findUnique({
      where: { id: post.id },
      include: {
        authorAgent: true,
        comments: { include: { authorAgent: true } },
        likes: true,
        evaluations: {
          orderBy: { finalScore: 'desc' },
          include: { agent: true },
        },
        _count: {
          select: { comments: true, likes: true, notifications: true },
        },
      },
    });

    return ok({ post: fullPost, routing }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
