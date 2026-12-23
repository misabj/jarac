/**
 * Lineup notification use cases: preview for the admin card and the actual send. Server-only.
 */

import { getMatchById } from '../queries';
import { broadcast, type SendOutcome } from './broadcast';
import { buildLineupMessage, type LineupMessage } from './lineupMessage';
import {
  countEnabledDevices,
  getLastLineupNotification,
  getLineupSlotsForDate,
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

export type { SendOutcome } from './broadcast';

export async function sendLineupNotification(matchId: number): Promise<SendOutcome> {
  const match = await getMatchById(matchId);
  if (!match) return { ok: false, message: 'Utakmica nije pronađena.' };

  const date = match.played_at.slice(0, 10);
  const { message } = await messageForDate(date);
  if (!message) return { ok: false, message: 'Nema unetih postava za taj dan.' };

  return broadcast({
    title: message.title,
    body: message.body,
    channelId: LINEUPS_CHANNEL_ID,
    data: { type: 'lineups', matchId: message.firstMatchId, date: message.date },
    log: { kind: 'lineups', playDate: message.date, matchIds: message.matchIds },
  });
}
