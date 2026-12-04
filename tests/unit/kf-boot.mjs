// One guest page loading shared/kf.js in a vm, with a settable clock (UTC) and captured window listeners.
// KF_SRC = a scratch copy of kf.js (to prove a test red without touching the real file).
import vm from 'node:vm';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const code = fs.readFileSync(process.env.KF_SRC || fileURLToPath(new URL('../../shared/kf.js', import.meta.url)), 'utf8');

export const makeStorage = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    _m: m,
  };
};

export const CARDS = [
  { id: 'a', name: 'a', cat: 'common' },
  { id: 'b', name: 'b', cat: 'common' },
];

// at: ISO time of the page clock; clock.set(iso) moves it. localStorage can be shared between boots (= a reload).
export const boot = ({ at = '2026-12-03T12:00:00Z', localStorage = makeStorage(), search = '' } = {}) => {
  const clock = { t: Date.parse(at) };
  clock.set = (iso) => {
    clock.t = Date.parse(iso);
  };
  const listeners = {};
  const docListeners = {};
  const sb = {
    localStorage,
    sessionStorage: makeStorage(),
    location: { search, href: 'http://x/', hostname: 'x' },
    document: { visibilityState: 'visible', addEventListener: (t, fn) => (docListeners[t] ||= []).push(fn) },
    console,
    setTimeout,
    clearTimeout,
    addEventListener: (t, fn) => (listeners[t] ||= []).push(fn),
    URLSearchParams,
    URL,
    btoa,
    atob,
    KF_CARDS: CARDS,
    Date: class extends Date {
      constructor(...a) {
        super(...(a.length ? a : [clock.t]));
      }
      static now() {
        return clock.t;
      }
    },
  };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(code, sb);
  const fire = (t, e = {}) => (listeners[t] || []).forEach((fn) => fn(e));
  const fireDoc = (t, e = {}) => (docListeners[t] || []).forEach((fn) => fn(e));
  return { KF: sb.KF, localStorage, sessionStorage: sb.sessionStorage, clock, fire, fireDoc, doc: sb.document };
};

// n answers in a row.
export const answers = (KF, slug, n, correct = true, opts = undefined) => {
  for (let i = 0; i < n; i++) KF.answer(slug, correct, opts);
};

// Plain copy of a vm object (cross-realm objects fail deepEqual on prototypes).
export const plain = (x) => JSON.parse(JSON.stringify(x));
