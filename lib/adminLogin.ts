/**
 * Shared admin login for the site (cookie) and the app (bearer token). Server-only.
 */

import { loginRateLimiter, passwordMatches } from './adminSession';
import { createSession, type SessionClient } from './adminSessionStore';

export type LoginResult =
  | { ok: true; token: string; expiresAt: string }
  | { ok: false; reason: 'invalid' | 'blocked' };

export async function adminLogin(
  password: string,
  ip: string,
  client: SessionClient,
  label: string | null = null
): Promise<LoginResult> {
  if (loginRateLimiter.isBlocked(ip)) return { ok: false, reason: 'blocked' };
  if (!passwordMatches(password, process.env.ADMIN_PASSWORD || '')) {
    loginRateLimiter.fail(ip);
    return { ok: false, reason: loginRateLimiter.isBlocked(ip) ? 'blocked' : 'invalid' };
  }
  loginRateLimiter.reset(ip);
  const { token, expiresAt } = await createSession(client, label);
  return { ok: true, token, expiresAt };
}

/** Client IP behind Apache/Passenger. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || headers.get('x-real-ip') || 'unknown';
}
