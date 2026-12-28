// Mistake log in kf.js (KF.mistake / KF.mistakes, state.mistakes): counting, bounds, 30-day window,
// byte budget, pruning on load and after a sync merge, real PUT size. Expected values: the Phase 2 contract
// in .pi/plan-exam-mistakes.md.
import test from 'node:test';
import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const code = fs.readFileSync(process.env.KF_SRC || fileURLToPath(new URL('../../shared/kf.js', import.meta.url)), 'utf8'); // KF_SRC = a scratch copy

const KEY = 'kf-progress-v1';
const BUDGET = 65536; // bytes of JSON.stringify(state.mistakes)
const PUT_LIMIT = 256 * 1024; // BACKEND.md: body ≤ 256 KB
const DAY_MS = 864e5;
const NOW = Date.UTC(2026, 10, 25, 12, 0, 0); // noon UTC, so ±hours never cross a day
const T = '2026-11-25';
const day = (offset) => new Date(NOW + offset * DAY_MS).toISOString().slice(0, 10);

const plain = (x) => JSON.parse(JSON.stringify(x));
const bytes = (x) => Buffer.byteLength(JSON.stringify(x), 'utf8');

const makeStorage = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  };
};

// In-memory server for the progress API (the part of BACKEND.md the sync path uses).
const makeServer = () => {
  const srv = { sessions: new Map(), progress: new Map(), puts: [], raw: [] };
  srv.handle = (device, method, path, body) => {
    const json = (status, data) => ({ status, json: async () => data });
    const user = { id: 1, name: 'Keeper', avatar: '⚽' };
    if (path === '/api/login') {
      if (body.pin !== '1234') return json(401, { error: 'bad_pin', attemptsLeft: 4 });
      device.token = randomUUID();
      srv.sessions.set(device.token, 1);
      return json(200, { user });
    }
    if (!srv.sessions.get(device.token)) return json(401, { error: 'auth' });
    const row = srv.progress.get(1) || { rev: 0, state: null };
    if (method === 'GET') return json(200, { rev: row.rev, state: row.state, updatedAt: 0, user });
    srv.puts.push(body);
    if (body.baseRev !== row.rev) return json(409, { error: 'conflict', rev: row.rev, state: row.state });
    srv.progress.set(1, { rev: row.rev + 1, state: body.state });
    return json(200, { rev: row.rev + 1 });
  };
  return srv;
};

const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

// One "browser" with kf.js; its own clock (dev.now = ms after NOW) and fake timers (dev.tick).
const loadDevice = (srv = makeServer(), { localStorage = makeStorage(), now = 0 } = {}) => {
  const dev = { token: null, listeners: {}, timers: [], now, nextId: 1, localStorage, changes: 0 };
  const sandbox = {
    localStorage,
    sessionStorage: makeStorage(),
    location: { search: '' },
    document: { visibilityState: 'visible', addEventListener() {} },
    crypto: { randomUUID },
    Date: class extends Date {
      constructor(...a) {
        super(...(a.length ? a : [NOW + dev.now]));
      }
      static now() {
        return NOW + dev.now;
      }
    },
    URLSearchParams,
    btoa,
    atob,
    console,
    fetch: async (url, opts = {}) => {
      if (opts.method === 'PUT') srv.raw.push(opts.body);
      return srv.handle(dev, opts.method || 'GET', url, opts.body ? JSON.parse(opts.body) : undefined);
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
  vm.runInContext(code, sandbox);
  dev.KF = sandbox.KF;
  dev.KF.on('change', () => dev.changes++);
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

// A guest device whose stored progress holds `mistakes` (written before kf.js loads).
const withStored = (mistakes, extra = {}) => {
  const ls = makeStorage();
  ls.setItem(KEY, JSON.stringify({ v: 1, coins: 3, mistakes, ...extra }));
  return loadDevice(makeServer(), { localStorage: ls });
};
const M = (dev) => plain(dev.KF.get().mistakes);
const stored = (dev) => JSON.parse(dev.localStorage.getItem(KEY));
const exJSON = (q, a, c) => JSON.stringify(c === undefined ? { q, a } : { q, a, code: c });
// A day entry: counters + the answer-order stamps of .pi/plan-exam-review.md §1 (seconds since UTC midnight).
const entry = (r, s, w, stamps = {}) => ({ r, s, w, ...stamps });
const NOON = 43200; // NOW is 12:00:00 UTC
const R = { lr: NOON };
const W = { lw: NOON };
const RW = { lr: NOON, lw: NOON };

// ---------- KF.mistake: counting ----------

test('fresh state has an empty mistake log; r / s / w count separately in today’s bucket', () => {
  const d = loadDevice();
  assert.deepEqual(M(d), {});
  d.KF.mistake('unit', 'st/abc', 'r');
  assert.deepEqual(M(d), { unit: { days: { [T]: { 'st/abc': entry(1, 0, 0, R) } }, ex: {} } });
  d.KF.mistake('unit', 'st/abc', 'r');
  d.KF.mistake('unit', 'st/abc', 's');
  d.KF.mistake('unit', 'st/abc', 'w');
  d.KF.mistake('unit', 'st/abc', 'w');
  d.KF.mistake('unit', 'st/abc', 'w');
  d.KF.mistake('unit', 'st/x', 's');
  assert.deepEqual(M(d).unit.days, { [T]: { 'st/abc': entry(2, 1, 3, RW), 'st/x': entry(0, 1, 0, W) } });
  assert.deepEqual(plain(d.KF.mistakes('unit').days), { [T]: { 'st/abc': entry(2, 1, 3, RW), 'st/x': entry(0, 1, 0, W) } });
});

test('a mistake is saved (localStorage + change event) and touches no coins, stats or achievements', () => {
  const d = loadDevice();
  d.KF.mistake('unit', 'k', 'w');
  assert.equal(d.changes, 1);
  assert.deepEqual(stored(d).mistakes.unit.days[T].k, entry(0, 0, 1, W));
  const st = d.KF.get();
  assert.equal(st.coins, 0);
  assert.deepEqual(plain(st.stats), {
    correct: 0,
    wrong: 0,
    games: 0,
    perfect: 0,
    streak: 0,
    bestStreak: 0,
    packs: 0,
    dayStreak: 0,
    lastDay: '',
  });
  assert.deepEqual(plain(st.achievements), {});
  assert.deepEqual(plain(st.games), {});
});

test('the day is the UTC day: just before and after midnight UTC go to different buckets', () => {
  const d = loadDevice(undefined, { now: 12 * 3600e3 - 1 }); // 2026-11-25T23:59:59.999Z
  d.KF.mistake('unit', 'k', 'w');
  d.now += 1; // 2026-11-26T00:00:00.000Z
  d.KF.mistake('unit', 'k', 'w');
  assert.deepEqual(M(d).unit.days, { [T]: { k: entry(0, 0, 1, { lw: 86399 }) }, [day(1)]: { k: entry(0, 0, 1, { lw: 0 }) } });
});

test('a missing or non-number counter counts as 0; a stored negative counter is not clamped', () => {
  const d = loadDevice();
  d.KF.mistake('unit', 'k', 'r');
  const e = d.KF.get().mistakes.unit.days[T].k;
  e.r = 'x';
  delete e.s;
  e.w = -3;
  d.KF.mistake('unit', 'k', 'r');
  d.KF.mistake('unit', 'k', 's');
  d.KF.mistake('unit', 'k', 'w');
  assert.deepEqual(M(d).unit.days[T].k, entry(1, 1, -2, RW));
});

test('bad slug, key or outcome: ignored — no throw, no save, no state change', () => {
  const d = loadDevice();
  d.KF.mistake('unit', 'k', 'w', { q: 'Q', a: 'A' });
  const before = M(d);
  const savedBefore = d.localStorage.getItem(KEY);
  const changes = d.changes;
  const long = 'x'.repeat(65);
  const bad = [
    ['', 'k', 'w'],
    [long, 'k', 'w'],
    [5, 'k', 'w'],
    [null, 'k', 'w'],
    [undefined, 'k', 'w'],
    [{}, 'k', 'w'],
    ['unit', '', 'w'],
    ['unit', long, 'w'],
    ['unit', 7, 'w'],
    ['unit', null, 'w'],
    ['unit', ['k'], 'w'],
    ['unit', 'k', 'x'],
    ['unit', 'k', 'W'],
    ['unit', 'k', ''],
    ['unit', 'k', undefined],
    ['unit', 'k', 1],
    ['unit', 'k', ['w']],
  ];
  for (const [slug, key, outcome] of bad) {
    assert.doesNotThrow(() => d.KF.mistake(slug, key, outcome, { q: 'Q2', a: 'A2' }), `${slug} ${key} ${outcome}`);
  }
  assert.equal(d.changes, changes, 'no save');
  assert.equal(d.localStorage.getItem(KEY), savedBefore);
  assert.deepEqual(M(d), before);
});

test('slug and key of exactly 64 chars are accepted (the limit is ≤ 64)', () => {
  const d = loadDevice();
  const s64 = 's'.repeat(64);
  const k64 = 'k'.repeat(64);
  d.KF.mistake(s64, k64, 'w');
  assert.deepEqual(M(d)[s64].days[T][k64], entry(0, 0, 1, W));
});

// ---------- examples ----------

test('an example is stored only with outcome w, as JSON of { q, a } or { q, a, code }', () => {
  const d = loadDevice();
  d.KF.mistake('m', 'r-key', 'r', { q: '2+2', a: '4' });
  d.KF.mistake('m', 's-key', 's', { q: '2+3', a: '5' });
  assert.deepEqual(M(d).m.ex, {});
  d.KF.mistake('m', 'add.1.v1', 'w', { q: '7+8', a: '15' });
  d.KF.mistake('m', 'mul.2.v1', 'w', { q: '6×7', a: '42', code: 'x6x7' });
  assert.equal(d.KF.get().mistakes.m.ex['add.1.v1'], '{"q":"7+8","a":"15"}');
  assert.equal(d.KF.get().mistakes.m.ex['mul.2.v1'], '{"q":"6×7","a":"42","code":"x6x7"}');
  assert.deepEqual(plain(d.KF.mistakes('m').ex), {
    'add.1.v1': { q: '7+8', a: '15' },
    'mul.2.v1': { q: '6×7', a: '42', code: 'x6x7' },
  });
});

test('example lengths: q ≤ 120, a ≤ 60, code ≤ 24 UTF-16 units; exactly at the limit is kept whole', () => {
  const d = loadDevice();
  d.KF.mistake('m', 'long', 'w', { q: 'q'.repeat(200), a: 'a'.repeat(100), code: 'c'.repeat(50) });
  assert.equal(d.KF.get().mistakes.m.ex.long, exJSON('q'.repeat(120), 'a'.repeat(60), 'c'.repeat(24)));
  d.KF.mistake('m', 'edge', 'w', { q: 'q'.repeat(120), a: 'a'.repeat(60), code: 'c'.repeat(24) });
  assert.equal(d.KF.get().mistakes.m.ex.edge, exJSON('q'.repeat(120), 'a'.repeat(60), 'c'.repeat(24)));
  d.KF.mistake('m', 'short', 'w', { q: 'q'.repeat(121), a: 'a'.repeat(61), code: 'c'.repeat(25) });
  assert.equal(d.KF.get().mistakes.m.ex.short, exJSON('q'.repeat(120), 'a'.repeat(60), 'c'.repeat(24)));
  d.KF.mistake('m', 'emoji', 'w', { q: '😀'.repeat(100), a: 'ї'.repeat(80) });
  assert.equal(d.KF.get().mistakes.m.ex.emoji, exJSON('😀'.repeat(60), 'ї'.repeat(60)));
});

test('a later wrong answer replaces the example; a bad example keeps the old one but still counts', () => {
  const d = loadDevice();
  d.KF.mistake('m', 'k', 'w', { q: 'old', a: '1' });
  d.KF.mistake('m', 'k', 'w', { q: 'new', a: '2' });
  assert.equal(d.KF.get().mistakes.m.ex.k, exJSON('new', '2'));
  d.KF.mistake('m', 'k', 'w', { q: '', a: '3' });
  assert.equal(d.KF.get().mistakes.m.ex.k, exJSON('new', '2'));
  assert.deepEqual(M(d).m.days[T].k, entry(0, 0, 3, W));
});

test('a bad example is ignored, the wrong answer is still counted', () => {
  const bad = [
    null,
    'q',
    5,
    {},
    { q: '', a: 'x' },
    { q: 'x', a: '' },
    { q: 'x' },
    { a: 'x' },
    { q: 1, a: 'x' },
    { q: 'x', a: 2 },
    { q: ['x'], a: 'y' },
  ];
  for (const ex of bad) {
    const d = loadDevice();
    assert.doesNotThrow(() => d.KF.mistake('m', 'k', 'w', ex));
    assert.deepEqual(M(d).m, { days: { [T]: { k: entry(0, 0, 1, W) } }, ex: {} }, JSON.stringify(ex));
  }
});

// ---------- KF.mistakes: display copy ----------

test('KF.mistakes sanitises for display: bad counters → 0, malformed examples dropped; state untouched', () => {
  const d = loadDevice();
  d.KF.mistake('m', 'a', 'w');
  const st = d.KF.get().mistakes;
  st.m.days[T].a = { r: -2, s: Number.NaN, w: '3' };
  st.m.days[T].b = { r: 2, s: 1, w: 4 };
  st.m.days[T].c = { r: null, w: 1 };
  st.m.ex = {
    a: 'not json',
    b: exJSON('Q', 'A'),
    c: '{"q":"only q"}',
    d: '{"a":"only a"}',
  };
  st.m.days[T].d = { r: 0, s: 0, w: 1 };
  const before = JSON.stringify(st);
  const got = plain(d.KF.mistakes('m'));
  assert.deepEqual(got, {
    days: { [T]: { a: entry(0, 0, 0), b: entry(2, 1, 4), c: entry(0, 0, 1), d: entry(0, 0, 1) } },
    ex: { b: { q: 'Q', a: 'A' } },
  });
  assert.equal(JSON.stringify(st), before, 'state not mutated');
  assert.equal(d.KF.get().mistakes.m.days[T].a.r, -2, 'stored counter not clamped');
});

test('KF.mistakes: unknown slug → empty; the result is a deep copy', () => {
  const d = loadDevice();
  assert.deepEqual(plain(d.KF.mistakes('nope')), { days: {}, ex: {} });
  d.KF.mistake('m', 'k', 'w', { q: 'Q', a: 'A' });
  const got = d.KF.mistakes('m');
  got.days[T].k.w = 99;
  got.days[T].new = { r: 1, s: 1, w: 1 };
  got.days['2026-01-01'] = {};
  got.ex.k.q = 'changed';
  got.ex.z = { q: 'z', a: 'z' };
  assert.deepEqual(plain(d.KF.mistakes('m')), { days: { [T]: { k: entry(0, 0, 1, W) } }, ex: { k: { q: 'Q', a: 'A' } } });
  assert.deepEqual(M(d).m, { days: { [T]: { k: entry(0, 0, 1, W) } }, ex: { k: exJSON('Q', 'A') } });
});

// ---------- 30-day window and pruning on load ----------

test('on load: kept window is today−29 … today+1; older, later and malformed day keys are dropped', () => {
  const e = { k: entry(1, 0, 1) };
  const d = withStored({
    u: {
      days: {
        [day(-30)]: e,
        [day(-29)]: e,
        [T]: e,
        [day(1)]: e,
        [day(2)]: e,
        'not-a-day': e,
        '2026-1-05': e,
        '2026-11-25x': e,
        20261125: e,
      },
      ex: {},
    },
  });
  assert.deepEqual(Object.keys(M(d).u.days).sort(), [day(-29), T, day(1)]);
  assert.equal(d.KF.get().coins, 3, 'the rest of the stored progress is kept');
});

test('on write: a day leaves the window when it becomes today−30', () => {
  const d = loadDevice();
  d.KF.mistake('u', 'k', 'w', { q: 'Q', a: 'A' });
  d.now += 29 * DAY_MS;
  d.KF.mistake('other', 'k', 'r');
  assert.deepEqual(M(d).u, { days: { [T]: { k: entry(0, 0, 1, W) } }, ex: { k: exJSON('Q', 'A') } }, 'today−29 kept');
  d.now += DAY_MS;
  d.KF.mistake('other', 'k', 'r');
  assert.equal(M(d).u, undefined, 'today−30 dropped, the empty slug with it');
  assert.deepEqual(Object.keys(M(d).other.days).sort(), [day(29), day(30)]);
});

test('on load: examples whose key is in no remaining day are dropped', () => {
  const d = withStored({
    u: {
      days: { [day(-31)]: { old: entry(0, 0, 1) }, [T]: { k: entry(0, 0, 1) } },
      ex: { old: exJSON('O', 'o'), k: exJSON('K', 'k'), ghost: exJSON('G', 'g') },
    },
  });
  assert.deepEqual(M(d).u, { days: { [T]: { k: entry(0, 0, 1) } }, ex: { k: exJSON('K', 'k') } });
});

test('on load: non-object slugs / days / entries are dropped; slugs left empty are dropped', () => {
  const ok = { days: { [T]: { k: entry(1, 0, 0) } }, ex: {} };
  const d = withStored({
    ok,
    empty: { days: {}, ex: {} },
    num: 5,
    str: 'x',
    nul: null,
    arr: [1, 2],
    old: { days: { [day(-40)]: { k: entry(0, 0, 1) } }, ex: { k: exJSON('Q', 'A') } },
    onlyEx: { days: {}, ex: { k: exJSON('Q', 'A') } },
    badDay: { days: { [T]: 'x' }, ex: {} },
    arrDay: { days: { [T]: [entry(0, 0, 1)] }, ex: {} },
    mixed: { days: { [T]: { good: entry(0, 1, 0), num: 7, nul: null, str: 'w' } }, ex: {} },
  });
  assert.deepEqual(Object.keys(M(d)).sort(), ['mixed', 'ok']);
  assert.deepEqual(M(d).ok, ok);
  assert.deepEqual(M(d).mixed.days, { [T]: { good: entry(0, 1, 0) } });
});

test('an old stored progress without a mistake log loads with an empty one and records', () => {
  const d = withStored(undefined);
  assert.deepEqual(M(d), {});
  d.KF.mistake('u', 'k', 's');
  assert.deepEqual(M(d), { u: { days: { [T]: { k: entry(0, 1, 0, W) } }, ex: {} } });
});

// ---------- byte budget ----------

const longKey = (dayStr, slug, i) => `${slug}/${dayStr}/${i}/`.padEnd(64, 'x');
const BIG_EX = { q: '😀'.repeat(100), a: 'ї'.repeat(80), code: 'c'.repeat(30) };
const BIG_EX_JSON = exJSON('😀'.repeat(60), 'ї'.repeat(60), 'c'.repeat(24));

// What kf.js should hold after writing `log` ([day, slug, key] each once 'w' with BIG_EX), keeping only `days`.
const model = (log, keep) => {
  const out = {};
  for (const [d, slug, key] of log) {
    if (!keep.has(d)) continue;
    out[slug] ||= { days: {}, ex: {} };
    (out[slug].days[d] ||= {})[key] = entry(0, 0, 1, W);
    out[slug].ex[key] = BIG_EX_JSON;
  }
  return out;
};
const daysOf = (m) => [...new Set(Object.values(m).flatMap((s) => Object.keys(s.days)))].sort();

test('byte budget: 30 days of long keys + Unicode examples stay ≤ 64 KB; the oldest days go first, across slugs', () => {
  const d = loadDevice(undefined, { now: -29 * DAY_MS });
  const log = [];
  const written = [];
  for (let i = -29; i <= 0; i++) {
    const dd = day(i);
    written.push(dd);
    const slug = i % 2 ? 'odd-unit' : 'even-unit'; // the oldest day alternates between slugs
    for (let k = 0; k < 8; k++) {
      const key = longKey(dd, slug, k);
      d.KF.mistake(slug, key, 'w', BIG_EX);
      log.push([dd, slug, key]);
    }
    d.now += DAY_MS;
  }
  const got = M(d);
  assert.ok(bytes(got) <= BUDGET, `${bytes(got)} bytes`);
  assert.ok(bytes(model(log, new Set(written))) > 2 * BUDGET, 'the fixture really overflows the budget');
  const kept = daysOf(got);
  const n = kept.length;
  assert.ok(n >= 2 && n < 30, `kept ${n} days`);
  assert.deepEqual(kept, written.slice(-n), 'kept = the newest days');
  assert.deepEqual(got, model(log, new Set(kept)), 'kept days and their examples are whole');
  assert.ok(bytes(model(log, new Set(written.slice(-(n + 1))))) > BUDGET, 'no more days dropped than needed');
  assert.ok(bytes(stored(d).mistakes) <= BUDGET, 'the saved copy too');
});

// Regression: the budget loop must drop the examples of a day it deletes before measuring again; otherwise, when the
// examples alone exceed 64 KB (a big stored log, or two devices' logs merged in absorb), the whole log is lost.

test('byte budget on load: an oversized stored log is cut to ≤ 64 KB from the oldest day', () => {
  const log = [];
  const written = [];
  for (let i = -29; i <= 0; i++) {
    written.push(day(i));
    for (let k = 0; k < 8; k++) log.push([day(i), 'u', longKey(day(i), 'u', k)]);
  }
  const big = model(log, new Set(written));
  assert.ok(bytes(big) > BUDGET);
  const d = withStored(big);
  const got = M(d);
  const n = daysOf(got).length;
  assert.ok(bytes(got) <= BUDGET, `${bytes(got)} bytes`);
  assert.ok(n >= 2 && n < 30, `kept ${n} days`);
  assert.deepEqual(got, model(log, new Set(written.slice(-n))));
  assert.ok(bytes(model(log, new Set(written.slice(-(n + 1))))) > BUDGET, 'no more days dropped than needed');
});

// ---------- sync ----------

const login = async (dev) => assert.equal((await dev.KF.auth.login(1, '1234')).ok, true);

test('sync: two devices increment the same counter concurrently → the server has the sum', async () => {
  const srv = makeServer();
  const A = loadDevice(srv);
  const B = loadDevice(srv);
  await login(A);
  await login(B);
  A.KF.mistake('u', 'st/k', 'w');
  A.KF.mistake('u', 'st/k', 'w');
  A.KF.mistake('u', 'st/k', 'r');
  await A.tick(2000);
  B.KF.mistake('u', 'st/k', 'w');
  B.KF.mistake('u', 'st/k', 'w');
  B.KF.mistake('u', 'st/k', 'w');
  B.KF.mistake('u', 'st/k', 's');
  await B.tick(2000); // 409 → merge → push
  assert.equal(srv.puts.filter((p) => p.baseRev === 0).length, 2, 'B pushed on the old rev: a conflict');
  assert.deepEqual(srv.progress.get(1).state.mistakes.u.days[T]['st/k'], entry(1, 1, 5, RW));
  assert.deepEqual(M(B).u.days[T]['st/k'], entry(1, 1, 5, RW));
  await A.tick(5000);
  A.fire('focus');
  await settle();
  assert.deepEqual(M(A).u.days[T]['st/k'], entry(1, 1, 5, RW));
  // more syncing does not count twice
  A.fire('focus');
  B.fire('focus');
  await A.tick(5000);
  await B.tick(5000);
  assert.deepEqual(srv.progress.get(1).state.mistakes.u.days[T]['st/k'], entry(1, 1, 5, RW));
});

test('sync: disjoint mistakes of two devices (other slugs, other keys) all merge, examples included', async () => {
  const srv = makeServer();
  const A = loadDevice(srv);
  const B = loadDevice(srv);
  await login(A);
  await login(B);
  A.KF.mistake('u', 'k1', 'w', { q: 'QA', a: 'AA' });
  await A.tick(2000);
  B.KF.mistake('u', 'k2', 's');
  B.KF.mistake('v', 'k3', 'w', { q: 'QB', a: 'AB' });
  await B.tick(2000);
  assert.deepEqual(srv.progress.get(1).state.mistakes, {
    u: { days: { [T]: { k1: entry(0, 0, 1, W), k2: entry(0, 1, 0, W) } }, ex: { k1: exJSON('QA', 'AA') } },
    v: { days: { [T]: { k3: entry(0, 0, 1, W) } }, ex: { k3: exJSON('QB', 'AB') } },
  });
});

test('sync: two logs each under the budget merge into one over it → cut to ≤ 64 KB, newest days kept', async () => {
  const srv = makeServer();
  const A = loadDevice(srv, { now: -29 * DAY_MS });
  const B = loadDevice(srv, { now: -29 * DAY_MS });
  await login(A);
  await login(B);
  const log = [];
  const write = (dev, from, to) => {
    for (let i = from; i <= to; i++) {
      dev.now = i * DAY_MS;
      for (let k = 0; k < 8; k++) {
        const key = longKey(day(i), 'u', k);
        dev.KF.mistake('u', key, 'w', BIG_EX);
        log.push([day(i), 'u', key]);
      }
    }
  };
  write(A, -29, -20);
  write(B, -9, 0);
  assert.ok(bytes(M(A)) <= BUDGET && bytes(M(B)) <= BUDGET, 'each device alone fits');
  A.now = 0;
  await A.tick(2000);
  await B.tick(2000); // 409 → merge of both logs → absorb prunes → push
  const got = srv.progress.get(1).state.mistakes;
  const kept = daysOf(got);
  assert.ok(bytes(got) <= BUDGET, `${bytes(got)} bytes`);
  assert.ok(kept.includes(T), 'today kept');
  assert.deepEqual(got, model(log, new Set(kept)));
  assert.deepEqual(kept, daysOf(model(log, new Set(log.map((x) => x[0])))).slice(-kept.length), 'oldest days went first');
});

test('sync: a day one device pruned and the other changed comes back in the merge and is pruned again', async () => {
  const srv = makeServer();
  const A = loadDevice(srv);
  const B = loadDevice(srv);
  await login(A);
  await login(B);
  A.KF.mistake('u', 'k', 'w', { q: 'Q', a: 'A' });
  await A.tick(2000);
  await B.tick(5000); // focus pulls only 3 s after the last pull
  B.fire('focus');
  await settle();
  assert.deepEqual(M(B).u.days, { [T]: { k: entry(0, 0, 1, W) } }, 'B has day T in its base');
  // A (clock still on T) changes day T again and pushes; B's clock is 30 days later: day T is out for B.
  A.KF.mistake('u', 'k', 'w');
  await A.tick(2000);
  assert.deepEqual(srv.progress.get(1).state.mistakes.u.days[T].k, entry(0, 0, 2, { lw: NOON + 2 })); // A's clock moved 2 s
  B.now += 30 * DAY_MS;
  B.KF.mistake('u', 'k2', 'r');
  assert.deepEqual(Object.keys(M(B).u.days), [day(30)], 'B pruned day T on write');
  await B.tick(2000); // 409: server still has a changed day T → merge brings it back → absorb prunes it
  const server = srv.progress.get(1).state.mistakes;
  assert.deepEqual(server.u, { days: { [day(30)]: { k2: entry(1, 0, 0, { lr: NOON + 5 }) } }, ex: {} });
  assert.deepEqual(M(B).u, { days: { [day(30)]: { k2: entry(1, 0, 0, { lr: NOON + 5 }) } }, ex: {} });
});

/** An island at all its limits (games/island/town.js): 300 buildings, 80 decorations, every other cell of the biggest land a road and 15 in
 * the bag; `homes` of the buildings are homes that were thanked for all 12 needs. The ids are as long as the page makes them. */
const fullIsland = (homes) => {
  const needs = ['road', 'water', 'light', 'food', 'fun', 'books', 'school', 'health', 'mail', 'safety', 'pets', 'travel'];
  let n = 0;
  const id = () => `r${String(++n).padStart(14, 'z')}`;
  const things = {};
  const thanked = {};
  for (let i = 0; i < 300; i++) {
    const kind = i < homes ? 'terrace' : 'firestation';
    const thing = `${id()}-b-${kind}`;
    things[thing] = `${kind}:-12:-12:3`;
    if (i < homes) for (const need of needs) thanked[`${thing}:${need}`] = 1;
  }
  for (let i = 0; i < 80; i++) things[`${id()}-g`] = 'fountain:-12:-12:3';
  for (let i = 0; i < 517 - 300; i++) things[`${id()}-r1`] = 'road:-12:-12:0'; // 517 cells of land
  for (let i = 0; i < 15; i++) things[`${id()}-r2`] = 'road';
  return { v: 1, things, offers: {}, thanked, levels: { 1: 1, 2: 1, 3: 1 }, days: {} };
};

for (const [name, homes, share] of [
  ['populated progress, full mistake log, 100 queued results', null, 1],
  ['the same and an island at all its limits, a third of it homes', 100, 0.8],
  ['the same and two thirds of it content homes', 200, 1],
])
  test(`sync: the real PUT body (${name}) is under ${share * 256} KB`, async () => {
    const srv = makeServer();
    const d = loadDevice(srv, { now: -29 * DAY_MS });
    await login(d);
    // other progress: many games with saved data, a full card album, game records
    for (let g = 0; g < 16; g++) {
      const slug = `game-${g}`.padEnd(24, 'g');
      const records = Object.fromEntries(
        Array.from({ length: 12 }, (_, i) => [`station-${i}`, { best: 12, stars: 3, plays: 40, last: NOW }]),
      );
      d.KF.gameData(slug, { records, seen: Array.from({ length: 60 }, (_, i) => `item-${i}`), name: 'Keeper', level: 7 });
    }
    if (homes) d.KF.gameData('island', fullIsland(homes));
    for (let i = 0; i < 300; i++) d.KF.get().cards[`card-id-${i}`.padEnd(24, 'c')] = 3;
    for (let i = 0; i < 300; i++) d.KF.get().creatures[`creature-${i}`.padEnd(16, 'c')] = 2;
    for (let i = 1; i <= 200; i++) d.KF.get().starwars[`s${String(i).padStart(3, '0')}`] = 2; // the whole Star Wars album
    // a full mistake log: 30 days of long keys with Unicode examples (over the budget, so it is cut to it)
    for (let i = -29; i <= 0; i++) {
      for (let k = 0; k < 8; k++) d.KF.mistake(`unit-${k % 3}`, longKey(day(i), 'u', k), 'w', BIG_EX);
      d.now += DAY_MS;
    }
    for (let i = 0; i < 130; i++) d.KF.finishGame(`game-${i % 16}`.padEnd(24, 'g'), { score: 3, max: 8 });
    assert.ok(bytes(d.KF.get().mistakes) > BUDGET * 0.9, 'the mistake log is near its budget');
    assert.ok(bytes(d.KF.get().mistakes) <= BUDGET);
    srv.raw.length = 0;
    await d.tick(2000);
    const body = srv.raw[0];
    assert.ok(body, 'a PUT was sent');
    assert.equal(JSON.parse(body).results.length, 100);
    assert.equal(Object.keys(JSON.parse(body).state.starwars).length, 200, 'the Star Wars counts travel too');
    if (homes) assert.equal(Object.keys(JSON.parse(body).state.gameData.island.thanked).length, homes * 12);
    assert.ok(Buffer.byteLength(body, 'utf8') < PUT_LIMIT * share, `${Buffer.byteLength(body, 'utf8')} bytes`);
  });

// ---------- answer order: lr / lw stamps (.pi/plan-exam-review.md §1) ----------

const H = 3600e3;

test('KF.mistake stamps seconds since UTC midnight: r → lr, w and s → lw; a later answer moves its stamp', () => {
  const d = loadDevice(undefined, { now: -2 * H }); // 10:00:00 UTC
  d.KF.mistake('u', 'k', 'w');
  assert.deepEqual(M(d).u.days[T].k, entry(0, 0, 1, { lw: 36000 }));
  d.now += 5900; // 10:00:05.9 → whole seconds, floored
  d.KF.mistake('u', 'k', 'r');
  assert.deepEqual(M(d).u.days[T].k, entry(1, 0, 1, { lw: 36000, lr: 36005 }));
  d.now = -1 * H; // 11:00:00
  d.KF.mistake('u', 'k', 's');
  assert.deepEqual(M(d).u.days[T].k, entry(1, 1, 1, { lw: 39600, lr: 36005 }));
  assert.deepEqual(plain(d.KF.mistakes('u').days[T].k), entry(1, 1, 1, { lw: 39600, lr: 36005 }), 'display copy too');
});

test('KF.mistake keeps the max stamp: a stored later stamp (from another device) is not lowered', () => {
  const d = loadDevice(undefined, { now: -1 * H }); // 11:00:00
  d.KF.mistake('u', 'k', 'w');
  d.KF.mistake('u', 'k', 'r');
  const e = d.KF.get().mistakes.u.days[T].k;
  e.lw = 50000;
  e.lr = 60000;
  d.KF.mistake('u', 'k', 'w');
  d.KF.mistake('u', 'k', 'r');
  assert.deepEqual(M(d).u.days[T].k, entry(2, 0, 2, { lw: 50000, lr: 60000 }));
});

test('stamps survive a reload and are passed through KF.mistakes', () => {
  const d = withStored({ u: { days: { [T]: { k: { r: 1, s: 0, w: 1, lr: 500, lw: 100 } } }, ex: {} } });
  assert.deepEqual(M(d).u.days[T].k, entry(1, 0, 1, { lr: 500, lw: 100 }));
  assert.deepEqual(plain(d.KF.mistakes('u').days[T].k), entry(1, 0, 1, { lr: 500, lw: 100 }));
});

test('sync: two devices’ stamps merge with max, their counters are summed', async () => {
  const srv = makeServer();
  const A = loadDevice(srv, { now: -2 * H }); // 10:00
  const B = loadDevice(srv, { now: -2 * H });
  await login(A);
  await login(B);
  A.KF.mistake('u', 'k', 'w'); // lw 36000
  A.now = -1 * H;
  A.KF.mistake('u', 'k', 'r'); // lr 39600
  await A.tick(2000);
  B.now = -90 * 60e3; // 10:30
  B.KF.mistake('u', 'k', 'w'); // lw 37800 > A's
  B.KF.mistake('u', 'k', 'r'); // lr 37800 < A's
  await B.tick(2000); // 409 → merge → push
  const want = entry(2, 0, 2, { lw: 37800, lr: 39600 });
  assert.deepEqual(srv.progress.get(1).state.mistakes.u.days[T].k, want);
  assert.deepEqual(M(B).u.days[T].k, want);
});

// ---------- sync × spaced review (.pi/plan-review-reminder.md §1: «sync recomputes from merged counters/stamps») ----------

const mistakesJs = fs.readFileSync(fileURLToPath(new URL('../../shared/mistakes.js', import.meta.url)), 'utf8');
const Mx = (() => {
  const sb = { console, KF: { lang: 'uk', i18n: () => (key) => key } };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(mistakesJs, sb);
  return sb.KFMistakes;
})();
/** reviewState of key 'k' in slug 'u' of a mistake log copy, today = T. */
const level = (log) => {
  const row = Mx.rows(log, { today: T, days: 30 }).find((r) => r.key === 'k');
  const s = plain(Mx.reviewState(row, T));
  return { level: s.level, status: s.status, dueDay: s.dueDay ?? null };
};
// A: fixed yesterday 10:00 → 11:00 (level 1, due today), clean return today 10:00 → level 2, due T + 3.
const fixAndReturn = async (A) => {
  A.now = -26 * H;
  A.KF.mistake('u', 'k', 'w');
  A.now = -25 * H;
  A.KF.mistake('u', 'k', 'r');
  await A.tick(2000);
  A.now = -2 * H;
  A.KF.mistake('u', 'k', 'r');
  await A.tick(2000);
};

test('sync × review: a later wrong merged from another device resets the level to 0', async () => {
  const srv = makeServer();
  const A = loadDevice(srv, { now: -26 * H }); // A's clock only moves forward (a pull needs 3 s since the last one)
  const B = loadDevice(srv, { now: -1 * H });
  await login(A);
  await login(B);
  await fixAndReturn(A);
  assert.deepEqual(level(A.KF.mistakes('u')), { level: 2, status: 'fixed', dueDay: day(3) });
  B.now = -1 * H; // today 11:00, after A's clean return
  B.KF.mistake('u', 'k', 'w');
  await B.tick(2000); // 409 → merge → push
  assert.deepEqual(level(B.KF.mistakes('u')), { level: 0, status: 'unfixed', dueDay: null });
  await A.tick(5000);
  A.fire('focus');
  await settle();
  assert.deepEqual(level(A.KF.mistakes('u')), { level: 0, status: 'unfixed', dueDay: null });
});

test('sync × review: a hint merged later the same day resets too', async () => {
  const srv = makeServer();
  const A = loadDevice(srv, { now: -26 * H }); // A's clock only moves forward (a pull needs 3 s since the last one)
  const B = loadDevice(srv, { now: -1 * H });
  await login(A);
  await login(B);
  await fixAndReturn(A);
  B.now = -1 * H;
  B.KF.mistake('u', 'k', 's');
  await B.tick(2000);
  assert.deepEqual(level(B.KF.mistakes('u')), { level: 0, status: 'unfixed', dueDay: null });
});

test('sync × review: repeated syncs on both devices do not advance the level', async () => {
  const srv = makeServer();
  const A = loadDevice(srv, { now: -26 * H }); // A's clock only moves forward (a pull needs 3 s since the last one)
  const B = loadDevice(srv, { now: -1 * H });
  await login(A);
  await login(B);
  await fixAndReturn(A);
  const want = { level: 2, status: 'fixed', dueDay: day(3) };
  for (let i = 0; i < 3; i++) {
    A.fire('focus');
    B.fire('focus');
    await A.tick(5000);
    await B.tick(5000);
  }
  assert.deepEqual(level(A.KF.mistakes('u')), want);
  assert.deepEqual(level(B.KF.mistakes('u')), want);
  assert.deepEqual(level(srv.progress.get(1).state.mistakes.u), want);
});
