// KF.trade (real client, shared/kf.js) against the REAL Worker (worker/index.js + worker/trade.js) on the SQLite D1 adapter:
// browser ⇄ server end to end. Contract: BACKEND.md «Card exchanger» + .pi/plan-trade.md «Client» / «Sync fixes».
// KF_TRADE_SRC = a scratch copy of kf.js (proving a test red without touching the real file).
import test from 'node:test';
import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import worker from '../../worker/index.js';

const root = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const code = fs.readFileSync(process.env.KF_TRADE_SRC || root('shared/kf.js'), 'utf8');
const cardsCode = fs.readFileSync(root('shared/cards.js'), 'utf8');
const creaturesCode = fs.readFileSync(root('shared/creatures.js'), 'utf8');
const migrationsDir = root('migrations/');
// Star Wars (.pi/plan-starwars.md): released; `codeSwBeta` = a test-side copy with it back in 'beta' (off for real accounts).
const swCode = fs.readFileSync(root('shared/starwars.js'), 'utf8');
const SW_STATUS = /const STARWARS_STATUS = [^\n]*;/;
assert.ok(SW_STATUS.test(code), 'STARWARS_STATUS line in shared/kf.js changed: update this test');
const codeSwBeta = code.replace(SW_STATUS, "const STARWARS_STATUS = 'beta';");

// ---- the server: the real Worker on SQLite (same adapter as tests/unit/worker.test.mjs) ----
const makeD1 = (db) => {
  const stmt = (sql, args = []) => ({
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

const makeServer = () => {
  const db = new DatabaseSync(':memory:');
  for (const f of fs.readdirSync(migrationsDir).sort()) if (f.endsWith('.sql')) db.exec(fs.readFileSync(migrationsDir + f, 'utf8'));
  const env = { DB: makeD1(db), SITE_LANG: 'uk' };
  // faults: { match(method, path), before?(): Promise, lose?: true } for the next matching request.
  // lose = the server processes it, the response never comes back (fetch rejects).
  const srv = { db, env, faults: [], log: [], ip: 0 };
  srv.fault = (f) => srv.faults.push(f);
  srv.fetch = async (jar, url, opts = {}) => {
    const method = opts.method || 'GET';
    const body = opts.body ? JSON.parse(opts.body) : undefined;
    srv.log.push({ method, path: url, body });
    const i = srv.faults.findIndex((f) => f.match(method, url, body));
    const f = i < 0 ? null : srv.faults.splice(i, 1)[0];
    if (f?.before) await f.before();
    const headers = new Headers(opts.headers || {});
    headers.set('CF-Connecting-IP', `10.1.0.${++srv.ip}`);
    if (jar.cookie) headers.set('Cookie', jar.cookie);
    const res = await worker.fetch(new Request(`https://kf.test${url}`, { method, headers, body: opts.body }), env);
    const sc = res.headers.get('Set-Cookie');
    if (sc) jar.cookie = /Max-Age=0/i.test(sc) ? null : sc.split(';')[0];
    if (f?.lose) throw new TypeError('response lost');
    return res;
  };
  const state = (uid) => {
    const r = db.prepare('SELECT state, rev FROM progress WHERE user_id = ?').get(uid);
    return r ? { rev: r.rev, ...JSON.parse(r.state) } : null;
  };
  srv.cards = (uid, col = 'cards') => state(uid)?.[col] || {};
  srv.rev = (uid) => state(uid)?.rev ?? 0;
  srv.entries = () => db.prepare('SELECT * FROM trade_entries ORDER BY id').all();
  return srv;
};

// ---- Web Locks shared by the tabs of one browser (exclusive, FIFO per name, ifAvailable) ----
const makeLocks = () => {
  const held = new Map();
  let queue = [];
  const pump = () => {
    for (const e of [...queue]) {
      if (held.has(e.name)) continue;
      queue = queue.filter((x) => x !== e);
      held.set(e.name, e);
      const release = () => {
        if (held.get(e.name) === e) held.delete(e.name);
        pump();
      };
      Promise.resolve()
        .then(() => e.cb({ name: e.name, mode: 'exclusive' }))
        .then(
          (v) => {
            release();
            e.resolve(v);
          },
          (err) => {
            release();
            e.reject(err);
          },
        );
    }
  };
  return {
    request(name, a, b) {
      const cb = typeof a === 'function' ? a : b;
      const opts = typeof a === 'function' ? {} : a || {};
      if (opts.ifAvailable && (held.has(name) || queue.some((e) => e.name === name))) return Promise.resolve().then(() => cb(null));
      return new Promise((resolve, reject) => {
        queue.push({ name, cb, resolve, reject });
        pump();
      });
    },
    query: async () => ({ held: [], pending: [] }),
  };
};

const makeStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) };
};

const settle = async (n = 40) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r));
};

/** One page loading kf.js (+ the real card manifests); its fetch goes to the real Worker. locks: false = no Web Locks. */
const loadDevice = (
  srv,
  { localStorage = makeStorage(), jar = { cookie: null }, locks = true, onLine = true, search = '', src = code, starwars = false } = {},
) => {
  const dev = { listeners: {}, timers: [], now: 0, nextId: 1, localStorage, jar, requests: [], inflight: 0 };
  const base = Date.now();
  const navigator = { onLine };
  if (locks) navigator.locks = makeLocks();
  dev.navigator = navigator;
  const sandbox = {
    navigator,
    localStorage,
    sessionStorage: makeStorage(),
    location: { search },
    document: { visibilityState: 'visible', addEventListener() {} },
    crypto: { randomUUID },
    Date: class extends Date {
      constructor(...a) {
        super(...(a.length ? a : [base + dev.now]));
      }
      static now() {
        return base + dev.now;
      }
    },
    URLSearchParams,
    btoa,
    atob,
    console,
    fetch: async (url, opts = {}) => {
      dev.requests.push(`${opts.method || 'GET'} ${url}`);
      dev.inflight++;
      try {
        return await srv.fetch(jar, url, opts);
      } finally {
        dev.inflight--;
      }
    },
    setTimeout: (fn, ms) => {
      const id = dev.nextId++;
      dev.timers.push({ id, fn, at: dev.now + ms });
      return id;
    },
    clearTimeout: (id) => {
      dev.timers = dev.timers.filter((t) => t.id !== id);
    },
  };
  sandbox.window = sandbox;
  sandbox.addEventListener = (t, fn) => (dev.listeners[t] ||= []).push(fn);
  vm.createContext(sandbox);
  vm.runInContext(cardsCode, sandbox);
  vm.runInContext(creaturesCode, sandbox);
  if (starwars) vm.runInContext(swCode, sandbox);
  vm.runInContext(src, sandbox);
  dev.KF = sandbox.KF;
  dev.fire = (t, e = {}) => (dev.listeners[t] || []).forEach((fn) => fn(e));
  // Settled = no request of this device in flight (the Worker's hashing runs on the thread pool: slow on a loaded machine).
  const idle = async () => {
    do {
      while (dev.inflight) await new Promise((r) => setImmediate(r));
      await settle();
    } while (dev.inflight);
  };
  dev.tick = async (ms) => {
    dev.now += ms;
    for (;;) {
      const due = dev.timers.filter((t) => t.at <= dev.now).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      dev.timers = dev.timers.filter((t) => t !== due);
      due.fn();
      await idle();
    }
    await idle();
  };
  dev.trades = () => dev.requests.filter((r) => r.includes('/api/trade'));
  return dev;
};

const plain = (x) => JSON.parse(JSON.stringify(x));
const KF_CARDS = (() => {
  const box = {};
  vm.runInNewContext(cardsCode, box);
  return box.KF_CARDS;
})();
const ofCat = (cat) => KF_CARDS.filter((c) => c.cat === cat).map((c) => c.id);
const [C0, C1, C2] = ofCat('common');

let names = 0;
/** A registered, eligible, synced player on `dev` (cards: { id: n } given before the first push). */
const player = async (dev, cards = {}, starwars = {}) => {
  const r = await dev.KF.auth.register(`Player ${'abcdefghijklmnopqrstuvwxyz'[names++ % 26]}`, '1234', '⚽');
  assert.equal(r.ok, true, JSON.stringify(r));
  Object.assign(dev.KF.get().starwars, starwars); // committed by the answer below
  dev.KF.answer('x', true); // eligible: stats.correct > 0
  for (const [id, n] of Object.entries(cards)) for (let i = 0; i < n; i++) dev.KF.giveCard(id);
  // a loaded machine (full suite) may need more than one round of timers + I/O
  for (let i = 0; i < 10 && dev.KF.auth.status !== 'synced'; i++) await dev.tick(2000);
  assert.equal(dev.KF.auth.status, 'synced');
  return r.user;
};
const slot = (dev, id) => JSON.parse(dev.localStorage.getItem(`kf-sync-u${id}`));

test('preflight: dirty local progress is pushed BEFORE the deposit POST', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  const me = await player(d);
  d.KF.giveCard(C0);
  d.KF.giveCard(C0); // dirty, not pushed yet (debounce)
  assert.equal(srv.cards(me.id)[C0], undefined);
  const from = srv.log.length;
  const r = await d.KF.trade.deposit(1, C0);
  assert.equal(r.ok, true, JSON.stringify(r));
  const order = srv.log.slice(from).map((x) => `${x.method} ${x.path.split('?')[0]}`);
  const put = order.indexOf('PUT /api/progress');
  const post = order.indexOf('POST /api/trade/1/deposit');
  assert.ok(put >= 0 && post > put, order.join(' → '));
  assert.equal(srv.log.slice(from)[post].body.baseRev, srv.rev(me.id) - 1, 'baseRev = the rev right after the preflight push');
  assert.equal(srv.cards(me.id)[C0], 1);
  assert.equal(d.KF.get().cards[C0], 1);
  assert.equal(r.entry.tokenStatus, 'waiting');
  await d.tick(5000);
  assert.equal(d.KF.auth.status, 'synced');
  assert.equal(srv.cards(me.id)[C0], 1, 'the synced device does not bring the deposited copy back');
});

test('lost deposit response: the stored operation is reused → replayed, the card leaves once', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  const me = await player(d, { [C0]: 2 });
  srv.fault({ match: (m, p) => m === 'POST' && p.endsWith('/deposit'), lose: true });
  const lost = await d.KF.trade.deposit(1, C0);
  assert.deepEqual(plain(lost), { ok: false, error: 'offline' });
  assert.equal(srv.entries().length, 1, 'the server did it');
  assert.equal(srv.cards(me.id)[C0], 1);
  const opId = srv.log.filter((x) => x.path.endsWith('/deposit')).at(-1).body.operationId;
  assert.equal(slot(d, me.id).tradeOp.operationId, opId, 'kept for the retry');
  const again = await d.KF.trade.deposit(1, C0);
  assert.equal(again.ok, true, JSON.stringify(again));
  assert.equal(again.replayed, true);
  const posts = srv.log.filter((x) => x.path.endsWith('/deposit'));
  assert.deepEqual(
    posts.map((x) => x.body.operationId),
    [opId, opId],
  );
  assert.equal(srv.entries().length, 1);
  assert.equal(srv.cards(me.id)[C0], 1);
  assert.equal(d.KF.get().cards[C0], 1);
  assert.equal(slot(d, me.id).tradeOp, null, 'cleared after a definite answer');
});

test('reload after a lost deposit response: the stored operation survives and is replayed', async () => {
  const srv = makeServer();
  const ls = makeStorage();
  const d = loadDevice(srv, { localStorage: ls });
  const me = await player(d, { [C0]: 2 });
  srv.fault({ match: (m, p) => m === 'POST' && p.endsWith('/deposit'), lose: true });
  assert.equal((await d.KF.trade.deposit(1, C0)).ok, false);
  const d2 = loadDevice(srv, { localStorage: ls, jar: d.jar });
  await d2.tick(3000);
  const r = await d2.KF.trade.deposit(1, C0);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.replayed, true);
  assert.equal(srv.entries().length, 1);
  assert.equal(srv.cards(me.id)[C0], 1);
  assert.equal(d2.KF.get().cards[C0], 1);
});

test('a different action first resends the stored one (same operationId), then runs', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  const me = await player(d, { [C0]: 2, [C1]: 2 });
  srv.fault({ match: (m, p) => m === 'POST' && p.endsWith('/deposit'), lose: true });
  assert.equal((await d.KF.trade.deposit(1, C0)).ok, false);
  const opId = srv.log.filter((x) => x.path.endsWith('/deposit')).at(-1).body.operationId;
  const from = srv.log.length;
  const r = await d.KF.trade.deposit(1, C1);
  assert.equal(r.ok, true, JSON.stringify(r));
  const posts = srv.log.slice(from).filter((x) => x.method === 'POST');
  assert.deepEqual(
    posts.map((x) => [x.body.operationId === opId, x.body.cardId]),
    [
      [true, C0],
      [false, C1],
    ],
  );
  assert.deepEqual(
    srv.entries().map((e) => e.card_id),
    [C0, C1],
  );
  assert.deepEqual([srv.cards(me.id)[C0], srv.cards(me.id)[C1]], [1, 1]);
  assert.deepEqual([d.KF.get().cards[C0], d.KF.get().cards[C1]], [1, 1]);
});

test('KF.trade.load() resends a stored operation before reading', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  const me = await player(d, { [C0]: 2 });
  srv.fault({ match: (m, p) => m === 'POST' && p.endsWith('/deposit'), lose: true });
  await d.KF.trade.deposit(1, C0);
  const from = srv.log.length;
  const v = await d.KF.trade.load();
  assert.equal(v.ok, true);
  const calls = srv.log.slice(from).map((x) => `${x.method} ${x.path.split('?')[0]}`);
  assert.ok(calls.indexOf('POST /api/trade/1/deposit') < calls.indexOf('GET /api/trade'), calls.join(' → '));
  assert.equal(srv.entries().length, 1);
  assert.equal(v.entries.length, 1);
  assert.equal(srv.cards(me.id)[C0], 1);
  assert.equal(slot(d, me.id).tradeOp, null);
});

test('409 conflict (another device wrote in between): progress absorbed, error conflict, nothing deposited; a retry works', async () => {
  const srv = makeServer();
  const A = loadDevice(srv);
  const me = await player(A, { [C0]: 2 });
  const B = loadDevice(srv);
  assert.equal((await B.KF.auth.login(me.id, '1234')).ok, true);
  B.KF.addCoins(5);
  srv.fault({
    match: (m, p) => m === 'POST' && p.endsWith('/deposit'),
    before: () => B.tick(2000), // B's push lands between A's preflight and A's POST
  });
  const coins = A.KF.get().coins;
  const r = await A.KF.trade.deposit(1, C0);
  assert.deepEqual(plain(r), { ok: false, error: 'conflict' });
  assert.equal(srv.entries().length, 0);
  assert.equal(srv.cards(me.id)[C0], 2);
  assert.equal(A.KF.get().coins, coins + 5, "B's coins are in A's local copy");
  assert.equal(slot(A, me.id).baseRev, srv.rev(me.id));
  const again = await A.KF.trade.deposit(1, C0);
  assert.equal(again.ok, true, JSON.stringify(again));
  assert.equal(srv.cards(me.id)[C0], 1);
  assert.equal(A.KF.get().coins, coins + 5);
});

test('401 → error auth, status expired; then no more trade requests', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  await player(d, { [C0]: 2 });
  srv.db.prepare('DELETE FROM sessions').run();
  assert.deepEqual(plain(await d.KF.trade.deposit(1, C0)), { ok: false, error: 'auth' });
  assert.equal(d.KF.auth.status, 'expired');
  const n = d.requests.length;
  assert.deepEqual(plain(await d.KF.trade.load()), { ok: false, error: 'auth' });
  assert.deepEqual(plain(await d.KF.trade.deposit(1, C0)), { ok: false, error: 'auth' });
  assert.equal(d.requests.length, n, 'no network');
  assert.equal(srv.entries().length, 0);
});

test('guest → auth, no Web Locks → unsafe, offline → offline: never a trade request', async () => {
  const srv = makeServer();
  const g = loadDevice(srv);
  for (const call of [() => g.KF.trade.load(), () => g.KF.trade.deposit(1, C0), () => g.KF.trade.invite(2)])
    assert.deepEqual(plain(await call()), { ok: false, error: 'auth' });
  assert.equal(g.requests.length, 0);

  const s = loadDevice(srv, { locks: false });
  await player(s, { [C0]: 2 });
  assert.deepEqual(plain(await s.KF.trade.load()), { ok: false, error: 'unsafe' });
  assert.deepEqual(plain(await s.KF.trade.deposit(1, C0)), { ok: false, error: 'unsafe' });
  assert.deepEqual(s.trades(), []);

  const o = loadDevice(srv);
  await player(o, { [C0]: 2 });
  o.navigator.onLine = false;
  assert.deepEqual(plain(await o.KF.trade.load()), { ok: false, error: 'offline' });
  assert.deepEqual(plain(await o.KF.trade.deposit(1, C0)), { ok: false, error: 'offline' });
  assert.deepEqual(o.trades(), []);
  assert.equal(srv.entries().length, 0);
});

test('stale device after a real deposit cannot bring the card back; a second deposit of it is refused', async () => {
  const srv = makeServer();
  const A = loadDevice(srv);
  const me = await player(A, { [C0]: 2 });
  const B = loadDevice(srv);
  assert.equal((await B.KF.auth.login(me.id, '1234')).ok, true);
  assert.equal(B.KF.get().cards[C0], 2);
  assert.equal((await A.KF.trade.deposit(1, C0)).ok, true);
  B.KF.addCoins(3); // B is stale (base: 2 copies) and pushes an unrelated change
  await B.tick(2000);
  assert.equal(srv.cards(me.id)[C0], 1, '1 + (2 − 2)');
  assert.equal(B.KF.get().cards[C0], 1);
  const r = await B.KF.trade.deposit(1, C0);
  assert.deepEqual(plain(r), { ok: false, error: 'no_duplicate' });
  assert.equal(srv.entries().length, 1);
  A.fire('focus');
  await A.tick(5000);
  assert.equal(A.KF.get().cards[C0], 1);
});

test('a card received through the general exchanger reaches the owner device; + the same card from an offline pack = 2', async () => {
  const srv = makeServer();
  const A = loadDevice(srv);
  const anna = await player(A, { [C0]: 2 });
  const Bd = loadDevice(srv);
  const bob = await player(Bd, { [C1]: 2 });
  assert.equal((await A.KF.trade.deposit(1, C0)).ok, true); // waits: nothing offered yet
  A.navigator.onLine = false;
  A.KF.giveCard(C1); // an offline pack gives Anna the same card Bob is about to send her
  const b = await Bd.KF.trade.deposit(1, C1);
  assert.equal(b.ok, true);
  assert.equal(b.entry.receivedCard, C0, 'Bob got Anna’s card');
  assert.equal(srv.cards(anna.id)[C1], 1, 'the server gave Anna Bob’s card');
  A.navigator.onLine = true;
  A.fire('online');
  await A.tick(5000);
  assert.equal(srv.cards(anna.id)[C1], 2, '1 received + 1 from the pack');
  assert.equal(A.KF.get().cards[C1], 2);
  assert.equal(Bd.KF.get().cards[C0], 1);
  assert.equal(srv.cards(bob.id)[C1], 1);
});

test('the trade event fires with the fresh view after a mutation', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  await player(d, { [C2]: 2 });
  const seen = [];
  d.KF.on('trade', (v) => seen.push(v));
  const r = await d.KF.trade.deposit(1, C2);
  assert.equal(r.ok, true);
  assert.equal(seen.length, 1);
  assert.deepEqual(
    seen[0].entries.map((e) => [e.cardId, e.tokenStatus]),
    [[C2, 'waiting']],
  );
});

// ---- Star Wars, the third collection (.pi/plan-starwars.md): client ⇄ real Worker ----

const KF_STARWARS = (() => {
  const box = {};
  vm.runInNewContext(swCode, box);
  return box.KF_STARWARS;
})();
const swOf = (cat) => KF_STARWARS.filter((c) => c.cat === cat).map((c) => c.id);
const SWL = swOf('legend');
const SWC = swOf('common');
const swReady = (srv, opts = {}) => loadDevice(srv, { starwars: true, ...opts });

test('starwars beta: a real account cannot deposit it (no request), even owning duplicates synced from the server', async () => {
  const srv = makeServer();
  const d = loadDevice(srv, { src: codeSwBeta, starwars: true }); // the catalog page, collection in 'beta'
  const me = await player(d, {}, { [SWC[0]]: 2 });
  assert.equal(d.KF.STARWARS.length, 0);
  assert.equal(srv.cards(me.id, 'starwars')[SWC[0]], 2, 'the counts themselves are synced');
  const n = d.trades().length;
  assert.deepEqual(plain(await d.KF.trade.deposit(1, SWC[0], 'starwars')), { ok: false, error: 'bad_request' });
  assert.equal(d.trades().length, n, 'no network');
  assert.equal(srv.entries().length, 0);
  assert.equal(d.KF.get().starwars[SWC[0]], 2);
});

test('starwars ready: deposit end to end — the copy leaves once, the entry is a starwars one, other collections untouched', async () => {
  const srv = makeServer();
  const d = swReady(srv);
  const me = await player(d, { [C0]: 2 }, { [SWC[0]]: 2 });
  const r = await d.KF.trade.deposit(1, SWC[0], 'starwars');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(
    srv.entries().map((e) => [e.collection, e.card_id, e.rarity]),
    [['starwars', SWC[0], 'common']],
  );
  assert.equal(srv.cards(me.id, 'starwars')[SWC[0]], 1);
  assert.equal(d.KF.get().starwars[SWC[0]], 1);
  assert.equal(srv.cards(me.id)[C0], 2);
  assert.equal(d.KF.get().cards[C0], 2);
  await d.tick(5000);
  assert.equal(srv.cards(me.id, 'starwars')[SWC[0]], 1, 'the synced device does not bring the deposited copy back');
});

test('starwars ready: a lost deposit response is replayed with the same operation; the card leaves once', async () => {
  const srv = makeServer();
  const d = swReady(srv);
  const me = await player(d, {}, { [SWL[0]]: 2 });
  srv.fault({ match: (m, p) => m === 'POST' && p.endsWith('/deposit'), lose: true });
  assert.deepEqual(plain(await d.KF.trade.deposit(1, SWL[0], 'starwars')), { ok: false, error: 'offline' });
  assert.equal(srv.entries().length, 1);
  const again = await d.KF.trade.deposit(1, SWL[0], 'starwars');
  assert.equal(again.ok, true, JSON.stringify(again));
  assert.equal(again.replayed, true);
  assert.equal(srv.entries().length, 1);
  assert.equal(srv.cards(me.id, 'starwars')[SWL[0]], 1);
  assert.equal(d.KF.get().starwars[SWL[0]], 1);
});

test('starwars ready: an id of another collection is refused by the server; nothing moves', async () => {
  const srv = makeServer();
  const d = swReady(srv);
  const me = await player(d, { [C0]: 2 }, { [SWC[1]]: 2 });
  assert.deepEqual(plain(await d.KF.trade.deposit(1, C0, 'starwars')), { ok: false, error: 'bad_request' });
  assert.deepEqual(plain(await d.KF.trade.deposit(1, SWC[1], 'cards')), { ok: false, error: 'bad_request' });
  assert.deepEqual(plain(await d.KF.trade.deposit(1, SWC[1], 'creatures')), { ok: false, error: 'bad_request' });
  assert.equal(srv.entries().length, 0);
  assert.deepEqual([srv.cards(me.id)[C0], srv.cards(me.id, 'starwars')[SWC[1]]], [2, 2]);
});

test('starwars ready: a card received through the general exchanger reaches the owner device', async () => {
  const srv = makeServer();
  const A = swReady(srv);
  const mid = SWL.slice(1, 24);
  const anna = await player(A, {}, { ...Object.fromEntries(mid.map((id) => [id, 1])), [SWL[0]]: 2 }); // misses SWL[24]
  const B = swReady(srv);
  await player(B, {}, { ...Object.fromEntries(mid.map((id) => [id, 1])), [SWL[24]]: 2 }); // misses SWL[0]
  assert.equal((await A.KF.trade.deposit(1, SWL[0], 'starwars')).ok, true);
  const b = await B.KF.trade.deposit(1, SWL[24], 'starwars');
  assert.equal(b.ok, true, JSON.stringify(b));
  assert.equal(b.entry.receivedCard, SWL[0]);
  assert.equal(B.KF.get().starwars[SWL[0]], 1);
  await A.tick(5000);
  A.fire('focus'); // a clean device pulls on focus
  await A.tick(5000);
  assert.equal(srv.cards(anna.id, 'starwars')[SWL[24]], 1);
  assert.equal(A.KF.get().starwars[SWL[24]], 1);
  assert.equal(A.KF.get().starwars[SWL[0]], 1);
});
