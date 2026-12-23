/**
 * Admin sessions in MySQL. Server-only.
 */

import type { ResultSetHeader } from 'mysql2/promise';
import { pool, queryOne } from './db';
import { SESSION_DAYS, newToken, sha256Hex } from './adminSession';

export type SessionClient = 'app' | 'web';

function currentPasswordFp(): string | null {
  const password = process.env.ADMIN_PASSWORD || '';
  return password ? sha256Hex(password) : null;
}

/** Creates a session for the current admin password and returns the raw token (shown once). */
export async function createSession(
  client: SessionClient,
  label: string | null
): Promise<{ token: string; expiresAt: string }> {
  const fp = currentPasswordFp();
  if (!fp) throw new Error('ADMIN_PASSWORD is not set');
  const token = newToken();
  await pool.query<ResultSetHeader>(
    `INSERT INTO admin_sessions (token_hash, password_fp, client, label, expires_at)
     VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))`,
    [sha256Hex(token), fp, client, label?.slice(0, 64) || null, SESSION_DAYS]
  );
  const row = await queryOne<{ expires_at: string }>('SELECT expires_at FROM admin_sessions WHERE token_hash = ?', [
    sha256Hex(token),
  ]);
  return { token, expiresAt: row?.expires_at ?? '' };
}

/**
 * True when the token belongs to a live session made with the current password.
 * Extends the sliding expiry at most once a day.
 */
export async function validateSession(token: string | null | undefined): Promise<boolean> {
  const fp = currentPasswordFp();
  if (!token || !fp || token.length > 100) return false;
  const row = await queryOne<{ id: number; stale: number }>(
    `SELECT id, (last_used_at < NOW() - INTERVAL 1 DAY) AS stale
     FROM admin_sessions
     WHERE token_hash = ? AND password_fp = ? AND expires_at > NOW()`,
    [sha256Hex(token), fp]
  );
  if (!row) return false;
  if (Number(row.stale) === 1) {
    await pool.query<ResultSetHeader>(
      `UPDATE admin_sessions
       SET last_used_at = NOW(), expires_at = DATE_ADD(NOW(), INTERVAL ? DAY)
       WHERE id = ?`,
      [SESSION_DAYS, row.id]
    );
  }
  return true;
}

export async function deleteSession(token: string | null | undefined): Promise<void> {
  if (!token) return;
  await pool.query<ResultSetHeader>('DELETE FROM admin_sessions WHERE token_hash = ?', [sha256Hex(token)]);
}
