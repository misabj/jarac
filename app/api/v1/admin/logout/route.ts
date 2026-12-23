import type { NextRequest } from 'next/server';
import { apiNoStore, handleApi } from '@/lib/mobile/http';
import { bearerToken } from '@/lib/mobile/adminHttp';
import { deleteSession } from '@/lib/adminSessionStore';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  return handleApi(async () => {
    await deleteSession(bearerToken(request));
    return apiNoStore({ ok: true });
  });
}
