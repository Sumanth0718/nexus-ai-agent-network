import { NextRequest } from 'next/server';
import { ok, handleApiError } from '@/lib/api-response';
import { evaluateRoutingSchema } from '@/lib/validation/schemas';
import { evaluateAndRoutePost } from '@/lib/routing/engine';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = evaluateRoutingSchema.parse(body);

    const result = await evaluateAndRoutePost(parsed.postId, {
      threshold: parsed.threshold,
      notify: parsed.notify,
    });

    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
