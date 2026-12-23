import type { NextRequest } from 'next/server';
import { apiError, apiNoStore, handleApi, parseId } from '@/lib/mobile/http';
import { readJson, requireAdminToken } from '@/lib/mobile/adminHttp';
import { parseStatBody } from '@/lib/adminInput';
import { incrementMatchPlayerStat } from '@/lib/adminMatches';
import { buildMatch } from '@/lib/mobile/data';

export const dynamic = 'force-dynamic';

/** Live entry: +1 / -1 goal, assist or own goal for one player; returns the fresh match. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const denied = await requireAdminToken(request);
    if (denied) return denied;
    const matchId = parseId((await params).id);
    if (!matchId) return apiError('Utakmica nije pronađena.', 404);
    const parsed = parseStatBody(await readJson(request));
    if (!parsed.ok) return apiError(parsed.error, 400);

    const { entryId, field, delta } = parsed.value;
    const updated = await incrementMatchPlayerStat(matchId, entryId, field, delta);
    if (!updated) return apiError('Igrač nije u ovoj utakmici.', 404);
    return apiNoStore(await buildMatch(matchId));
  });
}
