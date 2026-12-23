import { apiJson, apiOptions, handleApi } from '@/lib/mobile/http';
import { buildPlayers } from '@/lib/mobile/data';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handleApi(async () => apiJson(await buildPlayers(), 60));
}

export const OPTIONS = apiOptions;
