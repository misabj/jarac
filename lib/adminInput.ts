/** Validation of admin API bodies. Pure: no DB access. */

export const STAT_FIELDS = ['goals', 'assists', 'own_goals'] as const;
export type StatField = (typeof STAT_FIELDS)[number];

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function isObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function isId(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 1e9;
}

export function parseStatBody(body: unknown): Result<{ entryId: number; field: StatField; delta: 1 | -1 }> {
  if (!isObject(body)) return { ok: false, error: 'Neispravan zahtev.' };
  const { entry_id, field, delta } = body;
  if (!isId(entry_id)) return { ok: false, error: 'Neispravan igrač.' };
  if (typeof field !== 'string' || !(STAT_FIELDS as readonly string[]).includes(field)) {
    return { ok: false, error: 'Neispravno polje.' };
  }
  if (delta !== 1 && delta !== -1) return { ok: false, error: 'Neispravna promena.' };
  return { ok: true, value: { entryId: entry_id, field: field as StatField, delta } };
}

export interface PlayerPatch {
  rating?: number | null;
  is_attacking_mvp?: boolean;
  is_defensive_mvp?: boolean;
}

export function parsePlayerPatch(body: unknown): Result<PlayerPatch> {
  if (!isObject(body)) return { ok: false, error: 'Neispravan zahtev.' };
  const allowed = new Set(['rating', 'is_attacking_mvp', 'is_defensive_mvp']);
  const keys = Object.keys(body);
  if (keys.length === 0 || keys.some((k) => !allowed.has(k))) return { ok: false, error: 'Neispravna polja.' };

  const value: PlayerPatch = {};
  if ('rating' in body) {
    const r = body.rating;
    if (r === null) value.rating = null;
    else if (typeof r === 'number' && r >= 0 && r <= 10 && Math.abs(r * 10 - Math.round(r * 10)) < 1e-9) {
      value.rating = Math.round(r * 10) / 10;
    } else return { ok: false, error: 'Ocena mora biti od 0 do 10, sa jednom decimalom.' };
  }
  for (const k of ['is_attacking_mvp', 'is_defensive_mvp'] as const) {
    if (k in body) {
      if (typeof body[k] !== 'boolean') return { ok: false, error: 'Neispravna MVP oznaka.' };
      value[k] = body[k] as boolean;
    }
  }
  return { ok: true, value };
}
