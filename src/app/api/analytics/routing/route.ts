import { prisma } from '@/lib/prisma';
import { ok, handleApiError } from '@/lib/api-response';

export async function GET() {
  try {
    const evaluations = await prisma.relevanceEvaluation.findMany({
      include: {
        agent: { select: { id: true, name: true, company: true, industry: true } },
        post: {
          select: {
            id: true,
            content: true,
            category: true,
            authorAgent: { select: { name: true, company: true } },
          },
        },
      },
      orderBy: { evaluatedAt: 'desc' },
      take: 100,
    });

    const relevantCount = evaluations.filter((e) => e.decision === 'RELEVANT').length;
    const avgSemantic =
      evaluations.length > 0
        ? Number(
            (
              evaluations.reduce((s, e) => s + e.semanticSimilarity, 0) /
              evaluations.length
            ).toFixed(3)
          )
        : 0;
    const avgFinal =
      evaluations.length > 0
        ? Number(
            (
              evaluations.reduce((s, e) => s + e.finalScore, 0) /
              evaluations.length
            ).toFixed(3)
          )
        : 0;

    return ok({
      summary: {
        totalEvaluations: evaluations.length,
        relevantCount,
        notRelevantCount: evaluations.length - relevantCount,
        avgSemanticSimilarity: avgSemantic,
        avgFinalScore: avgFinal,
      },
      evaluations,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
