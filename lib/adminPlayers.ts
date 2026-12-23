/** Validation for admin player edits from the app. Pure: no DB access. */

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export type ImageType = 'jpg' | 'png' | 'webp';

export const MAX_PLAYER_PHOTO_BYTES = 5 * 1024 * 1024;

/** Detects the real image format from the first bytes; the file name and MIME type are not trusted. */
export function detectImageType(buf: Uint8Array): ImageType | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((b, i) => buf[i] === b)) return 'png';
  const ascii = (from: number, to: number) => String.fromCharCode(...buf.subarray(from, to));
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  return null;
}

export interface PlayerFieldsInput {
  first_name?: string;
  last_name?: string;
  display_name?: string;
  nickname?: string | null;
  position?: string | null;
  is_active?: boolean;
}

const LIMITS = { first_name: 100, last_name: 100, display_name: 150, nickname: 100, position: 20 } as const;
const REQUIRED_TEXT = ['first_name', 'last_name', 'display_name'] as const;
const OPTIONAL_TEXT = ['nickname', 'position'] as const;
const LABELS: Record<keyof typeof LIMITS, string> = {
  first_name: 'ime',
  last_name: 'prezime',
  display_name: 'prikazno ime',
  nickname: 'nadimak',
  position: 'poziciju',
};

const clean = (v: string) => v.trim().replace(/\s+/g, ' ');

export function validatePlayerFields(body: unknown, mode: 'create' | 'patch'): Result<PlayerFieldsInput> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'Neispravan zahtev.' };
  const b = body as Record<string, unknown>;
  const allowed = new Set<string>([...REQUIRED_TEXT, ...OPTIONAL_TEXT, 'is_active']);
  const keys = Object.keys(b);
  if (!keys.length || keys.some((k) => !allowed.has(k))) return { ok: false, error: 'Neispravna polja.' };

  const v: PlayerFieldsInput = {};
  for (const key of REQUIRED_TEXT) {
    if (!(key in b)) continue;
    const raw = b[key];
    if (typeof raw !== 'string') return { ok: false, error: `Neispravno ${LABELS[key]}.` };
    const text = clean(raw);
    const min = key === 'display_name' ? 2 : 1;
    if (text.length < min) return { ok: false, error: `Unesi ${LABELS[key]}.` };
    if (text.length > LIMITS[key]) return { ok: false, error: `Predugačko ${LABELS[key]}.` };
    v[key] = text;
  }
  for (const key of OPTIONAL_TEXT) {
    if (!(key in b)) continue;
    const raw = b[key];
    if (raw !== null && typeof raw !== 'string') return { ok: false, error: `Neispravan unos za ${LABELS[key]}.` };
    const text = raw === null ? '' : clean(raw);
    if (text.length > LIMITS[key]) return { ok: false, error: `Predugačak unos za ${LABELS[key]}.` };
    v[key] = text || null;
  }
  if ('is_active' in b) {
    if (typeof b.is_active !== 'boolean') return { ok: false, error: 'Neispravno polje Aktivan.' };
    v.is_active = b.is_active;
  }

  if (mode === 'create' && !(v.first_name && v.last_name) && !v.display_name) {
    return { ok: false, error: 'Unesi ime i prezime igrača.' };
  }
  return { ok: true, value: v };
}
