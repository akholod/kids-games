# Backend: Cloudflare Worker + D1

The site is a Cloudflare Worker (personal account `20e6b39c875856725537b92999c1b53a`, URL `*.workers.dev`).
A second Worker `keeper-fun-games-es` (wrangler `env.es`, `SITE_LANG=es`) serves the Spanish site from the same code,
assets and the same D1 database (users, progress, results are shared; sessions/cookies are per host).
Static files are served as Workers Static Assets straight from the project root (exclusions in `.assetsignore`);
the Worker code handles `/api/*` and `/shared/site.js` (answers `window.KF_SITE = { lang }` from the `SITE_LANG` var: `uk` | `es`, default `uk`). Storage is one D1 database. No build step, no npm dependencies.

## Files

- `wrangler.jsonc` — worker name `keeper-fun-games` (var `SITE_LANG: "uk"`), `account_id`, assets (`directory: "."`,
  `run_worker_first: ["/api/*", "/shared/site.js"]`), D1 binding `DB` (database `keeper-fun-games`).
  `env.es` → worker `keeper-fun-games-es`, `SITE_LANG: "es"`; envs do not inherit bindings/vars, so assets and D1 are repeated there.
- `.assetsignore` — never upload: `books/`, `.pi/`, `.git/`, `node_modules/`, `worker/`, `migrations/`, `scripts/`, `tests/`,
  `*.md`, `wrangler.jsonc`, `deploy.sh`, dotfiles, tooling configs (`package.json`, lockfile, `playwright.config.mjs`), test output.
- `worker/index.js` — ES module Worker, plain JS (imports `shared/kit.js` for avatar validation; wrangler bundles it).
- `migrations/0001_init.sql` — D1 schema (applied with `wrangler d1 migrations apply`).
- `migrations/0002_signup.sql` — `users.signup_key` (self-registration abuse guard) + index.
- `migrations/0003_disabled.sql` — `users.disabled` (deactivated account).
- `migrations/0004_trade.sql` — card exchanger (`users.trade_eligible` + backfill, `trade_*` tables) and `progress.write_ack`.
- `migrations/0005_starwars.sql` — widens `trade_entries.collection` CHECK to `cards | creatures | starwars` (table rebuild; never edit 0004).
- `migrations/0006_device.sql` — `results.device`, `results.screen` (kind of device and window size of a round).
- `worker/wardrobe.js` — club shirts: `POST /api/me/club-shirt`, ownership check, protected fields of a progress PUT.
- `worker/trade.js` — the exchanger (`/api/trade*`); imports `shared/cards.js` / `shared/creatures.js` / `shared/starwars.js` (they assign `globalThis.KF_CARDS` / `KF_CREATURES` / `KF_STARWARS`) for card ids and rarities; the collection → manifest map is an explicit 3-key allowlist.
- `scripts/user-status.mjs` — `list`, `disable <name>`, `enable <name>` [`--local`]: a disabled user is hidden from
  `GET /api/users`, gets `404 no_user` on login, and its sessions get `401` (the script also deletes them); progress stays, the name stays taken.
- `scripts/add-user.mjs` — add a user by hand: `node scripts/add-user.mjs <name> <pin> [avatar] [--local]`.
- `deploy.sh` — apply remote migrations once (retried up to 3×; same DB), then `wrangler deploy` and `wrangler deploy --env es`.

## Schema

```sql
users(id INTEGER PK, name TEXT UNIQUE, avatar TEXT, pin_hash TEXT, failed INTEGER DEFAULT 0,
      locked_until INTEGER DEFAULT 0, created_at INTEGER,
      signup_key TEXT /* SHA-256 of CF-Connecting-IP; NULL for users added by add-user.mjs */,
      disabled INTEGER DEFAULT 0 /* 1 = deactivated by scripts/user-status.mjs */)
sessions(token_hash TEXT PK, user_id INTEGER, created_at INTEGER, last_seen INTEGER)
progress(user_id INTEGER PK, state TEXT /* JSON */, rev INTEGER, updated_at INTEGER)
results(id TEXT PK /* client uuid */, user_id INTEGER, slug TEXT, score INTEGER, max INTEGER, at INTEGER,
        device TEXT /* ipad | iphone | android-tablet | android-phone | computer; NULL = not known */,
        screen TEXT /* visible part of the window, CSS px: '815x240' */)
```

Times are ms since epoch. `pin_hash` = `pbkdf2$<iterations>$<salt b64>$<hash b64>` (PBKDF2-SHA256, 16-byte salt,
100000 iterations — the Workers maximum). Session token = 32 random bytes (base64url), only its SHA-256 is stored.

## API (JSON, same origin)

Session: cookie `kf_session` — HttpOnly, Secure, SameSite=Lax, Path=/, Max-Age 1 year (refreshed on use).
Mutating requests must send `Content-Type: application/json` (CSRF guard); otherwise 415.
Errors: `{ "error": "<code>" }`.

| Method & path | Body | Response |
|---|---|---|
| `GET /api/users` | — | `200 { users: [{ id, name, avatar }] }` (active users only) |
| `POST /api/login` | `{ userId, pin }` | `200 { user }` + cookie · `401 { error: 'bad_pin', attemptsLeft }` · `429 { error: 'locked', retryAfter /* s */ }` · `404 { error: 'no_user' }` |
| `POST /api/register` | `{ name, pin, avatar }` | `201 { user }` + cookie (logged in) · `400 { error: 'bad_name' \| 'bad_pin_format' \| 'bad_avatar' }` · `409 { error: 'name_taken' }` · `429 { error: 'too_many', retryAfter /* s */ }` · `403 { error: 'full' }` |
| `POST /api/logout` | `{}` | `204`, session deleted, cookie cleared |
| `GET /api/me` | — | `200 { user }` · `401 { error: 'auth' }` |
| `GET /api/progress` | — (optional `?writer=<writerId>`) | `200 { rev, state /* object or null */, updatedAt, user: { id, name, avatar } /* fresh from the DB */, writeAck /* only with ?writer */ }` · `400 bad_request` (bad `writer`) |
| `POST /api/me/avatar` | `{ avatar }` | `200 { user }` · `400 { error: 'bad_avatar' }` · `403 { error: 'locked' }` (club shirt not owned) |
| `POST /api/me/club-shirt` | `{ id, mode: 'free'\|'buy', expectedPrice, baseRev }` | see «Club shirts» |
| `POST /api/me/name` | `{ name, pin }` | `200 { user }` · `401 { error: 'bad_pin', attemptsLeft }` · `429 { error: 'locked', retryAfter }` · `400 { error: 'bad_name' }` · `409 { error: 'name_taken' }` |
| `POST /api/me/pin` | `{ pin, newPin }` | `200 { ok: true }` · `400 { error: 'bad_pin_format' }` · `401 bad_pin` · `429 locked` |
| `PUT /api/progress` | `{ baseRev, state, results: [{ id, slug, score, max, at }], writerId?, writeSeq?, device?, screen? }` | `200 { rev }` · `200 { rev, state, duplicate: true }` (already accepted, not applied) · `409 { error: 'conflict', rev, state }` · `400 bad_request` |

- PIN: exactly 4 digits. 5 wrong PINs in a row → user locked for 5 minutes (`locked_until`); success resets `failed`.
  One helper (`checkPin`) does this for `login`, `/api/me/name` and `/api/me/pin` — they share the counter and the lock.
- Avatar: stored in `users.avatar` as `k:<pattern>:<c1>:<c2>:<mark>` (a shirt) or, for old users, a bare picture from the first 12
  `MARKS`; format, choices and the only server-side check (`KFKit.valid`) are in `shared/kit.js`. Register accepts any valid avatar
  (missing → `⚽`); `/api/me/avatar` needs a valid one (no default). Special patterns are unlocked on the client only.
  Club shirts `k:club:<id>::<mark>` are checked on the server: `/api/me/avatar` wants the shirt owned (see «Club shirts»),
  registration refuses them (`bad_avatar`).
- `/api/me/*` (session required, else `401 { error: 'auth' }`; JSON content-type guard → 415 before the session check):
  - `name` — same normalisation/rule as register; unique case-insensitively excluding the user himself (changing only the case of
    one's own name is fine); the PIN is checked first, so a wrong PIN counts toward the lockout even if the name is bad.
  - `/api/me/pin` — `newPin` must be exactly 4 digits (`400 bad_pin_format`, checked **before** the PIN, so a typo costs no attempt).
    Stores a fresh pbkdf2 hash; other sessions stay valid (no logout of other devices).
- `PUT /api/progress`: accepted only if `baseRev` equals the stored rev (0 when there is no row); then `rev + 1`.
  `clubShirts` and `freeClub` of the accepted state are always the stored ones (absent if not stored), whatever the body says;
  `look` is the body's when it is `null` or valid (`KFKit.validLook`), else the stored one.
  `results` are inserted with `INSERT OR IGNORE` (idempotent by client id), also on 409 — they are history, not state.
  Limits: body ≤ 256 KB, ≤ 100 results per request.
  `device` = the kind of device of these rounds, recognised by `shared/kf.js` (no model, browser or user agent is sent or stored);
  `screen` = the visible part of the window when they are sent. An unknown value of either is stored as NULL, never refused. To read it: `node scripts/play-stats.mjs [days]`.
- **Write watermark (`progress.write_ack`)** — protects against a lost PUT response. `progress.write_ack` = JSON `{ <writerId>: <last accepted writeSeq> }`
  (at most 32 writers per account; every ACCEPTED write moves its writer to the end, so the least-recently-used writer is evicted first; a dedup answer does not refresh it). `PUT` takes optional `writerId` (string, `/^[A-Za-z0-9_-]{1,40}$/`) and `writeSeq` (positive integer);
  both or neither (only one of them, or a bad value → `400 bad_request`; old clients send neither and behave as before).
  - `writeSeq <= stored seq of that writer` → **`200 { rev, state, duplicate: true }`** with the CURRENT progress; nothing is applied (no state, no results).
    This check runs BEFORE the `baseRev` check (a retry carries the old `baseRev`). `baseRev: 0` retries work too.
  - Otherwise the PUT is handled as above; a NORMAL accept answers `200 { rev }` WITHOUT a `state` field (only the dedup answer above carries `state`). On success the watermark is updated in the same conditional `UPDATE … WHERE rev = ?`
    (an `INSERT` for `baseRev: 0`). A 409 never moves the watermark.
  - Accepted gap: if a writer was evicted (33rd distinct writer, it was the least recently used), a lost-response replay of its last write is no longer recognised and is handled as a normal PUT (applied if `baseRev` matches, else `409` → merge).
  - `GET /api/progress?writer=<id>` adds **`writeAck: <last accepted seq of that writer, 0 if none or no progress row>`**; without `?writer` the field is absent.
  - A successful PUT whose state has `stats.correct + stats.wrong > 0` or `stats.packs > 0` sets `users.trade_eligible = 1` (sticky).
- `POST /api/register` (self-registration, public):
  `name` is trimmed and inner whitespace collapsed; must match `/^[\p{L} '’ʼ-]{1,30}$/u` (letters, spaces, hyphens, apostrophes) and contain a letter (same rule as
  `add-user.mjs`). `pin` — exactly 4 digits. `avatar` — one of `AVATARS` (`⚽ 🧤 🥅 🏆 ⭐ 🔥 🦁 🐯 🦊 🐼 🚀 ⚡`; missing → `⚽`).
  Name is unique case-insensitively (`COLLATE NOCASE` check + the `UNIQUE` constraint for races) → `409 name_taken`.
  Limits: max 3 registrations per client per 24 h (key = SHA-256 of `CF-Connecting-IP`, `'unknown'` if absent, stored in
  `users.signup_key`; `retryAfter` = seconds until the oldest of them is 24 h old) → `429 too_many`; at most 40 users in total
  → `403 full`. The session cookie is set exactly as in login. Migration `0002_signup.sql` must be applied before deploy
  (`deploy.sh` does it).
- `/api/progress*` without a valid session → `401 { error: 'auth' }`.
- `X-KF-User: <id>` = whose progress the page holds (sent by `shared/kf.js` with every request). It must match the session, else
  `401 { error: 'auth' }`: a tab whose cookie was replaced by another player's sign-in reads and writes nothing. Optional (old pages).

## Club shirts and the pupil's look

Catalogue and prices: `KFKit.CLUBS` (`shared/kit.js`): `std` 30 and `rare` 60 coins are bought (one of them free), `prize`
shirts come with an achievement. No migration: `progress.state` holds `clubShirts: string[]`, `freeClub: string | null`
(both written by the server only) and `look: string | null` (`l:<hair>:<colour>:<skin>:<0|1>`, an ordinary synced field).

`POST /api/me/club-shirt { id, mode: 'free' | 'buy', expectedPrice, baseRev }` (session, JSON):

- `200 { ok: true, id, charged, alreadyOwned, rev, state }`. An owned shirt: `charged: 0, alreadyOwned: true`, nothing written
  (also for `mode: 'free'`: the free choice stays). So a repeated request is safe: no operation id, no ledger.
- Errors: `400 bad_request` (unknown id, bad fields) · `401 auth` · `403 locked` (prize shirt, both modes) ·
  `409 free_used | price_changed | insufficient_coins | conflict`. `403` and `409` carry `{ rev, state }`.
- Checked in this order: prize, owned, `baseRev` = current `progress.rev` (0 without a row) else `conflict`, then `free`:
  `freeClub` unused / `buy`: `expectedPrice` = catalogue price, coins enough. `expectedPrice` must be an integer in both modes
  and is compared for `buy` only.
- One conditional write on `progress.rev` (`rev + 1`, `write_ack` untouched); no row yet → inserted at rev 1. A write that
  got in between → `conflict`. So coins are only taken from progress the client has seen (merge, then ask again); an owned
  shirt is a success with any `baseRev`, so a lost answer is safe to repeat.
- Equipping is a separate `/api/me/avatar`: std/rare need the id in `clubShirts`, a prize needs the achievement in the stored state.

Client (`shared/kf.js`): `KF.clubStatus(id)`, `KF.acquireClub(id, { mode, expectedPrice })` (the exchanger's preflight under
the Web Lock: pending PUT, pull, flush; never a local debit; extra errors `guest | offline | unsafe`), `KF.look`,
`KF.setLook(look)`. `KF.auth.setAvatar` with a club shirt flushes the progress first. Guests preview only. `?parent`: the same
rules on the sandbox progress (`kf-test-unlock` = `1` also opens the prize shirts). `merge3` takes `clubShirts` / `freeClub`
from the server side; adopting guest progress keeps the account's `look`.

## Client sync (`shared/kf.js`)

Offline-first: games always read and write a local copy; the server is a backup and the link between devices.

- Guest (not logged in): exactly as before — `localStorage['kf-progress-v1']`, no network.
- Logged in: `localStorage['kf-user'] = { id, name, avatar }` and `localStorage['kf-sync-u<id>'] =
  { state, base, baseRev, dirty, outbox }` — `base` is the last state known to be on the server.
- After every commit: `dirty = true`, push debounced (~1.5 s); also push on `online`, on `visibilitychange` → hidden
  (`fetch` with `keepalive`), and on page load. Pull on load and on tab focus.
- 409 → three-way merge `merge3(base, local, server)` then push again with the server rev:
  numbers = `server + (local − base)`, except "max" fields (`stats.bestStreak`, `games.*.best`, `games.*.max`,
  `games.*.lastPlayed`) = max; `stats.streak`, `stats.dayStreak`, `stats.lastDay` taken from the side with the later
  `lastDay`; maps (`cards`, `achievements`, `games`, `gameData.*`) merged key by key with the same rules;
  `cards` counts never drop below 1 if the card was owned in base, local or server (two devices selling the same duplicate);
  arrays = union; other values = local if changed since base, else server. Coins never below 0.
- 401 → session gone: keep local data, `KF.auth.status = 'expired'`, catalog asks for the PIN again.
- Test mode (`?parent`) never touches the network and never syncs; `KF.auth` there is the sandbox described below.

`KF.auth`: `user`, `status` (`'guest' | 'synced' | 'pending' | 'offline' | 'expired'`), `users()`, `login(userId, pin)`,
`register(name, pin, avatar)`, `hasGuestProgress()`, `adoptGuest()` (adds guest progress to the user: merge3 with `base = fresh()`, then clears guest),
`logout()` (pushes first; returns `{ ok: false }` if unsynced changes could not be pushed). Event `KF.on('auth', fn)` on any
status/user change.

`KF.auth.register(name, pin, avatar)` mirrors `login()` (login and register share one post-login routine): test mode →
`{ ok: false, error: 'test_mode' }`; on failure `{ ok: false, error, retryAfter, hasGuestProgress }` (`error` = server code or
`'network'`); on success the user is stored, state loaded, synced, and `{ ok: true, user, hasGuestProgress }` is returned.
`KF.AVATARS` is the list of old picture avatars for the UI.

Account changes (profile page) — `KF.auth.setAvatar(avatar)`, `rename(name, pin)`, `changePin(pin, newPin)` → `KFAuthResult`:
test mode → `{ ok: false, error: 'test_mode' }`; not logged in → `{ ok: false, error: 'auth' }`; offline / fetch failure →
`{ ok: false, error: 'network' }`; server errors → `{ ok: false, error, attemptsLeft?, retryAfter? }` (`bad_avatar`, `bad_name`,
`name_taken`, `bad_pin_format`, `bad_pin`, `locked`). A `401 bad_pin` is **not** a lost session; a `401 auth` is
(`status = 'expired'`, error `'auth'`). On success `{ ok: true, user }` (`changePin`: `user` = the current one): the stored user
(`localStorage['kf-user']` + `KF.auth.user`) takes the server's `{ id, name, avatar }` and `'auth'` is emitted. Online only.
Every pull (`GET /api/progress`) also compares the server's `user` with the stored one — a rename / new shirt made on another
device replaces it and emits `'auth'`.

### Test-mode sandbox auth

In `KF.TEST_MODE` the same `KF.auth` API (`users`, `login`, `register`, `logout`, `setAvatar`, `rename`, `changePin`,
`hasGuestProgress` = false, `adoptGuest` = no-op `true`) runs on a per-tab sandbox in `sessionStorage['kf-test-auth']`:
`{ users: [{ id, name, avatar, pin, failed, lockedUntil }], current }`. It is seeded with one player
(`Тестовий гравець` / `Jugador de prueba` by `KF.lang`, PIN `1234`, avatar `k:stripes:blue:yellow:1`; nobody logged in at first).
It mirrors the server: the same name normalisation/rule, case-insensitive uniqueness (excluding the player himself), 4-digit PINs,
`KFKit.valid` for avatars (accepts anything if `kit.js` is not loaded), the same error codes and fields (`bad_pin` + `attemptsLeft`,
`locked` + `retryAfter` after 5 fails for 5 min, per player, shared by login/rename/changePin; `no_user`, `bad_name`, `name_taken`,
`bad_pin_format`, `bad_avatar`; `auth` when nobody is logged in). `status` is `'synced'` while a player is logged in, else `'guest'`;
`'auth'` is emitted on every successful change. Progress stays the single per-tab sandbox progress (no per-player split, no sync,
login/register do not reset the sandbox coins). `'test_mode'` is no longer returned.

## Card exchanger (`/api/trade*`, `worker/trade.js`)

Plan: `.pi/plan-trade.md`. Collections `cards` (football; rarities `common | futsal | rare | legend`) `creatures` (`common | rare | legend`) and `starwars` (`common | rare | legend`; 200 cards, `s001`…);
exchange only within the same collection AND rarity (`rarity` = the manifest's `cat`). No coins anywhere. A **token** is made by putting ONE duplicate
(owned count ≥ 2) into an exchanger; it is redeemed for one card of that collection/rarity the player does not own.
All routes need the session cookie (`401 { error: 'auth' }`, disabled users too). `POST` needs `Content-Type: application/json` (415 otherwise). Times are ms since epoch.
The general exchanger has id **1** (`generalId`); friend exchangers have ids ≥ 2. Both sites (uk/es) share everything.

**Inventory is server-side here.** Every inventory change edits `progress.state.cards` / `.creatures` / `.starwars` counts on the server and bumps `progress.rev`
in ONE guarded `DB.batch()` (a `trade_guard` INSERT whose CHECK fails when the expected rev/status is not current rolls the whole batch back;
bounded retry on contention, then `409 conflict`). Other devices pick the change up through the normal 409 → merge3 path.
Awards that happen while the player is away (general matches, 72 h fallback, refunds, closing returns) also bump `progress.rev`:
`progressRev` in every trade response tells the client to pull when it is newer than its `baseRev`.

**Lazy processing (no cron).** Every trade read (`GET /api/trade`, `GET /api/trade/:id`) and every mutation first runs bounded passes:
(1) pending invitations past `expiresAt` → `expired`; (2) friend `closing` past 72 h → finalize; (3) general matching: the visitor's own waiting tokens first,
then others oldest-first (≤ 20 settlements per call). So a GET can change state and `progress.rev`.

### Eligibility and limits
- `users.trade_eligible` is sticky: set when an accepted progress has `stats.correct + stats.wrong > 0` or `stats.packs > 0` (also set lazily on the first trade request
  from the stored state; migration 0004 backfilled existing users from the progress JSON). Guests have no session and cannot trade.
- Friend picker = eligible, active (not disabled), not self. `/api/users` is unchanged.
- Limits (`limits` in `GET /api/trade`): 10 open (waiting) tokens per account; 10 deposits per UTC day; 2 open (pending/active/closing, sent or received) friend exchangers per account;
  1 open exchanger per unordered pair; 5 invitations sent per UTC day; 1 invitation to the same player per 24 h; invitation expiry 7 days;
  30 trade requests per minute per account (counts every mutation except `close` and notification acks, including rejected ones; idempotent replays are not counted).
  `close` and `notifications/ack` are never blocked by quotas.

### Responses
Read endpoints return the documented JSON directly. Mutations return
`{ outcome, exchanger?, entry?, progress?, trade, replayed? }`:
- `outcome` — `{ kind, … }` (below); for deposit/redeem it also has `entryId` (= the token/entry id).
- `exchanger` — the exchanger view (friend exchangers only, when `outcome.exchangerId` is one).
- `entry` — the entry view of `outcome.entryId` (current state: after a deposit into the general exchanger the token may already be `redeemed`).
- `progress: { rev, state }` — fresh snapshot, ONLY for `deposit` and `redeem` (also on their replays). Reconcile it through the normal sync helper.
- `trade` — the same object as `GET /api/trade` (fresh).
- `replayed: true` — idempotent replay (the stored `outcome` + fresh `progress`/`trade`).

Errors: `{ error, ... }` — `auth` 401 · `not_eligible` 403 (`who: 'friend'` when the invitee is not eligible) · `no_duplicate` 409 (count < 2) ·
`no_missing` 409 (no missing card of that collection/rarity left, or the waiting tokens already cover all missing ones) ·
`limit` 429/409 with `limit: 'tokens' | 'deposits' | 'exchangers' | 'invites' | 'invite_same' | 'pair' | 'rate'` and `retryAfter` (s) for the time-based ones
(`pair` also has `exchangerId`) · `closed` 409 (the exchanger is not in a state that allows this: not active / closing over / invite expired or answered) ·
`offer_unavailable` 409 (stale/invalid choice: taken, returned, own offer, card already owned, wrong collection/rarity; never substituted) ·
`token_done` 409 (token not waiting) · `conflict` 409 `{ progress: { rev, state } }` (`baseRev` is not the current `progress.rev`, or contention: merge and retry with the new rev) ·
`idempotency_mismatch` 409 (same `operationId`, different request) · `not_found` 404 (unknown id or not a member) · `bad_request` 400 · `method_not_allowed` 405 · `unsupported_media_type` 415 · `bad_json` 400 · `too_large` 413.

### Idempotency
Mutations carry `operationId` (string `/^[A-Za-z0-9_-]{8,64}$/`, client-generated, unique per account). An accepted mutation is stored in `trade_ops` forever
(same transaction as the change) with a semantic hash of the request (kind + exchanger id + payload, `baseRev` excluded). Same id + same hash →
`replayed: true` with the original `outcome` and fresh state; same id + other payload → `409 idempotency_mismatch`. Rejected requests store nothing (retry with the same id is fine).
Replays are checked before `baseRev`, quotas and the rate limit. `notifications/ack` is naturally idempotent and not stored.

### Endpoints

`GET /api/trade` → `200`
```text
{ eligible: boolean, generalId: 1,
  limits: { openTokens: 10, depositsPerDay: 10, exchangers: 2, invitesPerDay: 5, inviteExpiryDays: 7, requestsPerMinute: 30, closingHours: 72, fallbackHours: 72 },
  usage: { openTokens, depositsToday, exchangers, invitesToday } | null /* null when not eligible */,
  progressRev: number,                       // current progress.rev (0 without a row)
  entries: [EntryView],                      // my entries: waiting tokens, available offers, finished in the last 7 days; newest first, ≤ 100
  exchangers: [ExchangerView],               // my friend exchangers: pending/active/closing + finished in the last 7 days, newest first, ≤ 30
  notifications: [{ id, kind, ref, payload, createdAt }] }   // unacked, oldest first, ≤ 50
```
Not eligible → still `200` with `eligible: false` and empty lists (the UI shows a hint).

`GET /api/trade/players` → `200 { players: [{ id, name, avatar, exchanger: null | { id, status } }] }` (eligible, active, not self; `exchanger` = an open one with me). `403 not_eligible` for an ineligible caller.

`GET /api/trade/:id` → `200 { exchanger: ExchangerView, entries: [EntryView] /* mine in this exchanger */, offers: [OfferView], progressRev, serverTime }`.
`offers` = the friend's `available` offers (friend exchangers in `active`/`closing` only; `[]` for the general one — its pool is hidden):
`{ id, collection, cardId, rarity, depositedAt, owned /* I already own this card */ }`. `404 not_found` for a non-member.

`POST /api/trade/friends` `{ operationId, friendId }` → outcome `{ kind: 'invite', exchangerId, status: 'pending' }`.
Crossed invitations (the friend already has a pending invite to me) accept that one: `{ kind: 'invite', exchangerId, status: 'active', crossed: true }`.
Errors: `bad_request` (self), `not_found` (unknown/disabled friend), `not_eligible`, `limit` (`exchangers`/`invites`/`invite_same`/`pair`/`rate`). Notifies the friend (`invite`).

`POST /api/trade/:id/respond` `{ operationId, accept: boolean }` (invitee only; other → `not_found`) → outcome `{ kind: 'respond', exchangerId, status: 'active' | 'declined' }`.
`closed` if no longer pending / expired. Accept needs `exchangers` limit room (`limit`). Notifies the inviter (`invite_accepted` / `invite_declined`).

`POST /api/trade/:id/deposit` `{ operationId, baseRev, collection: 'cards'|'creatures'|'starwars', cardId }` — `:id` = 1 (general) or an `active` friend exchanger of mine.
Checks: card in the manifest (`bad_request`), `baseRev` = current `progress.rev` (`conflict`), count ≥ 2 (`no_duplicate`), limits, `no_missing`. Effect: count −1, new entry with a waiting token.
Outcome `{ kind: 'deposit', exchangerId, collection, cardId, rarity, entryId }`; response has `progress`. In the general exchanger a settlement pass runs right after, so the response `entry`/`progress`
may already show the received card (`entry.tokenStatus === 'redeemed'`).

`POST /api/trade/:id/redeem` `{ operationId, baseRev, tokenId, offerId }` — friend exchangers only, status `active` or `closing` (within 72 h). The player CHOOSES an offer of the friend
(same collection + rarity as the token, not owned). Effect: count +1 of the offer's card; token `redeemed` (`receivedSource: 'player'`), offer `taken`.
Outcome `{ kind: 'redeem', exchangerId, tokenId, offerId, collection, cardId /* received */, rarity, source: 'player', entryId: tokenId }`; response has `progress`. Notifies the offer's owner (`offer_taken`).

`POST /api/trade/:id/close` `{ operationId }` (friend exchangers, members) — `active` → `closing` for 72 h: outcome `{ kind: 'close', exchangerId, status: 'closing', closingAt, closesAt }`; notifies the other (`closing`).
A `pending` one: the inviter cancels (`status: 'closed'`), the invitee declines (`status: 'declined'`). Already closing/closed → `closed`. Never rate-limited/quota-blocked.

`POST /api/trade/notifications/ack` `{ operationId, ids: [int, ≤ 100] }` → `200 { outcome: { kind: 'ack', acked: n }, trade }` (only the caller's own unacked ids count).
Notifications are never auto-removed except `invite` ones of an exchanger, which are acked by respond/close/expiry.

### Views
```text
EntryView    { id, exchangerId /* where the token is now */, originId /* where the card was deposited */, collection, cardId /* deposited */, rarity,
               depositedAt, fallbackAt /* depositedAt + 72 h */, offerStatus: 'available'|'taken'|'returned',
               tokenStatus: 'waiting'|'redeemed'|'cancelled', receivedCard|null, receivedSource: 'player'|'system'|null, doneAt|null }
ExchangerView{ id, kind: 'friend'|'general', status: 'pending'|'active'|'closing'|'closed'|'declined'|'expired', rev,
               friend: { id, name, avatar } | null, inviterId, invitedByMe, createdAt, expiresAt /* invitation */, closingAt|null,
               closesAt|null /* closingAt + 72 h */, closedAt|null, closedBy: userId|null }
```

### Rules
- **General** (id 1): a waiting token is matched, oldest token first, with an available general offer of another player of the same collection/rarity whose card the token owner does not own
  (random among the distinct suitable card ids; oldest offer of that card). Nothing suitable → it waits. **72 h after `depositedAt`**: the pool is tried first, else a random card the owner is missing
  of that collection/rarity "from the system" (`receivedSource: 'system'`); no missing card → refund. The offer stays in the pool after its owner got a fallback card.
- **Rarity complete** (packs gave the owner every card of that rarity while a token waits): the token is cancelled and the deposited card is given back (+1): the offer is removed if still `available`,
  else a system refund of the same card id; never a replacement. Notification `refund`.
- **Friend exchanger**: `pending` (invite, 7 days) → `active` → (`close`) `closing` (72 h: no deposits/new invitations, redeeming still allowed) → `closed`. After 72 h, lazily (finalize):
  offers nobody took return to their original owners (+1, offer `returned`) and their waiting tokens are cancelled; tokens whose card was already taken but are not yet redeemed move to the general exchanger
  (`token_exchanger = 1`, keep collection, rarity and `depositedAt`, so they may get the fallback at once). Redeemed tokens are done. Both members get a `closed` notification.

### Notification kinds (`payload`)
`ref` is unique per user and kind (an outcome is notified once). `PU` = `{ id, name, avatar }`.
| kind | to | payload |
|---|---|---|
| `invite` | invitee | `{ exchangerId, from: PU, expiresAt }` |
| `invite_accepted` | inviter | `{ exchangerId, by: PU }` |
| `invite_declined` | inviter | `{ exchangerId, by: PU }` |
| `invite_expired` | inviter | `{ exchangerId }` |
| `closing` | the other member | `{ exchangerId, by: PU, closingAt, closesAt }` |
| `closed` | both members | `{ exchangerId, returned: [Item], cancelled: [Item], movedToGeneral: [Item] }` (only that member's entries; `Item = { entryId, collection, cardId /* deposited */, rarity }`) |
| `award` | token owner (general match / fallback) | `{ entryId, collection, cardId /* deposited */, rarity, receivedCard, source: 'player'\|'system' }` |
| `offer_taken` | offer owner (friend exchanger) | `{ exchangerId, entryId /* the offer */, collection, cardId, rarity, by: PU }` |
| `refund` | token owner | `{ entryId, collection, cardId, rarity, reason: 'complete', offer: 'removed'\|'system' }` |

### Tables (`0004_trade.sql`, `0005_starwars.sql`)
`trade_exchangers` (general row id 1 seeded; partial unique index = one open exchanger per unordered pair `user_a < user_b`), `trade_entries` (offer + token; `received_offer` UNIQUE),
`trade_ops` (PK `(user_id, operation_id)`), `trade_notifications` (UNIQUE `(user_id, kind, ref)`), `trade_rate`, `trade_guard` (always empty; CHECK `guard_ok` is the batch assertion).
`0005_starwars.sql` rebuilds `trade_entries` only (new table with the wider CHECK, copy with an explicit column list, drop, rename, same 3 indexes; `PRAGMA defer_foreign_keys = ON`, no `foreign_keys = OFF`); the `received_offer` self-reference follows the rename, `trade_ops.entry_id` has no FK. Rows/ids are preserved.
Apply with `wrangler d1 migrations apply keeper-fun-games` (`deploy.sh` does) before deploying the Worker.
