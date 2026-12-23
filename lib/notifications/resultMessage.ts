/**
 * Builds the "match result" push notification text. Pure: no DB access.
 */

import type { ApiMatchPlayer } from '../mobile/types';

export interface ResultMatch {
  id: number;
  match_number: string;
  white_score: number;
  colored_score: number;
}

export interface ResultMessage {
  title: string;
  body: string;
  matchId: number;
}

type Team = 'white' | 'colored';

function playerName(p: ApiMatchPlayer): string {
  return (p.nickname?.trim() || p.display_name).trim();
}

const count = (n: number) => (n > 1 ? ` ${n}` : '');

/** "Vlačina 3, WH 2, Ogi (ag)": own goals of the other team count for this one. */
function scorersLine(team: Team, players: ApiMatchPlayer[]): string {
  const other: Team = team === 'white' ? 'colored' : 'white';
  const scorers = players
    .filter((p) => p.team === team && p.goals > 0)
    .sort((a, b) => b.goals - a.goals || playerName(a).localeCompare(playerName(b), 'sr'))
    .map((p) => `${playerName(p)}${count(p.goals)}`);
  const ownGoals = players
    .filter((p) => p.team === other && p.own_goals > 0)
    .map((p) => `${playerName(p)}${count(p.own_goals)} (ag)`);
  return [...scorers, ...ownGoals].join(', ');
}

function mvpLine(players: ApiMatchPlayer[]): string {
  const pick = (flag: 'is_mvp' | 'is_attacking_mvp' | 'is_defensive_mvp', label: string) => {
    const names = players.filter((p) => p[flag]).map(playerName);
    return names.length ? `${label}: ${names.join(', ')}` : null;
  };
  return [pick('is_mvp', 'MVP'), pick('is_attacking_mvp', 'MVP napada'), pick('is_defensive_mvp', 'MVP odbrane')]
    .filter(Boolean)
    .join(' · ');
}

export function buildResultMessage(match: ResultMatch, players: ApiMatchPlayer[], opts: { isUpdate: boolean }): ResultMessage {
  const prefix = opts.isUpdate ? '🔁 Ispravka:' : '⚽';
  const title = `${prefix} Fudbal br. ${match.match_number}: Beli ${match.white_score}:${match.colored_score} Šareni`;

  const lines: string[] = [];
  const white = scorersLine('white', players);
  const colored = scorersLine('colored', players);
  if (white) lines.push(`Beli: ${white}`);
  if (colored) lines.push(`Šareni: ${colored}`);
  if (!white && !colored) lines.push('Bez golova.');
  const mvp = mvpLine(players);
  if (mvp) lines.push(mvp);

  return { title, body: lines.join('\n'), matchId: match.id };
}
