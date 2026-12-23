/**
 * Reads lineups from the Viber message format used by the group and matches names to players.
 * Pure: no DB access.
 *
 *   17h            <- termin (time)
 *   BELI           <- team
 *   Vlačina        <- one name per line (or "BELI: a, b, c")
 *   ...
 *   ŠARENI
 *   ...
 *
 * Every player after the fifth in a team is a reserve.
 */

export const STARTERS_PER_TEAM = 5;

export interface ParsedName {
  raw: string;
  reserve: boolean;
}

export interface ParsedTermin {
  /** 'HH:MM', or null when the message has no time line. */
  time: string | null;
  white: ParsedName[];
  colored: ParsedName[];
}

export interface ParseResult {
  termini: ParsedTermin[];
  warnings: string[];
}

const EMOJI_RE = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}\u{1F3FB}-\u{1F3FF}]/gu;
const BULLET_RE = /^[\s\-–—•*·>]+/;
const NUMBERING_RE = /^\d{1,2}[.)]\s+/;
const TIME_RE = /^(?:u\s*)?(\d{1,2})(?:[:.](\d{2}))?\s*h?\s*:?$/i;
const TEAM_RE = /^(beli|sareni)(?:\s+tim)?\s*(?::\s*(.*))?$/;

function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/[đð]/g, 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Lowercase, no diacritics (đ→dj), no emoji, no punctuation, single spaces. */
export function normalizeName(s: string): string {
  return fold(s.replace(EMOJI_RE, ''))
    .replace(/[.,()[\]'"`’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanRaw(s: string): string {
  return s.replace(EMOJI_RE, '').replace(/\s+/g, ' ').trim();
}

function withReserves(names: string[]): ParsedName[] {
  return names.map((raw, i) => ({ raw, reserve: i >= STARTERS_PER_TEAM }));
}

export function parseLineupText(text: string): ParseResult {
  type Draft = { time: string | null; white: string[]; colored: string[] };
  const termini: Draft[] = [];
  const warnings: string[] = [];
  let current: Draft | null = null;
  let team: 'white' | 'colored' | null = null;

  const addNames = (chunk: string) => {
    for (const part of chunk.split(',')) {
      const name = cleanRaw(part.replace(BULLET_RE, '').replace(NUMBERING_RE, ''));
      if (name && current && team) current[team].push(name);
    }
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(BULLET_RE, '').replace(NUMBERING_RE, '').trim();
    if (!line || !cleanRaw(line)) continue;

    const time = TIME_RE.exec(line);
    if (time && Number(time[1]) <= 23 && (!time[2] || Number(time[2]) <= 59)) {
      current = { time: `${time[1].padStart(2, '0')}:${time[2] ?? '00'}`, white: [], colored: [] };
      termini.push(current);
      team = null;
      continue;
    }

    const teamMatch = TEAM_RE.exec(fold(cleanRaw(line)));
    if (teamMatch) {
      if (!current) {
        current = { time: null, white: [], colored: [] };
        termini.push(current);
      }
      team = teamMatch[1] === 'beli' ? 'white' : 'colored';
      // Inline list after "BELI:" — take it from the original line to keep diacritics.
      const colon = line.indexOf(':');
      if (colon >= 0) addNames(line.slice(colon + 1));
      continue;
    }

    if (!current || !team) {
      warnings.push(`Preskočeno: "${cleanRaw(line)}"`);
      continue;
    }
    addNames(line);
  }

  return {
    termini: termini
      .filter((t) => t.white.length + t.colored.length > 0)
      .map((t) => ({ time: t.time, white: withReserves(t.white), colored: withReserves(t.colored) })),
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Name matching
// ---------------------------------------------------------------------------

export interface PlayerLite {
  id: number;
  display_name: string;
  nickname: string | null;
  is_active: boolean;
}

export interface MatchResult {
  /** Set only when exactly one player is a confident match. */
  playerId: number | null;
  /** Possible players to offer when unresolved (or the match itself). */
  candidates: number[];
}

function withoutParens(s: string): string {
  return s.replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ');
}

function variants(p: PlayerLite): string[] {
  return [p.nickname, p.display_name].filter((v): v is string => Boolean(v && v.trim()));
}

/** Narrows a tier's hits to one player; active players win over inactive ones. */
function decide(hits: PlayerLite[]): MatchResult | null {
  const unique = [...new Map(hits.map((p) => [p.id, p])).values()];
  if (unique.length === 0) return null;
  if (unique.length === 1) return { playerId: unique[0].id, candidates: [unique[0].id] };
  const active = unique.filter((p) => p.is_active);
  if (active.length === 1) return { playerId: active[0].id, candidates: [active[0].id] };
  return { playerId: null, candidates: (active.length ? active : unique).map((p) => p.id) };
}

/**
 * @param aliases normalized Viber name → player id, learned from earlier admin choices.
 */
export function matchPlayer(raw: string, players: PlayerLite[], aliases?: ReadonlyMap<string, number>): MatchResult {
  const input = normalizeName(raw);
  if (!input) return { playerId: null, candidates: [] };

  // 0. A name the admin already linked to a player.
  const aliased = aliases?.get(input);
  if (aliased && players.some((p) => p.id === aliased)) return { playerId: aliased, candidates: [aliased] };

  // 1. Exact nickname or full name.
  const exact = decide(players.filter((p) => variants(p).some((v) => normalizeName(v) === input)));
  if (exact) return exact;

  // 2. Without the part in parentheses (and without emoji): "Obren (BOB)" = "Obren".
  const bare = normalizeName(withoutParens(raw));
  if (bare) {
    const loose = decide(players.filter((p) => variants(p).some((v) => normalizeName(withoutParens(v)) === bare)));
    if (loose) return loose;
  }

  // 3. Word + initial: "Radosavljević I." = "Radosavljević Igor".
  const tokens = bare.split(' ');
  if (tokens.length === 2) {
    const [a, b] = tokens;
    const [word, initial] = a.length === 1 ? [b, a] : b.length === 1 ? [a, b] : [null, null];
    if (word && initial) {
      // Words of the nickname and the full name together: "Zoki P." = nickname "Zoki TX" + surname "Panić".
      const hits = players.filter((p) => {
        const words = variants(p).flatMap((v) => normalizeName(withoutParens(v)).split(' '));
        const at = words.indexOf(word);
        return at >= 0 && words.some((w, i) => i !== at && w !== word && w.startsWith(initial));
      });
      const byInitial = decide(hits);
      if (byInitial) return byInitial;
    }
  }

  // Unresolved: offer players with a similar word (prefix, or a typo/spelling away: "Filips" ~ "Philips").
  const words = tokens.filter((w) => w.length >= 3);
  const similar = (w: string, x: string) => w.startsWith(x) || (x.length >= 4 && w.length >= 4 && editDistance(w, x) <= 2);
  const candidates = players
    .filter((p) =>
      variants(p).some((v) => normalizeName(withoutParens(v)).split(' ').some((w) => words.some((x) => similar(w, x))))
    )
    .sort((x, y) => Number(y.is_active) - Number(x.is_active))
    .slice(0, 8)
    .map((p) => p.id);
  return { playerId: null, candidates };
}

/** Levenshtein distance, for suggestions only. */
function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}
