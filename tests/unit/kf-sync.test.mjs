import test from 'node:test';
import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

// KF_SYNC_SRC = a scratch copy of kf.js (proving a test red without touching the real file).
const code = fs.readFileSync(process.env.KF_SYNC_SRC || fileURLToPath(new URL('../../shared/kf.js', import.meta.url)), 'utf8');

// Star Wars (.pi/plan-starwars.md): the manifest is loaded on the catalog only, so a game page never offers the collection,
// yet its counts must sync like the other inventories. `codeSwBeta` = a test-side copy with the collection back in 'beta'.
const swCode = fs.readFileSync(fileURLToPath(new URL('../../shared/starwars.js', import.meta.url)), 'utf8');
const SW_STATUS = /const STARWARS_STATUS = [^\n]*;/;
assert.ok(SW_STATUS.test(code), 'STARWARS_STATUS line in shared/kf.js changed: update this test');
const codeSwBeta = code.replace(SW_STATUS, "const STARWARS_STATUS = 'beta';");

const makeStorage = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    _m: m,
  };
};

const plain = (x) => JSON.parse(JSON.stringify(x));

// In-memory server implementing the BACKEND.md API, plus the write_ack contract of .pi/plan-trade.md (fix B):
// PUT may carry { writerId (string ≤ 40), writeSeq (positive int) }; the last accepted seq per writer is kept;
// a seq ≤ the stored one → 200 with the current { rev, state }, not applied; GET ?writer=<id> adds { writeAck }.
// Faults: srv.fault({ match(method, path, body), apply, outcome: 'lose' | 'hold' }) for the next matching request:
// apply = the server processes it (false = it never arrived); 'lose' = the response never comes back (fetch rejects);
// 'hold' = the response waits in srv.held until release() / lose() (never = the page died with it).
const makeServer = () => {
  const srv = {
    users: [
      { id: 1, name: 'Keeper', avatar: '⚽', pin: '1234' },
      { id: 2, name: 'Other', avatar: '🧤', pin: '0000' },
    ],
    sessions: new Map(), // token -> userId
    progress: new Map(), // userId -> { rev, state, ack: { writerId: seq } }
    results: new Map(), // id -> result
    puts: [],
    applied: 0, // PUTs whose snapshot was stored
    faults: [],
    held: [],
    calls: 0,
    down: false,
  };
  srv.fault = (f) => srv.faults.push(f);
  // A trade on the server: edits the stored state (cards/creatures) and bumps rev, like the trade endpoints do.
  srv.trade = (uid, edit) => {
    const row = srv.progress.get(uid);
    const state = plain(row.state);
    edit(state);
    srv.progress.set(uid, { ...row, rev: row.rev + 1, state });
  };
  srv.handle = async (device, method, path, body) => {
    srv.calls++;
    if (srv.down) throw new TypeError('network down');
    const i = srv.faults.findIndex((f) => f.match(method, path, body));
    const f = i < 0 ? null : srv.faults.splice(i, 1)[0];
    if (!f) return srv.core(device, method, path, body);
    const res = f.apply ? srv.core(device, method, path, body) : null;
    if (f.outcome === 'lose') throw new TypeError('response lost');
    return new Promise((resolve, reject) =>
      srv.held.push({
        method,
        path,
        release: () => resolve(res || srv.core(device, method, path, body)),
        lose: () => reject(new TypeError('response lost')),
      }),
    );
  };
  srv.core = (device, method, url, body) => {
    const q = new URL(url, 'https://kf.test');
    const path = q.pathname;
    const json = (status, data) => ({ status, json: async () => plain(data) });
    if (path === '/api/users') return json(200, { users: srv.users.map(({ pin, ...u }) => u) });
    if (path === '/api/login') {
      const u = srv.users.find((x) => x.id === body.userId);
      if (!u) return json(404, { error: 'no_user' });
      if (u.pin !== body.pin) return json(401, { error: 'bad_pin', attemptsLeft: 4 });
      device.token = randomUUID();
      srv.sessions.set(device.token, u.id);
      return json(200, { user: { id: u.id, name: u.name, avatar: u.avatar } });
    }
    if (path === '/api/logout') {
      srv.sessions.delete(device.token);
      return {
        status: 204,
        json: async () => {
          throw new Error('empty');
        },
      };
    }
    const uid = srv.sessions.get(device.token);
    if (!uid) return json(401, { error: 'auth' });
    const me = srv.users.find((x) => x.id === uid);
    if (path.startsWith('/api/me/')) {
      if (path === '/api/me/avatar') me.avatar = body.avatar;
      else if (me.pin !== body.pin) return json(401, { error: 'bad_pin', attemptsLeft: 4 });
      else if (path === '/api/me/name') me.name = body.name;
      else me.pin = body.newPin;
      return json(200, path === '/api/me/pin' ? { ok: true } : { user: { id: me.id, name: me.name, avatar: me.avatar } });
    }
    const row = srv.progress.get(uid) || { rev: 0, state: null };
    const ack = row.ack || {};
    if (method === 'GET') {
      const data = { rev: row.rev, state: row.state, updatedAt: 0, user: { id: me.id, name: me.name, avatar: me.avatar } };
      const writer = q.searchParams.get('writer');
      if (writer !== null) data.writeAck = ack[writer] || 0;
      return json(200, data);
    }
    srv.puts.push(body);
    for (const r of body.results || []) srv.results.set(r.id, { ...r, uid });
    const { writerId, writeSeq } = body;
    if (writerId !== undefined || writeSeq !== undefined) {
      if (typeof writerId !== 'string' || !writerId || writerId.length > 40 || !Number.isInteger(writeSeq) || writeSeq < 1)
        return json(400, { error: 'bad_request' });
      if (writeSeq <= (ack[writerId] || 0)) return json(200, { rev: row.rev, state: row.state });
    }
    if (body.baseRev !== row.rev) return json(409, { error: 'conflict', rev: row.rev, state: row.state });
    srv.applied++;
    srv.progress.set(uid, { rev: row.rev + 1, state: body.state, ack: writerId ? { ...ack, [writerId]: writeSeq } : ack });
    return json(200, { rev: row.rev + 1 });
  };
  return srv;
};

// Fake card manifest (shape of shared/cards.js): 176 common, 25 futsal, 50 rare, 13 legend.
const FAKE_CARDS = [];
const addCards = (cat, n, named = []) => {
  for (let i = 0; i < n; i++) {
    const id = named[i] || `${cat}-${i}`;
    FAKE_CARDS.push({ id, name: id, cat });
  }
};
addCards('common', 176, ['pedri', 'harry-kane', 'thibaut-courtois']);
addCards('futsal', 25);
addCards('rare', 50, ['kylian-mbappe', 'lamine-yamal']);
addCards('legend', 13, ['lionel-messi']);

// One "browser" loading kf.js. Fake timers: dev.tick(ms).
const settle = async (n = 20) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r));
};

const FakeDateBase = Date.now();
const loadDevice = (
  srv,
  {
    search = '',
    localStorage = makeStorage(),
    sessionStorage = makeStorage(),
    token = null,
    cards = FAKE_CARDS,
    jar = null, // shared cookie holder { token } (tabs of one browser); default: the device itself
    navigator = undefined, // { locks } for tabs; absent = no Web Locks (as in the older tests)
    src = code, // kf.js source (e.g. a copy with the Star Wars collection 'ready')
    starwars = false, // load the real shared/starwars.js manifest (the catalog page)
  } = {},
) => {
  const dev = { token, listeners: {}, docListeners: {}, timers: [], now: 0, nextId: 1, fetches: 0, localStorage, sessionStorage };
  const sandbox = {
    ...(navigator ? { navigator } : {}),
    localStorage,
    sessionStorage,
    location: { search },
    document: (dev.doc = {
      visibilityState: 'visible',
      addEventListener: (t, fn) => (dev.docListeners[t] ||= []).push(fn),
    }),
    crypto: { randomUUID },
    Date: class extends Date {
      constructor(...a) {
        super(...(a.length ? a : [FakeDateBase + dev.now]));
      }
      static now() {
        return FakeDateBase + dev.now;
      }
    },
    URLSearchParams,
    btoa,
    atob,
    console,
    fetch: async (url, opts = {}) => {
      dev.fetches++;
      dev.lastOpts = opts;
      return srv.handle(jar || dev, opts.method || 'GET', url, opts.body ? JSON.parse(opts.body) : undefined);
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
  if (cards) sandbox.KF_CARDS = cards;
  sandbox.addEventListener = (t, fn) => (dev.listeners[t] ||= []).push(fn);
  vm.createContext(sandbox);
  if (starwars) vm.runInContext(swCode, sandbox);
  vm.runInContext(src, sandbox);
  dev.KF = sandbox.KF;
  dev.fire = (t, e = {}) => (dev.listeners[t] || []).forEach((fn) => fn(e));
  dev.tick = async (ms) => {
    dev.now += ms;
    for (;;) {
      const due = dev.timers.filter((t) => t.at <= dev.now).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      dev.timers = dev.timers.filter((t) => t !== due);
      due.fn();
      await settle();
    }
    await settle();
  };
  return dev;
};

const slot = (dev, id = 1) => JSON.parse(dev.localStorage.getItem(`kf-sync-u${id}`));

// Minimal Web Locks (navigator.locks) shared by the tabs of one browser: exclusive, FIFO per name, `ifAvailable`;
// a closed tab releases its locks and drops its queued requests (as a browser does).
const makeLockManager = () => {
  let held = new Map(); // name -> entry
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
        .then(() => e.cb({ name: e.name, mode: e.mode }))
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
    client: (clientId) => ({
      request(name, a, b) {
        const cb = typeof a === 'function' ? a : b;
        const opts = typeof a === 'function' ? {} : a || {};
        if (opts.ifAvailable && (held.has(name) || queue.some((e) => e.name === name))) return Promise.resolve().then(() => cb(null));
        return new Promise((resolve, reject) => {
          queue.push({ clientId, name, mode: opts.mode || 'exclusive', cb, resolve, reject });
          pump();
        });
      },
      query: async () => ({
        held: [...held.values()].map(({ name, mode, clientId: c }) => ({ name, mode, clientId: String(c) })),
        pending: queue.map(({ name, mode, clientId: c }) => ({ name, mode, clientId: String(c) })),
      }),
    }),
    close(clientId) {
      held = new Map([...held].filter(([, e]) => e.clientId !== clientId));
      queue = queue.filter((e) => e.clientId !== clientId);
      pump();
    },
  };
};

// Tabs of one browser: one localStorage (writes fire 'storage' in the OTHER tabs, as browsers do), one cookie jar,
// one Web Locks manager. browser.close(tab) = the page is gone (its pending requests never complete).
const makeBrowser = (srv) => {
  const map = new Map();
  const tabs = new Set();
  const jar = { token: null };
  const locks = makeLockManager();
  const writes = []; // { key, value } in order, every tab
  let nextTab = 1;
  const notify = (from, key, oldValue, newValue) => {
    if (oldValue === newValue) return;
    for (const t of tabs) if (t !== from) setImmediate(() => tabs.has(t) && t.fire('storage', { key, oldValue, newValue }));
  };
  const facade = (ref) => ({
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      const old = map.has(k) ? map.get(k) : null;
      map.set(k, String(v));
      writes.push({ key: k, value: String(v) });
      notify(ref.dev, k, old, String(v));
    },
    removeItem: (k) => {
      const old = map.has(k) ? map.get(k) : null;
      map.delete(k);
      writes.push({ key: k, value: null });
      notify(ref.dev, k, old, null);
    },
    _m: map,
  });
  return {
    jar,
    writes,
    open() {
      const id = nextTab++;
      const ref = {};
      const dev = loadDevice(srv, { localStorage: facade(ref), jar, navigator: { locks: locks.client(id) } });
      dev.tabId = id;
      ref.dev = dev;
      tabs.add(dev);
      return dev;
    },
    close(dev) {
      tabs.delete(dev);
      dev.timers = [];
      locks.close(dev.tabId);
    },
  };
};

// Advance several tabs/devices together in small steps (each has its own fake clock).
const tickAll = async (devs, ms, step = 250) => {
  for (let t = 0; t < ms; t += step) for (const d of devs) await d.tick(step);
  await settle(60);
};
const isPut = (method) => method === 'PUT';
const isPull = (method, path) => method === 'GET' && path.startsWith('/api/progress');
const coinsOn = (srv, uid = 1) => srv.progress.get(uid).state.coins;

test('guest flow unchanged, no network', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  const { KF } = d;
  assert.equal(KF.auth.status, 'guest');
  assert.equal(KF.auth.user, null);
  KF.roundStart('x');
  KF.answer('x', true);
  KF.answer('x', true);
  assert.equal(KF.get().coins, 0, 'round coins wait in the purse');
  assert.equal(KF.finishGame('x', { score: 5, max: 5 }).perfect, true);
  assert.equal(KF.get().coins, 7);
  assert.ok(d.localStorage.getItem('kf-progress-v1'));
  assert.equal(JSON.parse(d.localStorage.getItem('kf-progress-v1')).coins, 7);
  KF.addCoins(10);
  assert.equal(KF.openPack().length, 3);
  assert.equal(KF.importCode(KF.exportCode()), true);
  await d.tick(5000);
  assert.equal(d.fetches, 0);
  assert.equal(KF.auth.hasGuestProgress(), true);
  KF.reset();
  assert.equal(KF.get().coins, 0);
  assert.equal(KF.auth.hasGuestProgress(), false);
});

test('login: bad pin, then pull + debounced push', async () => {
  const srv = makeServer();
  srv.sessions.set('seed', 1);
  srv.progress.set(1, {
    rev: 3,
    state: { v: 1, coins: 40, cards: { 'lionel-messi': 1 }, achievements: { legend: 1 }, games: {}, gameData: {}, stats: { correct: 5 } },
  });
  const d = loadDevice(srv);
  const { KF } = d;
  const events = [];
  KF.on('auth', (e) => events.push(e.status));
  const bad = await KF.auth.login(1, '9999');
  assert.equal(bad.ok, false);
  assert.equal(bad.error, 'bad_pin');
  assert.equal(bad.attemptsLeft, 4);
  assert.equal(KF.auth.user, null);
  const ok = await KF.auth.login(1, '1234');
  assert.equal(ok.ok, true);
  assert.equal(ok.user.name, 'Keeper');
  assert.equal(ok.hasGuestProgress, false);
  assert.equal(KF.auth.status, 'synced');
  assert.equal(KF.get().coins, 40);
  assert.equal(slot(d).baseRev, 3);
  assert.equal(d.localStorage.getItem('kf-progress-v1'), null);
  const puts = srv.puts.length;
  KF.roundStart('x');
  KF.answer('x', true);
  assert.equal(KF.get().coins, 40, 'purse, not wallet');
  assert.equal(KF.auth.status, 'pending');
  KF.answer('x', true);
  KF.finishGame('x', { score: 2, max: 5 });
  assert.equal(KF.get().coins, 42);
  await d.tick(1000);
  assert.equal(srv.puts.length, puts, 'debounced: nothing sent yet');
  await d.tick(600);
  assert.equal(srv.puts.length, puts + 1, 'one push for two answers');
  assert.equal(srv.progress.get(1).state.coins, 42);
  assert.equal(srv.progress.get(1).rev, 4);
  assert.equal(KF.auth.status, 'synced');
  assert.ok(events.includes('pending') && events.includes('synced'));
  // second page load restores the session
  const d2 = loadDevice(srv, { localStorage: d.localStorage, token: d.token });
  assert.equal(d2.KF.auth.user.id, 1);
  assert.equal(d2.KF.get().coins, 42);
  await settle();
  assert.equal(d2.KF.auth.status, 'synced');
});

test('guest login + adoptGuest adds guest coins', async () => {
  const srv = makeServer();
  srv.progress.set(1, { rev: 1, state: { v: 1, coins: 5, cards: {}, achievements: {}, games: {}, gameData: {}, stats: {} } });
  const d = loadDevice(srv);
  const { KF } = d;
  KF.addCoins(3);
  assert.equal(KF.auth.hasGuestProgress(), true);
  const r = await KF.auth.login(1, '1234');
  assert.equal(r.hasGuestProgress, true);
  assert.equal(KF.get().coins, 5, 'guest progress not mixed in until adopted');
  assert.equal(KF.auth.adoptGuest(), true);
  assert.equal(KF.get().coins, 8);
  assert.equal(d.localStorage.getItem('kf-progress-v1'), null);
  assert.equal(KF.auth.hasGuestProgress(), false);
  await d.tick(2000);
  assert.equal(srv.progress.get(1).state.coins, 8);
});

test('two devices earn concurrently and converge', async () => {
  const srv = makeServer();
  const A = loadDevice(srv);
  const B = loadDevice(srv);
  await A.KF.auth.login(1, '1234');
  await B.KF.auth.login(1, '1234');
  // A: 3 correct in a row + messi + kane
  A.KF.roundStart('g');
  for (let i = 0; i < 3; i++) A.KF.answer('g', true);
  A.KF.giveCard('lionel-messi');
  A.KF.giveCard('harry-kane');
  A.KF.finishGame('g', { score: 3, max: 5 });
  await A.tick(2000);
  assert.equal(srv.progress.get(1).state.coins, 3);
  // B (still on rev 0): 2 correct + pedri + kane
  B.KF.roundStart('g');
  B.KF.answer('g', true);
  B.KF.answer('g', true);
  B.KF.giveCard('pedri');
  B.KF.giveCard('harry-kane');
  B.KF.finishGame('g', { score: 2, max: 5 });
  await B.tick(2000); // 409 -> merge -> push
  const s = srv.progress.get(1).state;
  assert.equal(srv.progress.get(1).rev, 2);
  assert.equal(s.coins, 5);
  assert.deepEqual(Object.keys(s.cards).sort(), ['harry-kane', 'lionel-messi', 'pedri']);
  assert.equal(s.cards['harry-kane'], 2);
  assert.equal(s.stats.bestStreak, 3);
  assert.equal(s.stats.correct, 5);
  assert.equal(s.stats.games, 2);
  assert.equal(s.games.g.plays, 2);
  assert.equal(s.games.g.best, 3);
  assert.equal(B.KF.get().coins, 5);
  assert.equal(B.KF.auth.status, 'synced');
  assert.equal(srv.results.size, 2);
  // A catches up on focus
  await A.tick(5000);
  A.fire('focus');
  await settle();
  assert.equal(A.KF.get().coins, 5);
  assert.deepEqual(Object.keys(A.KF.get().cards).sort(), ['harry-kane', 'lionel-messi', 'pedri']);
  assert.equal(A.KF.auth.status, 'synced');
  // no double counting after more rounds of syncing
  A.fire('focus');
  B.fire('focus');
  await A.tick(5000);
  await B.tick(5000);
  assert.equal(srv.progress.get(1).state.coins, 5);
  assert.equal(A.KF.get().coins, 5);
  assert.equal(B.KF.get().coins, 5);
});

test('401 -> expired, local kept; re-login resumes push', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  srv.sessions.clear();
  d.KF.roundStart('x');
  d.KF.answer('x', true);
  d.KF.finishGame('x', { score: 1, max: 5 });
  await d.tick(2000);
  assert.equal(d.KF.auth.status, 'expired');
  assert.equal(d.KF.get().coins, 1);
  assert.equal(slot(d).state.coins, 1);
  assert.equal(slot(d).dirty, true);
  const calls = srv.calls;
  d.KF.roundStart('x');
  d.KF.answer('x', true);
  d.KF.finishGame('x', { score: 1, max: 5 });
  await d.tick(60000);
  assert.equal(srv.calls, calls, 'no requests while expired');
  assert.equal(d.KF.get().coins, 2);
  const r = await d.KF.auth.login(1, '1234');
  assert.equal(r.ok, true);
  await d.tick(2000);
  assert.equal(d.KF.auth.status, 'synced');
  assert.equal(srv.progress.get(1).state.coins, 2);
});

test('account changes: setAvatar / rename / changePin', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  const events = [];
  const stored = () => JSON.parse(d.localStorage.getItem('kf-user'));
  assert.deepEqual(plain(await d.KF.auth.setAvatar('⚽')), { ok: false, error: 'auth' }, 'guest');
  await d.KF.auth.login(1, '1234');
  d.KF.on('auth', (e) => events.push(e));

  const a = await d.KF.auth.setAvatar('k:stripes:red:white:10');
  assert.equal(a.ok, true);
  assert.equal(a.user.avatar, 'k:stripes:red:white:10');
  assert.equal(d.KF.auth.user.avatar, 'k:stripes:red:white:10');
  assert.equal(stored().avatar, 'k:stripes:red:white:10');
  assert.equal(events.length, 1);
  assert.equal(events.at(-1).user.avatar, 'k:stripes:red:white:10');

  const bad = await d.KF.auth.rename('Marko', '0000');
  assert.deepEqual(plain(bad), { ok: false, error: 'bad_pin', attemptsLeft: 4 });
  assert.equal(d.KF.auth.status, 'synced', 'wrong PIN is not a lost session');
  assert.equal(d.KF.auth.user.name, 'Keeper');
  const n = await d.KF.auth.rename('Marko', '1234');
  assert.equal(n.ok, true);
  assert.equal(d.KF.auth.user.name, 'Marko');
  assert.equal(stored().name, 'Marko');
  assert.equal(events.length, 2);

  assert.equal((await d.KF.auth.changePin('0000', '4321')).error, 'bad_pin');
  assert.equal(d.KF.auth.status, 'synced');
  const p = await d.KF.auth.changePin('1234', '4321');
  assert.equal(p.ok, true);
  assert.equal(srv.users[0].pin, '4321');

  srv.down = true;
  const net = await d.KF.auth.setAvatar('⚽');
  assert.deepEqual(plain(net), { ok: false, error: 'network' });
  assert.equal(d.KF.auth.user.avatar, 'k:stripes:red:white:10');
  srv.down = false;

  srv.sessions.clear();
  const lost = await d.KF.auth.setAvatar('⚽');
  assert.equal(lost.ok, false);
  assert.equal(lost.error, 'auth');
  assert.equal(d.KF.auth.status, 'expired');
});

test('pull with a changed user (rename on another device) updates the stored user', async () => {
  const srv = makeServer();
  const A = loadDevice(srv);
  const B = loadDevice(srv);
  await A.KF.auth.login(1, '1234');
  await B.KF.auth.login(1, '1234');
  const events = [];
  B.KF.on('auth', (e) => events.push(e));
  await A.KF.auth.rename('Marko', '1234');
  await A.KF.auth.setAvatar('k:hoops:blue:navy:7');
  assert.equal(B.KF.auth.user.name, 'Keeper');
  await B.tick(5000);
  B.fire('focus');
  await settle();
  assert.equal(B.KF.auth.user.name, 'Marko');
  assert.equal(B.KF.auth.user.avatar, 'k:hoops:blue:navy:7');
  assert.equal(JSON.parse(B.localStorage.getItem('kf-user')).name, 'Marko');
  assert.ok(events.some((e) => e.user.name === 'Marko'));
  // unchanged user: no extra 'auth' event
  const n = events.length;
  await B.tick(5000);
  B.fire('focus');
  await settle();
  assert.equal(events.length, n);
});

test('results outbox sent once', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  d.KF.finishGame('a', { score: 4, max: 5 });
  assert.equal(slot(d).outbox.length, 1);
  await d.tick(2000);
  const p1 = srv.puts.at(-1);
  assert.equal(p1.results.length, 1);
  assert.deepEqual(Object.keys(p1.results[0]).sort(), ['at', 'id', 'max', 'score', 'slug']);
  assert.equal(slot(d).outbox.length, 0);
  d.KF.answer('a', true);
  await d.tick(2000);
  assert.equal(srv.puts.at(-1).results.length, 0);
  assert.equal(srv.results.size, 1);
});

test('offline -> status offline, backoff retry, recovers', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  srv.down = true;
  d.KF.roundStart('a');
  d.KF.answer('a', true);
  d.KF.finishGame('a', { score: 1, max: 5 });
  await d.tick(2000);
  assert.equal(d.KF.auth.status, 'offline');
  assert.equal(slot(d).outbox.length, 1);
  assert.equal(d.KF.get().coins, 1);
  const calls = srv.calls;
  await d.tick(2000); // backoff: not retried yet (5s)
  assert.equal(srv.calls, calls);
  await d.tick(4000);
  assert.ok(srv.calls > calls && srv.calls <= calls + 2, 'one retry');
  const c2 = srv.calls;
  await d.tick(4000); // second backoff is 10s
  assert.equal(srv.calls, c2);
  srv.down = false;
  d.fire('online');
  await settle();
  assert.equal(d.KF.auth.status, 'synced');
  assert.equal(srv.progress.get(1).state.coins, 1);
  assert.equal(srv.results.size, 1);
});

test('hidden -> keepalive push; logout pushes first', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  d.KF.addCoins(2);
  d.doc.visibilityState = 'hidden';
  d.docListeners.visibilitychange.forEach((fn) => fn());
  await settle();
  assert.equal(d.lastOpts.keepalive, true);
  assert.equal(srv.progress.get(1).state.coins, 2);
  d.doc.visibilityState = 'visible';
  d.KF.addCoins(1);
  const out = await d.KF.auth.logout();
  assert.equal(out.ok, true);
  assert.equal(srv.progress.get(1).state.coins, 3);
  assert.equal(d.KF.auth.user, null);
  assert.equal(d.KF.auth.status, 'guest');
  assert.equal(d.KF.get().coins, 0, 'back to guest state');
  assert.equal(d.localStorage.getItem('kf-user'), null);
  // logout fails when unsynced and server down
  await d.KF.auth.login(1, '1234');
  d.KF.addCoins(1);
  srv.down = true;
  const out2 = await d.KF.auth.logout();
  assert.equal(out2.ok, false);
  assert.equal(d.KF.auth.user.id, 1);
});

test('force logout: expired + dirty drops slot; synced logs out plainly', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  d.KF.finishGame('a', { score: 1, max: 5 });
  srv.sessions.clear();
  await d.tick(2000);
  assert.equal(d.KF.auth.status, 'expired');
  assert.deepEqual(plain(await d.KF.auth.logout()), { ok: false });
  assert.equal(d.KF.auth.user.id, 1);
  const events = [];
  d.KF.on('auth', (e) => events.push(e.status));
  assert.deepEqual(plain(await d.KF.auth.logout({ force: true })), { ok: true, lost: true });
  assert.equal(d.KF.auth.user, null);
  assert.equal(d.KF.auth.status, 'guest');
  assert.deepEqual(events, ['guest']);
  assert.equal(d.localStorage.getItem('kf-user'), null);
  assert.equal(d.localStorage.getItem('kf-sync-u1'), null);
  assert.equal(d.KF.get().coins, 0);
  // synced: force logout loses nothing
  await d.KF.auth.login(1, '1234');
  d.KF.addCoins(2);
  await d.tick(2000);
  assert.deepEqual(plain(await d.KF.auth.logout({ force: true })), { ok: true, lost: false });
  assert.equal(srv.progress.get(1).state.coins, 2);
  await d.KF.auth.login(1, '1234');
  assert.deepEqual(plain(await d.KF.auth.logout()), { ok: true, lost: false });
});

test('cross-tab storage event for logged-in key', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  const s = slot(d);
  s.state.coins = 77;
  d.localStorage.setItem('kf-sync-u1', JSON.stringify(s));
  let changed = 0;
  d.KF.on('change', () => changed++);
  d.fire('storage', { key: 'kf-sync-u1' });
  assert.equal(d.KF.get().coins, 77);
  assert.equal(changed, 1);
});

test('test mode never logs in or touches network', async () => {
  const srv = makeServer();
  const ls = makeStorage();
  ls.setItem('kf-user', JSON.stringify({ id: 1, name: 'Keeper' }));
  ls.setItem('kf-progress-v1', JSON.stringify({ v: 1, coins: 9 }));
  const d = loadDevice(srv, { search: '?parent', localStorage: ls });
  const { KF } = d;
  assert.equal(KF.TEST_MODE, true);
  assert.equal(KF.auth.user, null);
  assert.equal(KF.auth.status, 'guest');
  assert.equal(KF.get().coins, 100);
  // the test-mode auth is a sandbox (tests/unit/kf-sandbox.test.mjs): the real server is not asked
  assert.equal((await KF.auth.login(1, '1234')).ok, true, 'sandbox demo player, not the server user');
  assert.equal((await KF.auth.users()).users[0].id, 1);
  KF.roundStart('x');
  KF.answer('x', true);
  KF.finishGame('x', { score: 1, max: 1 });
  d.fire('focus');
  d.fire('online');
  d.fire('storage', { key: 'kf-user' });
  await d.tick(10000);
  assert.equal(KF.auth.hasGuestProgress(), false);
  assert.equal(d.fetches, 0);
  assert.equal(ls.getItem('kf-progress-v1'), JSON.stringify({ v: 1, coins: 9 }));
});

test('merge3 rules', () => {
  const { KF } = loadDevice(makeServer());
  const m = KF._merge3;
  const mk = (o) => ({
    v: 1,
    coins: 0,
    cards: {},
    achievements: {},
    games: {},
    gameData: {},
    ...o,
    stats: {
      correct: 0,
      wrong: 0,
      games: 0,
      perfect: 0,
      streak: 0,
      bestStreak: 0,
      packs: 0,
      dayStreak: 0,
      lastDay: '',
      ...(o.stats || {}),
    },
  });
  const base = mk({
    coins: 10,
    stats: { correct: 10, bestStreak: 4 },
    games: { g: { plays: 1, best: 3, max: 5, lastPlayed: 100 } },
    gameData: { goalkeeper: { saves: 5, name: 'a', list: [1] } },
  });
  const local = mk({
    coins: 7,
    achievements: { a: 50 },
    cards: { messi: 1 },
    stats: { correct: 12, bestStreak: 6, streak: 2, dayStreak: 3, lastDay: '2026-01-02' },
    games: { g: { plays: 2, best: 4, max: 5, lastPlayed: 200 } },
    gameData: { goalkeeper: { saves: 8, name: 'b', list: [1, 2] } },
  });
  const server = mk({
    coins: 15,
    achievements: { a: 40, b: 60 },
    cards: { pedri: 2 },
    stats: { correct: 11, bestStreak: 5, streak: 1, dayStreak: 1, lastDay: '2026-01-01' },
    games: { g: { plays: 1, best: 3, max: 5, lastPlayed: 100 }, h: { plays: 1, best: 1, max: 1, lastPlayed: 1 } },
    gameData: { goalkeeper: { saves: 5, name: 'a', list: [1, 3] } },
  });
  const r = m(base, local, server);
  assert.equal(r.coins, 12); // 15 + (7-10)
  assert.equal(r.stats.correct, 13); // 11 + 2
  assert.equal(r.stats.bestStreak, 6);
  assert.equal(r.stats.streak, 2); // later lastDay (local)
  assert.equal(r.stats.dayStreak, 3);
  assert.equal(r.stats.lastDay, '2026-01-02');
  assert.deepEqual(plain(r.cards), { messi: 1, pedri: 2 });
  assert.deepEqual(plain(r.achievements), { a: 40, b: 60 });
  assert.equal(r.games.g.plays, 2);
  assert.equal(r.games.g.best, 4);
  assert.equal(r.games.g.lastPlayed, 200);
  assert.equal(r.games.h.plays, 1);
  assert.equal(r.gameData.goalkeeper.saves, 8);
  assert.equal(r.gameData.goalkeeper.name, 'b'); // changed locally
  assert.deepEqual(plain(r.gameData.goalkeeper.list).sort(), [1, 2, 3]);
  // coins never negative
  assert.equal(m(mk({ coins: 50 }), mk({ coins: 0 }), mk({ coins: 10 })).coins, 0);
  // untouched local value -> server value wins
  assert.equal(m(base, base, server).gameData.goalkeeper.name, 'a');
});

const freshState = (o) => ({ v: 1, coins: 0, cards: {}, achievements: {}, games: {}, gameData: {}, stats: {}, ...o });

test('pack odds roughly match category weights', () => {
  const { KF } = loadDevice(makeServer());
  assert.equal(Object.keys(KF.CARD_CATS).join(), 'common,futsal,rare,legend');
  const n = Math.ceil(20000 / KF.PACK_SIZE);
  const count = { common: 0, futsal: 0, rare: 0, legend: 0 };
  for (let i = 0; i < n; i++) {
    KF.addCoins(KF.PACK_PRICE);
    for (const c of KF.openPack()) count[c.cat]++;
  }
  const total = Object.values(count).reduce((a, b) => a + b, 0);
  for (const [k, w] of Object.entries({ common: 75, futsal: 13, rare: 10, legend: 2 })) {
    const pct = (count[k] / total) * 100;
    assert.ok(Math.abs(pct - w) < 1.5, `${k}: ${pct.toFixed(2)}% vs ${w}%`);
  }
  assert.equal(KF.get().stats.packs, n);
});

test('openPack: coins, price, pack event, empty manifest', () => {
  const { KF } = loadDevice(makeServer());
  assert.equal(KF.openPack(), null);
  KF.addCoins(25);
  let pack = null;
  let cardEvents = 0;
  KF.on('pack', (p) => (pack = p));
  KF.on('card', () => cardEvents++);
  const got = KF.openPack();
  assert.equal(got.length, 3);
  assert.equal(KF.get().coins, 15);
  assert.equal(pack.length, 3);
  assert.equal(cardEvents, 0);
  assert.ok(got.every((c) => typeof c.isNew === 'boolean' && c.id && c.cat));
  assert.equal(
    Object.values(KF.get().cards).reduce((a, b) => a + b, 0),
    3,
  );
  // no manifest: kf.js still works
  const e = loadDevice(makeServer(), { cards: null }).KF;
  e.addCoins(20);
  assert.equal(e.openPack(), null);
  assert.equal(e.giveCard('x'), null);
  assert.equal(e.duplicates(), 0);
  assert.equal(e.cardImg('a', true).endsWith('images/cards/thumb/a.webp'), true);
});

test('giveCard: isNew, unknown id, card event, achievements', () => {
  const { KF } = loadDevice(makeServer());
  const events = [];
  KF.on('card', (c) => events.push(c));
  const a = KF.giveCard('thibaut-courtois');
  assert.equal(a.isNew, true);
  assert.equal(a.cat, 'common');
  assert.equal(KF.giveCard('thibaut-courtois').isNew, false);
  assert.equal(KF.giveCard('nope'), null);
  assert.equal(events.length, 2);
  assert.equal(KF.get().cards['thibaut-courtois'], 2);
  KF.giveCard('lionel-messi');
  KF.giveCard('kylian-mbappe');
  assert.ok(KF.get().achievements.legend && KF.get().achievements.rare);
  assert.ok(!KF.get().achievements['album-10']);
  for (let i = 0; i < 5; i++) KF.giveCard(`futsal-${i}`);
  assert.ok(KF.get().achievements.futsal);
  for (let i = 0; i < 7; i++) KF.giveCard(`common-${i}`);
  assert.ok(KF.get().achievements['album-10']);
});

test('sellDuplicate keeps one copy and pays by category', () => {
  const { KF } = loadDevice(makeServer());
  assert.equal(KF.sellDuplicate('pedri'), 0);
  KF.giveCard('pedri');
  assert.equal(KF.sellDuplicate('pedri'), 0, 'single copy is never sold');
  KF.giveCard('pedri');
  KF.giveCard('pedri');
  KF.giveCard('lionel-messi');
  KF.giveCard('lionel-messi');
  assert.equal(KF.duplicates(), 3);
  assert.equal(KF.sellDuplicate('pedri'), 2);
  assert.equal(KF.get().cards.pedri, 2);
  assert.equal(KF.get().coins, 2);
  assert.equal(KF.sellAllDuplicates(), 2 + 15);
  assert.equal(KF.get().coins, 19);
  assert.equal(KF.get().cards.pedri, 1);
  assert.equal(KF.get().cards['lionel-messi'], 1);
  assert.equal(KF.duplicates(), 0);
  assert.equal(KF.sellAllDuplicates(), 0);
});

test('sticker migration: once, idempotent, refunds', async () => {
  const srv = makeServer();
  const ls = makeStorage();
  ls.setItem(
    'kf-progress-v1',
    JSON.stringify(
      freshState({
        coins: 4,
        cards: undefined,
        stickers: { messi: 2, 'courtois-gold': 1, courtois: 1, mudryk: 2, dovbyk: 1, shevchenko: 1, kane: 1, bogus: 1 },
      }),
    ),
  );
  const d = loadDevice(srv, { localStorage: ls });
  const st = d.KF.get();
  assert.equal(st.stickers, undefined);
  assert.deepEqual(plain(st.cards), { 'lionel-messi': 2, 'thibaut-courtois': 2, 'harry-kane': 1 });
  assert.equal(st.coins, 4 + 2 * 5 + 3 + 10 + 3); // mudryk x2, dovbyk, shevchenko, bogus
  d.KF.addCoins(0);
  d.KF.answer('x', false); // persist
  const saved = JSON.parse(ls.getItem('kf-progress-v1'));
  assert.equal(saved.stickers, undefined);
  const d2 = loadDevice(srv, { localStorage: ls });
  assert.deepEqual(plain(d2.KF.get().cards), plain(st.cards));
  assert.equal(d2.KF.get().coins, st.coins, 'second load does not refund again');
  // no manifest: nothing converted, nothing lost
  const ls2 = makeStorage();
  ls2.setItem('kf-progress-v1', JSON.stringify(freshState({ stickers: { messi: 1 } })));
  const d3 = loadDevice(srv, { localStorage: ls2, cards: null });
  assert.equal(d3.KF.get().coins, 0);
  assert.deepEqual(plain(d3.KF.get().stickers), { messi: 1 });
  // synced user state with stickers on the server is migrated too
  srv.progress.set(1, { rev: 1, state: freshState({ coins: 1, stickers: { yamal: 1, gavi: 1 } }) });
  const d4 = loadDevice(srv);
  await d4.KF.auth.login(1, '1234');
  assert.equal(d4.KF.get().cards['lamine-yamal'], 1);
  assert.equal(d4.KF.get().coins, 1 + 3); // gavi has no card in the fake manifest
  assert.equal(d4.KF.get().stickers, undefined);
});

test('two devices selling the same duplicate keep the card', async () => {
  const srv = makeServer();
  const A = loadDevice(srv);
  const B = loadDevice(srv);
  await A.KF.auth.login(1, '1234');
  A.KF.giveCard('pedri');
  A.KF.giveCard('pedri');
  await A.tick(2000);
  await B.KF.auth.login(1, '1234');
  assert.equal(B.KF.get().cards.pedri, 2);
  assert.equal(A.KF.sellDuplicate('pedri'), 2);
  assert.equal(B.KF.sellDuplicate('pedri'), 2);
  await A.tick(2000);
  await B.tick(2000);
  assert.equal(srv.progress.get(1).state.cards.pedri, 1);
  assert.equal(srv.progress.get(1).state.coins, 4, 'both sales are paid');
  A.fire('focus');
  await A.tick(5000);
  assert.equal(A.KF.get().cards.pedri, 1);
  assert.equal(B.KF.get().cards.pedri, 1);
  // merge3 directly: card counts never drop below 1
  const m = A.KF._merge3;
  const r = m(freshState({ cards: { x: 2 } }), freshState({ cards: { x: 1 } }), freshState({ cards: { x: 1 } }));
  assert.equal(r.cards.x, 1);
});

// ---- Sync fixes A/B/C of .pi/plan-trade.md (write_ack, cross-tab lock, obsolete callbacks) ----
// Expected values = the spec's arithmetic: every earned coin / card counted exactly once, a server-side trade edit wins
// over a stale device (merge3: server + (local − base)), counts never resurrect a deposited copy.

test('lost PUT response: the retry is not counted twice and reuses writerId/writeSeq', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  srv.fault({ match: isPut, apply: true, outcome: 'lose' });
  d.KF.addCoins(2);
  await d.tick(2000);
  const lost = srv.puts.at(-1);
  assert.equal(srv.applied, 1, 'the server stored the snapshot');
  assert.equal(typeof lost.writerId, 'string');
  assert.ok(lost.writerId.length > 0 && lost.writerId.length <= 40);
  assert.ok(Number.isInteger(lost.writeSeq) && lost.writeSeq > 0);
  assert.equal(d.KF.auth.status, 'offline');
  await d.tick(10000);
  for (const p of srv.puts.slice(srv.puts.indexOf(lost) + 1))
    if (JSON.stringify(p.state) === JSON.stringify(lost.state)) assert.equal(p.writeSeq, lost.writeSeq, 'same snapshot, same seq');
  assert.equal(srv.applied, 1, 'not applied again');
  assert.equal(coinsOn(srv), 2);
  assert.equal(srv.progress.get(1).rev, 1);
  assert.equal(d.KF.get().coins, 2);
  assert.equal(d.KF.auth.status, 'synced');
  assert.equal(slot(d).dirty, false);
  // a later change is a new write and is stored once
  d.KF.addCoins(1);
  await d.tick(2000);
  assert.equal(coinsOn(srv), 3);
  assert.equal(d.KF.get().coins, 3);
});

test('lost PUT response + another device writes + a local change after the lost PUT: each counted once', async () => {
  const srv = makeServer();
  const A = loadDevice(srv);
  const B = loadDevice(srv);
  await A.KF.auth.login(1, '1234');
  await B.KF.auth.login(1, '1234');
  srv.fault({ match: isPut, apply: true, outcome: 'lose' });
  A.KF.addCoins(2);
  await A.tick(2000); // stored (rev 1), response lost
  A.KF.addCoins(1); // after the submitted snapshot
  B.KF.addCoins(5);
  await B.tick(2000); // 409 -> merge -> 2 + 5
  assert.equal(coinsOn(srv), 7);
  await A.tick(10000); // retry
  await A.tick(5000);
  assert.equal(coinsOn(srv), 8, '2 + 5 + 1');
  assert.equal(A.KF.get().coins, 8);
  assert.equal(A.KF.auth.status, 'synced');
  await B.tick(5000);
  B.fire('focus');
  await settle(60);
  assert.equal(B.KF.get().coins, 8);
});

test('lost PUT response, then a trade on the server: the retry keeps the trade and counts coins once', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  d.KF.giveCard('pedri');
  d.KF.giveCard('pedri');
  await d.tick(2000);
  assert.equal(srv.progress.get(1).state.cards.pedri, 2);
  srv.fault({ match: isPut, apply: true, outcome: 'lose' });
  d.KF.addCoins(3);
  await d.tick(2000);
  srv.trade(1, (s) => {
    s.cards.pedri = 1; // one copy deposited into an exchanger
  });
  await d.tick(10000);
  await d.tick(5000);
  assert.equal(coinsOn(srv), 3);
  assert.equal(srv.progress.get(1).state.cards.pedri, 1);
  assert.equal(d.KF.get().coins, 3);
  assert.equal(d.KF.get().cards.pedri, 1);
});

test('two tabs with one dirty snapshot: it reaches the server once', async () => {
  const srv = makeServer();
  const br = makeBrowser(srv);
  const t1 = br.open();
  await t1.KF.auth.login(1, '1234');
  const t2 = br.open();
  await tickAll([t1, t2], 5000);
  srv.fault({ match: isPut, apply: true, outcome: 'hold' });
  t1.KF.addCoins(3);
  await settle(60);
  assert.equal(t2.KF.get().coins, 3, 'the other tab sees the change');
  await t1.tick(2000); // PUT stored, response held
  assert.equal(srv.held.length, 1);
  t2.fire('online');
  await t2.tick(2000);
  srv.held[0].release();
  await tickAll([t1, t2], 10000);
  t1.fire('focus');
  t2.fire('focus');
  await tickAll([t1, t2], 5000);
  assert.equal(coinsOn(srv), 3);
  assert.equal(t1.KF.get().coins, 3);
  assert.equal(t2.KF.get().coins, 3);
  assert.equal(slot(t1).dirty, false);
});

test('a change in another tab while a PUT is in flight is not lost', async () => {
  const srv = makeServer();
  const br = makeBrowser(srv);
  const t1 = br.open();
  await t1.KF.auth.login(1, '1234');
  const t2 = br.open();
  await tickAll([t1, t2], 5000);
  srv.fault({ match: isPut, apply: true, outcome: 'hold' });
  t1.KF.addCoins(1);
  await t1.tick(2000); // held
  await settle(60);
  t2.KF.addCoins(2);
  assert.equal(t2.KF.get().coins, 3, 'gameplay is never blocked by sync');
  await settle(60);
  srv.held[0].release();
  await tickAll([t1, t2], 10000);
  t1.fire('focus');
  t2.fire('focus');
  await tickAll([t1, t2], 5000);
  assert.equal(coinsOn(srv), 3, '1 + 2');
  assert.equal(t1.KF.get().coins, 3);
  assert.equal(t2.KF.get().coins, 3);
  assert.equal(slot(t1).dirty, false);
  assert.equal(slot(t1).baseRev, srv.progress.get(1).rev);
});

test('storage update then an older PUT response: baseRev never goes back, nothing counted twice', async () => {
  const srv = makeServer();
  const br = makeBrowser(srv);
  const t1 = br.open();
  await t1.KF.auth.login(1, '1234');
  const t2 = br.open();
  await tickAll([t1, t2], 5000);
  srv.fault({ match: isPut, apply: true, outcome: 'hold' });
  t1.KF.addCoins(1);
  await t1.tick(2000); // stored as rev 1, response held
  const B = loadDevice(srv); // another device of the same player
  await B.KF.auth.login(1, '1234');
  B.KF.addCoins(10);
  await B.tick(2000);
  assert.equal(coinsOn(srv), 11);
  t2.fire('focus'); // the other tab may pull the newer server state now
  await t2.tick(2000);
  srv.held[0].release(); // the old response ({ rev: 1 }) arrives last
  await tickAll([t1, t2], 10000);
  t1.fire('focus');
  t2.fire('focus');
  await tickAll([t1, t2], 5000);
  const revs = br.writes.filter((w) => w.key === 'kf-sync-u1' && w.value).map((w) => JSON.parse(w.value).baseRev);
  for (let i = 1; i < revs.length; i++) assert.ok(revs[i] >= revs[i - 1], `baseRev went back: ${revs.join(',')}`);
  assert.equal(coinsOn(srv), 11, '1 + 10');
  assert.equal(t1.KF.get().coins, 11);
  assert.equal(t2.KF.get().coins, 11);
  assert.equal(slot(t1).baseRev, srv.progress.get(1).rev);
  assert.equal(slot(t1).dirty, false);
});

test('reload with a pending PUT that reached the server: not applied twice', async () => {
  const srv = makeServer();
  const br = makeBrowser(srv);
  const t1 = br.open();
  await t1.KF.auth.login(1, '1234');
  srv.fault({ match: isPut, apply: true, outcome: 'hold' });
  t1.KF.addCoins(2);
  await t1.tick(2000);
  assert.equal(srv.applied, 1);
  br.close(t1); // the page dies, the response never comes
  const t2 = br.open();
  await tickAll([t2], 15000);
  assert.equal(srv.applied, 1);
  assert.equal(coinsOn(srv), 2);
  assert.equal(t2.KF.get().coins, 2);
  assert.equal(t2.KF.auth.status, 'synced');
  assert.equal(slot(t2).dirty, false);
});

test('reload with a pending PUT that never reached the server: sent once after the reload', async () => {
  const srv = makeServer();
  const br = makeBrowser(srv);
  const t1 = br.open();
  await t1.KF.auth.login(1, '1234');
  srv.fault({ match: isPut, apply: false, outcome: 'hold' });
  t1.KF.addCoins(2);
  await t1.tick(2000);
  assert.equal(srv.applied, 0);
  br.close(t1);
  const t2 = br.open();
  await tickAll([t2], 15000);
  assert.equal(srv.applied, 1);
  assert.equal(coinsOn(srv), 2);
  assert.equal(t2.KF.get().coins, 2);
  assert.equal(t2.KF.auth.status, 'synced');
});

test('account switch while a pull is in flight: the late response does not touch the new account', async () => {
  const srv = makeServer();
  srv.progress.set(1, { rev: 4, state: freshState({ coins: 5 }) });
  srv.progress.set(2, { rev: 7, state: freshState({ coins: 50 }) });
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  assert.equal(d.KF.get().coins, 5);
  await d.tick(5000);
  srv.fault({ match: isPull, apply: true, outcome: 'hold' });
  d.fire('focus'); // GET for player 1, held
  await settle();
  assert.equal(srv.held.length, 1);
  assert.equal((await d.KF.auth.logout()).ok, true);
  const login = d.KF.auth.login(2, '0000');
  await settle();
  srv.held[0].release();
  await settle(60);
  assert.equal((await login).ok, true);
  await d.tick(10000);
  assert.equal(d.KF.auth.user.id, 2);
  assert.equal(d.KF.get().coins, 50);
  assert.equal(slot(d, 2).state.coins, 50);
  assert.equal(coinsOn(srv, 2), 50);
  assert.equal(coinsOn(srv, 1), 5);
});

test('account switch while a PUT is in flight: the late response writes nothing for the old account', async () => {
  const srv = makeServer();
  srv.progress.set(1, { rev: 4, state: freshState({ coins: 5 }) });
  srv.progress.set(2, { rev: 7, state: freshState({ coins: 50 }) });
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  srv.fault({ match: isPut, apply: true, outcome: 'hold' });
  d.KF.addCoins(1);
  await d.tick(2000); // stored (6), response held
  const out = d.KF.auth.logout({ force: true });
  await d.tick(3000);
  assert.equal((await out).ok, true);
  const login = d.KF.auth.login(2, '0000'); // may wait for the old request (lock); it ends below
  await settle();
  srv.held[0].release();
  await settle(60);
  assert.equal((await login).ok, true);
  await d.tick(10000);
  assert.equal(d.KF.auth.user.id, 2);
  assert.equal(d.KF.get().coins, 50);
  assert.equal(coinsOn(srv, 2), 50);
  assert.equal(coinsOn(srv, 1), 6);
  assert.equal(d.localStorage.getItem('kf-sync-u1'), null, 'a dropped account slot is not written back');
});

test('server-side trade vs a stale device: the deposited copy does not come back', async () => {
  const srv = makeServer();
  const A = loadDevice(srv);
  await A.KF.auth.login(1, '1234');
  A.KF.giveCard('pedri');
  A.KF.giveCard('pedri');
  await A.tick(2000);
  const B = loadDevice(srv);
  await B.KF.auth.login(1, '1234');
  srv.trade(1, (s) => {
    s.cards.pedri = 1; // deposit: 2 -> 1 on the server
  });
  A.KF.addCoins(1); // A is stale (base pedri 2) and pushes an unrelated change
  await A.tick(2000);
  assert.equal(srv.progress.get(1).state.cards.pedri, 1, '1 + (2 - 2)');
  assert.equal(coinsOn(srv), 1);
  assert.equal(A.KF.get().cards.pedri, 1);
  await B.tick(5000);
  B.fire('focus'); // B is clean and only pulls
  await settle(60);
  assert.equal(B.KF.get().cards.pedri, 1);
  assert.equal(B.KF.get().coins, 1);
});

test('a card received by trade + the same card from an offline pack = 2', async () => {
  const srv = makeServer();
  srv.progress.set(1, { rev: 1, state: freshState({ cards: { pedri: 1 } }) });
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  srv.down = true;
  d.KF.giveCard('lamine-yamal'); // offline pack
  await d.tick(2000);
  assert.equal(d.KF.auth.status, 'offline');
  srv.trade(1, (s) => {
    s.cards['lamine-yamal'] = 1; // received from an exchanger
  });
  srv.down = false;
  d.fire('online');
  await d.tick(5000);
  assert.equal(srv.progress.get(1).state.cards['lamine-yamal'], 2, '1 + (1 - 0)');
  assert.equal(d.KF.get().cards['lamine-yamal'], 2);
  assert.equal(srv.progress.get(1).state.cards.pedri, 1);
});

const codeOf = (s) => Buffer.from(JSON.stringify(s)).toString('base64');

test('importCode() and reset() are refused for a logged-in account (also when expired)', async () => {
  const srv = makeServer();
  srv.progress.set(1, { rev: 1, state: freshState({ coins: 5, cards: { pedri: 1 } }) });
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  assert.equal(d.KF.importCode(codeOf(freshState({ coins: 999 }))), false);
  d.KF.reset();
  assert.equal(d.KF.get().coins, 5);
  assert.equal(d.KF.get().cards.pedri, 1);
  await d.tick(5000);
  assert.equal(coinsOn(srv), 5);
  assert.equal(srv.progress.get(1).state.cards.pedri, 1);
  assert.equal(srv.applied, 0, 'nothing to push');
  // expired session: still a real account
  srv.sessions.clear();
  d.KF.addCoins(1);
  await d.tick(2000);
  assert.equal(d.KF.auth.status, 'expired');
  assert.equal(d.KF.importCode(codeOf(freshState({ coins: 999 }))), false);
  d.KF.reset();
  assert.equal(d.KF.get().coins, 6);
  assert.equal(slot(d).state.coins, 6);
});

test('importCode() and reset() still work for a guest and in ?parent (sandbox player logged in)', async () => {
  const g = loadDevice(makeServer());
  g.KF.addCoins(4);
  assert.equal(g.KF.importCode(codeOf(freshState({ coins: 30 }))), true);
  assert.equal(g.KF.get().coins, 30);
  g.KF.reset();
  assert.equal(g.KF.get().coins, 0);
  const p = loadDevice(makeServer(), { search: '?parent' });
  assert.equal((await p.KF.auth.login(1, '1234')).ok, true);
  assert.equal(p.KF.importCode(codeOf(freshState({ coins: 30 }))), true);
  assert.equal(p.KF.get().coins, 30);
  p.KF.reset();
  assert.equal(p.KF.get().coins, 100, 'sandbox starts with 100');
  assert.equal(p.fetches, 0);
});

// ---- Round purse (.pi/plan-round-purse.md): in memory only, discarded on an ownership change, kept by same-account sync ----

const roundishKeys = (x, path = '') =>
  x && typeof x === 'object'
    ? Object.entries(x).flatMap(([k, v]) => [...(/purse|round/i.test(k) ? [`${path}${k}`] : []), ...roundishKeys(v, `${path}${k}.`)])
    : [];

test('round purse: never in a PUT or the slot; a same-account pull keeps it and the credit lands on top', async () => {
  const srv = makeServer();
  srv.progress.set(1, { rev: 1, state: freshState({ coins: 10 }) });
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  d.KF.roundStart('g');
  for (let i = 0; i < 3; i++) d.KF.answer('g', true);
  await d.tick(2000);
  assert.ok(srv.puts.length > 0, 'the answers (stats) were pushed');
  for (const p of srv.puts) {
    assert.equal(p.state.coins, 10);
    assert.deepEqual(roundishKeys(p), []);
  }
  assert.equal(slot(d).state.coins, 10);
  assert.deepEqual(roundishKeys(slot(d)), []);
  srv.trade(1, (s) => {
    s.coins = 15; // another device sold a duplicate
  });
  await d.tick(5000);
  d.fire('focus');
  await settle(60);
  assert.equal(d.KF.get().coins, 15);
  assert.equal(d.KF.round().coins, 3, 'same account: purse kept');
  assert.equal(d.KF.finishGame('g', { score: 3, max: 4 }).credited, 3);
  assert.equal(d.KF.get().coins, 18);
  await d.tick(2000);
  assert.equal(coinsOn(srv), 18);
});

test('round purse: login, logout and another tab switching the account discard it', async () => {
  const srv = makeServer();
  const d = loadDevice(srv);
  d.KF.roundStart('g');
  for (let i = 0; i < 3; i++) d.KF.answer('g', true);
  await d.KF.auth.login(1, '1234');
  assert.equal(d.KF.round()?.coins ?? 0, 0, 'guest purse not carried into the account');
  assert.equal(d.KF.finishGame('g', { score: 3, max: 4 }).credited, 0);
  d.KF.roundStart('g');
  for (let i = 0; i < 3; i++) d.KF.answer('g', true);
  await d.tick(2000);
  assert.equal((await d.KF.auth.logout()).ok, true);
  assert.equal(d.KF.round()?.coins ?? 0, 0, 'account purse not carried to the guest');
  assert.equal(d.KF.finishGame('g', { score: 3, max: 4 }).credited, 0);
  assert.equal(d.KF.get().coins, 0);
  await d.KF.auth.login(1, '1234');
  d.KF.roundStart('g');
  for (let i = 0; i < 2; i++) d.KF.answer('g', true);
  d.localStorage.setItem('kf-user', JSON.stringify({ id: 2, name: 'Other', avatar: '🧤' }));
  d.fire('storage', { key: 'kf-user' });
  assert.equal(d.KF.round()?.coins ?? 0, 0, 'another tab switched the player');
  assert.equal(d.KF.finishGame('g', { score: 2, max: 4 }).credited, 0);
  assert.equal(coinsOn(srv), 0);
});

test('round purse: a held round budgets against the ledger merged from another device', async () => {
  const srv = makeServer();
  const A = loadDevice(srv);
  const B = loadDevice(srv);
  await A.KF.auth.login(1, '1234');
  await B.KF.auth.login(1, '1234');
  A.KF.roundStart('g', { budgetAtFinish: true });
  for (let i = 0; i < 3; i++) A.KF.answer('g', true);
  assert.equal(A.KF.round().coins, 3, 'preview against an empty ledger');
  B.KF.roundStart('g');
  for (let i = 0; i < 40; i++) B.KF.answer('g', true);
  B.KF.finishGame('g', { score: 40, max: 41 });
  await B.tick(2000);
  await A.tick(5000);
  A.fire('focus');
  await settle(60);
  // then-current ledger 40 (from B): paidFor(43) - paidFor(40) = 1
  assert.equal(A.KF.finishGame('g', { score: 3, max: 4 }).credited, 1);
  await A.tick(2000);
  assert.equal(coinsOn(srv), 41);
});

// ---- Star Wars: the third inventory syncs like cards/creatures, whatever the availability (.pi/plan-starwars.md A3/A4) ----

test('merge3: Star Wars counts merge like cards, an owned card is never lost, old states get {} (collection unavailable here)', () => {
  const { KF } = loadDevice(makeServer()); // a page without the manifest: the collection is off
  const m = KF._merge3;
  const st = (starwars) => freshState({ starwars });
  assert.equal(m(st({ x: 2 }), st({ x: 1 }), st({ x: 1 })).starwars.x, 1, 'two devices sold the same duplicate');
  assert.equal(m(st({ x: 2 }), st({ x: 1 }), st({ x: 2 })).starwars.x, 1, 'sold on one side');
  assert.equal(m(st({ x: 1 }), st({ x: 2 }), st({ x: 3 })).starwars.x, 4, 'copies found on both sides add up');
  assert.deepEqual(plain(m(st({}), st({ a: 1 }), st({ b: 2 })).starwars), { a: 1, b: 2 });
  for (const [b, l, s] of [
    [{ x: 1 }, { x: 1 }, {}],
    [{ x: 1 }, {}, { x: 1 }],
    [{ x: 1 }, { x: 0 }, { x: 1 }],
    [{ x: 1 }, { x: 1 }, { x: 0 }],
    [{ x: 3 }, { x: 0 }, { x: 0 }],
  ])
    assert.equal(m(st(b), st(l), st(s)).starwars.x, 1, `min one: ${JSON.stringify([b, l, s])}`);
  const old = m(freshState({ cards: { p: 1 } }), freshState({ cards: { p: 1 } }), freshState({ cards: { p: 1 } }));
  assert.deepEqual(plain(old.starwars), {});
  // the other inventories keep their own rules next to it
  const all3 = m(
    freshState({ cards: { c: 2 }, creatures: { k: 2 }, starwars: { s: 2 } }),
    freshState({ cards: { c: 1 }, creatures: { k: 1 }, starwars: { s: 2 } }),
    freshState({ cards: { c: 2 }, creatures: { k: 2 }, starwars: { s: 1 } }),
  );
  assert.deepEqual([all3.cards.c, all3.creatures.k, all3.starwars.s], [1, 1, 1]);
});

for (const [what, opts] of [
  ['no manifest', {}],
  ['beta', { src: codeSwBeta, starwars: true }],
])
  test(`a device without the collection (${what}) pulls, writes and pushes without erasing Star Wars counts`, async () => {
    const srv = makeServer();
    srv.progress.set(1, { rev: 1, state: freshState({ coins: 4, starwars: { s001: 2, s150: 1 } }) });
    const d = loadDevice(srv, opts);
    await d.KF.auth.login(1, '1234');
    assert.equal(d.KF.STARWARS.length, 0, 'unavailable on this device');
    assert.deepEqual(plain(d.KF.get().starwars), { s001: 2, s150: 1 });
    d.KF.addCoins(1);
    d.KF.giveCard('pedri');
    await d.tick(2000);
    assert.equal(srv.progress.get(1).rev, 2);
    assert.deepEqual(srv.progress.get(1).state.starwars, { s001: 2, s150: 1 });
    assert.equal(coinsOn(srv), 5);
    // a reload reads the account slot: still there
    const d2 = loadDevice(srv, { ...opts, localStorage: d.localStorage, token: d.token });
    assert.deepEqual(plain(d2.KF.get().starwars), { s001: 2, s150: 1 });
    d2.KF.addCoins(1);
    await d2.tick(5000);
    assert.deepEqual(srv.progress.get(1).state.starwars, { s001: 2, s150: 1 });
  });

test('a stale device without the collection vs a server-side Star Wars trade: 409 merge keeps the server count', async () => {
  const srv = makeServer();
  srv.progress.set(1, { rev: 1, state: freshState({ starwars: { s010: 2 } }) });
  const A = loadDevice(srv);
  await A.KF.auth.login(1, '1234');
  srv.trade(1, (s) => {
    s.starwars.s010 = 1; // deposited into an exchanger
    s.starwars.s011 = 1; // received from an exchanger
  });
  A.KF.addCoins(2); // stale: base s010 = 2
  await A.tick(2000);
  assert.deepEqual(srv.progress.get(1).state.starwars, { s010: 1, s011: 1 }, '1 + (2 − 2); the received one kept');
  assert.equal(coinsOn(srv), 2);
  assert.deepEqual(plain(A.KF.get().starwars), { s010: 1, s011: 1 });
});

test('lost PUT response, then a Star Wars trade on the server: the retry keeps the trade, coins counted once', async () => {
  const srv = makeServer();
  srv.progress.set(1, { rev: 1, state: freshState({ starwars: { s020: 2 } }) });
  const d = loadDevice(srv);
  await d.KF.auth.login(1, '1234');
  srv.fault({ match: isPut, apply: true, outcome: 'lose' });
  d.KF.addCoins(3);
  await d.tick(2000);
  assert.equal(srv.applied, 1);
  srv.trade(1, (s) => {
    s.starwars.s020 = 1;
  });
  await d.tick(10000);
  await d.tick(5000);
  assert.equal(coinsOn(srv), 3);
  assert.deepEqual(srv.progress.get(1).state.starwars, { s020: 1 });
  assert.deepEqual(plain(d.KF.get().starwars), { s020: 1 });
  assert.equal(d.KF.auth.status, 'synced');
});

test('two devices sell the same Star Wars duplicate: the card is kept, both sales paid', async () => {
  const srv = makeServer();
  const A = loadDevice(srv, { starwars: true });
  const B = loadDevice(srv, { starwars: true });
  assert.equal(A.KF.STARWARS.length, 200);
  await A.KF.auth.login(1, '1234');
  A.KF.get().starwars.s001 = 2; // a legend, sells for 15
  A.KF.addCoins(0);
  await A.tick(2000);
  assert.equal(srv.progress.get(1).state.starwars.s001, 2);
  await B.KF.auth.login(1, '1234');
  assert.equal(B.KF.get().starwars.s001, 2);
  assert.equal(A.KF.sellDuplicate('s001', 'starwars'), 15);
  assert.equal(B.KF.sellDuplicate('s001', 'starwars'), 15);
  await A.tick(2000);
  await B.tick(2000); // 409 → merge
  assert.equal(srv.progress.get(1).state.starwars.s001, 1);
  assert.equal(coinsOn(srv), 30);
  A.fire('focus');
  await A.tick(5000);
  assert.equal(A.KF.get().starwars.s001, 1);
  assert.equal(B.KF.get().starwars.s001, 1);
});

test('two devices open Star Wars packs concurrently: every card of both packs reaches the server', async () => {
  const srv = makeServer();
  srv.progress.set(1, { rev: 1, state: freshState({ coins: 40 }) });
  const A = loadDevice(srv, { starwars: true });
  const B = loadDevice(srv, { starwars: true });
  await A.KF.auth.login(1, '1234');
  await B.KF.auth.login(1, '1234');
  const got = [...A.KF.openPack('starwars'), ...B.KF.openPack('starwars')];
  const want = {};
  for (const c of got) want[c.id] = (want[c.id] || 0) + 1;
  await A.tick(2000);
  await B.tick(2000);
  assert.deepEqual(srv.progress.get(1).state.starwars, want);
  assert.equal(coinsOn(srv), 20);
  assert.equal(srv.progress.get(1).state.stats.packs, 2);
});

test('guest adoption keeps the guest Star Wars cards next to the account ones', async () => {
  const srv = makeServer();
  srv.progress.set(1, { rev: 1, state: freshState({ starwars: { s002: 1 } }) });
  const ls = makeStorage();
  ls.setItem('kf-progress-v1', JSON.stringify(freshState({ coins: 1, starwars: { s001: 2, s002: 1 } })));
  const d = loadDevice(srv, { localStorage: ls });
  const r = await d.KF.auth.login(1, '1234');
  assert.equal(r.hasGuestProgress, true);
  assert.equal(d.KF.auth.adoptGuest(), true);
  assert.deepEqual(plain(d.KF.get().starwars), { s001: 2, s002: 2 });
  await d.tick(2000);
  assert.deepEqual(srv.progress.get(1).state.starwars, { s001: 2, s002: 2 });
});
