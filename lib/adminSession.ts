/**
 * Admin session primitives. Pure (node:crypto only), no DB access.
 */

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_DAYS = 90;
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60_000;

/** 32 random bytes, base64url (43 chars). Shown to the client once; the DB keeps only its hash. */
export function newToken(): string {
  return randomBytes(32).toString('base64url');
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** Constant-time comparison; an empty expected password never matches. */
export function passwordMatches(input: string, expected: string): boolean {
  if (!expected) return false;
  const a = createHash('sha256').update(input, 'utf8').digest();
  const b = createHash('sha256').update(expected, 'utf8').digest();
  return timingSafeEqual(a, b);
}

/** Failed login attempts per IP, kept in process memory (one Passenger process; reset on restart). */
export class LoginRateLimiter {
  private failures = new Map<string, number[]>();

  private recent(ip: string, now: number): number[] {
    const list = (this.failures.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
    if (list.length) this.failures.set(ip, list);
    else this.failures.delete(ip);
    return list;
  }

  isBlocked(ip: string, now = Date.now()): boolean {
    return this.recent(ip, now).length >= MAX_FAILURES;
  }

  fail(ip: string, now = Date.now()): void {
    this.failures.set(ip, [...this.recent(ip, now), now]);
  }

  reset(ip: string): void {
    this.failures.delete(ip);
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __jaracLoginLimiter: LoginRateLimiter | undefined;
}

/** One limiter per process, shared by the site login and the app API routes. */
export const loginRateLimiter: LoginRateLimiter = (globalThis.__jaracLoginLimiter ??= new LoginRateLimiter());
