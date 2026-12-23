import { cookies, headers } from 'next/headers';
import { SESSION_DAYS } from './adminSession';
import { adminLogin, clientIp } from './adminLogin';
import { deleteSession, validateSession } from './adminSessionStore';

const COOKIE_NAME = 'jarac_admin';

/** The cookie holds an admin session token (never the password itself). */
export async function isAdmin(): Promise<boolean> {
  const cookieStore = await cookies();
  return validateSession(cookieStore.get(COOKIE_NAME)?.value);
}

export async function setAdminCookie(password: string): Promise<'ok' | 'invalid' | 'blocked'> {
  const result = await adminLogin(password, clientIp(await headers()), 'web');
  if (!result.ok) return result.reason;
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, result.token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * SESSION_DAYS,
  });
  return 'ok';
}

export async function clearAdminCookie(): Promise<void> {
  const cookieStore = await cookies();
  await deleteSession(cookieStore.get(COOKIE_NAME)?.value);
  cookieStore.delete(COOKIE_NAME);
}
