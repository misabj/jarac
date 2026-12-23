import { apiError, apiJson, apiOptions, handleApi } from '@/lib/mobile/http';
import { buildPlayer } from '@/lib/mobile/data';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  // Parameterized query below; this only rejects obviously invalid input early.
  if (!slug || slug.length > 160) return apiError('Igrač nije pronađen.', 404);
  return handleApi(async () => {
    const payload = await buildPlayer(slug);
    return payload ? apiJson(payload, 60) : apiError('Igrač nije pronađen.', 404);
  });
}

export const OPTIONS = apiOptions;
