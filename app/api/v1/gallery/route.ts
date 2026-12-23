import { apiJson, apiOptions, handleApi } from '@/lib/mobile/http';
import { buildGallery } from '@/lib/mobile/data';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handleApi(async () => apiJson(await buildGallery(), 120));
}

export const OPTIONS = apiOptions;
