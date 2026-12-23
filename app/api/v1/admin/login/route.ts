import type { NextRequest } from 'next/server';
import { apiError, apiNoStore, handleApi } from '@/lib/mobile/http';
import { readJson } from '@/lib/mobile/adminHttp';
import { adminLogin, clientIp } from '@/lib/adminLogin';
import type { AdminLoginPayload } from '@/lib/mobile/types';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  return handleApi(async () => {
    const body = (await readJson(request)) as { password?: unknown; label?: unknown } | null;
    if (!body || typeof body.password !== 'string' || body.password.length > 200) {
      return apiError('Neispravan zahtev.', 400);
    }
    const label = typeof body.label === 'string' ? body.label.trim().slice(0, 64) : null;
    const result = await adminLogin(body.password, clientIp(request.headers), 'app', label);
    if (!result.ok) {
      return result.reason === 'blocked'
        ? apiError('Previše pokušaja. Pokušaj ponovo za nekoliko minuta.', 429)
        : apiError('Pogrešna šifra.', 401);
    }
    const payload: AdminLoginPayload = { token: result.token, expires_at: result.expiresAt };
    return apiNoStore(payload);
  });
}
