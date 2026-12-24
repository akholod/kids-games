import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import worker from '../../worker/index.js';

// write_ack (.pi/plan-trade.md fix B): PUT /api/progress may carry { writerId (string ≤ 40), writeSeq (positive int) };
// the server keeps the last accepted seq per writer (progress.write_ack); seq ≤ stored → 200 with the current
// { rev, state }, not applied; GET /api/progress?writer=<id> adds { writeAck }. Trade endpoint tests come later.

// Fake clock: the Worker takes `now` from Date.now() per request (worker/index.js fetch), so the 72 h / 7 day / UTC-day
// boundaries are exact. T0 = noon UTC (12 h before the next UTC midnight).
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const T0 = Date.UTC(2026, 10, 2, 12);
let clock = T0;
Date.now = () => clock;
beforeEach(() => {
  clock = T0;
});

const migrationsDir = fileURLToPath(new URL('../../migrations/', import.meta.url));

// Same D1 adapter as tests/unit/worker.test.mjs: prepare().bind().first()/all()/run() and batch() (one transaction).
// `hooks.beforeBatch(sqls)` runs right before a batch starts (simulates another request writing in between).
const makeD1 = (db, hooks = {}) => {
  const stmt = (sql, args = []) => ({
    sql,
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => {
      const r = db.prepare(sql).run(...args);
      return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
    },
  });
  return {
    prepare: (sql) => stmt(sql),
    batch: async (stmts) => {
      hooks.beforeBatch?.(stmts.map((s) => s.sql));
      db.exec('BEGIN');
      try {
        const out = [];
        for (const s of stmts) out.push(await s.run());
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
};

const makeApp = () => {
  const db = new DatabaseSync(':memory:');
  for (const f of fs.readdirSync(migrationsDir).sort()) if (f.endsWith('.sql')) db.exec(fs.readFileSync(migrationsDir + f, 'utf8'));
  const hooks = {};
  const DB = makeD1(db, hooks);
  const envs = { uk: { DB, SITE_LANG: 'uk' }, es: { DB, SITE_LANG: 'es' } }; // both sites, one D1
  let ip = 0;
  /** `opts.site` = 'uk' (default) | 'es' Worker. */
  const call = async (method, path, body, opts = {}) => {
    const env = envs[opts.site || 'uk'];
    const headers = { 'CF-Connecting-IP': `10.0.0.${opts.ip ?? ++ip}`, 'Content-Type': 'application/json' };
    if (opts.cookie) headers.Cookie = opts.cookie;
    const res = await worker.fetch(
      new Request(`https://kf.test${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }),
      env,
    );
    const text = await res.text();
    const sc = res.headers.get('Set-Cookie');
    return { status: res.status, data: text ? JSON.parse(text) : null, cookie: sc ? sc.split(';')[0] : null };
  };
  const register = async (name, site) => {
    const r = await call('POST', '/api/register', { name, pin: '1234' }, { site });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    return r;
  };
  return { db, hooks, call, register };
};

const player = async (app, name = 'Anna') => {
  const { cookie } = await app.register(name);
  return {
    put: (body) => app.call('PUT', '/api/progress', { results: [], ...body }, { cookie }),
    get: (writer) => app.call('GET', writer === undefined ? '/api/progress' : `/api/progress?writer=${writer}`, undefined, { cookie }),
  };
};

test('write_ack: a lost first write (baseRev 0) retried with the same seq is not applied again', async () => {
  const anna = await player(makeApp());
  const a = await anna.put({ baseRev: 0, state: { coins: 2 }, writerId: 'w1', writeSeq: 1 });
  assert.deepEqual([a.status, a.data.rev], [200, 1]);
  const again = await anna.put({ baseRev: 0, state: { coins: 2 }, writerId: 'w1', writeSeq: 1 });
  assert.equal(again.status, 200, 'not a 409');
  assert.equal(again.data.rev, 1);
  assert.deepEqual(again.data.state, { coins: 2 });
  // same seq with another body: still the old write, nothing stored
  const other = await anna.put({ baseRev: 1, state: { coins: 99 }, writerId: 'w1', writeSeq: 1 });
  assert.deepEqual([other.status, other.data.rev, other.data.state], [200, 1, { coins: 2 }]);
  const g = await anna.get();
  assert.deepEqual([g.data.rev, g.data.state], [1, { coins: 2 }]);
});

test('write_ack: a replay after another writer moved on returns the newer progress', async () => {
  const anna = await player(makeApp());
  assert.equal((await anna.put({ baseRev: 0, state: { coins: 2 }, writerId: 'w1', writeSeq: 1 })).status, 200);
  assert.equal((await anna.put({ baseRev: 1, state: { coins: 7 }, writerId: 'w2', writeSeq: 1 })).status, 200);
  const replay = await anna.put({ baseRev: 0, state: { coins: 2 }, writerId: 'w1', writeSeq: 1 });
  assert.deepEqual([replay.status, replay.data.rev, replay.data.state], [200, 2, { coins: 7 }]);
  assert.equal((await anna.get()).data.rev, 2);
});

test('write_ack: a conflict does not advance the watermark; older and equal seqs are never applied', async () => {
  const anna = await player(makeApp());
  await anna.put({ baseRev: 0, state: { coins: 1 }, writerId: 'w1', writeSeq: 1 });
  await anna.put({ baseRev: 1, state: { coins: 5 }, writerId: 'w2', writeSeq: 1 });
  const stale = await anna.put({ baseRev: 1, state: { coins: 2 }, writerId: 'w1', writeSeq: 2 });
  assert.deepEqual([stale.status, stale.data.error, stale.data.rev, stale.data.state], [409, 'conflict', 2, { coins: 5 }]);
  assert.equal((await anna.get('w1')).data.writeAck, 1);
  const ok = await anna.put({ baseRev: 2, state: { coins: 6 }, writerId: 'w1', writeSeq: 2 });
  assert.deepEqual([ok.status, ok.data.rev], [200, 3]);
  assert.equal((await anna.get('w1')).data.writeAck, 2);
  for (const seq of [1, 2]) {
    const r = await anna.put({ baseRev: 3, state: { coins: 100 }, writerId: 'w1', writeSeq: seq });
    assert.deepEqual([r.status, r.data.rev, r.data.state], [200, 3, { coins: 6 }], `seq ${seq}`);
  }
  // a write without writer fields still works next to watermarks
  const plain = await anna.put({ baseRev: 3, state: { coins: 8 } });
  assert.deepEqual([plain.status, plain.data.rev], [200, 4]);
  assert.equal((await anna.get('w1')).data.writeAck, 2);
});

test('GET ?writer: the caller watermark, 0 for an unknown writer, per account; no writeAck without ?writer', async () => {
  const app = makeApp();
  const anna = await player(app, 'Anna');
  const bob = await player(app, 'Bob');
  assert.equal((await anna.get('w1')).data.writeAck, 0, 'no progress row yet');
  await anna.put({ baseRev: 0, state: { coins: 1 }, writerId: 'w1', writeSeq: 3 });
  const g = await anna.get('w1');
  assert.deepEqual([g.status, g.data.rev, g.data.writeAck], [200, 1, 3]);
  assert.deepEqual(g.data.state, { coins: 1 });
  assert.equal((await anna.get('nobody')).data.writeAck, 0);
  assert.equal('writeAck' in (await anna.get()).data, false);
  assert.equal((await bob.get('w1')).data.writeAck, 0, "Anna's writer is not Bob's");
  const b = await bob.put({ baseRev: 0, state: { coins: 9 }, writerId: 'w1', writeSeq: 1 });
  assert.deepEqual([b.status, b.data.rev], [200, 1], 'applied: watermarks are per account');
  assert.equal((await bob.get()).data.state.coins, 9);
});

test('write_ack: bad writerId / writeSeq → 400 bad_request, nothing stored; 40 chars is fine', async () => {
  const anna = await player(makeApp());
  for (const [writerId, writeSeq] of [
    ['x'.repeat(41), 1],
    [5, 1],
    [null, 1],
    ['w1', 0],
    ['w1', -1],
    ['w1', 1.5],
    ['w1', '1'],
    ['w1', null],
  ]) {
    const r = await anna.put({ baseRev: 0, state: { coins: 1 }, writerId, writeSeq });
    assert.deepEqual([r.status, r.data.error], [400, 'bad_request'], `${writerId} ${writeSeq}`);
  }
  assert.equal((await anna.get()).data.rev, 0);
  const ok = await anna.put({ baseRev: 0, state: { coins: 1 }, writerId: 'x'.repeat(40), writeSeq: 1 });
  assert.deepEqual([ok.status, ok.data.rev], [200, 1]);
});

test('migration 0004: progress.write_ack defaults to {} and stores writerId → last accepted seq', async () => {
  const app = makeApp();
  const anna = await player(app, 'Anna');
  const bob = await player(app, 'Bob');
  await bob.put({ baseRev: 0, state: { coins: 1 } });
  assert.equal(app.db.prepare('SELECT write_ack FROM progress WHERE user_id = 2').get().write_ack, '{}');
  const ackOf = () => JSON.parse(app.db.prepare('SELECT write_ack FROM progress WHERE user_id = 1').get().write_ack);
  await anna.put({ baseRev: 0, state: { coins: 1 }, writerId: 'w1', writeSeq: 1 });
  assert.deepEqual(ackOf(), { w1: 1 });
  const second = await anna.put({ baseRev: 1, state: { coins: 2 }, writerId: 'w1', writeSeq: 2 });
  assert.deepEqual([second.status, second.data.rev], [200, 2]);
  assert.deepEqual(ackOf(), { w1: 2 });
});

// ---- Card exchanger (/api/trade*): contract = BACKEND.md «Card exchanger», rules = .pi/plan-trade.md ----

const ofCat = (col, cat) => (col === 'cards' ? globalThis.KF_CARDS : globalThis.KF_CREATURES).filter((c) => c.cat === cat).map((c) => c.id);
const L = ofCat('cards', 'legend');
const R = ofCat('cards', 'rare');
const C = ofCat('cards', 'common');
const FS = ofCat('cards', 'futsal');
const CR = ofCat('creatures', 'rare');
const own = (ids, n = 1) => Object.fromEntries(ids.map((id) => [id, n]));
const but = (list, ...skip) => list.filter((x) => !skip.includes(x));
const COINS = 7; // every player starts with 7 coins: trading never pays or costs coins

let opN = 0;
const op = () => `op-${String(++opN).padStart(8, '0')}`;
const baseState = (cards = {}, extra = {}) => ({ v: 1, coins: COINS, cards, creatures: {}, stats: { correct: 1 }, ...extra });

const userOf = (app, user, cookie, site) => {
  const call = (m, p, b) => app.call(m, p, b, { cookie, site });
  const u = {
    ...user,
    cookie,
    pu: { id: user.id, name: user.name, avatar: user.avatar },
    trade: (path = '') => call('GET', `/api/trade${path}`),
    post: (path, body) => call('POST', `/api/trade${path}`, body),
    progress: async () => (await call('GET', '/api/progress')).data,
    cards: async (col = 'cards') => (await u.progress()).state[col] || {},
    async deposit(ex, cardId, { collection = 'cards', opId = op(), baseRev } = {}) {
      const rev = baseRev ?? (await u.progress()).rev;
      return u.post(`/${ex}/deposit`, { operationId: opId, baseRev: rev, collection, cardId });
    },
    async redeem(ex, tokenId, offerId, { opId = op(), baseRev } = {}) {
      const rev = baseRev ?? (await u.progress()).rev;
      return u.post(`/${ex}/redeem`, { operationId: opId, baseRev: rev, tokenId, offerId });
    },
    invite: (friendId, opId = op()) => u.post('/friends', { operationId: opId, friendId }),
    respond: (ex, accept, opId = op()) => u.post(`/${ex}/respond`, { operationId: opId, accept }),
    close: (ex, opId = op()) => u.post(`/${ex}/close`, { operationId: opId }),
    ack: (ids) => u.post('/notifications/ack', { operationId: op(), ids }),
    async setState(edit) {
      const p = await u.progress();
      const state = structuredClone(p.state);
      edit(state);
      const r = await call('PUT', '/api/progress', { baseRev: p.rev, state });
      assert.equal(r.status, 200, JSON.stringify(r.data));
    },
    notes: async (kind) => (await u.trade()).data.notifications.filter((n) => !kind || n.kind === kind),
    entry: async (id) => (await u.trade()).data.entries.find((e) => e.id === id),
  };
  return u;
};

/** Registers a player with `state` (null = no progress row). */
const join = async (app, name, state = baseState(), site) => {
  const { cookie, data } = await app.register(name, site);
  const u = userOf(app, data.user, cookie, site);
  if (state) assert.equal((await app.call('PUT', '/api/progress', { baseRev: 0, state }, { cookie, site })).status, 200);
  return u;
};

/** a invites b, b accepts → exchanger id. */
const friends = async (a, b) => {
  const inv = await a.invite(b.id);
  assert.equal(inv.status, 200, JSON.stringify(inv.data));
  const id = inv.data.outcome.exchangerId;
  const acc = await b.respond(id, true);
  assert.equal(acc.status, 200, JSON.stringify(acc.data));
  return id;
};

const ok = (r) => {
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data;
};
const fails = (r, status, error, extra = {}) => {
  assert.deepEqual([r.status, r.data?.error], [status, error], JSON.stringify(r.data));
  for (const [k, v] of Object.entries(extra)) assert.deepEqual(r.data[k], v, k);
};

/** Copies of a card: in every player's progress + available offers in exchangers. */
const total = (app, col, id) => {
  let n = 0;
  for (const r of app.db.prepare('SELECT state FROM progress').all()) n += Number(JSON.parse(r.state)[col]?.[id]) || 0;
  return (
    n +
    app.db
      .prepare("SELECT count(*) AS n FROM trade_entries WHERE offer_status = 'available' AND collection = ? AND card_id = ?")
      .get(col, id).n
  );
};
const noCoinsMoved = (app) => {
  for (const r of app.db.prepare('SELECT state FROM progress').all()) assert.equal(JSON.parse(r.state).coins, COINS, 'no coins ever');
};
const count = (app, table) => app.db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;

test('migration 0004: trade_eligible backfilled from progress; general exchanger seeded', () => {
  const db = new DatabaseSync(':memory:');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const f of files.filter((x) => x < '0004')) db.exec(fs.readFileSync(migrationsDir + f, 'utf8'));
  const add = (id, state) => {
    db.prepare("INSERT INTO users (id, name, pin_hash, created_at) VALUES (?, ?, 'x', 0)").run(id, `U${id}`);
    if (state !== undefined) db.prepare('INSERT INTO progress (user_id, state, rev, updated_at) VALUES (?, ?, 1, 0)').run(id, state);
  };
  add(1, JSON.stringify({ stats: { correct: 3 } }));
  add(2, JSON.stringify({ stats: { wrong: 1 } }));
  add(3, JSON.stringify({ stats: { packs: 2 } }));
  add(4, JSON.stringify({ stats: { correct: 0, wrong: 0, packs: 0 } }));
  add(5, 'not json');
  add(6);
  add(7, JSON.stringify({ coins: 5 }));
  for (const f of files.filter((x) => x >= '0004')) db.exec(fs.readFileSync(migrationsDir + f, 'utf8'));
  const elig = Object.fromEntries(
    db
      .prepare('SELECT id, trade_eligible FROM users ORDER BY id')
      .all()
      .map((r) => [r.id, r.trade_eligible]),
  );
  assert.deepEqual(elig, { 1: 1, 2: 1, 3: 1, 4: 0, 5: 0, 6: 0, 7: 0 });
  assert.deepEqual(
    db
      .prepare('SELECT DISTINCT write_ack FROM progress')
      .all()
      .map((r) => r.write_ack),
    ['{}'],
  );
  const g = db.prepare('SELECT id, kind, status FROM trade_exchangers').all();
  assert.deepEqual(
    g.map((r) => ({ ...r })),
    [{ id: 1, kind: 'general', status: 'active' }],
  );
});

test('eligibility: sticky; ineligible caller → eligible:false / 403; players = eligible, active, not self; disabled → 401', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', baseState({ [L[0]]: 2 }, { stats: {} }));
  const t0 = ok(await anna.trade());
  assert.deepEqual([t0.eligible, t0.generalId, t0.usage, t0.entries, t0.exchangers, t0.notifications], [false, 1, null, [], [], []]);
  fails(await anna.deposit(1, L[0]), 403, 'not_eligible');
  fails(await anna.trade('/players'), 403, 'not_eligible');
  await anna.setState((s) => {
    s.stats = { correct: 0, wrong: 1 };
  });
  const t1 = ok(await anna.trade());
  assert.equal(t1.eligible, true);
  assert.deepEqual(t1.usage, { openTokens: 0, depositsToday: 0, exchangers: 0, invitesToday: 0 });
  assert.deepEqual(t1.limits, {
    openTokens: 10,
    depositsPerDay: 10,
    exchangers: 2,
    invitesPerDay: 5,
    inviteExpiryDays: 7,
    requestsPerMinute: 30,
    closingHours: 72,
    fallbackHours: 72,
  });
  await anna.setState((s) => {
    s.stats = {};
  });
  assert.equal(ok(await anna.trade()).eligible, true, 'sticky');

  const bob = await join(app, 'Bob', baseState({}, { stats: { packs: 1 } }));
  const cid = await join(app, 'Cid', null);
  const dan = await join(app, 'Dan');
  app.db.prepare('UPDATE users SET disabled = 1 WHERE id = ?').run(dan.id);
  assert.deepEqual(ok(await anna.trade('/players')).players, [{ ...bob.pu, exchanger: null }]);
  assert.equal(ok(await cid.trade()).eligible, false);
  fails(await anna.invite(cid.id), 403, 'not_eligible', { who: 'friend' });
  fails(await anna.invite(dan.id), 404, 'not_found');
  fails(await anna.invite(anna.id), 400, 'bad_request');
  fails(await dan.trade(), 401, 'auth');
  fails(await dan.deposit(1, L[0], { baseRev: 1 }), 401, 'auth');
  assert.equal(count(app, 'trade_exchangers'), 1, 'only the general one');
});

test('deposit rejections: bad card, no_duplicate, stale baseRev, no_missing (incl. covered by waiting tokens), unknown exchanger', async () => {
  const app = makeApp();
  const anna = await join(
    app,
    'Anna',
    baseState({ ...own(L), [L[0]]: 2, [R[0]]: 2, [R[1]]: 2, [R[2]]: 1, ...own(but(R, R[0], R[1], R[2], R[3])) }),
  );
  const rev = (await anna.progress()).rev;
  fails(await anna.deposit(1, 'nope'), 400, 'bad_request');
  fails(await anna.deposit(1, CR[0]), 400, 'bad_request', {}); // a creature id in the football collection
  fails(await anna.deposit(1, R[0], { collection: 'stickers' }), 400, 'bad_request');
  fails(await anna.deposit(1, R[2]), 409, 'no_duplicate');
  fails(await anna.deposit(1, R[3]), 409, 'no_duplicate');
  const stale = await anna.deposit(1, R[0], { baseRev: rev - 1 });
  fails(stale, 409, 'conflict');
  assert.equal(stale.data.progress.rev, rev);
  assert.equal(stale.data.progress.state.cards[R[0]], 2);
  fails(await anna.deposit(1, L[0]), 409, 'no_missing'); // every legend owned
  fails(await anna.deposit(999, R[0]), 404, 'not_found');
  assert.equal((await anna.progress()).rev, rev, 'nothing changed');
  assert.equal(count(app, 'trade_entries'), 0);
  // one rare missing (R[3]): the first rare token covers it, the second is refused
  const d = ok(await anna.deposit(1, R[0]));
  assert.equal(d.entry.tokenStatus, 'waiting');
  fails(await anna.deposit(1, R[1]), 409, 'no_missing');
  assert.equal((await anna.cards())[R[1]], 2);
  noCoinsMoved(app);
});

test('general: tokens are matched with a card of the same collection + rarity the owner is missing; counts conserved', async () => {
  const app = makeApp();
  const mid = L.slice(1, 24);
  const anna = await join(app, 'Anna', baseState({ ...own(mid), [L[0]]: 2 })); // missing L[24]
  const bob = await join(app, 'Bob', baseState({ ...own(mid), [L[24]]: 2 })); // missing L[0]
  const a = ok(await anna.deposit(1, L[0]));
  assert.deepEqual(a.outcome, {
    kind: 'deposit',
    exchangerId: 1,
    collection: 'cards',
    cardId: L[0],
    rarity: 'legend',
    entryId: a.entry.id,
  });
  assert.equal(a.entry.tokenStatus, 'waiting', 'nothing suitable yet');
  assert.equal(a.entry.offerStatus, 'available');
  assert.equal(a.entry.fallbackAt, T0 + 72 * HOUR);
  assert.equal(a.progress.state.cards[L[0]], 1);
  const b = ok(await bob.deposit(1, L[24]));
  assert.deepEqual([b.entry.tokenStatus, b.entry.receivedCard, b.entry.receivedSource], ['redeemed', L[0], 'player']);
  assert.deepEqual([b.progress.state.cards[L[0]], b.progress.state.cards[L[24]]], [1, 1]);
  // Anna's waiting token got Bob's card in the same pass
  const t = ok(await anna.trade());
  const e = t.entries.find((x) => x.id === a.entry.id);
  assert.deepEqual([e.tokenStatus, e.offerStatus, e.receivedCard, e.receivedSource], ['redeemed', 'taken', L[24], 'player']);
  const cards = await anna.cards();
  assert.deepEqual([cards[L[0]], cards[L[24]]], [1, 1]);
  assert.equal(t.progressRev, (await anna.progress()).rev);
  const award = t.notifications.find((n) => n.kind === 'award');
  assert.deepEqual(award.payload, {
    entryId: a.entry.id,
    collection: 'cards',
    cardId: L[0],
    rarity: 'legend',
    receivedCard: L[24],
    source: 'player',
  });
  assert.deepEqual([total(app, 'cards', L[0]), total(app, 'cards', L[24])], [2, 2]);
  noCoinsMoved(app);
});

test('general: never across rarity or collection (futsal is its own group)', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', { ...baseState({ ...own(but(L, L[24])), [L[0]]: 2, [FS[0]]: 2 }) }); // misses L[24], rares, commons, futsal
  const bob = await join(app, 'Bob', {
    ...baseState({ ...own(but(L, L[0])), [L[24]]: 1, [R[0]]: 2, [C[0]]: 2 }),
    creatures: { [CR[0]]: 2 },
  });
  const tok = ok(await anna.deposit(1, L[0])).entry.id;
  const fut = ok(await anna.deposit(1, FS[0])).entry.id;
  ok(await bob.deposit(1, R[0])); // rare, Anna misses it
  ok(await bob.deposit(1, C[0])); // common, Anna misses it
  ok(await bob.deposit(1, CR[0], { collection: 'creatures' })); // creature rare
  const t = ok(await anna.trade());
  assert.equal(t.entries.find((x) => x.id === tok).tokenStatus, 'waiting', 'legend token: no legend offered');
  assert.equal(t.entries.find((x) => x.id === fut).tokenStatus, 'waiting', 'futsal token: commons/rares do not count');
  const cards = await anna.cards();
  assert.deepEqual([cards[R[0]], cards[C[0]], (await anna.cards('creatures'))[CR[0]]], [undefined, undefined, undefined]);
});

test('general: 72 h after the deposit (exact) a missing card comes from the system; the offer stays in the pool', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', baseState({ ...own(but(L, L[0], L[24])), [L[0]]: 2 })); // misses only L[24]
  const tok = ok(await anna.deposit(1, L[0])).entry.id;
  clock = T0 + 72 * HOUR - 1;
  assert.equal((await anna.entry(tok)).tokenStatus, 'waiting');
  assert.equal((await anna.cards())[L[24]], undefined);
  const bob = await join(app, 'Bob', baseState({ ...own(but(L, L[0], L[5])), [L[5]]: 2 })); // misses only L[0]
  const l24 = total(app, 'cards', L[24]);
  clock = T0 + 72 * HOUR;
  ok(await bob.trade()); // any visitor's read runs the overdue pass
  const e = await anna.entry(tok);
  assert.deepEqual([e.tokenStatus, e.receivedCard, e.receivedSource, e.offerStatus], ['redeemed', L[24], 'system', 'available']);
  assert.equal((await anna.cards())[L[24]], 1);
  const award = (await anna.notes('award'))[0];
  assert.equal(award.payload.source, 'system');
  assert.equal(award.payload.receivedCard, L[24]);
  // Anna's offer is still in the pool: Bob's token takes it
  const b = ok(await bob.deposit(1, L[5]));
  assert.deepEqual([b.entry.tokenStatus, b.entry.receivedCard, b.entry.receivedSource], ['redeemed', L[0], 'player']);
  assert.equal(total(app, 'cards', L[0]), 2, 'conserved');
  assert.equal(total(app, 'cards', L[24]), l24 + 1, 'the only extra copy = the system fallback');
  noCoinsMoved(app);
});

test('no missing left (packs completed the rarity): token cancelled, the deposited copy comes back (offer removed / system refund)', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', baseState({ ...own(but(L, L[0], L[24])), [L[0]]: 2 })); // misses only L[24]
  const tok = ok(await anna.deposit(1, L[0])).entry.id;
  await anna.setState((s) => {
    s.cards[L[24]] = 1; // a pack
  });
  ok(await anna.trade());
  const e = await anna.entry(tok);
  assert.deepEqual([e.tokenStatus, e.offerStatus, e.receivedCard], ['cancelled', 'returned', null]);
  assert.equal((await anna.cards())[L[0]], 2, 'the same card back, never a replacement');
  assert.deepEqual((await anna.notes('refund'))[0].payload, {
    entryId: tok,
    collection: 'cards',
    cardId: L[0],
    rarity: 'legend',
    reason: 'complete',
    offer: 'removed',
  });
  assert.equal(total(app, 'cards', L[0]), 2);

  // offer already taken by another player → system refund of the same card id
  const app2 = makeApp();
  const ann = await join(app2, 'Anna', baseState({ ...own(but(L, L[0], L[24])), [L[0]]: 2 }));
  const bob = await join(app2, 'Bob', baseState({ ...own(but(L, L[0])), [L[5]]: 2 })); // misses only L[0]; Anna owns L[5]
  const t2 = ok(await ann.deposit(1, L[0])).entry.id;
  const b = ok(await bob.deposit(1, L[5]));
  assert.equal(b.entry.receivedCard, L[0]);
  assert.equal((await ann.entry(t2)).tokenStatus, 'waiting', 'L[5] is owned by Anna');
  await ann.setState((s) => {
    s.cards[L[24]] = 1;
  });
  ok(await ann.trade());
  const e2 = await ann.entry(t2);
  assert.deepEqual([e2.tokenStatus, e2.offerStatus], ['cancelled', 'taken']);
  assert.equal((await ann.cards())[L[0]], 2);
  assert.equal((await ann.notes('refund'))[0].payload.offer, 'system');
  assert.equal((await bob.cards())[L[0]], 1, 'Bob keeps his card');
  assert.equal(total(app2, 'cards', L[0]), 3, 'the only extra copy = the system refund');
  noCoinsMoved(app2);
});

test('limits: 10 open tokens (also on the next day)', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', baseState(own(C.slice(0, 11), 2)));
  for (let i = 0; i < 10; i++) assert.equal(ok(await anna.deposit(1, C[i])).entry.tokenStatus, 'waiting');
  fails(await anna.deposit(1, C[10]), 429, 'limit', { limit: 'tokens' });
  clock = T0 + DAY;
  fails(await anna.deposit(1, C[10]), 429, 'limit', { limit: 'tokens' });
  assert.equal((await anna.cards())[C[10]], 2);
  assert.equal(ok(await anna.trade()).usage.openTokens, 10);
});

test('limits: 10 deposits per UTC day even when the tokens are already served; the next UTC day is fine', async () => {
  const app = makeApp();
  const B10 = C.slice(20, 30);
  const bob = await join(app, 'Bob', baseState(own(B10, 2)));
  const anna = await join(app, 'Anna', baseState(own(C.slice(0, 11), 2)));
  for (const id of B10) ok(await bob.deposit(1, id));
  for (let i = 0; i < 10; i++) assert.equal(ok(await anna.deposit(1, C[i])).entry.tokenStatus, 'redeemed');
  assert.deepEqual(ok(await anna.trade()).usage, { openTokens: 0, depositsToday: 10, exchangers: 0, invitesToday: 0 });
  fails(await anna.deposit(1, C[10]), 429, 'limit', { limit: 'deposits', retryAfter: 12 * 3600 });
  const mine = await anna.cards();
  for (const id of B10) assert.equal(mine[id], 1, `received ${id} once`);
  clock = Date.UTC(2026, 10, 3); // next UTC midnight
  ok(await anna.deposit(1, C[10]));
  noCoinsMoved(app);
});

test('limits: 30 trade requests per minute (rejected ones count, replays do not); close and ack are never blocked', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna');
  const bob = await join(app, 'Bob');
  const first = op();
  const inv = ok(await anna.invite(bob.id, first)); // 1
  for (let i = 0; i < 29; i++) fails(await anna.deposit(1, C[0]), 409, 'no_duplicate'); // 2..30
  assert.equal(ok(await anna.invite(bob.id, first)).replayed, true, 'a replay is not blocked');
  fails(await anna.deposit(1, C[0]), 429, 'limit', { limit: 'rate', retryAfter: 60 });
  assert.equal(ok(await anna.close(inv.outcome.exchangerId)).outcome.status, 'closed');
  ok(await anna.ack([]));
  clock = T0 + 60 * 1000;
  fails(await anna.deposit(1, C[0]), 409, 'no_duplicate');
});

test('friend exchanger: invite → accept; no deposits before; see and choose the friend offer; stale/invalid choices never substituted', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', {
    ...baseState({ [R[0]]: 2, [R[1]]: 2, [L[0]]: 2 }),
    creatures: { [CR[0]]: 2 },
  });
  const bob = await join(app, 'Bob', baseState({ [R[1]]: 1, [R[2]]: 2, [R[4]]: 2 }));
  const cid = await join(app, 'Cid', baseState({ [R[0]]: 2 }));
  const inv = ok(await anna.invite(bob.id));
  const ex = inv.outcome.exchangerId;
  assert.deepEqual(inv.outcome, { kind: 'invite', exchangerId: ex, status: 'pending' });
  assert.ok(ex >= 2);
  const note = (await bob.notes('invite'))[0];
  assert.deepEqual(note.payload, { exchangerId: ex, from: anna.pu, expiresAt: T0 + 7 * DAY });
  fails(await anna.deposit(ex, R[0]), 409, 'closed');
  assert.deepEqual(ok(await bob.trade(`/${ex}`)).offers, []);
  assert.deepEqual(ok(await bob.respond(ex, true)).outcome, { kind: 'respond', exchangerId: ex, status: 'active' });
  assert.deepEqual((await bob.notes('invite')).length, 0, 'the invite notice is acked by the answer');
  assert.deepEqual((await anna.notes('invite_accepted'))[0].payload, { exchangerId: ex, by: bob.pu });
  assert.deepEqual(
    ok(await anna.trade('/players')).players.find((p) => p.id === bob.id),
    { ...bob.pu, exchanger: { id: ex, status: 'active' } },
  );
  const a1 = ok(await anna.deposit(ex, R[0])).entry.id;
  const a2 = ok(await anna.deposit(ex, R[1])).entry.id;
  const aL = ok(await anna.deposit(ex, L[0])).entry.id;
  const aC = ok(await anna.deposit(ex, CR[0], { collection: 'creatures' })).entry.id;
  const b1 = ok(await bob.deposit(ex, R[2])).entry.id;
  assert.equal((await bob.entry(b1)).tokenStatus, 'waiting', 'a friend token waits for a choice');
  const view = ok(await bob.trade(`/${ex}`));
  assert.deepEqual(view.offers, [
    { id: a1, collection: 'cards', cardId: R[0], rarity: 'rare', depositedAt: T0, owned: false },
    { id: a2, collection: 'cards', cardId: R[1], rarity: 'rare', depositedAt: T0, owned: true },
    { id: aL, collection: 'cards', cardId: L[0], rarity: 'legend', depositedAt: T0, owned: false },
    { id: aC, collection: 'creatures', cardId: CR[0], rarity: 'rare', depositedAt: T0, owned: false },
  ]);
  assert.deepEqual(
    view.entries.map((e) => e.id),
    [b1],
  );
  const before = await bob.cards();
  for (const offer of [a2 /* owned */, aL /* other rarity */, aC /* other collection */, b1 /* own offer */])
    fails(await bob.redeem(ex, b1, offer), 409, 'offer_unavailable');
  fails(await bob.redeem(1, b1, a1), 400, 'bad_request');
  fails(await cid.trade(`/${ex}`), 404, 'not_found');
  fails(await cid.deposit(ex, R[0]), 404, 'not_found');
  assert.deepEqual(await bob.cards(), before);
  const rOp = op();
  const r = ok(await bob.redeem(ex, b1, a1, { opId: rOp }));
  assert.deepEqual(r.outcome, {
    kind: 'redeem',
    exchangerId: ex,
    tokenId: b1,
    offerId: a1,
    collection: 'cards',
    cardId: R[0],
    rarity: 'rare',
    source: 'player',
    entryId: b1,
  });
  assert.equal(r.progress.state.cards[R[0]], 1);
  assert.deepEqual((await anna.notes('offer_taken'))[0].payload, {
    exchangerId: ex,
    entryId: a1,
    collection: 'cards',
    cardId: R[0],
    rarity: 'rare',
    by: bob.pu,
  });
  const again = ok(await bob.redeem(ex, b1, a1, { opId: rOp, baseRev: 0 }));
  assert.equal(again.replayed, true);
  assert.equal((await bob.cards())[R[0]], 1, 'a replay gives nothing again');
  // a second token: the taken offer is stale → offer_unavailable, the token keeps waiting
  const b2 = ok(await bob.deposit(ex, R[4])).entry.id;
  fails(await bob.redeem(ex, b2, a1), 409, 'offer_unavailable');
  assert.equal((await bob.entry(b2)).tokenStatus, 'waiting');
  fails(await bob.redeem(ex, b1, a2), 409, 'token_done');
  assert.equal(total(app, 'cards', R[0]), 4, 'Anna 1 + Bob 1 + Cid 2');
  noCoinsMoved(app);
});

test('friend exchanger: an offer returned by a rarity-complete refund is stale for the friend (offer_unavailable, no substitute)', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', baseState({ ...own(but(R, R[9])), [R[5]]: 2 })); // misses only R[9]
  const bob = await join(app, 'Bob', baseState({ [R[9]]: 2 }));
  const ex = await friends(anna, bob);
  const offer = ok(await anna.deposit(ex, R[5])).entry.id;
  const tok = ok(await bob.deposit(ex, R[9])).entry.id;
  await anna.setState((s) => {
    s.cards[R[9]] = 1; // a pack completes Anna's rares
  });
  ok(await anna.trade());
  assert.equal((await anna.cards())[R[5]], 2, 'refund: the offer went back home');
  fails(await bob.redeem(ex, tok, offer), 409, 'offer_unavailable');
  assert.equal((await bob.entry(tok)).tokenStatus, 'waiting');
  assert.equal((await bob.cards())[R[5]], undefined);
  assert.equal(total(app, 'cards', R[5]), 2);
});

test('friend invitations: decline, crossed invites, pair, 2 open exchangers, same player once per 24 h', async () => {
  const app = makeApp();
  const [anna, bob, cid, dan, eve] = [
    await join(app, 'Anna'),
    await join(app, 'Bob'),
    await join(app, 'Cid'),
    await join(app, 'Dan'),
    await join(app, 'Eve'),
  ];
  // decline
  const exE = ok(await eve.invite(bob.id)).outcome.exchangerId;
  fails(await eve.respond(exE, true), 404, 'not_found', {}); // the inviter cannot answer
  assert.deepEqual(ok(await bob.respond(exE, false)).outcome, { kind: 'respond', exchangerId: exE, status: 'declined' });
  assert.deepEqual((await eve.notes('invite_declined'))[0].payload, { exchangerId: exE, by: bob.pu });
  fails(await bob.respond(exE, true), 409, 'closed');
  // pair + crossed
  const ex1 = ok(await anna.invite(bob.id)).outcome.exchangerId;
  fails(await anna.invite(bob.id), 409, 'limit', { limit: 'pair', exchangerId: ex1 });
  assert.deepEqual(ok(await bob.invite(anna.id)).outcome, { kind: 'invite', exchangerId: ex1, status: 'active', crossed: true });
  assert.equal(app.db.prepare("SELECT count(*) AS n FROM trade_exchangers WHERE kind = 'friend' AND status = 'active'").get().n, 1);
  // 2 open per account
  const ex2 = ok(await anna.invite(cid.id)).outcome.exchangerId;
  fails(await anna.invite(dan.id), 429, 'limit', { limit: 'exchangers' });
  // same player once per 24 h (also after cancelling)
  assert.equal(ok(await anna.close(ex2)).outcome.status, 'closed');
  fails(await anna.invite(cid.id), 429, 'limit', { limit: 'invite_same', retryAfter: 24 * 3600 });
  clock = T0 + DAY - 1000;
  fails(await anna.invite(cid.id), 429, 'limit', { limit: 'invite_same', retryAfter: 1 });
  clock = T0 + DAY;
  assert.equal(ok(await anna.invite(cid.id)).outcome.status, 'pending');

  // Anna: ex1 active + Cid pending = 2 open; a received invitation cannot make it 3
  // a received invitation cannot be accepted beyond 2 open
  // ("sent or received"): the invitation itself is refused, Dan gets no pending row
  fails(await dan.invite(anna.id), 429, 'limit', { limit: 'exchangers', who: 'friend' });
  assert.equal(app.db.prepare('SELECT count(*) AS n FROM trade_exchangers WHERE inviter = ?').get(dan.id).n, 0);
  assert.equal(ok(await dan.trade()).usage.exchangers, 0);
});

test('friend invitations: 5 sent per UTC day', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna');
  const ps = [];
  for (let i = 0; i < 6; i++) ps.push(await join(app, `P${'abcdef'[i]}`));
  for (const p of ps.slice(0, 5)) {
    const ex = ok(await anna.invite(p.id)).outcome.exchangerId;
    ok(await p.respond(ex, false));
  }
  assert.equal(ok(await anna.trade()).usage.invitesToday, 5);
  fails(await anna.invite(ps[5].id), 429, 'limit', { limit: 'invites', retryAfter: 12 * 3600 });
  clock = Date.UTC(2026, 10, 3);
  ok(await anna.invite(ps[5].id));
});

test('friend invitations expire after exactly 7 days', async () => {
  const app = makeApp();
  const [anna, bob, cid] = [await join(app, 'Anna'), await join(app, 'Bob'), await join(app, 'Cid')];
  const exB = ok(await anna.invite(bob.id)).outcome.exchangerId;
  const exC = ok(await anna.invite(cid.id)).outcome.exchangerId;
  clock = T0 + 7 * DAY - 1;
  assert.equal(ok(await bob.respond(exB, true)).outcome.status, 'active');
  clock = T0 + 7 * DAY;
  fails(await cid.respond(exC, true), 409, 'closed');
  const t = ok(await anna.trade());
  assert.equal(t.exchangers.find((x) => x.id === exC).status, 'expired');
  assert.deepEqual(t.notifications.find((n) => n.kind === 'invite_expired').payload, { exchangerId: exC });
  assert.equal((await cid.notes('invite')).length, 0, "the invitee's notice is acked");
});

test('closing: 72 h, no new deposits/invitations, redeeming allowed until exactly 72 h', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', baseState({ [R[0]]: 2, [R[1]]: 2 }));
  const bob = await join(app, 'Bob', baseState({ [R[2]]: 2, [R[3]]: 2 }));
  const ex = await friends(anna, bob);
  const a1 = ok(await anna.deposit(ex, R[0])).entry.id;
  const a2 = ok(await anna.deposit(ex, R[1])).entry.id;
  const b1 = ok(await bob.deposit(ex, R[2])).entry.id;
  const b2 = ok(await bob.deposit(ex, R[3])).entry.id;
  const Tc = T0 + HOUR;
  clock = Tc;
  const c = ok(await anna.close(ex));
  assert.deepEqual(c.outcome, { kind: 'close', exchangerId: ex, status: 'closing', closingAt: Tc, closesAt: Tc + 72 * HOUR });
  assert.deepEqual((await bob.notes('closing'))[0].payload, { exchangerId: ex, by: anna.pu, closingAt: Tc, closesAt: Tc + 72 * HOUR });
  fails(await anna.close(ex), 409, 'closed');
  await bob.setState((s) => {
    s.cards[R[4]] = 2;
  });
  fails(await bob.deposit(ex, R[4]), 409, 'closed');
  fails(await bob.invite(anna.id), 409, 'limit', { limit: 'pair', exchangerId: ex });
  clock = Tc + 72 * HOUR - 1;
  assert.equal(ok(await bob.redeem(ex, b1, a1)).outcome.cardId, R[0]);
  clock = Tc + 72 * HOUR;
  fails(await bob.redeem(ex, b2, a2), 409, 'closed');
  assert.equal(ok(await anna.trade(`/${ex}`)).exchanger.status, 'closed');
  assert.equal((await bob.cards())[R[1]], undefined);
});

test('closing finalize after 72 h: every offer/token combination', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', baseState({ [R[0]]: 2, [R[1]]: 2 }));
  const bob = await join(app, 'Bob', baseState({ ...own(but(R, R[0], R[1])), [R[2]]: 2, [R[3]]: 2 })); // misses R[0], R[1]
  const ex = await friends(anna, bob);
  const a1 = ok(await anna.deposit(ex, R[0])).entry.id;
  const a2 = ok(await anna.deposit(ex, R[1])).entry.id;
  const b1 = ok(await bob.deposit(ex, R[2])).entry.id;
  const b2 = ok(await bob.deposit(ex, R[3])).entry.id;
  ok(await anna.redeem(ex, a1, b1)); // a1: token redeemed; b1: offer taken
  ok(await bob.redeem(ex, b2, a1)); // b2: token redeemed; a1: offer taken
  // a1 taken+redeemed · a2 available+waiting · b1 taken+waiting · b2 available+redeemed
  const Tc = T0 + HOUR;
  clock = Tc;
  ok(await anna.close(ex));
  clock = Tc + 72 * HOUR - 1;
  assert.equal(ok(await anna.trade(`/${ex}`)).exchanger.status, 'closing');
  assert.equal((await anna.cards())[R[1]], 1, 'nothing returned yet');
  clock = Tc + 72 * HOUR;
  const v = ok(await anna.trade(`/${ex}`));
  assert.deepEqual([v.exchanger.status, v.exchanger.closedAt], ['closed', Tc + 72 * HOUR]);
  const ea = Object.fromEntries((await anna.trade()).data.entries.map((e) => [e.id, e]));
  const eb = Object.fromEntries((await bob.trade()).data.entries.map((e) => [e.id, e]));
  assert.deepEqual([ea[a1].offerStatus, ea[a1].tokenStatus], ['taken', 'redeemed'], 'a1 done');
  assert.deepEqual([ea[a2].offerStatus, ea[a2].tokenStatus], ['returned', 'cancelled'], 'a2 back home, token cancelled');
  assert.deepEqual([eb[b2].offerStatus, eb[b2].tokenStatus], ['returned', 'redeemed'], 'b2 back home, token stays done');
  const m = eb[b1];
  assert.deepEqual(
    [m.exchangerId, m.originId, m.depositedAt, m.offerStatus],
    [1, ex, T0, 'taken'],
    'b1 token moved to the general exchanger, keeps its deposit time',
  );
  assert.deepEqual([m.tokenStatus, m.receivedSource, m.receivedCard], ['redeemed', 'system', R[1]], 'already overdue → fallback at once');
  const ca = await anna.cards();
  const cb = await bob.cards();
  assert.deepEqual([ca[R[0]], ca[R[1]], ca[R[2]], ca[R[3]]], [1, 2, 1, undefined]);
  assert.deepEqual([cb[R[0]], cb[R[1]], cb[R[2]], cb[R[3]]], [1, 1, 1, 2]);
  const item = (id, cardId) => ({ entryId: id, collection: 'cards', cardId, rarity: 'rare' });
  assert.deepEqual((await anna.notes('closed'))[0].payload, {
    exchangerId: ex,
    returned: [item(a2, R[1])],
    cancelled: [item(a2, R[1])],
    movedToGeneral: [],
  });
  assert.deepEqual((await bob.notes('closed'))[0].payload, {
    exchangerId: ex,
    returned: [item(b2, R[3])],
    cancelled: [],
    movedToGeneral: [item(b1, R[2])],
  });
  assert.deepEqual([total(app, 'cards', R[0]), total(app, 'cards', R[2]), total(app, 'cards', R[3])], [2, 2, 2], 'conserved');
  assert.equal(total(app, 'cards', R[1]), 3, 'the only extra copy = the system fallback');
  noCoinsMoved(app);
});

test('idempotency: replay (even with a stale baseRev) = the original outcome once; other payload → idempotency_mismatch', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', baseState({ [C[0]]: 2, [C[1]]: 2 }));
  const bob = await join(app, 'Bob', baseState({ [C[2]]: 2 }));
  const id = op();
  const rev = (await anna.progress()).rev;
  const first = ok(await anna.deposit(1, C[0], { opId: id }));
  const again = ok(await anna.deposit(1, C[0], { opId: id, baseRev: rev }));
  assert.equal(again.replayed, true);
  assert.deepEqual(again.outcome, first.outcome);
  assert.equal(again.progress.rev, rev + 1, 'fresh progress');
  assert.equal(again.progress.state.cards[C[0]], 1, 'applied once');
  assert.equal(count(app, 'trade_entries'), 1);
  fails(await anna.deposit(1, C[1], { opId: id }), 409, 'idempotency_mismatch');
  fails(await anna.invite(bob.id, id), 409, 'idempotency_mismatch');
  assert.equal((await anna.cards())[C[1]], 2);
  // a rejected request stores nothing: the same id works once the request is valid
  const later = op();
  fails(await anna.deposit(1, C[5], { opId: later }), 409, 'no_duplicate');
  await anna.setState((s) => {
    s.cards[C[5]] = 2;
  });
  assert.equal(ok(await anna.deposit(1, C[5], { opId: later })).replayed, undefined);
  // operation ids are per account
  assert.equal(ok(await bob.deposit(1, C[2], { opId: id })).replayed, undefined);
});

test('a failing batch guard rolls the whole batch back; one contention is retried from fresh reads', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', baseState({ [C[0]]: 2 }));
  const rev = (await anna.progress()).rev;
  const bumpGeneral = () => app.db.prepare('UPDATE trade_exchangers SET rev = rev + 1 WHERE id = 1').run();
  app.hooks.beforeBatch = (sqls) => {
    if (sqls.some((s) => s.startsWith('INSERT INTO trade_entries'))) bumpGeneral(); // another deposit wins every time
  };
  const id = op();
  const r = await anna.deposit(1, C[0], { opId: id });
  fails(r, 409, 'conflict');
  assert.deepEqual([r.data.progress.rev, r.data.progress.state.cards[C[0]]], [rev, 2]);
  assert.deepEqual([(await anna.progress()).rev, (await anna.cards())[C[0]]], [rev, 2], 'the progress UPDATE was rolled back');
  assert.deepEqual([count(app, 'trade_entries'), count(app, 'trade_ops'), count(app, 'trade_guard')], [0, 0, 0]);
  let once = true;
  app.hooks.beforeBatch = (sqls) => {
    if (once && sqls.some((s) => s.startsWith('INSERT INTO trade_entries'))) {
      once = false;
      bumpGeneral();
    }
  };
  const d = ok(await anna.deposit(1, C[0], { opId: id }));
  assert.equal(d.progress.state.cards[C[0]], 1, 'applied exactly once');
  assert.deepEqual([d.progress.rev, count(app, 'trade_entries'), count(app, 'trade_ops')], [rev + 1, 1, 1]);
});

test('concurrency: the same duplicate deposited twice at once → one wins; a double click = one deposit; one offer redeemed once', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', baseState({ [C[0]]: 2, [C[1]]: 2 }));
  const rev = (await anna.progress()).rev;
  const rs = await Promise.all([anna.deposit(1, C[0], { baseRev: rev }), anna.deposit(1, C[0], { baseRev: rev })]);
  assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await anna.cards())[C[0]], 1);
  assert.equal(count(app, 'trade_entries'), 1);
  const id = op();
  const rev2 = (await anna.progress()).rev;
  const dbl = await Promise.all([anna.deposit(1, C[1], { opId: id, baseRev: rev2 }), anna.deposit(1, C[1], { opId: id, baseRev: rev2 })]);
  assert.deepEqual(
    dbl.map((r) => r.status),
    [200, 200],
  );
  assert.equal(dbl[0].data.outcome.entryId, dbl[1].data.outcome.entryId);
  assert.equal((await anna.cards())[C[1]], 1);
  assert.equal(count(app, 'trade_entries'), 2);

  const app2 = makeApp();
  const a = await join(app2, 'Anna', baseState({ [R[0]]: 2 }));
  const b = await join(app2, 'Bob', baseState({ [R[2]]: 2, [R[3]]: 2 }));
  const ex = await friends(a, b);
  const offer = ok(await a.deposit(ex, R[0])).entry.id;
  const t1 = ok(await b.deposit(ex, R[2])).entry.id;
  const t2 = ok(await b.deposit(ex, R[3])).entry.id;
  const brev = (await b.progress()).rev;
  const both = await Promise.all([b.redeem(ex, t1, offer, { baseRev: brev }), b.redeem(ex, t2, offer, { baseRev: brev })]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await b.cards())[R[0]], 1);
  assert.equal(total(app2, 'cards', R[0]), 2);
});

test('notifications: ack only my own unacked ids; acked ones are gone', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna');
  const bob = await join(app, 'Bob');
  const ex = await friends(anna, bob);
  const [n1] = await anna.notes('invite_accepted');
  ok(await anna.close(ex));
  const [n2] = await bob.notes('closing');
  assert.deepEqual(ok(await anna.ack([n2.id])).outcome, { kind: 'ack', acked: 0 }, "Bob's notice is not Anna's");
  assert.equal((await bob.notes('closing')).length, 1);
  const a = ok(await anna.ack([n1.id]));
  assert.deepEqual(a.outcome, { kind: 'ack', acked: 1 });
  assert.equal(a.trade.notifications.filter((n) => n.id === n1.id).length, 0);
  assert.equal(ok(await anna.ack([n1.id])).outcome.acked, 0);
  assert.equal(ok(await bob.ack([n2.id, 999999])).outcome.acked, 1);
  assert.equal((await bob.notes('closing')).length, 0);
  fails(await bob.ack(['x']), 400, 'bad_request');
  fails(await bob.ack(Array.from({ length: 101 }, (_, i) => i + 1)), 400, 'bad_request');
});

test('uk and es sites share the exchangers', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', baseState({ [R[0]]: 2 }));
  const pablo = await join(app, 'Pablo', baseState({ [R[2]]: 2 }), 'es');
  const ex = ok(await pablo.invite(anna.id)).outcome.exchangerId;
  assert.deepEqual((await anna.notes('invite'))[0].payload.from, pablo.pu);
  ok(await anna.respond(ex, true));
  const offer = ok(await pablo.deposit(ex, R[2])).entry.id;
  const tok = ok(await anna.deposit(ex, R[0])).entry.id;
  assert.equal(ok(await anna.redeem(ex, tok, offer)).progress.state.cards[R[2]], 1);
  assert.equal((await pablo.notes('offer_taken'))[0].payload.by.id, anna.id);
});

// ---- Regressions (reviewer P1s) ----

test('general pool: a suitable offer behind 600 older unsuitable ones is found → served from the pool (player), before 72 h', async () => {
  const app = makeApp();
  const bob = await join(app, 'Bob');
  const cid = await join(app, 'Cid');
  const anna = await join(app, 'Anna', baseState({ ...own(but(L, L[24])), [L[0]]: 2 })); // misses only L[24]
  const offer = app.db.prepare(
    `INSERT INTO trade_entries (owner, origin_exchanger, token_exchanger, collection, card_id, rarity, deposited_at, token_status)
     VALUES (?, 1, 1, 'cards', ?, 'legend', ?, 'cancelled')`,
  );
  for (let i = 0; i < 600; i++) offer.run(bob.id, L[5], T0 - 10 * HOUR + i); // Anna owns L[5]: unsuitable
  const good = Number(offer.run(cid.id, L[24], T0 - HOUR).lastInsertRowid);
  const d = ok(await anna.deposit(1, L[0]));
  assert.deepEqual(
    [d.entry.tokenStatus, d.entry.receivedCard, d.entry.receivedSource],
    ['redeemed', L[24], 'player'],
    'served at once from the pool, not waiting for the system',
  );
  assert.equal(d.progress.state.cards[L[24]], 1);
  assert.equal(app.db.prepare('SELECT offer_status FROM trade_entries WHERE id = ?').get(good).offer_status, 'taken');
  assert.equal(
    app.db.prepare("SELECT count(*) AS n FROM trade_entries WHERE card_id = ? AND offer_status = 'available'").get(L[5]).n,
    600,
    'the unsuitable offers stay',
  );
});

const openOf = (app, uid) =>
  app.db
    .prepare(
      "SELECT count(*) AS n FROM trade_exchangers WHERE kind = 'friend' AND (user_a = ?1 OR user_b = ?1) AND status IN ('pending', 'active', 'closing')",
    )
    .get(uid).n;

/** Before the next invitation batch, a competing invitation (from → to) commits first (explicit high id: no id clash). */
const raceInvite = (app, from, to) => {
  let fired = false;
  app.hooks.beforeBatch = (sqls) => {
    if (fired || !sqls.some((s) => s.includes('INSERT INTO trade_exchangers'))) return;
    fired = true;
    const [a, b] = from < to ? [from, to] : [to, from];
    app.db
      .prepare(
        "INSERT INTO trade_exchangers (id, kind, user_a, user_b, inviter, status, rev, created_at, expires_at) VALUES (1000, 'friend', ?, ?, ?, 'pending', 0, ?, ?)",
      )
      .run(a, b, from, clock, clock + 7 * DAY);
  };
};

test('invite quotas are re-checked inside the batch: inviter with one slot left, a concurrent invitation commits first', async () => {
  const app = makeApp();
  const [anna, bob, cid, dan] = [await join(app, 'Anna'), await join(app, 'Bob'), await join(app, 'Cid'), await join(app, 'Dan')];
  ok(await anna.invite(bob.id)); // 1 of 2
  raceInvite(app, anna.id, dan.id); // Anna → Dan lands between Anna → Cid's reads and its batch
  fails(await anna.invite(cid.id), 429, 'limit', { limit: 'exchangers' });
  assert.equal(openOf(app, anna.id), 2);
  assert.equal(openOf(app, cid.id), 0, 'nothing for Cid');
  assert.equal((await cid.notes('invite')).length, 0);
});

test('invite quotas are re-checked inside the batch: invitee with one slot left, invited by two players at once', async () => {
  const app = makeApp();
  const [eve, fay, gus, hal] = [await join(app, 'Eve'), await join(app, 'Fay'), await join(app, 'Gus'), await join(app, 'Hal')];
  ok(await hal.invite(eve.id)); // Eve: 1 of 2
  raceInvite(app, gus.id, eve.id); // Gus → Eve commits first
  fails(await fay.invite(eve.id), 429, 'limit', { limit: 'exchangers', who: 'friend' });
  assert.equal(openOf(app, eve.id), 2);
  assert.equal(openOf(app, fay.id), 0);
});

test('concurrent invitations (real interleaving): one slot left → exactly one commits, open never above 2', async () => {
  const app = makeApp();
  const [anna, bob, cid, dan] = [await join(app, 'Anna'), await join(app, 'Bob'), await join(app, 'Cid'), await join(app, 'Dan')];
  ok(await anna.invite(bob.id));
  const rs = await Promise.all([anna.invite(cid.id), anna.invite(dan.id)]);
  assert.deepEqual(rs.map((r) => r.status).sort(), [200, 429]);
  assert.equal(rs.find((r) => r.status === 429).data.limit, 'exchangers');
  assert.equal(openOf(app, anna.id), 2);
  const [eve, fay, gus, hal] = [await join(app, 'Eve'), await join(app, 'Fay'), await join(app, 'Gus'), await join(app, 'Hal')];
  ok(await hal.invite(eve.id));
  const rs2 = await Promise.all([fay.invite(eve.id), gus.invite(eve.id)]);
  assert.deepEqual(rs2.map((r) => r.status).sort(), [200, 429]);
  assert.equal(openOf(app, eve.id), 2);
});

// ---- Star Wars, the third collection (.pi/plan-starwars.md «Lane C» C1): same rules, its own pool ----

const SW = (cat) => globalThis.KF_STARWARS.filter((c) => c.cat === cat).map((c) => c.id);
const SL = SW('legend');
const SR = SW('rare');
const SC = SW('common');
const swState = (starwars, extra = {}) => baseState({}, { starwars, ...extra });

test('starwars manifest on the server: 200 cards = 25 legend + 50 rare + 125 common (plan data)', () => {
  assert.deepEqual([globalThis.KF_STARWARS.length, SL.length, SR.length, SC.length], [200, 25, 50, 125]);
});

test('starwars deposit rejections: ids of other collections, unknown/inherited collection names, last copy, no_missing', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', {
    ...swState({ ...own(but(SL, SL[0], SL[24])), [SL[0]]: 2, [SR[0]]: 1, [SC[0]]: 2 }),
    cards: { [R[0]]: 2 },
    creatures: { [CR[0]]: 2 },
  });
  const rev = (await anna.progress()).rev;
  fails(await anna.deposit(1, CR[0], { collection: 'starwars' }), 400, 'bad_request'); // a creature id as a starwars card
  fails(await anna.deposit(1, R[0], { collection: 'starwars' }), 400, 'bad_request'); // a football id as a starwars card
  fails(await anna.deposit(1, SL[0]), 400, 'bad_request'); // a starwars id in the football collection
  fails(await anna.deposit(1, SL[0], { collection: 'creatures' }), 400, 'bad_request');
  for (const collection of ['Starwars', 'starwars ', 'KF_STARWARS', 'constructor', '__proto__', 'toString', 'hasOwnProperty'])
    fails(await anna.deposit(1, SL[0], { collection }), 400, 'bad_request', {});
  fails(await anna.deposit(1, SR[0], { collection: 'starwars' }), 409, 'no_duplicate', {}); // the last copy is never deposited
  fails(await anna.deposit(1, SR[1], { collection: 'starwars' }), 409, 'no_duplicate', {}); // not owned
  assert.equal((await anna.progress()).rev, rev, 'nothing changed');
  assert.equal(count(app, 'trade_entries'), 0);
  // SL[0]: misses SL[24] → one token; the second (same rarity) has nothing left to get
  const d = ok(await anna.deposit(1, SL[0], { collection: 'starwars' }));
  assert.deepEqual(d.outcome, {
    kind: 'deposit',
    exchangerId: 1,
    collection: 'starwars',
    cardId: SL[0],
    rarity: 'legend',
    entryId: d.entry.id,
  });
  assert.equal(d.progress.state.starwars[SL[0]], 1);
  assert.deepEqual([d.progress.state.cards[R[0]], d.progress.state.creatures[CR[0]]], [2, 2], 'other collections untouched');
  assert.equal(app.db.prepare('SELECT collection FROM trade_entries WHERE id = ?').get(d.entry.id).collection, 'starwars');
  noCoinsMoved(app);
});

test('starwars general: matched with a starwars card of the same rarity the owner misses; counts conserved', async () => {
  const app = makeApp();
  const mid = SL.slice(1, 24);
  const anna = await join(app, 'Anna', swState({ ...own(mid), [SL[0]]: 2 })); // misses SL[24]
  const bob = await join(app, 'Bob', swState({ ...own(mid), [SL[24]]: 2 })); // misses SL[0]
  const a = ok(await anna.deposit(1, SL[0], { collection: 'starwars' }));
  assert.equal(a.entry.tokenStatus, 'waiting');
  const b = ok(await bob.deposit(1, SL[24], { collection: 'starwars' }));
  assert.deepEqual([b.entry.tokenStatus, b.entry.receivedCard, b.entry.receivedSource], ['redeemed', SL[0], 'player']);
  assert.deepEqual([b.progress.state.starwars[SL[0]], b.progress.state.starwars[SL[24]]], [1, 1]);
  const e = await anna.entry(a.entry.id);
  assert.deepEqual([e.tokenStatus, e.offerStatus, e.receivedCard, e.receivedSource], ['redeemed', 'taken', SL[24], 'player']);
  const sw = await anna.cards('starwars');
  assert.deepEqual([sw[SL[0]], sw[SL[24]]], [1, 1]);
  assert.deepEqual((await anna.notes('award'))[0].payload, {
    entryId: a.entry.id,
    collection: 'starwars',
    cardId: SL[0],
    rarity: 'legend',
    receivedCard: SL[24],
    source: 'player',
  });
  assert.deepEqual([total(app, 'starwars', SL[0]), total(app, 'starwars', SL[24])], [2, 2]);
  assert.deepEqual([await anna.cards(), await anna.cards('creatures')], [{}, {}], 'nothing leaked into other collections');
  noCoinsMoved(app);
});

test('starwars never matches across collections (same rarity) or rarities, in either direction', async () => {
  const app = makeApp();
  // Anna: a starwars rare token; misses every football rare and creature rare too
  const anna = await join(app, 'Anna', { ...swState({ [SR[0]]: 2 }), cards: { [R[0]]: 2 }, creatures: { [CR[0]]: 2 } });
  // Bob: offers a football rare, a creature rare and a starwars common/legend Anna misses
  const bob = await join(app, 'Bob', {
    ...swState({ [SC[0]]: 2, [SL[0]]: 2, [SR[0]]: 1 }),
    cards: { [R[1]]: 2 },
    creatures: { [CR[1]]: 2 },
  });
  const tok = ok(await anna.deposit(1, SR[0], { collection: 'starwars' })).entry.id;
  const tokC = ok(await anna.deposit(1, R[0])).entry.id;
  const tokCr = ok(await anna.deposit(1, CR[0], { collection: 'creatures' })).entry.id;
  // Bob's starwars tokens need a starwars common/legend; Anna's starwars rare and her other-collection rares never fit
  const bSc = ok(await bob.deposit(1, SC[0], { collection: 'starwars' })).entry.id;
  const bSl = ok(await bob.deposit(1, SL[0], { collection: 'starwars' })).entry.id;
  const bR = ok(await bob.deposit(1, R[1])).entry.id;
  const bCr = ok(await bob.deposit(1, CR[1], { collection: 'creatures' })).entry.id;
  const ea = Object.fromEntries(ok(await anna.trade()).entries.map((e) => [e.id, e]));
  const eb = Object.fromEntries(ok(await bob.trade()).entries.map((e) => [e.id, e]));
  assert.equal(ea[tok].tokenStatus, 'waiting', 'a starwars rare token never takes a football/creature rare');
  assert.equal(eb[bSc].tokenStatus, 'waiting', 'a starwars common token never takes a starwars rare');
  assert.equal(eb[bSl].tokenStatus, 'waiting', 'a starwars legend token never takes a starwars rare');
  // the football and creature tokens are served inside their own collections only
  assert.deepEqual([ea[tokC].receivedCard, eb[bR].receivedCard], [R[1], R[0]]);
  assert.deepEqual([ea[tokCr].receivedCard, eb[bCr].receivedCard], [CR[1], CR[0]]);
  assert.deepEqual(await bob.cards('starwars'), { [SC[0]]: 1, [SL[0]]: 1, [SR[0]]: 1 }, 'Bob got no starwars card');
  assert.deepEqual(await anna.cards('starwars'), { [SR[0]]: 1 });
  noCoinsMoved(app);
});

test('starwars general: 72 h fallback from the system = a starwars card of the same rarity the owner misses', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', swState({ ...own(but(SR, SR[0], SR[49])), [SR[0]]: 2 })); // misses only SR[49]
  const tok = ok(await anna.deposit(1, SR[0], { collection: 'starwars' })).entry.id;
  clock = T0 + 72 * HOUR - 1;
  assert.equal((await anna.entry(tok)).tokenStatus, 'waiting');
  clock = T0 + 72 * HOUR;
  const e = await anna.entry(tok);
  assert.deepEqual([e.tokenStatus, e.receivedCard, e.receivedSource, e.offerStatus], ['redeemed', SR[49], 'system', 'available']);
  const sw = await anna.cards('starwars');
  assert.deepEqual([sw[SR[0]], sw[SR[49]]], [1, 1]);
  assert.deepEqual([await anna.cards(), await anna.cards('creatures')], [{}, {}]);
  assert.equal((await anna.notes('award'))[0].payload.collection, 'starwars');
  noCoinsMoved(app);
});

test('starwars: rarity completed by a pack → token cancelled, the same starwars card comes back', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', swState({ ...own(but(SL, SL[0], SL[24])), [SL[0]]: 2 })); // misses only SL[24]
  const tok = ok(await anna.deposit(1, SL[0], { collection: 'starwars' })).entry.id;
  await anna.setState((s) => {
    s.starwars[SL[24]] = 1;
  });
  ok(await anna.trade());
  const e = await anna.entry(tok);
  assert.deepEqual([e.tokenStatus, e.offerStatus, e.receivedCard], ['cancelled', 'returned', null]);
  assert.equal((await anna.cards('starwars'))[SL[0]], 2);
  assert.deepEqual((await anna.notes('refund'))[0].payload, {
    entryId: tok,
    collection: 'starwars',
    cardId: SL[0],
    rarity: 'legend',
    reason: 'complete',
    offer: 'removed',
  });
});

test('starwars friend exchanger: deposit, the friend sees and redeems it; other collections are offer_unavailable; closing returns it', async () => {
  const app = makeApp();
  const anna = await join(app, 'Anna', { ...swState({ [SR[0]]: 2, [SR[1]]: 2 }), creatures: { [CR[0]]: 2 } });
  const bob = await join(app, 'Bob', { ...swState({ [SR[2]]: 2 }), creatures: { [CR[1]]: 2 } });
  const ex = await friends(anna, bob);
  const a1 = ok(await anna.deposit(ex, SR[0], { collection: 'starwars' })).entry.id;
  const a2 = ok(await anna.deposit(ex, SR[1], { collection: 'starwars' })).entry.id;
  const aC = ok(await anna.deposit(ex, CR[0], { collection: 'creatures' })).entry.id;
  const bTok = ok(await bob.deposit(ex, SR[2], { collection: 'starwars' })).entry.id;
  const bCr = ok(await bob.deposit(ex, CR[1], { collection: 'creatures' })).entry.id;
  const view = ok(await bob.trade(`/${ex}`));
  assert.deepEqual(view.offers, [
    { id: a1, collection: 'starwars', cardId: SR[0], rarity: 'rare', depositedAt: T0, owned: false },
    { id: a2, collection: 'starwars', cardId: SR[1], rarity: 'rare', depositedAt: T0, owned: false },
    { id: aC, collection: 'creatures', cardId: CR[0], rarity: 'rare', depositedAt: T0, owned: false },
  ]);
  fails(await bob.redeem(ex, bTok, aC), 409, 'offer_unavailable'); // a creature rare for a starwars token
  fails(await bob.redeem(ex, bCr, a1), 409, 'offer_unavailable'); // a starwars rare for a creature token
  const opId = op();
  const r = ok(await bob.redeem(ex, bTok, a1, { opId }));
  assert.deepEqual(r.outcome, {
    kind: 'redeem',
    exchangerId: ex,
    tokenId: bTok,
    offerId: a1,
    collection: 'starwars',
    cardId: SR[0],
    rarity: 'rare',
    source: 'player',
    entryId: bTok,
  });
  assert.equal(r.progress.state.starwars[SR[0]], 1);
  assert.equal(r.progress.state.creatures[CR[0]], undefined);
  const again = ok(await bob.redeem(ex, bTok, a1, { opId, baseRev: 0 }));
  assert.equal(again.replayed, true);
  assert.equal((await bob.cards('starwars'))[SR[0]], 1, 'a replay gives nothing again');
  // closing: Anna's untaken starwars offer goes home after exactly 72 h
  ok(await anna.close(ex));
  clock = T0 + 72 * HOUR - 1;
  assert.equal((await anna.cards('starwars'))[SR[1]], 1);
  clock = T0 + 72 * HOUR;
  ok(await anna.trade(`/${ex}`));
  const ea = await anna.entry(a2);
  assert.deepEqual([ea.offerStatus, ea.tokenStatus], ['returned', 'cancelled']);
  // a1's token (still waiting) moved to the general exchanger, already 72 h old → a starwars rare from the system
  const e1 = await anna.entry(a1);
  assert.deepEqual([e1.exchangerId, e1.tokenStatus, e1.receivedSource], [1, 'redeemed', 'system']);
  assert.ok(SR.includes(e1.receivedCard) && ![SR[0], SR[1]].includes(e1.receivedCard), e1.receivedCard);
  assert.deepEqual(await anna.cards('starwars'), { [SR[0]]: 1, [SR[1]]: 2, [e1.receivedCard]: 1 });
  assert.equal((await anna.cards('creatures'))[CR[0]], 2, 'the untaken creature offer went home as a creature');
  noCoinsMoved(app);
});
