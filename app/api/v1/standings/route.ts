import type { NextRequest } from 'next/server';
import { apiJson, apiOptions, handleApi, parseId } from '@/lib/mobile/http';
import { buildStandings } from '@/lib/mobile/data';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const seasonId = parseId(req.nextUrl.searchParams.get('season'));
  return handleApi(async () => apiJson(await buildStandings(seasonId), 60));
}

export const OPTIONS = apiOptions;
