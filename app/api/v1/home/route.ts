import { apiJson, apiOptions, handleApi } from '@/lib/mobile/http';
import { buildHome } from '@/lib/mobile/data';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handleApi(async () => apiJson(await buildHome()));
}

export const OPTIONS = apiOptions;
