/**
 * Expo Push Service client (https://docs.expo.dev/push-notifications/sending-notifications/).
 * Server-only. No SDK: one JSON POST per chunk of up to 100 messages.
 */

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const CHUNK_SIZE = 100;
const TIMEOUT_MS = 15_000;

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  channelId: string;
  priority: 'high';
  sound: 'default';
}

export interface PushResult {
  sent: number;
  errors: number;
  /** Tokens Expo reported as DeviceNotRegistered: stop sending to them. */
  invalidTokens: string[];
  /** First request-level failure, if any (HTTP error, network error, malformed response). */
  failure: string | null;
}

interface ExpoTicket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

function headers(): Record<string, string> {
  const h: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Encoding': 'gzip, deflate',
    'Content-Type': 'application/json',
  };
  const token = process.env.EXPO_ACCESS_TOKEN?.trim();
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

export async function sendExpoPush(messages: PushMessage[], fetchImpl: typeof fetch = fetch): Promise<PushResult> {
  const result: PushResult = { sent: 0, errors: 0, invalidTokens: [], failure: null };

  for (let i = 0; i < messages.length; i += CHUNK_SIZE) {
    const chunk = messages.slice(i, i + CHUNK_SIZE);
    try {
      const res = await fetchImpl(EXPO_PUSH_URL, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify(chunk),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const json = (await res.json().catch(() => null)) as { data?: ExpoTicket[] } | null;
      const tickets = json?.data;
      if (!res.ok || !Array.isArray(tickets) || tickets.length !== chunk.length) {
        throw new Error(`Expo push HTTP ${res.status}`);
      }
      tickets.forEach((ticket, j) => {
        if (ticket.status === 'ok') {
          result.sent++;
          return;
        }
        result.errors++;
        if (ticket.details?.error === 'DeviceNotRegistered') result.invalidTokens.push(chunk[j].to);
      });
    } catch (error) {
      result.errors += chunk.length;
      result.failure ??= error instanceof Error ? error.message : String(error);
    }
  }

  return result;
}
