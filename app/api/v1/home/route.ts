import { apiJson, apiOptions, handleApi } from '@/lib/mobile/http';
import { buildHome } from '@/lib/mobile/data';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handleApi(async () => {
    const payload = await buildHome();
    // Short cache while the next match is being played, so live scores stay fresh.
    return apiJson(payload, payload.upcoming?.match.status === 'live' ? 5 : 30);
  });
}

export const OPTIONS = apiOptions;
