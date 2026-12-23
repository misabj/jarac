import type { NextRequest } from 'next/server';
import { apiError, apiNoStore, handleApi, parseId } from '@/lib/mobile/http';
import { readJson, requireAdminToken } from '@/lib/mobile/adminHttp';
import { parsePlayerPatch } from '@/lib/adminInput';
import { patchMatchPlayer } from '@/lib/adminMatches';
import { buildMatch } from '@/lib/mobile/data';

export const dynamic = 'force-dynamic';

/** Rating and MVP flags for one player of the match; returns the fresh match. */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; entryId: string }> }
) {
  return handleApi(async () => {
    const denied = await requireAdminToken(request);
    if (denied) return denied;
    const p = await params;
    const matchId = parseId(p.id);
    const entryId = parseId(p.entryId);
    if (!matchId || !entryId) return apiError('Nije pronađeno.', 404);
    const parsed = parsePlayerPatch(await readJson(request));
    if (!parsed.ok) return apiError(parsed.error, 400);

    const updated = await patchMatchPlayer(matchId, entryId, parsed.value);
    if (!updated) return apiError('Igrač nije u ovoj utakmici.', 404);
    return apiNoStore(await buildMatch(matchId));
  });
}
