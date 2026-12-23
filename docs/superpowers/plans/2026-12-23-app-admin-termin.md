# App Admin Termin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin creates a whole Wednesday (17h/18h) with Beli/Šareni/reserves from a pasted Viber message or by tapping, and edits a match's time and lineup, from the app.

**Architecture:** Server parses Viber text and matches names (pure, tested). Admin API creates termini in one transaction and syncs lineups preserving stats. App screens share one lineup editor component.

**Tech Stack:** Next.js route handlers, mysql2 transactions, node:test; Expo SDK 58, expo-clipboard, @react-native-community/datetimepicker, TanStack Query.

**Spec:** `docs/superpowers/specs/2026-12-23-app-admin-termin-design.md`

## Global Constraints

- Reserve = index ≥ 5 in a parsed team; stored as `lineup_position='reserve'`, `comment='reserve'`; starters get `lineup_position=NULL`.
- Normalize: lowercase, `š→s č→c ć→c ž→z đ→dj`, strip other diacritics, strip emoji, remove `.,()[]` and `'`, collapse spaces.
- Confident match only when exactly one candidate per rule tier (exact → without parentheses/emoji → word+initial); active players win ties against inactive.
- Match numbers: two termini → `{N}a` (earlier), `{N}b`; one → `{N}`. N = max leading integer of `match_number` in active season + 1.
- Default date: today if Wednesday before 19:00 Belgrade, else next Wednesday.
- `POST /termin` rejects: duplicate player within a termin, player both in team and reserves, existing match at same `played_at`, empty termini, >2 termini, time not HH:MM.
- Lineup sync: keep existing entries (stats), update team/reserve; add new; remove missing; 409 `{ error, players }` if a removed entry has goals/assists/own_goals/rating unless `confirm_remove_with_stats: true`; then recompute score + revalidate.

## Review Focus

- Pasted text with Windows line endings / trailing spaces / emoji → parser test.
- Name present in both 17h and 18h (plays twice) is allowed; same name twice in one termin is rejected → parser + validation tests.
- Double tap on "Sačuvaj" → second request 409 because match at same played_at exists.
- Moving a scorer from Beli to Šareni keeps his goals → sync keeps entry (manual curl).
- Message without time header and two termini selected → app asks which termin.

---

### Task 1: Parser + matcher (site) — `lib/lineupParser.ts`, tests
`parseLineupText(text): { termini: { time: string | null; white: { raw: string; reserve: boolean }[]; colored: ... }[]; warnings: string[] }`, `normalizeName(s)`, `matchPlayer(raw, players: PlayerLite[]): { playerId: number | null; candidates: number[] }`.

### Task 2: Termin domain (site) — `lib/adminTermin.ts` (+ pure `lib/terminRules.ts` with tests)
Pure: `defaultTerminDate(now: Date): string`, `nextRound(numbers: string[]): number`, `terminNumbers(n, count)`, `validateTerminBody(body)`, `validateLineupBody(body)`, `planLineupSync(existing, desired)`. DB: `getTerminDefaults()`, `createTermin(input)` (transaction), `syncMatchLineup(matchId, desired, confirm)`, `updateMatchMeta(id, patch)`, `quickCreatePlayer(display, nickname)`.

### Task 3: Routes (site)
`admin/players` GET/POST, `admin/termin-defaults` GET, `admin/lineup/parse` POST, `admin/termin` POST, `admin/matches/[id]` PATCH (add to existing route), `admin/matches/[id]/lineup` PUT, `admin/matches/[id]/notify` GET/POST. curl checks.

### Task 4: App
Install expo-clipboard + datetimepicker. `src/lib/adminTermin.ts` (API + hooks), `src/components/admin/LineupEditor.tsx`, `PlayerPicker.tsx`, screens `admin/termin/new.tsx`, `admin/match/[id].tsx`, notify button component; matches list buttons. tsc, lint, doctor.
