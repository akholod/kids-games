// Test environment of the club shirts (KG-14) and the pupil's look (KG-15), contract = .pi/plan-shirts-contract.md:
// the REAL Worker on an in-memory SQLite D1 and the REAL shared/kf.js in tabs of one or several browsers.
// KF_CLUB_ROOT = a scratch copy of the repo (worker/, shared/, home/, migrations/, package.json): proves a test red
// without touching the real files.
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = process.env.KF_CLUB_ROOT || fileURLToPath(new URL('../../', import.meta.url));
export const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const worker = (await load('worker/index.js')).default;
const migrations = fs
  .readdirSync(path.join(ROOT, 'migrations'))
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => read(`migrations/${f}`));
const pageScripts = ['shared/cards.js', 'shared/kit.js', 'shared/kf.js'].map(read);

export const plain = (x) => JSON.parse(JSON.stringify(x));
export const FOOTBALL_CARDS = (() => {
  const box = {};
  vm.runInNewContext(pageScripts[0], box);
  return plain(box.KF_CARDS);
})();

// `srv.beforeWrite(sqls)` (once) runs right before the next write of `progress`: another request got in between
// the Worker's read and its write.
const makeD1 = (db, srv) => {
  const gap = async (sqls) => {
    const fn = srv.beforeWrite;
    if (!fn || !sqls.some((s) => /(update|into)\s+progress\b/i.test(s))) return;
    srv.beforeWrite = null;
    await fn();
  };
  const exec = (sql, args) => {
    const r = db.prepare(sql).run(...args);
    return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  };
  const stmt = (sql, args = []) => ({
    sql,
    args,
    bind: (...a) => stmt(sql, a),
    first: async () => {
      await gap([sql]); // UPDATE … RETURNING
      return db.prepare(sql).get(...args) ?? null;
    },
    all: async () => {
      await gap([sql]);
      return { results: db.prepare(sql).all(...args) };
    },
    run: async () => {
      await gap([sql]);
      return exec(sql, args);
    },
  });
  return {
    prepare: (sql) => stmt(sql),
    batch: async (stmts) => {
      await gap(stmts.map((s) => s.sql));
      db.exec('BEGIN');
      try {
        const out = stmts.map((s) => exec(s.sql, s.args));
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
};

/** A saved progress of an ordinary player. */
export const progressOf = (over = {}) => ({
  v: 1,
  coins: 100,
  cards: {},
  creatures: {},
  starwars: {},
  achievements: {},
  games: {},
  gameData: {},
  earned: {},
  mistakes: {},
  newsSeen: [],
  ...over,
  stats: {
    correct: 1,
    wrong: 0,
    games: 0,
    perfect: 0,
    streak: 0,
    bestStreak: 1,
    packs: 0,
    dayStreak: 0,
    lastDay: '',
    ...(over.stats || {}),
  },
});

let names = 0;
export const makeServer = () => {
  const db = new DatabaseSync(':memory:');
  for (const sql of migrations) db.exec(sql);
  // faults, each for the next matching request: { match(method, path), before?(): Promise, after?(): Promise, lose?: true }
  // before / after = wait until the server gets it / with the answer; lose = the server does the work, the response never comes back.
  const srv = { db, faults: [], log: [], down: false, beforeWrite: null, ip: 0 };
  const env = { DB: makeD1(db, srv), SITE_LANG: 'uk' };
  srv.fault = (f) => srv.faults.push(f);
  srv.fetch = async (jar, url, opts = {}) => {
    const method = opts.method || 'GET';
    const { cookie } = jar; // a browser attaches it when the request leaves
    srv.log.push({ method, path: url, body: opts.body ? JSON.parse(opts.body) : undefined });
    if (srv.down) throw new TypeError('network down');
    const i = srv.faults.findIndex((f) => f.match(method, url));
    const f = i < 0 ? null : srv.faults.splice(i, 1)[0];
    if (f?.before) await f.before();
    const headers = new Headers(opts.headers || {});
    headers.set('CF-Connecting-IP', `10.${++srv.ip >> 8}.0.${srv.ip & 255}`);
    if (cookie) headers.set('Cookie', cookie);
    const res = await worker.fetch(new Request(`https://kf.test${url}`, { method, headers, body: opts.body }), env);
    const sc = res.headers.get('Set-Cookie');
    if (sc) jar.cookie = /Max-Age=0/i.test(sc) ? null : sc.split(';')[0];
    if (f?.after) await f.after();
    if (f?.lose) throw new TypeError('response lost');
    return res;
  };
  /** One raw request → { status, data }. `body` undefined = no body. */
  srv.call = async (jar, method, url, body) => {
    const headers = { 'Content-Type': 'application/json' };
    const res = await srv.fetch(jar, url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, data: text ? JSON.parse(text) : null };
  };
  srv.stored = (uid) => {
    const r = db.prepare('SELECT state, rev, write_ack FROM progress WHERE user_id = ?').get(uid);
    return r ? { rev: r.rev, ack: r.write_ack, state: JSON.parse(r.state) } : null;
  };
  srv.avatar = (uid) => db.prepare('SELECT avatar FROM users WHERE id = ?').get(uid).avatar;
  srv.posts = () => srv.log.filter((x) => x.path === '/api/me/club-shirt');
  /** Writes the stored progress behind the API's back (rev + 1). */
  srv.seed = (uid, state) =>
    db
      .prepare(
        'INSERT INTO progress (user_id, state, rev, updated_at) VALUES (?, ?, 1, 0) ON CONFLICT (user_id) DO UPDATE SET state = excluded.state, rev = rev + 1',
      )
      .run(uid, JSON.stringify(state));
  /** A registered player (PIN 1234) with this progress (null = none yet), and raw calls with their session. */
  srv.player = async (state = progressOf()) => {
    const jar = { cookie: null };
    const name = `Player ${String.fromCharCode(97 + (names % 26), 97 + (Math.floor(names++ / 26) % 26))}`;
    const r = await srv.call(jar, 'POST', '/api/register', { name, pin: '1234' });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    const { id } = r.data.user;
    if (state) srv.seed(id, state);
    return {
      id,
      name,
      jar,
      stored: () => srv.stored(id),
      buy: (body) => srv.call(jar, 'POST', '/api/me/club-shirt', body),
      put: (body) => srv.call(jar, 'PUT', '/api/progress', { results: [], ...body }),
      wear: (avatar) => srv.call(jar, 'POST', '/api/me/avatar', { avatar }),
      call: (method, url, body) => srv.call(jar, method, url, body),
    };
  };
  return srv;
};

// Web Locks of one browser: exclusive, FIFO per name; a closed tab lets its locks go.
const makeLocks = () => {
  let held = new Map();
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
    client: (tab) => ({
      request(name, a, b) {
        const cb = typeof a === 'function' ? a : b;
        const opts = typeof a === 'function' ? {} : a || {};
        if (opts.ifAvailable && (held.has(name) || queue.some((e) => e.name === name))) return Promise.resolve().then(() => cb(null));
        return new Promise((resolve, reject) => {
          queue.push({ tab, name, cb, resolve, reject });
          pump();
        });
      },
      query: async () => ({ held: [], pending: [] }),
    }),
    close(tab) {
      held = new Map([...held].filter(([, e]) => e.tab !== tab));
      queue = queue.filter((e) => e.tab !== tab);
      pump();
    },
  };
};

const makeStorage = (map = new Map(), onWrite = () => {}) => ({
  getItem: (k) => (map.has(k) ? map.get(k) : null),
  setItem: (k, v) => {
    const old = map.has(k) ? map.get(k) : null;
    map.set(k, String(v));
    onWrite(k, old, String(v));
  },
  removeItem: (k) => {
    const old = map.has(k) ? map.get(k) : null;
    map.delete(k);
    onWrite(k, old, null);
  },
});

/** The page clock starts at noon UTC, so no test crosses a day by itself. */
const NOON = Math.floor(Date.now() / 864e5) * 864e5 + 432e5;
export const day = (n) => new Date(NOON + n * 864e5).toISOString().slice(0, 10);

const spin = async (n = 40) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r));
};

/** One browser (= one device): its tabs share localStorage, cookies and Web Locks. srv null = no network at all. */
export const makeBrowser = (srv, { locks = true, search = '' } = {}) => {
  const map = new Map();
  const session = makeStorage(); // sessionStorage survives a reload
  const jar = { cookie: null };
  const lockManager = makeLocks();
  const tabs = new Set();
  const base = NOON;
  let nextTab = 1;
  const open = () => {
    const tab = { id: nextTab++, listeners: {}, timers: [], now: 0, inflight: 0, requests: 0, events: [], closed: false };
    const navigator = { onLine: true };
    if (locks) navigator.locks = lockManager.client(tab.id);
    let nextTimer = 1;
    const sandbox = {
      navigator,
      localStorage: makeStorage(map, (key, oldValue, newValue) => {
        if (oldValue === newValue) return;
        for (const t of tabs) if (t !== tab) setImmediate(() => t.closed || t.fire('storage', { key, oldValue, newValue }));
      }),
      sessionStorage: session,
      location: { search },
      document: { visibilityState: 'visible', addEventListener() {} },
      crypto: { randomUUID },
      Date: class extends Date {
        constructor(...a) {
          super(...(a.length ? a : [base + tab.now]));
        }
        static now() {
          return base + tab.now;
        }
      },
      URLSearchParams,
      btoa,
      atob,
      console,
      fetch: async (url, opts = {}) => {
        tab.requests++;
        if (!srv) throw new TypeError('no network in test mode');
        tab.inflight++;
        try {
          const res = await srv.fetch(jar, url, opts);
          if (tab.closed) await new Promise(() => {}); // the page is gone
          return res;
        } finally {
          tab.inflight--;
        }
      },
      setTimeout: (fn, ms) => {
        const id = nextTimer++;
        tab.timers.push({ id, fn, at: tab.now + ms });
        return id;
      },
      clearTimeout: (id) => {
        tab.timers = tab.timers.filter((t) => t.id !== id);
      },
      addEventListener: (t, fn) => (tab.listeners[t] ||= []).push(fn),
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    for (const code of pageScripts) vm.runInContext(code, sandbox);
    tab.KF = sandbox.KF;
    tab.navigator = navigator;
    tab.fire = (t, e = {}) => (tab.listeners[t] || []).forEach((fn) => fn(e));
    for (const type of ['change', 'coins', 'purse', 'settle'])
      tab.KF.on(type, (payload) => tab.events.push({ type, payload: type === 'coins' ? payload : undefined }));
    tab.coinEvents = () => tab.events.filter((e) => e.type === 'coins').map((e) => e.payload);
    const idle = async () => {
      do {
        while (tab.inflight) await new Promise((r) => setImmediate(r));
        await spin();
      } while (tab.inflight);
    };
    /** Moves the page clock, runs the timers that are due and waits for the network. */
    tab.tick = async (ms) => {
      tab.now += ms;
      for (;;) {
        const due = tab.timers.filter((t) => t.at <= tab.now).sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        tab.timers = tab.timers.filter((t) => t !== due);
        due.fn();
        await idle();
      }
      await idle();
    };
    /** Background sync until nothing is left to send. */
    tab.sync = async () => {
      tab.fire('online');
      for (let i = 0; i < 10; i++) {
        await tab.tick(4000);
        if (tab.KF.auth.status === 'synced') return;
      }
      assert.fail(`not synced: ${tab.KF.auth.status}`);
    };
    tab.login = async (player) => {
      const r = await tab.KF.auth.login(player.id, '1234');
      assert.equal(r.ok, true, JSON.stringify(r));
      await tab.sync();
      tab.events.length = 0;
      return tab;
    };
    tabs.add(tab);
    return tab;
  };
  return {
    map,
    session,
    jar,
    open,
    close(tab) {
      tab.closed = true;
      tab.timers = [];
      tabs.delete(tab);
      lockManager.close(tab.id);
    },
  };
};
