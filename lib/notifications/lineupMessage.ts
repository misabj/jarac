/**
 * Builds the "lineups for the day" push notification text. Pure: no DB access.
 */

import type { ApiLineup, ApiMatchPlayer, ApiTeamLineup } from '../mobile/types';

export interface LineupSlot {
  matchId: number;
  /** Local Belgrade time, 'YYYY-MM-DD HH:MM:SS'. */
  playedAt: string;
  lineup: ApiLineup;
}

export interface LineupMessage {
  title: string;
  body: string;
  matchIds: number[];
  /** 'YYYY-MM-DD' */
  date: string;
  firstMatchId: number;
}

/** Day names in the accusative ("Postave za sredu"), indexed by Date#getUTCDay(). */
const DAYS_ACCUSATIVE = ['nedelju', 'ponedeljak', 'utorak', 'sredu', 'četvrtak', 'petak', 'subotu'];

/** '2026-12-23' -> 'sredu, 23.12.' */
export function dayTitle(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS_ACCUSATIVE[weekday]}, ${d}.${m}.`;
}

/** '2026-12-23 17:00:00' -> '17h', '18:30' -> '18:30h' */
export function slotLabel(playedAt: string): string {
  const time = playedAt.slice(11, 16);
  const [h, min] = time.split(':');
  const hour = String(Number(h));
  return min === '00' ? `${hour}h` : `${hour}:${min}h`;
}

function playerName(p: ApiMatchPlayer): string {
  return (p.nickname?.trim() || p.display_name).trim();
}

function teamLine(team: ApiTeamLineup): string {
  return [...team.starters.map(playerName), ...team.reserves.map((p) => `${playerName(p)} (r)`)].join(', ');
}

function hasPlayers(team: ApiTeamLineup): boolean {
  return team.starters.length + team.reserves.length > 0;
}

export function buildLineupMessage(slots: LineupSlot[], opts: { isUpdate: boolean }): LineupMessage | null {
  const filled = slots
    .filter((s) => s.lineup.has_lineups)
    .sort((a, b) => a.playedAt.localeCompare(b.playedAt) || a.matchId - b.matchId);
  if (filled.length === 0) return null;

  const lines: string[] = [];
  for (const s of filled) {
    const label = slotLabel(s.playedAt);
    if (hasPlayers(s.lineup.white)) lines.push(`${label} • BELI: ${teamLine(s.lineup.white)}`);
    if (hasPlayers(s.lineup.colored)) lines.push(`${label} • ŠARENI: ${teamLine(s.lineup.colored)}`);
  }

  const date = filled[0].playedAt.slice(0, 10);
  const prefix = opts.isUpdate ? '🔁 Izmena postava za' : '⚽ Postave za';
  return {
    title: `${prefix} ${dayTitle(date)}`,
    body: lines.join('\n'),
    matchIds: filled.map((s) => s.matchId),
    date,
    firstMatchId: filled[0].matchId,
  };
}
