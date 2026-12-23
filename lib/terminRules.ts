/** Rules for creating termini and syncing lineups. Pure: no DB access. */

type Result<T> = { ok: true; value: T } | { ok: false; error: string };
export type Team = 'white' | 'colored';

const WEDNESDAY = 3;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function belgradeParts(now: Date): { date: string; weekday: number; hour: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Belgrade',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  );
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return { date: `${parts.year}-${parts.month}-${parts.day}`, weekday, hour: Number(parts.hour) };
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/**
 * Today if it is Wednesday before 19:00 in Belgrade, otherwise the next Wednesday.
 * Wednesdays in `taken` (days that already have matches) are skipped.
 */
export function defaultTerminDate(now: Date = new Date(), taken: ReadonlySet<string> = new Set()): string {
  const { date, weekday, hour } = belgradeParts(now);
  let day = weekday === WEDNESDAY && hour < 19 ? date : addDays(date, (WEDNESDAY - weekday + 7) % 7 || 7);
  for (let i = 0; i < 52 && taken.has(day); i++) day = addDays(day, 7);
  return day;
}

/** Highest leading round number ("16b" → 16) plus one. */
export function nextRound(matchNumbers: string[]): number {
  const rounds = matchNumbers.map((n) => /^(\d+)/.exec(n.trim())?.[1]).filter(Boolean).map(Number);
  return rounds.length ? Math.max(...rounds) + 1 : 1;
}

/** Two termini: "17a" (earlier) and "17b"; one termin: "17". */
export function terminNumbers(round: number, count: number): string[] {
  return count >= 2 ? [`${round}a`, `${round}b`] : [`${round}`];
}

// ---------------------------------------------------------------------------

export interface TeamSets {
  white: number[];
  colored: number[];
  white_reserves: number[];
  colored_reserves: number[];
}

function isIdList(v: unknown): v is number[] {
  return Array.isArray(v) && v.length <= 40 && v.every((x) => typeof x === 'number' && Number.isInteger(x) && x > 0 && x < 1e9);
}

function readTeams(o: Record<string, unknown>): Result<TeamSets> {
  const sets = { white: o.white, colored: o.colored, white_reserves: o.white_reserves, colored_reserves: o.colored_reserves };
  for (const [k, v] of Object.entries(sets)) {
    if (!isIdList(v)) return { ok: false, error: `Neispravna lista igrača (${k}).` };
  }
  const all = [...(sets.white as number[]), ...(sets.colored as number[]), ...(sets.white_reserves as number[]), ...(sets.colored_reserves as number[])];
  if (new Set(all).size !== all.length) return { ok: false, error: 'Isti igrač je naveden više puta u istom terminu.' };
  return { ok: true, value: sets as TeamSets };
}

export interface TerminInput {
  date: string;
  season_id: number;
  venue: string;
  selector_name: string | null;
  termini: Array<TeamSets & { time: string; played_at: string; match_number: string }>;
}

function str(v: unknown, max: number): string | null {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;
}

export function validateTerminBody(body: unknown): Result<TerminInput> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'Neispravan zahtev.' };
  const b = body as Record<string, unknown>;
  if (typeof b.date !== 'string' || !DATE_RE.test(b.date) || Number.isNaN(Date.parse(b.date))) {
    return { ok: false, error: 'Neispravan datum.' };
  }
  if (typeof b.season_id !== 'number' || !Number.isInteger(b.season_id) || b.season_id <= 0) {
    return { ok: false, error: 'Neispravna sezona.' };
  }
  if (!Array.isArray(b.termini) || b.termini.length < 1 || b.termini.length > 2) {
    return { ok: false, error: 'Izaberi jedan ili dva termina.' };
  }

  const termini: TerminInput['termini'] = [];
  for (const raw of b.termini) {
    if (!raw || typeof raw !== 'object') return { ok: false, error: 'Neispravan termin.' };
    const t = raw as Record<string, unknown>;
    if (typeof t.time !== 'string' || !TIME_RE.test(t.time)) return { ok: false, error: 'Neispravno vreme termina.' };
    const number = str(t.match_number, 50);
    if (!number) return { ok: false, error: 'Unesi broj kola za svaki termin.' };
    const teams = readTeams(t);
    if (!teams.ok) return teams;
    termini.push({ ...teams.value, time: t.time, match_number: number, played_at: `${b.date} ${t.time}:00` });
  }
  if (new Set(termini.map((t) => t.time)).size !== termini.length) return { ok: false, error: 'Dva termina imaju isto vreme.' };
  termini.sort((x, y) => x.time.localeCompare(y.time));

  return {
    ok: true,
    value: {
      date: b.date,
      season_id: b.season_id,
      venue: str(b.venue, 120) ?? 'KSC Jarac',
      selector_name: str(b.selector_name, 120),
      termini,
    },
  };
}

export function validateLineupBody(body: unknown): Result<TeamSets & { confirm: boolean }> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'Neispravan zahtev.' };
  const b = body as Record<string, unknown>;
  const teams = readTeams(b);
  if (!teams.ok) return teams;
  return { ok: true, value: { ...teams.value, confirm: b.confirm_remove_with_stats === true } };
}

// ---------------------------------------------------------------------------

export interface ExistingEntry {
  entryId: number;
  playerId: number;
  team: Team;
  reserve: boolean;
  hasStats: boolean;
}

export interface LineupSyncPlan {
  /** Entries that stay but change team or reserve flag (stats are kept). */
  update: Array<{ entryId: number; team: Team; reserve: boolean }>;
  unchanged: number[];
  add: Array<{ playerId: number; team: Team; reserve: boolean }>;
  remove: Array<{ entryId: number; playerId: number; hasStats: boolean }>;
}

export function planLineupSync(existing: ExistingEntry[], desired: TeamSets): LineupSyncPlan {
  const want = new Map<number, { team: Team; reserve: boolean }>();
  desired.white.forEach((id) => want.set(id, { team: 'white', reserve: false }));
  desired.white_reserves.forEach((id) => want.set(id, { team: 'white', reserve: true }));
  desired.colored.forEach((id) => want.set(id, { team: 'colored', reserve: false }));
  desired.colored_reserves.forEach((id) => want.set(id, { team: 'colored', reserve: true }));

  const plan: LineupSyncPlan = { update: [], unchanged: [], add: [], remove: [] };
  const present = new Set<number>();
  for (const e of existing) {
    present.add(e.playerId);
    const w = want.get(e.playerId);
    if (!w) plan.remove.push({ entryId: e.entryId, playerId: e.playerId, hasStats: e.hasStats });
    else if (w.team !== e.team || w.reserve !== e.reserve) plan.update.push({ entryId: e.entryId, ...w });
    else plan.unchanged.push(e.entryId);
  }
  for (const [playerId, w] of want) {
    if (!present.has(playerId)) plan.add.push({ playerId, ...w });
  }
  return plan;
}

// ---------------------------------------------------------------------------

export interface MatchPatchInput {
  played_at?: string;
  match_number?: string;
  selector_name?: string | null;
  venue?: string;
  is_counted?: boolean;
  notes?: string | null;
}

const DATETIME_RE = /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d)(?::00)?$/;

export function validateMatchPatch(body: unknown): Result<MatchPatchInput> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'Neispravan zahtev.' };
  const b = body as Record<string, unknown>;
  const allowed = new Set(['played_at', 'match_number', 'selector_name', 'venue', 'is_counted', 'notes']);
  const keys = Object.keys(b);
  if (!keys.length || keys.some((k) => !allowed.has(k))) return { ok: false, error: 'Neispravna polja.' };

  const v: MatchPatchInput = {};
  if ('played_at' in b) {
    const m = typeof b.played_at === 'string' ? DATETIME_RE.exec(b.played_at.trim()) : null;
    if (!m || Number.isNaN(Date.parse(m[1]))) return { ok: false, error: 'Neispravno vreme utakmice.' };
    v.played_at = `${m[1]} ${m[2]}:${m[3]}:00`;
  }
  if ('match_number' in b) {
    const n = str(b.match_number, 50);
    if (!n) return { ok: false, error: 'Unesi broj kola.' };
    v.match_number = n;
  }
  if ('venue' in b) {
    const n = str(b.venue, 120);
    if (!n) return { ok: false, error: 'Unesi mesto.' };
    v.venue = n;
  }
  if ('selector_name' in b) {
    if (b.selector_name !== null && typeof b.selector_name !== 'string') return { ok: false, error: 'Neispravan selektor.' };
    v.selector_name = str(b.selector_name, 120);
  }
  if ('notes' in b) {
    if (b.notes !== null && typeof b.notes !== 'string') return { ok: false, error: 'Neispravna napomena.' };
    v.notes = str(b.notes, 2000);
  }
  if ('is_counted' in b) {
    if (typeof b.is_counted !== 'boolean') return { ok: false, error: 'Neispravno polje „računa se“.' };
    v.is_counted = b.is_counted;
  }
  return { ok: true, value: v };
}

/** Optional `aliases: [{ raw, player_id }]` from the app; invalid items are dropped. */
export function parseAliases(v: unknown): Array<{ raw: string; player_id: number }> {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 40)
    .filter(
      (a): a is { raw: string; player_id: number } =>
        !!a &&
        typeof a === 'object' &&
        typeof (a as { raw?: unknown }).raw === 'string' &&
        (a as { raw: string }).raw.trim().length > 0 &&
        (a as { raw: string }).raw.length <= 80 &&
        Number.isInteger((a as { player_id?: unknown }).player_id) &&
        (a as { player_id: number }).player_id > 0
    )
    .map((a) => ({ raw: a.raw.trim(), player_id: a.player_id }));
}
