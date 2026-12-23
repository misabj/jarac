import type { NextRequest } from 'next/server';
import { apiNoStore, handleApi } from '@/lib/mobile/http';
import { requireAdminToken } from '@/lib/mobile/adminHttp';
import { getAdminMatchLists } from '@/lib/adminMatches';
import { toApiMatch } from '@/lib/mobile/data';
import type { AdminMatchesPayload } from '@/lib/mobile/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return handleApi(async () => {
    const denied = await requireAdminToken(request);
    if (denied) return denied;
    const { current, recent } = await getAdminMatchLists();
    const payload: AdminMatchesPayload = { current: current.map(toApiMatch), recent: recent.map(toApiMatch) };
    return apiNoStore(payload);
  });
}
