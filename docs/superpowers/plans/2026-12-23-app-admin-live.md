# App Admin & Live Entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin logs in from the app with the shared admin password and enters goals/assists/own goals live; site and app viewers see it within ~10 s.

**Architecture:** Shared `ADMIN_PASSWORD` is exchanged for a random session token stored hashed in `admin_sessions` (also used by the site cookie). Bearer-protected `/api/v1/admin/*` routes do atomic ±1 stat updates, recompute the score and revalidate pages. Viewers poll while a match is live.

**Tech Stack:** Next.js 15 route handlers + mysql2, node:crypto, node:test; Expo SDK 58, expo-secure-store, expo-keep-awake, TanStack Query.

**Spec:** `docs/superpowers/specs/2026-12-23-app-admin-live-design.md`

## Global Constraints

- Token: 32 random bytes base64url; DB stores SHA-256 hex (`token_hash`) + SHA-256 of current password (`password_fp`). Session valid iff not expired AND `password_fp` matches current `ADMIN_PASSWORD`. Sliding expiry 90 days, `expires_at`/`last_used_at` updated at most once per day.
- Password compare: `timingSafeEqual` on SHA-256 digests. Empty `ADMIN_PASSWORD` → login always fails.
- Login rate limit: 5 failed attempts per IP per 15 min → 429 (`Previše pokušaja. Pokušaj ponovo za nekoliko minuta.`), in memory.
- Admin API: `Authorization: Bearer <token>`, 401 `{error}` otherwise, `Cache-Control: no-store`.
- Stat update: `UPDATE match_players SET <col> = GREATEST(<col> + ?, 0) WHERE id = ? AND match_id = ?`, col ∈ goals|assists|own_goals (whitelist), delta ∈ {1,-1}; then `updateMatchScoreFromPlayerStats` + revalidate.
- Rating: null or 0–10 with one decimal. MVP flags booleans, no auto-unset.
- Live = `played_at <= now < played_at + 1h` (existing `matchStatus`). Public `matches/:id` and `home` use `max-age=5` when live.
- App: token in expo-secure-store key `jarac-admin-token`; 401 clears it. Admin poll 5 s, viewer poll 10 s (match) / 15 s (home when upcoming is live).

## Review Focus

- Changing `ADMIN_PASSWORD` must invalidate existing app and web sessions → test in Task 1 (`isSessionValid` with different fp).
- −1 on a zero stat must stay 0, never negative → covered by SQL `GREATEST` + Task 2 parser test rejects other deltas.
- Entry id that belongs to another match must not be updated → `AND match_id = ?`, Task 2 manual curl check (404).
- Expired / revoked token in the app mid-game → app shows login again instead of silently failing (Task 4).
- Optimistic +1 when offline must revert and tell the user (Task 4).

---

### Task 1: Sessions (site)

**Files:** `db/migration_admin_sessions.sql`; `lib/adminSession.ts` (pure: `newToken()`, `sha256Hex()`, `passwordMatches(input, expected)`, `LoginRateLimiter` with `isBlocked(ip, now)`, `fail(ip, now)`, `reset(ip)`), test `lib/adminSession.test.ts`; `lib/adminSessionStore.ts` (`createSession(client, label)`, `validateSession(token): Promise<boolean>`, `deleteSession(token)`); modify `lib/auth.ts` (cookie holds token; `isAdmin()` validates; `setAdminCookie(password, ip)` returns `'ok'|'invalid'|'blocked'`); `app/admin/actions.ts` loginAction passes IP, redirects `?error=1` / `?error=blocked`; `app/admin/page.tsx` shows blocked message.

- [ ] Tests: token is 43 chars base64url and unique; sha256Hex known vector; passwordMatches true/false/empty expected → false; limiter blocks after 5 fails within 15 min, unblocks after window, reset clears.
- [ ] Implement, `npm test`, tsc, apply migration on local DB, manual web login/logout via curl, commit.

### Task 2: Admin API (site)

**Files:** `lib/mobile/adminHttp.ts` (`requireAdminToken(req): Promise<NextResponse | null>`); `lib/adminInput.ts` (pure: `parseStatBody`, `parsePlayerPatch`), test `lib/adminInput.test.ts`; `lib/revalidate.ts` (`revalidatePublicPages()`, `revalidateMatch(id)`) used by actions.ts too; `lib/queries.ts` add `incrementMatchPlayerStat(matchId, entryId, field, delta): Promise<boolean>`; routes `app/api/v1/admin/login`, `logout`, `matches` (GET list), `matches/[id]` (GET), `matches/[id]/stat` (POST), `matches/[id]/players/[entryId]` (PATCH). `ApiAdminMatchList` type in `lib/mobile/types.ts`.

- [ ] Tests: stat body valid; bad field/delta/entry_id rejected; patch rating 7.5 ok, 7.55 / 11 / -1 rejected, null ok; empty patch rejected.
- [ ] Implement; curl: login wrong 401, 6th wrong 429; with token: list, detail, +1 goal changes score, −1 below 0 stays 0, foreign entry 404, no token 401. Commit.

### Task 3: Live display (site)

**Files:** `components/LiveRefresh.tsx` (client, `router.refresh()` every 10 s while `document.visibilityState === 'visible'`, until `endsAt`); render in `app/matches/[id]/page.tsx` when live; `app/api/v1/matches/[id]` and `home` use `apiJson(payload, live ? 5 : 30)`.

- [ ] tsc + build; commit.

### Task 4: App admin

**Files (jarac-app):** `npx expo install expo-secure-store expo-keep-awake`; `src/lib/types.ts` (sync admin types); `src/lib/admin.ts` (token storage, `adminFetch`, `AdminAuthError`, `login(password)`, `logout()`); `src/lib/adminQueries.ts` (hooks `useAdminToken`, `useAdminMatches`, `useAdminMatch(id)` refetch 5 s, `useStatMutation` optimistic with rollback, `usePlayerPatch`); screens `src/app/admin/login.tsx`, `src/app/admin/index.tsx`, `src/app/admin/live/[id].tsx`; components `src/components/admin/*`; Više row; match screen button; viewer polling in `queries.ts`.

- [ ] tsc, lint, doctor, web preview smoke against local site. Commit.
