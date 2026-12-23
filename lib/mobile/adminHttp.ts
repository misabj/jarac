import type { NextRequest, NextResponse } from 'next/server';
import { validateSession } from '../adminSessionStore';
import { ConflictError } from '../adminTermin';
import { apiError, apiNoStore, handleApi } from './http';

export function bearerToken(request: NextRequest): string | null {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+([A-Za-z0-9_-]{20,100})$/.exec(header.trim());
  return match ? match[1] : null;
}

/** Returns a 401 response when the request has no valid admin session, otherwise null. */
export async function requireAdminToken(request: NextRequest): Promise<NextResponse | null> {
  const ok = await validateSession(bearerToken(request));
  return ok ? null : apiError('Prijava je istekla. Prijavi se ponovo.', 401);
}

/** Reads a small JSON body; null when it is too large or not JSON. */
export async function readJson(request: NextRequest, maxBytes = 2048): Promise<unknown | null> {
  if (Number(request.headers.get('content-length') || 0) > maxBytes) return null;
  const raw = await request.text();
  if (Buffer.byteLength(raw, 'utf8') > maxBytes) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Admin route wrapper: checks the bearer token, turns a ConflictError into 409
 * (with `players` when it lists names) and anything else into a generic 500.
 */
export async function handleAdmin(request: NextRequest, fn: () => Promise<NextResponse>): Promise<NextResponse> {
  return handleApi(async () => {
    const denied = await requireAdminToken(request);
    if (denied) return denied;
    try {
      return await fn();
    } catch (error) {
      if (error instanceof ConflictError) {
        const players = Array.isArray(error.details) ? error.details : [];
        return apiNoStore({ error: error.message, players }, 409);
      }
      throw error;
    }
  });
}
