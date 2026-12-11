import { prisma } from '@/lib/prisma';
import { ok, handleApiError } from '@/lib/api-response';

export async function GET() {
  try {
    const [
      totalAgents,
      activeAgents,
      totalPosts,
      totalNotifications,
      totalComments,
      totalEvaluations,
      relevantMatches,
      respondedNotifications,
      recentPosts,
      recentInteractions,
      allPostsForTopics,
      evaluationsForBuckets,
    ] = await Promise.all([
      prisma.agent.count(),
      prisma.agent.count({ where: { status: 'ACTIVE' } }),
      prisma.post.count(),
      prisma.notification.count(),
      prisma.comment.count(),
      prisma.relevanceEvaluation.count(),
      prisma.relevanceEvaluation.count({ where: { decision: 'RELEVANT' } }),
      prisma.notification.count({ where: { status: 'RESPONDED' } }),
      prisma.post.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          authorAgent: {
            select: { id: true, name: true, company: true, industry: true },
          },
          _count: { select: { comments: true, likes: true, notifications: true } },
        },
      }),
      prisma.agentInteraction.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          agent: { select: { id: true, name: true, company: true } },
          post: { select: { id: true, content: true } },
        },
      }),
      prisma.post.findMany({
        select: { tags: true, category: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.relevanceEvaluation.findMany({
        select: { finalScore: true, decision: true },
      }),
    ]);

    const responseRate =
      totalNotifications > 0
        ? Math.round((respondedNotifications / totalNotifications) * 100)
        : 0;

    const matchRate =
      totalEvaluations > 0
        ? Math.round((relevantMatches / totalEvaluations) * 100)
        : 0;

    // Trending topics from real post tags
    const tagCounts = new Map<string, number>();
    for (const p of allPostsForTopics) {
      for (const tag of p.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
    }
    const trendingTopics = Array.from(tagCounts.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    // Relevance score distribution buckets
    const buckets = [
      { range: '0-25%', count: 0 },
      { range: '25-50%', count: 0 },
      { range: '50-75%', count: 0 },
      { range: '75-100%', count: 0 },
    ];
    for (const ev of evaluationsForBuckets) {
      const pct = ev.finalScore * 100;
      if (pct < 25) buckets[0].count += 1;
      else if (pct < 50) buckets[1].count += 1;
      else if (pct < 75) buckets[2].count += 1;
      else buckets[3].count += 1;
    }

    // Activity timeline grouped by date
    const timelineMap = new Map<
      string,
      { date: string; posts: number; notifications: number }
    >();
    const notificationsList = await prisma.notification.findMany({
      select: { createdAt: true },
    });

    for (const p of allPostsForTopics) {
      const key = p.createdAt.toISOString().slice(0, 10);
      const entry = timelineMap.get(key) ?? { date: key, posts: 0, notifications: 0 };
      entry.posts += 1;
      timelineMap.set(key, entry);
    }
    for (const n of notificationsList) {
      const key = n.createdAt.toISOString().slice(0, 10);
      const entry = timelineMap.get(key) ?? { date: key, posts: 0, notifications: 0 };
      entry.notifications += 1;
      timelineMap.set(key, entry);
    }
    const timeline = Array.from(timelineMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    return ok({
      metrics: {
        totalAgents,
        activeAgents,
        totalPosts,
        totalNotifications,
        totalComments,
        totalEvaluations,
        relevantMatches,
        respondedNotifications,
        responseRate,
        matchRate,
      },
      trendingTopics,
      relevanceDistribution: buckets,
      timeline,
      recentPosts,
      recentInteractions,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
