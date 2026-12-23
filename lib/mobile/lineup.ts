/** Lineup split, same rules as components/UpcomingMatchPitch.tsx. Pure: no DB access. */

import type { ApiLineup, ApiMatchPlayer, ApiTeamLineup } from './types';

export const STARTER_POSITIONS = ['goalkeeper', 'defense_top', 'defense_bottom', 'attack_top', 'attack_bottom'] as const;

export function isReserve(p: ApiMatchPlayer): boolean {
  if (p.lineup_position) return p.lineup_position === 'reserve';
  return (p.comment ?? '').toLowerCase().includes('reserve');
}

export function splitTeam(players: ApiMatchPlayer[]): ApiTeamLineup {
  const reserves = players.filter(isReserve);
  const assigned = new Map<string, ApiMatchPlayer>();
  const automatic: ApiMatchPlayer[] = [];
  for (const p of players.filter((x) => !isReserve(x))) {
    const pos = p.lineup_position;
    if (pos && (STARTER_POSITIONS as readonly string[]).includes(pos) && !assigned.has(pos)) {
      assigned.set(pos, p);
    } else {
      automatic.push(p);
    }
  }
  const ordered = STARTER_POSITIONS.map((pos) => assigned.get(pos) ?? automatic.shift())
    .filter((p): p is ApiMatchPlayer => Boolean(p))
    .concat(automatic);
  return { starters: ordered.slice(0, 5), reserves: [...ordered.slice(5), ...reserves] };
}

export function buildLineup(players: ApiMatchPlayer[]): ApiLineup {
  const white = players.filter((p) => p.team === 'white');
  const colored = players.filter((p) => p.team === 'colored');
  return {
    white: splitTeam(white),
    colored: splitTeam(colored),
    has_lineups: white.length > 0 || colored.length > 0,
  };
}
