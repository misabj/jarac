/**
 * DB access for push devices and the notification log. Server-only.
 */

import type { ResultSetHeader } from 'mysql2/promise';
import { query, queryOne, pool } from '../db';
import { getMatchLineupPlayers } from '../queries';
import type { Match } from '../types';
import { toApiMatchPlayer } from '../mobile/data';
import { buildLineup } from '../mobile/lineup';
import type { LineupSlot } from './lineupMessage';
import type { DeviceInput } from './device';

export async function upsertDevice(d: DeviceInput): Promise<void> {
  await pool.query<ResultSetHeader>(
    `INSERT INTO push_devices (token, platform, enabled, app_version, last_seen_at, disabled_reason)
     VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, NULL)
     ON DUPLICATE KEY UPDATE
       platform = VALUES(platform),
       enabled = VALUES(enabled),
       app_version = VALUES(app_version),
       last_seen_at = CURRENT_TIMESTAMP,
       disabled_reason = IF(VALUES(enabled) = 1, NULL, 'user')`,
    [d.token, d.platform, d.enabled ? 1 : 0, d.appVersion]
  );
}

export async function getEnabledTokens(): Promise<string[]> {
  const rows = await query<{ token: string }>('SELECT token FROM push_devices WHERE enabled = 1 ORDER BY id ASC');
  return rows.map((r) => r.token);
}

export async function countEnabledDevices(): Promise<number> {
  const row = await queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM push_devices WHERE enabled = 1');
  return Number(row?.n ?? 0);
}

export async function disableTokens(tokens: string[], reason: string): Promise<void> {
  if (tokens.length === 0) return;
  await pool.query<ResultSetHeader>(
    'UPDATE push_devices SET enabled = 0, disabled_reason = ? WHERE token IN (?)',
    [reason, tokens]
  );
}

export interface NotificationLogEntry {
  created_at: string;
  sent_count: number;
  error_count: number;
}

export async function getLastLineupNotification(playDate: string): Promise<NotificationLogEntry | null> {
  return queryOne<NotificationLogEntry>(
    `SELECT created_at, sent_count, error_count
     FROM notification_log
     WHERE kind = 'lineups' AND play_date = ?
     ORDER BY id DESC
     LIMIT 1`,
    [playDate]
  );
}

export async function logNotification(row: {
  kind: string;
  playDate: string | null;
  matchIds: number[];
  title: string;
  body: string;
  sentCount: number;
  errorCount: number;
}): Promise<void> {
  await pool.query<ResultSetHeader>(
    `INSERT INTO notification_log (kind, play_date, match_ids, title, body, sent_count, error_count)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [row.kind, row.playDate, row.matchIds.join(','), row.title, row.body, row.sentCount, row.errorCount]
  );
}

/** Every match played on the given date ('YYYY-MM-DD'), with its lineup, ordered by kickoff. */
export async function getLineupSlotsForDate(date: string): Promise<LineupSlot[]> {
  const matches = await query<Match>(
    'SELECT * FROM matches WHERE DATE(played_at) = ? ORDER BY played_at ASC, id ASC',
    [date]
  );
  return Promise.all(
    matches.map(async (m) => {
      const players = await getMatchLineupPlayers(m.id);
      return { matchId: m.id, playedAt: m.played_at, lineup: buildLineup(players.map(toApiMatchPlayer)) };
    })
  );
}

/** Last notification of `kind` sent for exactly this match (results are sent per match). */
export async function getLastMatchNotification(kind: string, matchId: number): Promise<NotificationLogEntry | null> {
  return queryOne<NotificationLogEntry>(
    `SELECT created_at, sent_count, error_count
     FROM notification_log
     WHERE kind = ? AND match_ids = ?
     ORDER BY id DESC
     LIMIT 1`,
    [kind, String(matchId)]
  );
}
