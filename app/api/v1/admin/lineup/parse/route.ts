import type { NextRequest } from 'next/server';
import { apiError, apiNoStore } from '@/lib/mobile/http';
import { handleAdmin, readJson } from '@/lib/mobile/adminHttp';
import { getPlayers } from '@/lib/queries';
import { getAliases } from '@/lib/adminTermin';
import { matchPlayer, parseLineupText, type ParsedName, type PlayerLite } from '@/lib/lineupParser';
import type { LineupParseName, LineupParsePayload } from '@/lib/mobile/types';

export const dynamic = 'force-dynamic';

/** Turns a pasted Viber message into termini with players matched to the database. */
export async function POST(request: NextRequest) {
  return handleAdmin(request, async () => {
    const body = (await readJson(request, 16_384)) as { text?: unknown } | null;
    const text = typeof body?.text === 'string' ? body.text : '';
    if (!text.trim() || text.length > 8000) return apiError('Nalepi poruku sa postavama (do 8000 znakova).', 400);

    const [rows, aliases] = await Promise.all([getPlayers(), getAliases()]);
    const players: PlayerLite[] = rows.map((p) => ({
      id: Number(p.id),
      display_name: p.display_name,
      nickname: p.nickname,
      is_active: Number(p.is_active) === 1,
    }));
    const resolve = (n: ParsedName): LineupParseName => {
      const m = matchPlayer(n.raw, players, aliases);
      return { raw: n.raw, reserve: n.reserve, player_id: m.playerId, candidates: m.candidates.slice(0, 6) };
    };

    const parsed = parseLineupText(text);
    return apiNoStore<LineupParsePayload>({
      termini: parsed.termini.map((t) => ({ time: t.time, white: t.white.map(resolve), colored: t.colored.map(resolve) })),
      warnings: parsed.warnings,
    });
  });
}
