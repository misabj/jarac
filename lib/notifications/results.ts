/**
 * Match result notification: preview for the admin card and the send. Server-only.
 */

import { buildMatch } from '../mobile/data';
import { broadcast, type SendOutcome } from './broadcast';
import { buildResultMessage, type ResultMessage } from './resultMessage';
import { countEnabledDevices, getLastMatchNotification, type NotificationLogEntry } from './store';

export const RESULTS_CHANNEL_ID = 'results';
const KIND = 'result';

export interface ResultNotificationPreview {
  /** false before kick-off: the button stays disabled. */
  started: boolean;
  /** 'YYYY-MM-DD' */
  date: string;
  message: ResultMessage;
  deviceCount: number;
  lastSent: NotificationLogEntry | null;
}

export async function getResultNotificationPreview(matchId: number): Promise<ResultNotificationPreview | null> {
  const [payload, lastSent, deviceCount] = await Promise.all([
    buildMatch(matchId),
    getLastMatchNotification(KIND, matchId),
    countEnabledDevices(),
  ]);
  if (!payload) return null;
  return {
    started: payload.match.status !== 'upcoming',
    date: payload.match.played_at.slice(0, 10),
    message: buildResultMessage(payload.match, payload.players, { isUpdate: lastSent !== null }),
    deviceCount,
    lastSent,
  };
}

export async function sendResultNotification(matchId: number): Promise<SendOutcome> {
  const preview = await getResultNotificationPreview(matchId);
  if (!preview) return { ok: false, message: 'Utakmica nije pronađena.' };
  if (!preview.started) return { ok: false, message: 'Utakmica još nije počela.' };

  const { message } = preview;
  return broadcast({
    title: message.title,
    body: message.body,
    channelId: RESULTS_CHANNEL_ID,
    data: { type: 'result', matchId },
    log: { kind: KIND, playDate: preview.date, matchIds: [matchId] },
  });
}
