import { ok, handleApiError } from '@/lib/api-response';
import { resetAndSeedDemoData } from '@/lib/demo/seed-service';

export async function POST() {
  try {
    const result = await resetAndSeedDemoData();
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}
