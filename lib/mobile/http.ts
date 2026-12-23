import { NextResponse } from 'next/server';

const BASE_HEADERS: Record<string, string> = {
  // Public, read-only data: any origin may read it (needed for the app's web preview).
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'X-Content-Type-Options': 'nosniff',
};

/** JSON response with a short shared cache, so a burst of app users hits MySQL once. */
export function apiJson<T>(data: T, maxAgeSeconds = 30): NextResponse {
  return NextResponse.json(data, {
    headers: {
      ...BASE_HEADERS,
      // Live data (short max-age) must not be served stale for long either.
      'Cache-Control': `public, max-age=${maxAgeSeconds}, stale-while-revalidate=${maxAgeSeconds <= 5 ? maxAgeSeconds : 300}`,
    },
  });
}

export function apiError(message: string, status: number): NextResponse {
  return NextResponse.json(
    { error: message },
    { status, headers: { ...BASE_HEADERS, 'Cache-Control': 'no-store' } }
  );
}

export function apiOptions(): Response {
  return new Response(null, { status: 204, headers: BASE_HEADERS });
}

/** Runs a handler and turns unexpected failures into a generic 500 without leaking details. */
export async function handleApi(fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await fn();
  } catch (err) {
    console.error('[api/v1]', err);
    return apiError('Greška na serveru. Pokušajte ponovo.', 500);
  }
}

/** Parses a positive integer id from a query/route param; returns null when invalid. */
export function parseId(value: string | null | undefined): number | null {
  if (!value || !/^\d{1,9}$/.test(value)) return null;
  const n = Number(value);
  return n > 0 ? n : null;
}

/** JSON response that must never be cached (writes). */
export function apiNoStore<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: { ...BASE_HEADERS, 'Cache-Control': 'no-store' } });
}
