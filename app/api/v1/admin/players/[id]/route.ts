import type { NextRequest } from 'next/server';
import { apiError, apiNoStore, parseId } from '@/lib/mobile/http';
import { handleAdmin, readJson } from '@/lib/mobile/adminHttp';
import { validatePlayerFields } from '@/lib/adminPlayers';
import { getAdminPlayer, updateAdminPlayer } from '@/lib/adminPlayersDb';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };
const NOT_FOUND = 'Igrač nije pronađen.';

export async function GET(request: NextRequest, { params }: Ctx) {
  return handleAdmin(request, async () => {
    const id = parseId((await params).id);
    const player = id ? await getAdminPlayer(id) : null;
    return player ? apiNoStore(player) : apiError(NOT_FOUND, 404);
  });
}

/** Edits names, nickname, position and active flag. The slug (link) never changes. */
export async function PATCH(request: NextRequest, { params }: Ctx) {
  return handleAdmin(request, async () => {
    const id = parseId((await params).id);
    if (!id) return apiError(NOT_FOUND, 404);
    const parsed = validatePlayerFields(await readJson(request), 'patch');
    if (!parsed.ok) return apiError(parsed.error, 400);
    const player = await updateAdminPlayer(id, parsed.value);
    return player ? apiNoStore(player) : apiError(NOT_FOUND, 404);
  });
}
