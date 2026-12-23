import type { NextRequest } from 'next/server';
import { apiError, apiNoStore, apiOptions, handleApi } from '@/lib/mobile/http';
import { MAX_DEVICE_BODY_BYTES, parseDeviceBody } from '@/lib/notifications/device';
import { upsertDevice } from '@/lib/notifications/store';

export const dynamic = 'force-dynamic';

/** Registers (or updates) an anonymous Expo push token. No personal data is stored. */
export async function POST(request: NextRequest) {
  return handleApi(async () => {
    const declared = Number(request.headers.get('content-length') || 0);
    if (declared > MAX_DEVICE_BODY_BYTES) return apiError('Zahtev je prevelik.', 413);

    const parsed = parseDeviceBody(await request.text());
    if (!parsed.ok) return apiError(parsed.error, 400);

    await upsertDevice(parsed.value);
    return apiNoStore({ ok: true });
  });
}

export const OPTIONS = apiOptions;
