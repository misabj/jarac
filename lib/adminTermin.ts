/**
 * Admin writes for termini (match days), lineups and match details. Server-only.
 */

import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool, query, queryOne } from './db';
import { createPlayer, getActiveSeason, getMatchById, updateMatch, updateMatchScoreFromPlayerStats } from './queries';
import type { Season } from './types';
import { revalidateMatch, revalidatePublicPages } from './revalidate';
import { normalizeName } from './lineupParser';
import { defaultTerminDate, nextRound, planLineupSync, type Team, type TeamSets, type TerminInput } from './terminRules';

export class ConflictError extends Error {
  constructor(
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ConflictError';
  }
}

export interface TerminDefaults {
  date: string;
  season: { id: number; name: string } | null;
  next_round: number;
  selector_name: string | null;
  venue: string;
}

export async function getTerminDefaults(): Promise<TerminDefaults> {
  const season: Season | null = await getActiveSeason();
  const [numbers, last, upcoming] = await Promise.all([
    season ? query<{ match_number: string }>('SELECT match_number FROM matches WHERE season_id = ?', [season.id]) : [],
    queryOne<{ selector_name: string | null; venue: string | null }>(
      'SELECT selector_name, venue FROM matches ORDER BY played_at DESC, id DESC LIMIT 1'
    ),
    query<{ day: string }>('SELECT DISTINCT DATE_FORMAT(played_at, "%Y-%m-%d") AS day FROM matches WHERE played_at >= CURDATE()'),
  ]);
  return {
    date: defaultTerminDate(new Date(), new Set(upcoming.map((u) => u.day))),
    season: season ? { id: Number(season.id), name: season.name } : null,
    next_round: nextRound(numbers.map((n) => n.match_number)),
    selector_name: last?.selector_name ?? null,
    venue: last?.venue || 'KSC Jarac',
  };
}

function lineupRows(matchId: number, teams: TeamSets): Array<[number, number, Team, string | null, string | null]> {
  const rows: Array<[number, number, Team, string | null, string | null]> = [];
  for (const id of teams.white) rows.push([matchId, id, 'white', null, null]);
  for (const id of teams.white_reserves) rows.push([matchId, id, 'white', 'reserve', 'reserve']);
  for (const id of teams.colored) rows.push([matchId, id, 'colored', null, null]);
  for (const id of teams.colored_reserves) rows.push([matchId, id, 'colored', 'reserve', 'reserve']);
  return rows;
}

/** Creates every match of the day with its lineup in one transaction. */
export async function createTermin(input: TerminInput): Promise<number[]> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const times = input.termini.map((t) => t.played_at);
    const [existing] = await conn.query<RowDataPacket[]>(
      'SELECT match_number, played_at FROM matches WHERE played_at IN (?) FOR UPDATE',
      [times]
    );
    if (existing.length) {
      throw new ConflictError(
        `Utakmica u to vreme već postoji (Fudbal br. ${existing.map((e) => e.match_number).join(', ')}).`
      );
    }

    const ids: number[] = [];
    for (const t of input.termini) {
      const [res] = await conn.query<ResultSetHeader>(
        `INSERT INTO matches (season_id, match_number, played_at, venue, selector_name,
           white_score, colored_score, result_type, is_counted)
         VALUES (?, ?, ?, ?, ?, 0, 0, 'draw', 1)`,
        [input.season_id, t.match_number, t.played_at, input.venue, input.selector_name]
      );
      const matchId = res.insertId;
      const rows = lineupRows(matchId, t);
      if (rows.length) {
        await conn.query(
          'INSERT INTO match_players (match_id, player_id, team, lineup_position, comment) VALUES ?',
          [rows]
        );
      }
      ids.push(matchId);
    }

    await conn.commit();
    revalidatePublicPages();
    return ids;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

/**
 * Makes the match lineup equal to `desired`. Players who stay keep their stats.
 * Removing a player with stats needs `confirm`, otherwise a ConflictError lists them.
 */
export async function syncMatchLineup(matchId: number, desired: TeamSets, confirm: boolean): Promise<void> {
  const rows = await query<{
    id: number;
    player_id: number;
    team: Team;
    lineup_position: string | null;
    comment: string | null;
    goals: number;
    assists: number;
    own_goals: number;
    rating: number | null;
    display_name: string;
    nickname: string | null;
  }>(
    `SELECT mp.id, mp.player_id, mp.team, mp.lineup_position, mp.comment, mp.goals, mp.assists, mp.own_goals,
            mp.rating, p.display_name, p.nickname
     FROM match_players mp JOIN players p ON p.id = mp.player_id
     WHERE mp.match_id = ?`,
    [matchId]
  );
  const plan = planLineupSync(
    rows.map((r) => ({
      entryId: r.id,
      playerId: r.player_id,
      team: r.team,
      reserve: r.lineup_position === 'reserve' || (!r.lineup_position && (r.comment ?? '').toLowerCase().includes('reserve')),
      hasStats: r.goals > 0 || r.assists > 0 || r.own_goals > 0 || r.rating != null,
    })),
    desired
  );

  const risky = plan.remove.filter((r) => r.hasStats);
  if (risky.length && !confirm) {
    const names = risky.map((r) => {
      const row = rows.find((x) => x.id === r.entryId)!;
      return row.nickname || row.display_name;
    });
    throw new ConflictError(`Uklanjaš igrače koji već imaju unetu statistiku: ${names.join(', ')}.`, names);
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const r of plan.remove) {
      await conn.query('DELETE FROM match_players WHERE id = ? AND match_id = ?', [r.entryId, matchId]);
    }
    for (const u of plan.update) {
      const row = rows.find((x) => x.id === u.entryId)!;
      const cleanComment = (row.comment ?? '').replace(/\breserve\b/gi, '').replace(/\s{2,}/g, ' ').trim() || null;
      await conn.query(
        'UPDATE match_players SET team = ?, lineup_position = ?, comment = ? WHERE id = ? AND match_id = ?',
        [
          u.team,
          u.reserve ? 'reserve' : row.team === u.team && row.lineup_position !== 'reserve' ? row.lineup_position : null,
          u.reserve ? (cleanComment ? `${cleanComment} reserve` : 'reserve') : cleanComment,
          u.entryId,
          matchId,
        ]
      );
    }
    for (const a of plan.add) {
      await conn.query(
        'INSERT INTO match_players (match_id, player_id, team, lineup_position, comment) VALUES (?, ?, ?, ?, ?)',
        [matchId, a.playerId, a.team, a.reserve ? 'reserve' : null, a.reserve ? 'reserve' : null]
      );
    }
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }

  await updateMatchScoreFromPlayerStats(matchId);
  revalidateMatch(matchId);
}

export interface MatchMetaPatch {
  played_at?: string;
  match_number?: string;
  selector_name?: string | null;
  venue?: string;
  is_counted?: boolean;
  notes?: string | null;
}

export async function updateMatchMeta(matchId: number, patch: MatchMetaPatch): Promise<boolean> {
  const match = await getMatchById(matchId);
  if (!match) return false;
  if (patch.played_at && patch.played_at !== match.played_at) {
    const clash = await queryOne<{ match_number: string }>(
      'SELECT match_number FROM matches WHERE played_at = ? AND id <> ?',
      [patch.played_at, matchId]
    );
    if (clash) throw new ConflictError(`U to vreme već postoji Fudbal br. ${clash.match_number}.`);
  }
  await updateMatch(matchId, {
    ...patch,
    // updateMatch keeps the current value when a key is missing; is_counted needs an explicit value.
    is_counted: patch.is_counted ?? Number(match.is_counted) === 1,
  });
  revalidateMatch(matchId);
  return true;
}

/** Quick add for guests: "Prezime Ime" (or a single name) plus an optional nickname. */
export async function quickCreatePlayer(displayName: string, nickname: string | null): Promise<number> {
  const exists = await queryOne<{ id: number }>('SELECT id FROM players WHERE display_name = ?', [displayName]);
  if (exists) throw new ConflictError('Igrač sa tim imenom već postoji.');
  const [last, ...rest] = displayName.split(/\s+/);
  const id = await createPlayer({
    last_name: last,
    first_name: rest.join(' ') || last,
    display_name: displayName,
    nickname,
  });
  revalidatePublicPages();
  return id;
}

// ---------------------------------------------------------------------------
// Aliases: Viber names linked to players by the admin
// ---------------------------------------------------------------------------

export async function getAliases(): Promise<Map<string, number>> {
  const rows = await query<{ alias_norm: string; player_id: number }>('SELECT alias_norm, player_id FROM player_aliases');
  return new Map(rows.map((r) => [r.alias_norm, Number(r.player_id)]));
}

/** Remembers raw Viber names the admin resolved by hand, so the next paste recognises them. */
export async function saveAliases(items: Array<{ raw: string; player_id: number }>): Promise<void> {
  for (const item of items) {
    const alias = normalizeName(item.raw).slice(0, 80);
    if (alias.length < 2) continue;
    await pool.query(
      'INSERT INTO player_aliases (alias_norm, player_id) SELECT ?, id FROM players WHERE id = ? ON DUPLICATE KEY UPDATE player_id = VALUES(player_id)',
      [alias, item.player_id]
    );
  }
}
