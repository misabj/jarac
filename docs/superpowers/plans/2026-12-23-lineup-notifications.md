# Lineup Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin sends one push notification per play date listing 17h/18h BELI/ŠARENI lineups to every app user who opted in.

**Architecture:** Site stores anonymous Expo push tokens in MySQL (`push_devices`), builds the message from match lineups (pure module), sends via Expo Push Service in chunks of 100 from an admin server action, logs to `notification_log`. App registers its token after a soft-prompt and opens `/match/{id}` on tap.

**Tech Stack:** Next.js 15 + mysql2 (site), Node built-in test runner via `tsx`; Expo SDK 58 + expo-notifications (app).

**Spec:** `docs/superpowers/specs/2026-12-23-lineup-notifications-design.md`

## Global Constraints

- No new site dependencies. Tests run with `node --import tsx/esm --test "lib/**/*.test.ts"` (script `npm test`).
- Expo push endpoint `https://exp.host/--/api/v2/push/send`, max 100 messages per request; optional `EXPO_ACCESS_TOKEN` → `Authorization: Bearer`.
- Token regex: `^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,200}\]$`; request body ≤ 2048 bytes; platform `android` | `ios`.
- Android channel id `lineups`, name `Postave`, importance HIGH; created before requesting permission.
- Notification data `{ type: "lineups", matchId, date }`; title `⚽ Postave za <dan>, DD.MM.`, resend title `🔁 Izmena postava za <dan>, DD.MM.`; line `<17h> • BELI: a, b, c (r)`.
- Player name = nickname, else display_name. Order: goalkeeper, defense_top, defense_bottom, attack_top, attack_bottom, other starters, reserves with " (r)".
- No personal data next to tokens. Migration applied manually in phpMyAdmin.
- App: `npx expo install` only; lint + typecheck before done.

## Review Focus

- Day with only one termin (18h): message has exactly two lines → test in Task 1.
- Match on same date without any lineup players is skipped; if no match has lineups the send button is disabled and action refuses → Task 1 + Task 4.
- Non-round kickoff (18:30) labelled `18:30h` → Task 1.
- Expo returns a whole-request error (HTTP 4xx/5xx or `errors`) → counted as errors, no tokens disabled, admin sees message → Task 2.
- Malformed / oversized / non-JSON device body → 400, nothing written → Task 3.

---

### Task 1: Lineup split module + message builder

**Files:**
- Create: `lib/mobile/lineup.ts` (move `STARTER_POSITIONS`, `isReserve`, `splitTeam`, `buildLineup` out of `lib/mobile/data.ts`, export them; data.ts imports them)
- Create: `lib/notifications/lineupMessage.ts`, test `lib/notifications/lineupMessage.test.ts`
- Modify: `package.json` (add `"test"` script)

**Interfaces:**
- Produces: `buildLineup(players: ApiMatchPlayer[]): ApiLineup` (lib/mobile/lineup.ts)
- Produces: `interface LineupSlot { matchId: number; playedAt: string /* 'YYYY-MM-DD HH:MM:SS' */; lineup: ApiLineup }`
- Produces: `buildLineupMessage(slots: LineupSlot[], opts: { isUpdate: boolean }): { title: string; body: string; matchIds: number[]; date: string; firstMatchId: number } | null` — null when no slot has lineups.
- Produces: `slotLabel(playedAt: string): string` ("17h", "18:30h"), `dayTitle(date: string): string` ("sredu, 23.12.")

- [ ] Tests: two termins → 4 lines exactly as spec example (17h first even if passed unordered); one termin 18h → 2 lines; reserve gets " (r)"; nickname preferred over display_name; slot without players skipped; all empty → null; isUpdate → title starts "🔁 Izmena postava za"; 18:30 → "18:30h"; Serbian accusative day names (ponedeljak, utorak, sredu, četvrtak, petak, subotu, nedelju).
- [ ] Run `npm test` → fail, implement, pass. `npx tsc --noEmit` passes.
- [ ] Commit.

### Task 2: Push sender + DB store + migration

**Files:**
- Create: `db/migration_push_notifications.sql` (tables per spec, utf8mb4, `CREATE TABLE IF NOT EXISTS`, index on `push_devices.enabled`, `notification_log(kind, play_date)`)
- Create: `lib/push.ts`, test `lib/push.test.ts`
- Create: `lib/notifications/store.ts` (DB access)

**Interfaces:**
- Produces: `interface PushMessage { to: string; title: string; body: string; data: Record<string, unknown>; channelId: string; priority: 'high'; sound: 'default' }`
- Produces: `sendExpoPush(messages: PushMessage[], fetchImpl?: typeof fetch): Promise<{ sent: number; errors: number; invalidTokens: string[]; failure: string | null }>` — chunks of 100, ticket `details.error === 'DeviceNotRegistered'` → token into invalidTokens; HTTP !ok or thrown → that chunk counts as errors, failure message set.
- Produces (store): `upsertDevice(d: { token; platform; appVersion; enabled }): Promise<void>`, `getEnabledTokens(): Promise<string[]>`, `countEnabledDevices(): Promise<number>`, `disableTokens(tokens: string[], reason: string): Promise<void>`, `getLastLineupNotification(playDate: string): Promise<{ created_at: string; sent_count: number } | null>`, `logNotification(row): Promise<void>`, `getLineupSlotsForDate(date: string): Promise<LineupSlot[]>` (matches with `DATE(played_at) = ?`, ordered by played_at, lineups via `getMatchLineupPlayers` + `toApiMatchPlayer` + `buildLineup`).

- [ ] Tests with fake fetch: 250 messages → 3 requests (100/100/50); DeviceNotRegistered ticket → invalidTokens; HTTP 500 chunk → errors=chunk size, failure set, no invalid tokens; Bearer header present only when `EXPO_ACCESS_TOKEN` set.
- [ ] Implement, `npm test` passes, tsc passes, commit.

### Task 3: `POST /api/v1/devices`

**Files:**
- Create: `lib/notifications/device.ts` (`parseDeviceBody(raw: string): { ok: true; value } | { ok: false; error: string }`), test `lib/notifications/device.test.ts`
- Create: `app/api/v1/devices/route.ts` (`POST`, `OPTIONS = apiOptions`, `dynamic = 'force-dynamic'`, uses `handleApi`, returns `{ ok: true }` with no cache)

- [ ] Tests: valid body ok; bad token, bad platform, >2048 bytes, invalid JSON, `enabled` non-boolean → error; `app_version` trimmed to 20 chars.
- [ ] Implement; local curl: valid → 200 and row in local DB; invalid → 400. Commit.

### Task 4: Admin card + server action

**Files:**
- Create: `components/AdminLineupNotification.tsx` (client; shows preview title/body, device count, last sent, button with `confirm()` when already sent, result text)
- Modify: `app/admin/actions.ts` add `sendLineupNotificationAction(matchId: number): Promise<{ ok: boolean; message: string }>` (requireAdmin, builds slots for match date, refuses when null, sends, disables invalid tokens, logs)
- Modify: `app/admin/matches/[id]/page.tsx` render card between squad editor and match settings.

- [ ] Verify locally in browser: card renders with preview; with 0 devices button says no devices; action against fake token logs a row. tsc + build pass. Commit.

### Task 5: Docs, privacy, env

- Modify `app/privatnost/page.tsx` (push section, UPDATED date), `.env.example` (`EXPO_ACCESS_TOKEN=`), `DEPLOY.md` (migration + env), `README.md` (tests, notifications).
- [ ] tsc, build, commit.

### Task 6: App — notifications

**Files (jarac-app):**
- `npx expo install expo-notifications expo-device`
- Modify `app.json`: plugin `["expo-notifications", { "icon": "./assets/images/notification-icon.png", "color": "#22c55e", "defaultChannel": "lineups" }]`, `android.googleServicesFile: "./google-services.json"` (file supplied by owner; gitignored? no — it is not secret, commit when provided)
- Create `assets/images/notification-icon.png` (96×96 white silhouette from logo)
- Create `src/lib/notifications.ts`: `ensureChannel()`, `getPushState(): Promise<'granted'|'denied'|'undetermined'>`, `enableNotifications(): Promise<boolean>` (channel → request → token → POST devices), `syncRegistration()` (on launch, if granted & pref enabled), `setNotificationsEnabled(enabled: boolean)`, pref stored in AsyncStorage key `jarac-push-enabled`, prompt-dismissed key `jarac-push-prompt-dismissed`; `postDevice()` in `src/lib/api.ts` style.
- Create `src/hooks/useNotificationTaps.ts` — handles `getLastNotificationResponse()` + `addNotificationResponseReceivedListener`, routes to `/match/[id]`.
- Create `src/components/NotificationPrompt.tsx` (Home card) and toggle row in `(tabs)/more.tsx`.
- Modify `src/app/_layout.tsx`: `setNotificationHandler` (banner+list+sound, no badge), sync + tap hook.
- README: Firebase steps.
- [ ] `npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor` pass. Web preview does not crash (notifications calls guarded by `Platform.OS !== 'web'`). Commit.
