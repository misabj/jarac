/** Validation of POST /api/v1/devices bodies. Pure: no DB access. */

export const MAX_DEVICE_BODY_BYTES = 2048;
const TOKEN_RE = /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,200}\]$/;

export interface DeviceInput {
  token: string;
  platform: 'android' | 'ios';
  appVersion: string | null;
  enabled: boolean;
}

export type ParseResult = { ok: true; value: DeviceInput } | { ok: false; error: string };

export function parseDeviceBody(raw: string): ParseResult {
  if (Buffer.byteLength(raw, 'utf8') > MAX_DEVICE_BODY_BYTES) return { ok: false, error: 'Zahtev je prevelik.' };

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Neispravan JSON.' };
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'Neispravan zahtev.' };

  const { token, platform, app_version, enabled } = body as Record<string, unknown>;
  if (typeof token !== 'string' || !TOKEN_RE.test(token)) return { ok: false, error: 'Neispravan token.' };
  if (platform !== 'android' && platform !== 'ios') return { ok: false, error: 'Neispravna platforma.' };
  if (typeof enabled !== 'boolean') return { ok: false, error: 'Neispravno polje enabled.' };

  const appVersion = typeof app_version === 'string' && app_version.trim() ? app_version.trim().slice(0, 20) : null;
  return { ok: true, value: { token, platform, appVersion, enabled } };
}
