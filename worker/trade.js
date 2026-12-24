// Card exchanger (plan .pi/plan-trade.md; contract in BACKEND.md). Called from worker/index.js for /api/trade*.
// Every inventory change edits progress.state.cards/.creatures/.starwars ON THE SERVER and bumps progress.rev inside one guarded
// DB.batch(): a `trade_guard` INSERT whose CHECK fails when the expected revision/status is not current rolls the batch back
// (a 0-row UPDATE would not). Contention → bounded retry from fresh reads.
import '../shared/cards.js';
import '../shared/creatures.js';
import '../shared/starwars.js';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const GENERAL = 1;
const CLOSING_MS = 72 * HOUR;
const FALLBACK_MS = 72 * HOUR;
const INVITE_MS = 7 * DAY;
const MAX_TOKENS = 10;
const MAX_DEPOSITS_DAY = 10;
const MAX_EXCHANGERS = 2;
const MAX_INVITES_DAY = 5;
const RATE_MAX = 30;
const RATE_WINDOW = 60 * 1000;
const ATTEMPTS = 4;
const PASS_BUDGET = 20;
const OPEN = "('pending', 'active', 'closing')";

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isInt = (v) => Number.isSafeInteger(v);
const opIdOk = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(s);

/** Fails with a ready error: `{ fail: { error, status, extra } }`. */
const F = (error, status = 400, extra = {}) => ({ fail: { error, status, extra } });

// ---- manifests (shared/cards.js, creatures.js, starwars.js assign globalThis) ----

// Explicit allowlist: collection name -> globalThis manifest key (unknown/inherited keys like 'constructor' are rejected).
const MANIFEST_KEYS = new Map([
  ['cards', 'KF_CARDS'],
  ['creatures', 'KF_CREATURES'],
  ['starwars', 'KF_STARWARS'],
]);
const manifestCache = new Map();
function manifest(col) {
  const key = typeof col === 'string' ? MANIFEST_KEYS.get(col) : undefined;
  if (!key) return null;
  const items = globalThis[key] || [];
  let m = manifestCache.get(col);
  if (!m || m.items !== items) {
    m = { items, byId: new Map(items.map((c) => [c.id, c])) };
    manifestCache.set(col, m);
  }
  return m;
}

// ---- state helpers ----

const owned = (state, col, id) => (isObj(state[col]) ? Number(state[col][id]) || 0 : 0);
function addCard(state, col, id, n) {
  if (!isObj(state[col])) state[col] = {};
  state[col][id] = (Number(state[col][id]) || 0) + n;
}
const missingOf = (state, col, rarity) =>
  manifest(col)
    .items.filter((c) => c.cat === rarity && owned(state, col, c.id) <= 0)
    .map((c) => c.id);

/** Accepted progress makes the account eligible: stats.correct + stats.wrong > 0 or stats.packs > 0. */
export function stateEligible(state) {
  const s = isObj(state) ? state.stats : null;
  if (!isObj(s)) return false;
  return (Number(s.correct) || 0) + (Number(s.wrong) || 0) > 0 || (Number(s.packs) || 0) > 0;
}

// ---- DB helpers ----

const q = (env, sql, ...binds) => env.DB.prepare(sql).bind(...binds);
const all = async (env, sql, ...binds) => (await q(env, sql, ...binds).all()).results;
const one = (env, sql, ...binds) => q(env, sql, ...binds).first();

const guard = (env, cond, ...binds) => q(env, `INSERT INTO trade_guard (ok) SELECT CASE WHEN ${cond} THEN 1 ELSE 0 END`, ...binds);
const unguard = (env) => q(env, 'DELETE FROM trade_guard');

/** Runs one batch; false = a guard/constraint failed (contention → caller retries), other errors are thrown. */
async function runBatch(env, stmts) {
  try {
    await env.DB.batch([...stmts, unguard(env)]);
    return true;
  } catch (e) {
    if (/guard_ok|constraint failed|SQLITE_CONSTRAINT/i.test(String(e?.message || e))) return false;
    throw e;
  }
}

async function loadProgress(env, uid) {
  const r = await one(env, 'SELECT state, rev FROM progress WHERE user_id = ?', uid);
  if (!r) return null;
  try {
    return { state: JSON.parse(r.state), rev: r.rev };
  } catch {
    return null;
  }
}

/** Guard + write of a changed progress state (rev + 1). */
const progressStmts = (env, uid, prog, now) => [
  guard(env, '(SELECT rev FROM progress WHERE user_id = ?) = ?', uid, prog.rev),
  q(
    env,
    'UPDATE progress SET state = ?, rev = rev + 1, updated_at = ? WHERE user_id = ? AND rev = ?',
    JSON.stringify(prog.state),
    now,
    uid,
    prog.rev,
  ),
];

const notif = (env, uid, kind, ref, payload, now) =>
  q(
    env,
    'INSERT OR IGNORE INTO trade_notifications (user_id, kind, ref, payload, created_at) VALUES (?, ?, ?, ?, ?)',
    uid,
    kind,
    ref,
    JSON.stringify(payload),
    now,
  );
const ackInvite = (env, uid, exId, now) =>
  q(
    env,
    "UPDATE trade_notifications SET acked_at = ? WHERE user_id = ? AND kind = 'invite' AND ref = ? AND acked_at IS NULL",
    now,
    uid,
    `invite:${exId}`,
  );
const bumpEx = (env, exId) => q(env, 'UPDATE trade_exchangers SET rev = rev + 1 WHERE id = ?', exId);

async function nextId(env, table) {
  const r = await one(env, `SELECT COALESCE(MAX(id), 0) + 1 AS id FROM ${table}`);
  return r.id;
}

async function hashOf(kind, params) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${kind}:${JSON.stringify(params)}`));
  return btoa(String.fromCharCode(...new Uint8Array(d)));
}

const dayStart = (now) => Math.floor(now / DAY) * DAY;
const publicUser = (u) => ({ id: u.id, name: u.name, avatar: u.avatar });

async function isEligible(env, uid) {
  const u = await one(env, 'SELECT trade_eligible FROM users WHERE id = ?', uid);
  if (u?.trade_eligible) return true;
  const p = await loadProgress(env, uid);
  if (p && stateEligible(p.state)) {
    await q(env, 'UPDATE users SET trade_eligible = 1 WHERE id = ?', uid).run(); // lazy backfill
    return true;
  }
  return false;
}

const openCount = async (env, uid) =>
  (
    await one(
      env,
      `SELECT count(*) AS n FROM trade_exchangers WHERE kind = 'friend' AND (user_a = ?1 OR user_b = ?1) AND status IN ${OPEN}`,
      uid,
    )
  ).n;

// ---- views ----

const entryView = (e) => ({
  id: e.id,
  exchangerId: e.token_exchanger,
  originId: e.origin_exchanger,
  collection: e.collection,
  cardId: e.card_id,
  rarity: e.rarity,
  depositedAt: e.deposited_at,
  fallbackAt: e.deposited_at + FALLBACK_MS,
  offerStatus: e.offer_status,
  tokenStatus: e.token_status,
  receivedCard: e.received_card,
  receivedSource: e.received_source,
  doneAt: e.done_at,
});

const exchangerView = (ex, me, friend) => ({
  id: ex.id,
  kind: ex.kind,
  status: ex.status,
  rev: ex.rev,
  friend: friend || null,
  inviterId: ex.inviter,
  invitedByMe: ex.inviter === me,
  createdAt: ex.created_at,
  expiresAt: ex.expires_at,
  closingAt: ex.closing_at,
  closesAt: ex.closing_at == null ? null : ex.closing_at + CLOSING_MS,
  closedAt: ex.closed_at,
  closedBy: ex.closer,
});

async function friendOf(env, ex, me) {
  if (ex.kind !== 'friend') return null;
  const u = await one(env, 'SELECT id, name, avatar FROM users WHERE id = ?', ex.user_a === me ? ex.user_b : ex.user_a);
  return u ? publicUser(u) : null;
}

const LIMITS = {
  openTokens: MAX_TOKENS,
  depositsPerDay: MAX_DEPOSITS_DAY,
  exchangers: MAX_EXCHANGERS,
  invitesPerDay: MAX_INVITES_DAY,
  inviteExpiryDays: 7,
  requestsPerMinute: RATE_MAX,
  closingHours: 72,
  fallbackHours: 72,
};

async function tradeView(env, uid, now) {
  const eligible = await isEligible(env, uid);
  const view = {
    eligible,
    generalId: GENERAL,
    limits: LIMITS,
    usage: null,
    progressRev: 0,
    entries: [],
    exchangers: [],
    notifications: [],
  };
  const p = await one(env, 'SELECT rev FROM progress WHERE user_id = ?', uid);
  view.progressRev = p ? p.rev : 0;
  if (!eligible) return view;
  const day = dayStart(now);
  const week = now - 7 * DAY;
  const [tokens, deposits, invites] = await Promise.all([
    one(env, "SELECT count(*) AS n FROM trade_entries WHERE owner = ? AND token_status = 'waiting'", uid),
    one(env, 'SELECT count(*) AS n FROM trade_entries WHERE owner = ? AND deposited_at >= ?', uid, day),
    one(env, 'SELECT count(*) AS n FROM trade_exchangers WHERE inviter = ? AND created_at >= ?', uid, day),
  ]);
  view.usage = { openTokens: tokens.n, depositsToday: deposits.n, exchangers: await openCount(env, uid), invitesToday: invites.n };
  const entries = await all(
    env,
    "SELECT * FROM trade_entries WHERE owner = ? AND (token_status = 'waiting' OR offer_status = 'available' OR done_at > ?) ORDER BY id DESC LIMIT 100",
    uid,
    week,
  );
  view.entries = entries.map(entryView);
  const exs = await all(
    env,
    `SELECT ex.*, u.id AS f_id, u.name AS f_name, u.avatar AS f_avatar FROM trade_exchangers ex
     JOIN users u ON u.id = CASE WHEN ex.user_a = ?1 THEN ex.user_b ELSE ex.user_a END
     WHERE ex.kind = 'friend' AND (ex.user_a = ?1 OR ex.user_b = ?1)
       AND (ex.status IN ${OPEN} OR COALESCE(ex.closed_at, ex.created_at) > ?2)
     ORDER BY ex.id DESC LIMIT 30`,
    uid,
    week,
  );
  view.exchangers = exs.map((ex) => exchangerView(ex, uid, { id: ex.f_id, name: ex.f_name, avatar: ex.f_avatar }));
  const ns = await all(
    env,
    'SELECT id, kind, ref, payload, created_at FROM trade_notifications WHERE user_id = ? AND acked_at IS NULL ORDER BY id LIMIT 50',
    uid,
  );
  view.notifications = ns.map((n) => ({ id: n.id, kind: n.kind, ref: n.ref, payload: JSON.parse(n.payload), createdAt: n.created_at }));
  return view;
}

// ---- lazy processing: invitation expiry, friend closing finalize, general matching / fallback ----

async function expireInvites(env, now) {
  const due = await all(
    env,
    "SELECT * FROM trade_exchangers WHERE kind = 'friend' AND status = 'pending' AND expires_at <= ? LIMIT 10",
    now,
  );
  for (const ex of due) {
    await runBatch(env, [
      guard(env, "(SELECT status FROM trade_exchangers WHERE id = ?) = 'pending'", ex.id),
      q(
        env,
        "UPDATE trade_exchangers SET status = 'expired', closed_at = ?, rev = rev + 1 WHERE id = ? AND status = 'pending'",
        now,
        ex.id,
      ),
      notif(env, ex.inviter, 'invite_expired', `invite_expired:${ex.id}`, { exchangerId: ex.id }, now),
      ackInvite(env, ex.user_a === ex.inviter ? ex.user_b : ex.user_a, ex.id, now),
    ]);
  }
}

const itemOf = (e) => ({ entryId: e.id, collection: e.collection, cardId: e.card_id, rarity: e.rarity });

/** closing for 72 h is over: untaken offers go home (+1) and their unspent tokens are cancelled; taken-but-unredeemed tokens move to general. */
async function finalizeExchanger(env, exId, now) {
  for (let i = 0; i < 3; i++) {
    const ex = await one(env, 'SELECT * FROM trade_exchangers WHERE id = ?', exId);
    if (ex?.status !== 'closing' || ex.closing_at + CLOSING_MS > now) return;
    const entries = await all(env, 'SELECT * FROM trade_entries WHERE origin_exchanger = ? ORDER BY id', ex.id);
    const progs = new Map();
    for (const uid of [ex.user_a, ex.user_b]) {
      const p = await loadProgress(env, uid);
      if (!p) return;
      progs.set(uid, p);
    }
    const sum = new Map([ex.user_a, ex.user_b].map((u) => [u, { returned: [], cancelled: [], movedToGeneral: [] }]));
    const stmts = [
      guard(
        env,
        "(SELECT status FROM trade_exchangers WHERE id = ?) = 'closing' AND (SELECT rev FROM trade_exchangers WHERE id = ?) = ?",
        ex.id,
        ex.id,
        ex.rev,
      ),
    ];
    const changed = new Set();
    const mine = (e) => e.token_exchanger === ex.id && e.token_status === 'waiting';
    for (const e of entries) {
      const s = sum.get(e.owner);
      if (e.offer_status === 'available') {
        stmts.push(q(env, "UPDATE trade_entries SET offer_status = 'returned' WHERE id = ? AND offer_status = 'available'", e.id));
        addCard(progs.get(e.owner).state, e.collection, e.card_id, 1);
        changed.add(e.owner);
        s.returned.push(itemOf(e));
        if (mine(e)) {
          stmts.push(
            q(env, "UPDATE trade_entries SET token_status = 'cancelled', done_at = ? WHERE id = ? AND token_status = 'waiting'", now, e.id),
          );
          s.cancelled.push(itemOf(e));
        }
      } else if (e.offer_status === 'taken' && mine(e)) {
        stmts.push(q(env, "UPDATE trade_entries SET token_exchanger = ? WHERE id = ? AND token_status = 'waiting'", GENERAL, e.id));
        s.movedToGeneral.push(itemOf(e));
      }
    }
    for (const uid of changed) stmts.push(...progressStmts(env, uid, progs.get(uid), now));
    stmts.push(
      q(env, "UPDATE trade_exchangers SET status = 'closed', closed_at = ?, rev = rev + 1 WHERE id = ? AND status = 'closing'", now, ex.id),
    );
    for (const [uid, s] of sum) stmts.push(notif(env, uid, 'closed', `closed:${ex.id}`, { exchangerId: ex.id, ...s }, now));
    if (await runBatch(env, stmts)) return;
  }
}

async function finalizeDue(env, now) {
  const due = await all(
    env,
    "SELECT id FROM trade_exchangers WHERE kind = 'friend' AND status = 'closing' AND closing_at <= ? LIMIT 5",
    now - CLOSING_MS,
  );
  for (const d of due) await finalizeExchanger(env, d.id, now);
}

/** One waiting token: refund when the rarity is complete, else (general) match from the pool, else 72 h fallback. */
async function settleToken(env, tokenId, now) {
  for (let i = 0; i < 3; i++) {
    const t = await one(env, "SELECT * FROM trade_entries WHERE id = ? AND token_status = 'waiting'", tokenId);
    if (!t) return false;
    const prog = await loadProgress(env, t.owner);
    if (!prog) return false;
    const missing = missingOf(prog.state, t.collection, t.rarity);
    const stmts = [];
    if (!missing.length) {
      // packs completed the rarity: cancel the token, give the deposited copy back (offer removed if still available, else a system refund).
      addCard(prog.state, t.collection, t.card_id, 1);
      stmts.push(
        ...progressStmts(env, t.owner, prog, now),
        guard(
          env,
          "(SELECT token_status FROM trade_entries WHERE id = ?) = 'waiting' AND (SELECT offer_status FROM trade_entries WHERE id = ?) = ?",
          t.id,
          t.id,
          t.offer_status,
        ),
        q(
          env,
          "UPDATE trade_entries SET token_status = 'cancelled', done_at = ?, offer_status = CASE WHEN offer_status = 'available' THEN 'returned' ELSE offer_status END WHERE id = ?",
          now,
          t.id,
        ),
        notif(
          env,
          t.owner,
          'refund',
          `refund:${t.id}`,
          { ...itemOf(t), reason: 'complete', offer: t.offer_status === 'available' ? 'removed' : 'system' },
          now,
        ),
      );
      if (t.token_exchanger !== GENERAL) stmts.push(bumpEx(env, t.token_exchanger));
      if (t.origin_exchanger !== GENERAL && t.origin_exchanger !== t.token_exchanger) stmts.push(bumpEx(env, t.origin_exchanger));
    } else if (t.token_exchanger === GENERAL) {
      // one row per distinct card (the oldest copy): bounded by the manifest, so no suitable card is cut off by a LIMIT
      const offers = await all(
        env,
        "SELECT card_id, min(id) AS id FROM trade_entries WHERE origin_exchanger = ? AND offer_status = 'available' AND collection = ? AND rarity = ? AND owner != ? GROUP BY card_id",
        GENERAL,
        t.collection,
        t.rarity,
        t.owner,
      );
      const want = new Set(missing);
      const byCard = new Map();
      for (const o of offers) if (want.has(o.card_id) && !byCard.has(o.card_id)) byCard.set(o.card_id, o);
      if (byCard.size) {
        const ids = [...byCard.keys()];
        const offer = byCard.get(ids[Math.floor(Math.random() * ids.length)]);
        addCard(prog.state, t.collection, offer.card_id, 1);
        stmts.push(
          ...progressStmts(env, t.owner, prog, now),
          guard(
            env,
            "(SELECT token_status FROM trade_entries WHERE id = ?) = 'waiting' AND (SELECT offer_status FROM trade_entries WHERE id = ?) = 'available'",
            t.id,
            offer.id,
          ),
          q(
            env,
            "UPDATE trade_entries SET token_status = 'redeemed', received_card = ?, received_source = 'player', received_offer = ?, done_at = ? WHERE id = ? AND token_status = 'waiting'",
            offer.card_id,
            offer.id,
            now,
            t.id,
          ),
          q(env, "UPDATE trade_entries SET offer_status = 'taken' WHERE id = ? AND offer_status = 'available'", offer.id),
          notif(env, t.owner, 'award', `award:${t.id}`, { ...itemOf(t), receivedCard: offer.card_id, source: 'player' }, now),
        );
      } else if (now >= t.deposited_at + FALLBACK_MS) {
        const card = missing[Math.floor(Math.random() * missing.length)];
        addCard(prog.state, t.collection, card, 1);
        stmts.push(
          ...progressStmts(env, t.owner, prog, now),
          guard(env, "(SELECT token_status FROM trade_entries WHERE id = ?) = 'waiting'", t.id),
          q(
            env,
            "UPDATE trade_entries SET token_status = 'redeemed', received_card = ?, received_source = 'system', done_at = ? WHERE id = ? AND token_status = 'waiting'",
            card,
            now,
            t.id,
          ),
          notif(env, t.owner, 'award', `award:${t.id}`, { ...itemOf(t), receivedCard: card, source: 'system' }, now),
        );
      } else return false;
    } else return false; // a friend-exchanger token waits for the player's own choice
    if (await runBatch(env, stmts)) return true;
  }
  return false;
}

/** Bounded general pass: the visitor's own tokens first, then (oldest first) tokens that have a candidate offer or are overdue. */
async function generalPass(env, now, uid) {
  let budget = PASS_BUDGET;
  const own = await all(
    env,
    "SELECT id FROM trade_entries WHERE owner = ? AND token_status = 'waiting' ORDER BY deposited_at, id LIMIT 20",
    uid,
  );
  for (const t of own) {
    if (budget <= 0) return;
    if (await settleToken(env, t.id, now)) budget--;
  }
  const others = await all(
    env,
    `SELECT t.id FROM trade_entries t WHERE t.token_exchanger = ?1 AND t.token_status = 'waiting' AND t.owner != ?2
       AND (t.deposited_at <= ?3 OR EXISTS (SELECT 1 FROM trade_entries o WHERE o.origin_exchanger = ?1 AND o.offer_status = 'available'
            AND o.collection = t.collection AND o.rarity = t.rarity AND o.owner != t.owner))
     ORDER BY t.deposited_at, t.id LIMIT 30`,
    GENERAL,
    uid,
    now - FALLBACK_MS,
  );
  for (const t of others) {
    if (budget <= 0) return;
    if (await settleToken(env, t.id, now)) budget--;
  }
}

async function lazy(env, now, uid) {
  await expireInvites(env, now);
  await finalizeDue(env, now);
  await generalPass(env, now, uid);
}

// ---- idempotent, rate-limited mutation runner ----

async function rateHit(env, uid, now) {
  await q(
    env,
    `INSERT INTO trade_rate (user_id, window_start, count) VALUES (?1, ?2, 1)
     ON CONFLICT (user_id) DO UPDATE SET
       window_start = CASE WHEN ?2 - window_start >= ${RATE_WINDOW} THEN ?2 ELSE window_start END,
       count = CASE WHEN ?2 - window_start >= ${RATE_WINDOW} THEN 1 ELSE count + 1 END`,
    uid,
    now,
  ).run();
  const r = await one(env, 'SELECT window_start, count FROM trade_rate WHERE user_id = ?', uid);
  return r.count > RATE_MAX ? Math.max(1, Math.ceil((r.window_start + RATE_WINDOW - now) / 1000)) : 0;
}

/**
 * `build()` → `{ stmts, outcome, entryId?, exchangerId? }` or a `F(...)` failure; it re-reads everything on each attempt.
 * Returns `{ fail }` | `{ replay: op }` | `{ done: built }`.
 */
async function transact(env, uid, now, { opId, kind, hash, rated = true, build }) {
  for (let i = 0; i < ATTEMPTS; i++) {
    const op = await one(env, 'SELECT * FROM trade_ops WHERE user_id = ? AND operation_id = ?', uid, opId);
    if (op) return op.kind === kind && op.request_hash === hash ? { replay: op } : F('idempotency_mismatch', 409);
    if (i === 0 && rated) {
      const retryAfter = await rateHit(env, uid, now);
      if (retryAfter) return F('limit', 429, { limit: 'rate', retryAfter });
    }
    const b = await build();
    if (b.fail) return b;
    const opStmt = q(
      env,
      'INSERT INTO trade_ops (user_id, operation_id, kind, request_hash, outcome, entry_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      uid,
      opId,
      kind,
      hash,
      JSON.stringify(b.outcome),
      b.entryId ?? null,
      now,
    );
    if (await runBatch(env, [...b.stmts, opStmt])) return { done: b };
  }
  return F('conflict', 409);
}

async function progressSnap(env, uid) {
  const p = await loadProgress(env, uid);
  return p ? { rev: p.rev, state: p.state } : { rev: 0, state: null };
}

const conflictOf = async (env, uid) => F('conflict', 409, { progress: await progressSnap(env, uid) });

// ---- handlers ----

async function loadFriendEx(env, id, uid) {
  const ex = await one(env, "SELECT * FROM trade_exchangers WHERE id = ? AND kind = 'friend'", id);
  return ex && (ex.user_a === uid || ex.user_b === uid) ? ex : null;
}

/** Final JSON of a mutation: `{ outcome, exchanger?, entry?, progress?, trade, replayed? }`. */
async function reply(c, r, { withProgress = false } = {}) {
  const { env, uid, now, json, err } = c;
  if (r.fail) {
    const extra = { ...r.fail.extra };
    if (r.fail.error === 'conflict' && !extra.progress) extra.progress = await progressSnap(env, uid);
    return err(r.fail.error, r.fail.status, extra);
  }
  let outcome;
  let entryId;
  if (r.replay) {
    outcome = JSON.parse(r.replay.outcome);
    entryId = r.replay.entry_id;
  } else {
    outcome = r.done.outcome;
    entryId = r.done.entryId;
  }
  if (entryId != null) outcome.entryId = entryId;
  const body = { outcome };
  if (r.replay) body.replayed = true;
  if (outcome.exchangerId && outcome.exchangerId !== GENERAL) {
    const ex = await one(env, 'SELECT * FROM trade_exchangers WHERE id = ?', outcome.exchangerId);
    if (ex) body.exchanger = exchangerView(ex, uid, await friendOf(env, ex, uid));
  }
  if (entryId != null) {
    const e = await one(env, 'SELECT * FROM trade_entries WHERE id = ?', entryId);
    if (e) body.entry = entryView(e);
  }
  if (withProgress) body.progress = await progressSnap(env, uid);
  body.trade = await tradeView(env, uid, now);
  return json(body);
}

async function invite(c, body) {
  const { env, uid, now, session } = c;
  if (!isObj(body) || !opIdOk(body.operationId) || !isInt(body.friendId)) return c.err('bad_request', 400);
  const friendId = body.friendId;
  if (friendId === uid) return c.err('bad_request', 400);
  if (!(await isEligible(env, uid))) return c.err('not_eligible', 403);
  const f = await one(env, 'SELECT id, name, avatar, disabled, trade_eligible FROM users WHERE id = ?', friendId);
  if (!f || f.disabled) return c.err('not_found', 404);
  if (!f.trade_eligible) return c.err('not_eligible', 403, { who: 'friend' });
  await lazy(env, now, uid);
  const [a, b] = uid < friendId ? [uid, friendId] : [friendId, uid];
  const r = await transact(env, uid, now, {
    opId: body.operationId,
    kind: 'invite',
    hash: await hashOf('invite', [friendId]),
    build: async () => {
      const existing = await one(
        env,
        `SELECT * FROM trade_exchangers WHERE kind = 'friend' AND user_a = ? AND user_b = ? AND status IN ${OPEN}`,
        a,
        b,
      );
      if (existing) {
        if (existing.status === 'pending' && existing.inviter === friendId) {
          // crossed invitations: the invitation sent to me is accepted
          if ((await openCount(env, uid)) > MAX_EXCHANGERS) return F('limit', 429, { limit: 'exchangers' });
          return {
            stmts: acceptStmts(env, existing, session.user, now),
            outcome: { kind: 'invite', exchangerId: existing.id, status: 'active', crossed: true },
          };
        }
        return F('limit', 409, { limit: 'pair', exchangerId: existing.id });
      }
      if ((await openCount(env, uid)) >= MAX_EXCHANGERS) return F('limit', 429, { limit: 'exchangers' });
      // "sent or received": the friend must have room too
      if ((await openCount(env, friendId)) >= MAX_EXCHANGERS) return F('limit', 429, { limit: 'exchangers', who: 'friend' });
      const today = await one(env, 'SELECT count(*) AS n FROM trade_exchangers WHERE inviter = ? AND created_at >= ?', uid, dayStart(now));
      if (today.n >= MAX_INVITES_DAY)
        return F('limit', 429, { limit: 'invites', retryAfter: Math.ceil((dayStart(now) + DAY - now) / 1000) });
      const same = await one(
        env,
        'SELECT max(created_at) AS at FROM trade_exchangers WHERE inviter = ? AND user_a = ? AND user_b = ? AND created_at > ?',
        uid,
        a,
        b,
        now - DAY,
      );
      if (same?.at) return F('limit', 429, { limit: 'invite_same', retryAfter: Math.ceil((same.at + DAY - now) / 1000) });
      const id = await nextId(env, 'trade_exchangers');
      return {
        stmts: [
          guard(
            env,
            `NOT EXISTS (SELECT 1 FROM trade_exchangers WHERE kind = 'friend' AND user_a = ? AND user_b = ? AND status IN ${OPEN})`,
            a,
            b,
          ),
          // the quotas read above, re-checked inside the batch (concurrent invitations of other pairs)
          guard(
            env,
            `(SELECT count(*) FROM trade_exchangers WHERE kind = 'friend' AND (user_a = ?1 OR user_b = ?1) AND status IN ${OPEN}) < ?3
             AND (SELECT count(*) FROM trade_exchangers WHERE kind = 'friend' AND (user_a = ?2 OR user_b = ?2) AND status IN ${OPEN}) < ?3
             AND (SELECT count(*) FROM trade_exchangers WHERE inviter = ?1 AND created_at >= ?4) < ?5
             AND NOT EXISTS (SELECT 1 FROM trade_exchangers WHERE inviter = ?1 AND user_a = ?6 AND user_b = ?7 AND created_at > ?8)`,
            uid,
            friendId,
            MAX_EXCHANGERS,
            dayStart(now),
            MAX_INVITES_DAY,
            a,
            b,
            now - DAY,
          ),
          q(
            env,
            "INSERT INTO trade_exchangers (id, kind, user_a, user_b, inviter, status, rev, created_at, expires_at) VALUES (?, 'friend', ?, ?, ?, 'pending', 0, ?, ?)",
            id,
            a,
            b,
            uid,
            now,
            now + INVITE_MS,
          ),
          notif(
            env,
            friendId,
            'invite',
            `invite:${id}`,
            { exchangerId: id, from: publicUser(session.user), expiresAt: now + INVITE_MS },
            now,
          ),
        ],
        outcome: { kind: 'invite', exchangerId: id, status: 'pending' },
      };
    },
  });
  return reply(c, r);
}

function acceptStmts(env, ex, user, now) {
  const uid = user.id;
  return [
    guard(
      env,
      "(SELECT status FROM trade_exchangers WHERE id = ?) = 'pending' AND (SELECT rev FROM trade_exchangers WHERE id = ?) = ?",
      ex.id,
      ex.id,
      ex.rev,
    ),
    q(env, "UPDATE trade_exchangers SET status = 'active', rev = rev + 1 WHERE id = ? AND status = 'pending'", ex.id),
    notif(env, ex.inviter, 'invite_accepted', `invite_accepted:${ex.id}`, { exchangerId: ex.id, by: publicUser(user) }, now),
    ackInvite(env, uid, ex.id, now),
  ];
}

async function respondTo(c, id, body) {
  const { env, uid, now } = c;
  if (!isObj(body) || !opIdOk(body.operationId) || typeof body.accept !== 'boolean') return c.err('bad_request', 400);
  if (!(await isEligible(env, uid))) return c.err('not_eligible', 403);
  await lazy(env, now, uid);
  const accept = body.accept;
  const r = await transact(env, uid, now, {
    opId: body.operationId,
    kind: 'respond',
    hash: await hashOf('respond', [id, accept]),
    build: async () => {
      const ex = await loadFriendEx(env, id, uid);
      if (!ex || ex.inviter === uid) return F('not_found', 404);
      if (ex.status !== 'pending' || ex.expires_at <= now) return F('closed', 409);
      if (!accept) {
        return {
          stmts: [
            guard(env, "(SELECT status FROM trade_exchangers WHERE id = ?) = 'pending'", ex.id),
            q(
              env,
              "UPDATE trade_exchangers SET status = 'declined', closed_at = ?, rev = rev + 1 WHERE id = ? AND status = 'pending'",
              now,
              ex.id,
            ),
            notif(
              env,
              ex.inviter,
              'invite_declined',
              `invite_declined:${ex.id}`,
              { exchangerId: ex.id, by: publicUser(c.session.user) },
              now,
            ),
            ackInvite(env, uid, ex.id, now),
          ],
          outcome: { kind: 'respond', exchangerId: ex.id, status: 'declined' },
        };
      }
      if ((await openCount(env, uid)) > MAX_EXCHANGERS) return F('limit', 429, { limit: 'exchangers' });
      return { stmts: acceptStmts(env, ex, c.session.user, now), outcome: { kind: 'respond', exchangerId: ex.id, status: 'active' } };
    },
  });
  return reply(c, r);
}

async function closeEx(c, id, body) {
  const { env, uid, now } = c;
  if (!isObj(body) || !opIdOk(body.operationId)) return c.err('bad_request', 400);
  await lazy(env, now, uid);
  const r = await transact(env, uid, now, {
    opId: body.operationId,
    kind: 'close',
    hash: await hashOf('close', [id]),
    rated: false,
    build: async () => {
      const ex = await loadFriendEx(env, id, uid);
      if (!ex) return F('not_found', 404);
      const other = ex.user_a === uid ? ex.user_b : ex.user_a;
      const at = (s) =>
        guard(
          env,
          '(SELECT status FROM trade_exchangers WHERE id = ?) = ? AND (SELECT rev FROM trade_exchangers WHERE id = ?) = ?',
          ex.id,
          s,
          ex.id,
          ex.rev,
        );
      if (ex.status === 'pending') {
        const status = ex.inviter === uid ? 'closed' : 'declined'; // the inviter cancels, the invitee declines
        return {
          stmts: [
            at('pending'),
            q(
              env,
              "UPDATE trade_exchangers SET status = ?, closer = ?, closed_at = ?, rev = rev + 1 WHERE id = ? AND status = 'pending'",
              status,
              uid,
              now,
              ex.id,
            ),
            ...(status === 'declined'
              ? [
                  notif(
                    env,
                    ex.inviter,
                    'invite_declined',
                    `invite_declined:${ex.id}`,
                    { exchangerId: ex.id, by: publicUser(c.session.user) },
                    now,
                  ),
                ]
              : []),
            ackInvite(env, other, ex.id, now),
            ackInvite(env, uid, ex.id, now),
          ],
          outcome: { kind: 'close', exchangerId: ex.id, status },
        };
      }
      if (ex.status !== 'active') return F('closed', 409);
      return {
        stmts: [
          at('active'),
          q(
            env,
            "UPDATE trade_exchangers SET status = 'closing', closer = ?, closing_at = ?, rev = rev + 1 WHERE id = ? AND status = 'active'",
            uid,
            now,
            ex.id,
          ),
          notif(
            env,
            other,
            'closing',
            `closing:${ex.id}`,
            { exchangerId: ex.id, by: publicUser(c.session.user), closingAt: now, closesAt: now + CLOSING_MS },
            now,
          ),
        ],
        outcome: { kind: 'close', exchangerId: ex.id, status: 'closing', closingAt: now, closesAt: now + CLOSING_MS },
      };
    },
  });
  return reply(c, r);
}

async function deposit(c, id, body) {
  const { env, uid, now } = c;
  if (!isObj(body) || !opIdOk(body.operationId) || !isInt(body.baseRev) || body.baseRev < 0) return c.err('bad_request', 400);
  const m = manifest(body.collection);
  const card = m && typeof body.cardId === 'string' ? m.byId.get(body.cardId) : null;
  if (!card) return c.err('bad_request', 400);
  if (!(await isEligible(env, uid))) return c.err('not_eligible', 403);
  await lazy(env, now, uid);
  const col = body.collection;
  const r = await transact(env, uid, now, {
    opId: body.operationId,
    kind: 'deposit',
    hash: await hashOf('deposit', [id, col, card.id]),
    build: async () => {
      let ex;
      if (id === GENERAL) ex = await one(env, 'SELECT * FROM trade_exchangers WHERE id = ?', GENERAL);
      else ex = await loadFriendEx(env, id, uid);
      if (!ex) return F('not_found', 404);
      if (ex.status !== 'active') return F('closed', 409);
      const prog = await loadProgress(env, uid);
      if (!prog) return F('not_eligible', 403);
      if (prog.rev !== body.baseRev) return conflictOf(env, uid);
      if (owned(prog.state, col, card.id) < 2) return F('no_duplicate', 409);
      const tokens = await one(env, "SELECT count(*) AS n FROM trade_entries WHERE owner = ? AND token_status = 'waiting'", uid);
      if (tokens.n >= MAX_TOKENS) return F('limit', 429, { limit: 'tokens' });
      const dep = await one(env, 'SELECT count(*) AS n FROM trade_entries WHERE owner = ? AND deposited_at >= ?', uid, dayStart(now));
      if (dep.n >= MAX_DEPOSITS_DAY)
        return F('limit', 429, { limit: 'deposits', retryAfter: Math.ceil((dayStart(now) + DAY - now) / 1000) });
      const waiting = await one(
        env,
        "SELECT count(*) AS n FROM trade_entries WHERE owner = ? AND token_status = 'waiting' AND collection = ? AND rarity = ?",
        uid,
        col,
        card.cat,
      );
      if (missingOf(prog.state, col, card.cat).length - waiting.n <= 0) return F('no_missing', 409);
      const entryId = await nextId(env, 'trade_entries');
      addCard(prog.state, col, card.id, -1);
      const stmts = [
        ...progressStmts(env, uid, prog, now),
        guard(
          env,
          "(SELECT status FROM trade_exchangers WHERE id = ?) = 'active' AND (SELECT rev FROM trade_exchangers WHERE id = ?) = ?",
          ex.id,
          ex.id,
          ex.rev,
        ),
        q(
          env,
          'INSERT INTO trade_entries (id, owner, origin_exchanger, token_exchanger, collection, card_id, rarity, deposited_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          entryId,
          uid,
          ex.id,
          ex.id,
          col,
          card.id,
          card.cat,
          now,
        ),
        bumpEx(env, ex.id),
      ];
      return { stmts, entryId, outcome: { kind: 'deposit', exchangerId: ex.id, collection: col, cardId: card.id, rarity: card.cat } };
    },
  });
  if (r.done) await generalPass(env, now, uid); // the new token may be served at once; the new offer may serve older tokens
  return reply(c, r, { withProgress: true });
}

async function redeem(c, id, body) {
  const { env, uid, now, session } = c;
  if (!isObj(body) || !opIdOk(body.operationId) || !isInt(body.baseRev) || body.baseRev < 0 || !isInt(body.tokenId) || !isInt(body.offerId))
    return c.err('bad_request', 400);
  if (id === GENERAL) return c.err('bad_request', 400);
  if (!(await isEligible(env, uid))) return c.err('not_eligible', 403);
  await lazy(env, now, uid);
  const r = await transact(env, uid, now, {
    opId: body.operationId,
    kind: 'redeem',
    hash: await hashOf('redeem', [id, body.tokenId, body.offerId]),
    build: async () => {
      const ex = await loadFriendEx(env, id, uid);
      if (!ex) return F('not_found', 404);
      if (ex.status !== 'active' && ex.status !== 'closing') return F('closed', 409);
      if (ex.status === 'closing' && ex.closing_at + CLOSING_MS <= now) return F('closed', 409);
      const prog = await loadProgress(env, uid);
      if (!prog) return F('not_eligible', 403);
      if (prog.rev !== body.baseRev) return conflictOf(env, uid);
      const token = await one(env, 'SELECT * FROM trade_entries WHERE id = ?', body.tokenId);
      if (!token || token.owner !== uid || token.token_exchanger !== ex.id) return F('not_found', 404);
      if (token.token_status !== 'waiting') return F('token_done', 409);
      const offer = await one(env, 'SELECT * FROM trade_entries WHERE id = ?', body.offerId);
      if (
        !offer ||
        offer.origin_exchanger !== ex.id ||
        offer.offer_status !== 'available' ||
        offer.owner === uid ||
        offer.collection !== token.collection ||
        offer.rarity !== token.rarity ||
        owned(prog.state, offer.collection, offer.card_id) > 0
      )
        return F('offer_unavailable', 409);
      addCard(prog.state, offer.collection, offer.card_id, 1);
      const stmts = [
        ...progressStmts(env, uid, prog, now),
        guard(
          env,
          "(SELECT status FROM trade_exchangers WHERE id = ?) IN ('active', 'closing') AND (SELECT rev FROM trade_exchangers WHERE id = ?) = ?",
          ex.id,
          ex.id,
          ex.rev,
        ),
        guard(
          env,
          "(SELECT token_status FROM trade_entries WHERE id = ?) = 'waiting' AND (SELECT offer_status FROM trade_entries WHERE id = ?) = 'available'",
          token.id,
          offer.id,
        ),
        q(
          env,
          "UPDATE trade_entries SET token_status = 'redeemed', received_card = ?, received_source = 'player', received_offer = ?, done_at = ? WHERE id = ? AND token_status = 'waiting'",
          offer.card_id,
          offer.id,
          now,
          token.id,
        ),
        q(env, "UPDATE trade_entries SET offer_status = 'taken' WHERE id = ? AND offer_status = 'available'", offer.id),
        bumpEx(env, ex.id),
        notif(
          env,
          offer.owner,
          'offer_taken',
          `offer_taken:${offer.id}`,
          { exchangerId: ex.id, ...itemOf(offer), by: publicUser(session.user) },
          now,
        ),
      ];
      return {
        stmts,
        entryId: token.id,
        outcome: {
          kind: 'redeem',
          exchangerId: ex.id,
          tokenId: token.id,
          offerId: offer.id,
          collection: offer.collection,
          cardId: offer.card_id,
          rarity: offer.rarity,
          source: 'player',
        },
      };
    },
  });
  return reply(c, r, { withProgress: true });
}

async function ackNotifications(c, body) {
  const { env, uid, now, json } = c;
  if (!isObj(body) || !opIdOk(body.operationId) || !Array.isArray(body.ids) || body.ids.length > 100 || !body.ids.every(isInt))
    return c.err('bad_request', 400);
  let acked = 0;
  if (body.ids.length) {
    const r = await q(
      env,
      `UPDATE trade_notifications SET acked_at = ? WHERE user_id = ? AND acked_at IS NULL AND id IN (${body.ids.map(() => '?').join(',')})`,
      now,
      uid,
      ...body.ids,
    ).run();
    acked = r.meta.changes;
  }
  return json({ outcome: { kind: 'ack', acked }, trade: await tradeView(env, uid, now) });
}

async function players(c) {
  const { env, uid, json } = c;
  const rows = await all(
    env,
    `SELECT u.id, u.name, u.avatar, ex.id AS ex_id, ex.status AS ex_status FROM users u
     LEFT JOIN trade_exchangers ex ON ex.kind = 'friend' AND ex.user_a = MIN(u.id, ?1) AND ex.user_b = MAX(u.id, ?1) AND ex.status IN ${OPEN}
     WHERE u.disabled = 0 AND u.trade_eligible = 1 AND u.id != ?1 ORDER BY u.name COLLATE NOCASE, u.id`,
    uid,
  );
  return json({ players: rows.map((r) => ({ ...publicUser(r), exchanger: r.ex_id ? { id: r.ex_id, status: r.ex_status } : null })) });
}

async function details(c, id) {
  const { env, uid, now, json } = c;
  let ex;
  if (id === GENERAL) ex = await one(env, 'SELECT * FROM trade_exchangers WHERE id = ?', GENERAL);
  else ex = await loadFriendEx(env, id, uid);
  if (!ex) return c.err('not_found', 404);
  const entries = await all(
    env,
    'SELECT * FROM trade_entries WHERE owner = ?1 AND (origin_exchanger = ?2 OR token_exchanger = ?2) ORDER BY id DESC LIMIT 100',
    uid,
    id,
  );
  let offers = [];
  if (ex.kind === 'friend' && (ex.status === 'active' || ex.status === 'closing')) {
    const prog = await loadProgress(env, uid);
    const rows = await all(
      env,
      "SELECT * FROM trade_entries WHERE origin_exchanger = ? AND offer_status = 'available' AND owner != ? ORDER BY deposited_at, id",
      id,
      uid,
    );
    offers = rows.map((o) => ({
      id: o.id,
      collection: o.collection,
      cardId: o.card_id,
      rarity: o.rarity,
      depositedAt: o.deposited_at,
      owned: prog ? owned(prog.state, o.collection, o.card_id) > 0 : false,
    }));
  }
  return json({
    exchanger: exchangerView(ex, uid, await friendOf(env, ex, uid)),
    entries: entries.map(entryView),
    offers,
    progressRev: (await progressSnap(env, uid)).rev,
    serverTime: now,
  });
}

const ID_ACTIONS = ['respond', 'deposit', 'redeem', 'close'];

/**
 * ctx = { request, env, url, session, now, readJson, json, err }. Returns a Response (index.js adds the cookie refresh).
 */
export async function handleTrade(ctx) {
  const { request, env, url, session, now } = ctx;
  const parts = url.pathname.slice('/api/trade'.length).split('/').filter(Boolean);
  const method = request.method;
  const c = { env, uid: session.user.id, now, session, json: ctx.json, err: ctx.err };

  if (!parts.length) {
    if (method !== 'GET') return c.err('method_not_allowed', 405);
    if (await isEligible(env, c.uid)) await lazy(env, now, c.uid);
    return c.json(await tradeView(env, c.uid, now));
  }
  const first = parts[0];
  const isId = /^\d{1,15}$/.test(first);
  if (parts.length === 1 && first === 'players') {
    if (method !== 'GET') return c.err('method_not_allowed', 405);
    if (!(await isEligible(env, c.uid))) return c.err('not_eligible', 403);
    return players(c);
  }
  if (parts.length === 1 && first === 'friends') {
    if (method !== 'POST') return c.err('method_not_allowed', 405);
    return invite(c, await ctx.readJson(request));
  }
  if (parts.length === 2 && first === 'notifications' && parts[1] === 'ack') {
    if (method !== 'POST') return c.err('method_not_allowed', 405);
    return ackNotifications(c, await ctx.readJson(request));
  }
  if (isId && parts.length === 1) {
    if (method !== 'GET') return c.err('method_not_allowed', 405);
    if (!(await isEligible(env, c.uid))) return c.err('not_eligible', 403);
    await lazy(env, now, c.uid);
    return details(c, Number(first));
  }
  if (isId && parts.length === 2 && ID_ACTIONS.includes(parts[1])) {
    if (method !== 'POST') return c.err('method_not_allowed', 405);
    const id = Number(first);
    const body = await ctx.readJson(request);
    if (parts[1] === 'respond') return respondTo(c, id, body);
    if (parts[1] === 'deposit') return deposit(c, id, body);
    if (parts[1] === 'redeem') return redeem(c, id, body);
    return closeEx(c, id, body);
  }
  return c.err('not_found', 404);
}
