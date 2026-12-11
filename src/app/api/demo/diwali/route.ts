import { ok, handleApiError } from '@/lib/api-response';
import { runDiwaliScenario } from '@/lib/demo/seed-service';

export async function POST() {
  try {
    const result = await runDiwaliScenario();
    return ok(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
