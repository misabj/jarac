/**
 * Admin writes for live entry, always scoped to (match, entry) so an entry of another match is never touched.
 * Server-only.
 */

import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool, query } from './db';
import { updateMatchScoreFromPlayerStats } from './queries';
import type { Match } from './types';
import type { PlayerPatch, StatField } from './adminInput';
import { revalidateMatch } from './revalidate';

const STAT_COLUMN: Record<StatField, string> = { goals: 'goals', assists: 'assists', own_goals: 'own_goals' };

/** Atomic ±1 (never below zero), then the score is recomputed. False when the entry is not in that match. */
export async function incrementMatchPlayerStat(
  matchId: number,
  entryId: number,
  field: StatField,
  delta: 1 | -1
): Promise<boolean> {
  const col = STAT_COLUMN[field];
  const [res] = await pool.query<ResultSetHeader>(
    `UPDATE match_players SET ${col} = GREATEST(${col} + ?, 0) WHERE id = ? AND match_id = ?`,
    [delta, entryId, matchId]
  );
  if (res.affectedRows === 0) return false;
  await updateMatchScoreFromPlayerStats(matchId);
  revalidateMatch(matchId);
  return true;
}

export async function patchMatchPlayer(matchId: number, entryId: number, patch: PlayerPatch): Promise<boolean> {
  const sets: string[] = [];
  const values: unknown[] = [];
  if (patch.rating !== undefined) {
    sets.push('rating = ?');
    values.push(patch.rating);
  }
  if (patch.is_attacking_mvp !== undefined) {
    sets.push('is_attacking_mvp = ?');
    values.push(patch.is_attacking_mvp ? 1 : 0);
  }
  if (patch.is_defensive_mvp !== undefined) {
    sets.push('is_defensive_mvp = ?');
    values.push(patch.is_defensive_mvp ? 1 : 0);
  }
  if (!sets.length) return true;
  const [exists] = await pool.query<RowDataPacket[]>(
    'SELECT id FROM match_players WHERE id = ? AND match_id = ?',
    [entryId, matchId]
  );
  if (exists.length === 0) return false;
  await pool.query<ResultSetHeader>(`UPDATE match_players SET ${sets.join(', ')} WHERE id = ? AND match_id = ?`, [
    ...values,
    entryId,
    matchId,
  ]);
  revalidateMatch(matchId);
  return true;
}

/** Matches from yesterday to tomorrow (today's 17h/18h), newest first, plus the latest 10 overall. */
export async function getAdminMatchLists(): Promise<{ current: Match[]; recent: Match[] }> {
  const [current, recent] = await Promise.all([
    query<Match>(
      `SELECT * FROM matches
       WHERE played_at >= CURDATE() - INTERVAL 1 DAY AND played_at < CURDATE() + INTERVAL 2 DAY
       ORDER BY played_at ASC, id ASC`
    ),
    query<Match>('SELECT * FROM matches ORDER BY played_at DESC, id DESC LIMIT 10'),
  ]);
  const currentIds = new Set(current.map((m) => m.id));
  return { current, recent: recent.filter((m) => !currentIds.has(m.id)) };
}
