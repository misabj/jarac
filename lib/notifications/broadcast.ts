/**
 * Sends one notification to every enabled device, cleans up dead tokens and logs the send. Server-only.
 */

import { sendExpoPush, type PushMessage } from '../push';
import { disableTokens, getEnabledTokens, logNotification } from './store';

export interface SendOutcome {
  ok: boolean;
  message: string;
}

export interface Broadcast {
  title: string;
  body: string;
  /** Android channel (created by the app); older apps fall back to their default channel. */
  channelId: string;
  /** Payload the app reads when the notification is tapped. */
  data: Record<string, unknown>;
  log: { kind: string; playDate: string | null; matchIds: number[] };
}

export async function broadcast(b: Broadcast): Promise<SendOutcome> {
  const tokens = await getEnabledTokens();
  if (tokens.length === 0) return { ok: false, message: 'Nijedan uređaj nije prijavljen za obaveštenja.' };

  const messages: PushMessage[] = tokens.map((to) => ({
    to,
    title: b.title,
    body: b.body,
    data: b.data,
    channelId: b.channelId,
    priority: 'high',
    sound: 'default',
  }));

  const result = await sendExpoPush(messages);
  await disableTokens(result.invalidTokens, 'DeviceNotRegistered');
  if (result.sent > 0) {
    await logNotification({
      ...b.log,
      title: b.title,
      body: b.body,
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
