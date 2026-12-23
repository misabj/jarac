import type { NextRequest } from 'next/server';
import { apiError, apiNoStore, parseId } from '@/lib/mobile/http';
import { handleAdmin } from '@/lib/mobile/adminHttp';
import { getLineupNotificationPreview, sendLineupNotification } from '@/lib/notifications/lineups';
import type { NotifyPreviewPayload, NotifyResultPayload } from '@/lib/mobile/types';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Preview of the lineup notification for the match day. */
export async function GET(request: NextRequest, { params }: Ctx) {
  return handleAdmin(request, async () => {
    const id = parseId((await params).id);
    const preview = id ? await getLineupNotificationPreview(id) : null;
    if (!preview) return apiError('Utakmica nije pronađena.', 404);
    return apiNoStore<NotifyPreviewPayload>({
      date: preview.date,
      title: preview.message?.title ?? null,
      body: preview.message?.body ?? null,
      device_count: preview.deviceCount,
      last_sent_at: preview.lastSent?.created_at ?? null,
    });
  });
}

/** Sends the lineup notification for the match day to every device. */
export async function POST(request: NextRequest, { params }: Ctx) {
  return handleAdmin(request, async () => {
    const id = parseId((await params).id);
    if (!id) return apiError('Utakmica nije pronađena.', 404);
    const outcome = await sendLineupNotification(id);
    return apiNoStore<NotifyResultPayload>(outcome, outcome.ok ? 200 : 400);
  });
}
