import { apiError, apiJson, apiOptions, handleApi, parseId } from '@/lib/mobile/http';
import { buildMatch } from '@/lib/mobile/data';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const matchId = parseId(id);
  if (!matchId) return apiError('Utakmica nije pronađena.', 404);
  return handleApi(async () => {
    const payload = await buildMatch(matchId);
    return payload ? apiJson(payload, payload.match.status === 'live' ? 5 : 30) : apiError('Utakmica nije pronađena.', 404);
  });
}

export const OPTIONS = apiOptions;
