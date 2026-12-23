import type { NextRequest } from 'next/server';
import { apiError, apiNoStore } from '@/lib/mobile/http';
import { handleAdmin, readJson } from '@/lib/mobile/adminHttp';
import { validatePlayerFields } from '@/lib/adminPlayers';
import { createAdminPlayer, listAdminPlayers } from '@/lib/adminPlayersDb';
import type { AdminPlayersPayload } from '@/lib/mobile/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return handleAdmin(request, async () => apiNoStore<AdminPlayersPayload>({ players: await listAdminPlayers() }));
}

/**
 * New player: { first_name, last_name, display_name?, nickname?, position?, is_active? }.
 * Older app builds send only { display_name, nickname }; that still works.
 */
export async function POST(request: NextRequest) {
  return handleAdmin(request, async () => {
    const parsed = validatePlayerFields(await readJson(request), 'create');
    if (!parsed.ok) return apiError(parsed.error, 400);
    return apiNoStore(await createAdminPlayer(parsed.value), 201);
  });
}
