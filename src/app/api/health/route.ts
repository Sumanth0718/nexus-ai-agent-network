import { ok } from '@/lib/api-response';
import { getAIStatus } from '@/lib/ai/provider';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const ai = getAIStatus();
    return ok({
      status: 'healthy',
      database: 'connected',
      ai,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return ok(
      {
        status: 'degraded',
        database: 'disconnected',
        ai: getAIStatus(),
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      503
    );
  }
}
