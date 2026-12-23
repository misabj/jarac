import type { NextRequest } from 'next/server';
import { apiError, apiNoStore } from '@/lib/mobile/http';
import { handleAdmin, readJson } from '@/lib/mobile/adminHttp';
import { getPlayers } from '@/lib/queries';
import { quickCreatePlayer } from '@/lib/adminTermin';
import type { AdminPlayer, AdminPlayersPayload } from '@/lib/mobile/types';

export const dynamic = 'force-dynamic';

async function allPlayers(): Promise<AdminPlayer[]> {
  const players = await getPlayers();
  return players
    .map((p) => ({
      id: Number(p.id),
      slug: p.slug,
      display_name: p.display_name,
      nickname: p.nickname,
      photo_url: p.photo_url,
      is_active: Number(p.is_active) === 1,
    }))
    .sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.display_name.localeCompare(b.display_name, 'sr'));
}

export async function GET(request: NextRequest) {
  return handleAdmin(request, async () => apiNoStore<AdminPlayersPayload>({ players: await allPlayers() }));
}

/** Quick add of a guest player: { display_name, nickname? }. Returns the new player. */
export async function POST(request: NextRequest) {
  return handleAdmin(request, async () => {
    const body = (await readJson(request)) as { display_name?: unknown; nickname?: unknown } | null;
    const display = typeof body?.display_name === 'string' ? body.display_name.trim().replace(/\s+/g, ' ') : '';
    const nickname = typeof body?.nickname === 'string' ? body.nickname.trim().slice(0, 100) || null : null;
    if (display.length < 2 || display.length > 150) return apiError('Unesi ime igrača (prezime i ime).', 400);
    const id = await quickCreatePlayer(display, nickname);
    const player = (await allPlayers()).find((p) => p.id === id);
    return apiNoStore(player, 201);
  });
}
