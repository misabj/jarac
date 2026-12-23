/**
 * Lineup notification use cases: preview for the admin card and the actual send. Server-only.
 */

import { getMatchById } from '../queries';
import { sendExpoPush, type PushMessage } from '../push';
import { buildLineupMessage, type LineupMessage } from './lineupMessage';
import {
  countEnabledDevices,
  disableTokens,
  getEnabledTokens,
  getLastLineupNotification,
  getLineupSlotsForDate,
  logNotification,
  type NotificationLogEntry,
} from './store';

export const LINEUPS_CHANNEL_ID = 'lineups';

export interface LineupNotificationPreview {
  date: string;
  message: LineupMessage | null;
  deviceCount: number;
  lastSent: NotificationLogEntry | null;
}

async function messageForDate(date: string): Promise<{ message: LineupMessage | null; lastSent: NotificationLogEntry | null }> {
  const [slots, lastSent] = await Promise.all([getLineupSlotsForDate(date), getLastLineupNotification(date)]);
  return { message: buildLineupMessage(slots, { isUpdate: lastSent !== null }), lastSent };
}

export async function getLineupNotificationPreview(matchId: number): Promise<LineupNotificationPreview | null> {
  const match = await getMatchById(matchId);
  if (!match) return null;
  const date = match.played_at.slice(0, 10);
  const [{ message, lastSent }, deviceCount] = await Promise.all([messageForDate(date), countEnabledDevices()]);
  return { date, message, deviceCount, lastSent };
}

export interface SendOutcome {
  ok: boolean;
  message: string;
}

export async function sendLineupNotification(matchId: number): Promise<SendOutcome> {
  const match = await getMatchById(matchId);
  if (!match) return { ok: false, message: 'Utakmica nije pronađena.' };

  const date = match.played_at.slice(0, 10);
  const { message } = await messageForDate(date);
  if (!message) return { ok: false, message: 'Nema unetih postava za taj dan.' };

  const tokens = await getEnabledTokens();
  if (tokens.length === 0) return { ok: false, message: 'Nijedan uređaj nije prijavljen za obaveštenja.' };

  const data = { type: 'lineups', matchId: message.firstMatchId, date: message.date };
  const messages: PushMessage[] = tokens.map((to) => ({
    to,
    title: message.title,
    body: message.body,
    data,
    channelId: LINEUPS_CHANNEL_ID,
    priority: 'high',
    sound: 'default',
  }));

  const result = await sendExpoPush(messages);
  await disableTokens(result.invalidTokens, 'DeviceNotRegistered');
  if (result.sent > 0) {
    await logNotification({
      kind: 'lineups',
      playDate: message.date,
      matchIds: message.matchIds,
      title: message.title,
      body: message.body,
      sentCount: result.sent,
      errorCount: result.errors,
    });
  }

  const removed = result.invalidTokens.length > 0 ? ` Uklonjeno neaktivnih uređaja: ${result.invalidTokens.length}.` : '';
  if (result.sent === 0) {
    return { ok: false, message: `Slanje nije uspelo${result.failure ? ` (${result.failure})` : ''}.${removed}` };
  }
  const errors = result.errors > 0 ? `, neuspešno: ${result.errors}.${removed}` : '.';
  return { ok: true, message: `Poslato na ${result.sent} ${result.sent === 1 ? 'uređaj' : 'uređaja'}${errors}` };
}
