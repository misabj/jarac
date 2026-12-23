import type { NextRequest } from 'next/server';
import { apiNoStore } from '@/lib/mobile/http';
import { handleAdmin } from '@/lib/mobile/adminHttp';
import { getTerminDefaults } from '@/lib/adminTermin';
import type { TerminDefaultsPayload } from '@/lib/mobile/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return handleAdmin(request, async () => apiNoStore<TerminDefaultsPayload>(await getTerminDefaults()));
}
