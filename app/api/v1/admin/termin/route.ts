import type { NextRequest } from 'next/server';
import { apiError, apiNoStore } from '@/lib/mobile/http';
import { handleAdmin, readJson } from '@/lib/mobile/adminHttp';
import { createTermin, saveAliases } from '@/lib/adminTermin';
import { parseAliases, validateTerminBody } from '@/lib/terminRules';
import type { TerminCreatedPayload } from '@/lib/mobile/types';

export const dynamic = 'force-dynamic';

/** Creates the day's matches (one or two termini) with their lineups. */
export async function POST(request: NextRequest) {
  return handleAdmin(request, async () => {
    const body = await readJson(request, 16_384);
    const parsed = validateTerminBody(body);
    if (!parsed.ok) return apiError(parsed.error, 400);
    const ids = await createTermin(parsed.value);
    await saveAliases(parseAliases((body as { aliases?: unknown }).aliases));
    return apiNoStore<TerminCreatedPayload>({ match_ids: ids }, 201);
  });
}
