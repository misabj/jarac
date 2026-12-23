import type { NextRequest } from 'next/server';
import { apiError, apiNoStore, handleApi, parseId } from '@/lib/mobile/http';
import { requireAdminToken } from '@/lib/mobile/adminHttp';
import { buildMatch } from '@/lib/mobile/data';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleApi(async () => {
    const denied = await requireAdminToken(request);
    if (denied) return denied;
    const id = parseId((await params).id);
    const payload = id ? await buildMatch(id) : null;
    return payload ? apiNoStore(payload) : apiError('Utakmica nije pronađena.', 404);
  });
}
