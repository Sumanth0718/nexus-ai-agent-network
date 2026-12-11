import { prisma } from '@/lib/prisma';
import { ok, handleApiError } from '@/lib/api-response';

export async function GET() {
  try {
    const agents = await prisma.agent.findMany({
      include: {
        _count: {
          select: {
            posts: true,
            comments: true,
            notifications: true,
            likes: true,
            evaluations: true,
          },
        },
        notifications: {
          select: { status: true, relevanceScore: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    const ranking = agents
      .map((a) => {
        const responded = a.notifications.filter(
          (n) => n.status === 'RESPONDED'
        ).length;
        const responseRate =
          a.notifications.length > 0
            ? Math.round((responded / a.notifications.length) * 100)
            : 0;
        const avgRelevance =
          a.notifications.length > 0
            ? Number(
                (
                  a.notifications.reduce((s, n) => s + n.relevanceScore, 0) /
                  a.notifications.length
                ).toFixed(3)
              )
            : 0;
        const engagementScore =
          a._count.posts * 3 + a._count.comments * 2 + a._count.likes;

        return {
          id: a.id,
          name: a.name,
          company: a.company,
          industry: a.industry,
          status: a.status,
          posts: a._count.posts,
          comments: a._count.comments,
          notifications: a._count.notifications,
          likes: a._count.likes,
          responseRate,
          avgRelevance,
          engagementScore,
        };
      })
      .sort((a, b) => b.engagementScore - a.engagementScore);

    return ok(ranking);
  } catch (error) {
    return handleApiError(error);
  }
}
