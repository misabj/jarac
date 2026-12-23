import type { NextRequest } from 'next/server';
import { apiError, apiNoStore, parseId } from '@/lib/mobile/http';
import { handleAdmin } from '@/lib/mobile/adminHttp';
import { getResultNotificationPreview, sendResultNotification } from '@/lib/notifications/results';
import type { NotifyResultPayload, ResultNotifyPreviewPayload } from '@/lib/mobile/types';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Preview of the result notification for this match. */
export async function GET(request: NextRequest, { params }: Ctx) {
  return handleAdmin(request, async () => {
    const id = parseId((await params).id);
    const preview = id ? await getResultNotificationPreview(id) : null;
    if (!preview) return apiError('Utakmica nije pronađena.', 404);
    return apiNoStore<ResultNotifyPreviewPayload>({
      started: preview.started,
      title: preview.message.title,
      body: preview.message.body,
      device_count: preview.deviceCount,
      last_sent_at: preview.lastSent?.created_at ?? null,
    });
  });
}

/** Sends the result of this match to every device. */
export async function POST(request: NextRequest, { params }: Ctx) {
  return handleAdmin(request, async () => {
    const id = parseId((await params).id);
    if (!id) return apiError('Utakmica nije pronađena.', 404);
    return apiNoStore<NotifyResultPayload>(await sendResultNotification(id));
  });
}
