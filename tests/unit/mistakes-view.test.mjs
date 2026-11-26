// Mistake page data helpers (shared/mistakes.js → window.KFMistakes): rows() and byDay() over KF.mistakes(slug).
// Expected values: the Phase 4a contract in .pi/plan-exam-mistakes.md (window = today-(days-1) … today, n = w+s+r,
// only keys with w > 0, order w desc → w/n desc → key asc, row.days newest first with a count).
import test from 'node:test';
import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const FILE = 'shared/mistakes.js';
const load = () => {
  const path = fileURLToPath(new URL(`../../${FILE}`, import.meta.url));
  if (!fs.existsSync(path)) return null;
  // Classic script, no DOM at load: only window (and a KF stub, in case it reads KF.lang / KF.i18n lazily).
  const sb = { console, KF: { lang: 'uk', i18n: () => (key) => key } };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path, 'utf8'), sb, { filename: FILE });
  return sb.KFMistakes;
};
const M = load();
const need = () => assert.ok(M, `${FILE} is missing (window.KFMistakes)`);
// Values made in the vm context are not deep-equal to ours: copy them.
const plain = (x) => JSON.parse(JSON.stringify(x));
const rows = (log, opts) => (need(), plain(M.rows(log, opts)));
const byDay = (log, opts) => (need(), plain(M.byDay(log, opts)));

const TODAY = '2026-11-25';
const c = (w, s = 0, r = 0) => ({ r, s, w });
const log = (days) => ({ days, ex: {} });

// ---------- rows(): the window ----------

test('rows: days=7 takes today-6 (2026-11-19) and leaves out today-7 (2026-11-18) and tomorrow', () => {
  const l = log({
    '2026-11-26': { 'a/1': c(9) },
    '2026-11-25': { 'a/1': c(1) },
    '2026-11-19': { 'a/1': c(2) },
    '2026-11-18': { 'a/1': c(4) },
  });
  assert.deepEqual(rows(l, { today: TODAY, days: 7 }), [
    {
      key: 'a/1',
      w: 3,
      s: 0,
      r: 0,
      n: 3,
      days: [
        { day: '2026-11-25', w: 1, s: 0, r: 0 },
        { day: '2026-11-19', w: 2, s: 0, r: 0 },
      ],
    },
  ]);
});

test('rows: days=1 is today only (yesterday is out)', () => {
  const l = log({ '2026-11-25': { 'a/1': c(1, 1, 1) }, '2026-11-24': { 'a/1': c(5) } });
  assert.deepEqual(rows(l, { today: TODAY, days: 1 }), [
    { key: 'a/1', w: 1, s: 1, r: 1, n: 3, days: [{ day: '2026-11-25', w: 1, s: 1, r: 1 }] },
  ]);
});

test('rows: days=30 across a month end — 2026-10-27 (today-29) in, 2026-10-26 out', () => {
  const l = log({ '2026-10-27': { 'a/1': c(2) }, '2026-10-26': { 'a/1': c(7) } });
  assert.deepEqual(rows(l, { today: TODAY, days: 30 }), [
    { key: 'a/1', w: 2, s: 0, r: 0, n: 2, days: [{ day: '2026-10-27', w: 2, s: 0, r: 0 }] },
  ]);
});

test('rows: across a year end — today 2027-01-02, days=3 takes 2026-12-31, not 2026-12-30', () => {
  const l = log({ '2026-12-31': { 'a/1': c(1) }, '2026-12-30': { 'a/1': c(1) } });
  assert.deepEqual(rows(l, { today: '2027-01-02', days: 3 }), [
    { key: 'a/1', w: 1, s: 0, r: 0, n: 1, days: [{ day: '2026-12-31', w: 1, s: 0, r: 0 }] },
  ]);
});

// ---------- rows(): sums, n, which keys ----------

test('rows: w, s, r summed over the days of the window; n = w + s + r', () => {
  const l = log({
    '2026-11-25': { 'a/1': c(2, 1, 0) },
    '2026-11-23': { 'a/1': c(1, 0, 4) },
    '2026-11-20': { 'a/1': c(0, 2, 3) },
  });
  const [row] = rows(l, { today: TODAY, days: 7 });
  assert.deepEqual({ w: row.w, s: row.s, r: row.r, n: row.n }, { w: 3, s: 3, r: 7, n: 13 });
});

test('rows: a key with w = 0 in the window is left out, even with right answers; w only outside the window too', () => {
  const l = log({
    '2026-11-25': { 'ok/1': c(0, 2, 5), 'bad/1': c(1), 'old/1': c(0, 0, 1) },
    '2026-11-10': { 'ok/1': c(3), 'old/1': c(4) },
  });
  assert.deepEqual(
    rows(l, { today: TODAY, days: 7 }).map((x) => x.key),
    ['bad/1'],
  );
});

test('rows: empty log → []; a log with nothing in the window → []', () => {
  assert.deepEqual(rows({ days: {}, ex: {} }, { today: TODAY, days: 30 }), []);
  assert.deepEqual(rows(log({ '2026-10-01': { 'a/1': c(3) } }), { today: TODAY, days: 30 }), []);
});

// ---------- rows(): order ----------

test('rows: order w desc, then w/n desc, then key asc', () => {
  const l = log({
    '2026-11-25': {
      'z/top': c(3, 0, 5), // w 5 of n 10 (with yesterday): most wrong comes first despite the worst rate and the last key
      'a/half': c(3, 0, 3), // w 3 of n 6: rate 0.5
      'c/full': c(1), // w 3 of n 3 (with yesterday): rate 1
      'm/one': c(1), // w 1 of n 1: rate 1 but fewer wrong
    },
    '2026-11-24': { 'z/top': c(2), 'c/full': c(2), 'b/full': c(3) }, // b/full: w 3 of n 3, ties c/full → key asc
  });
  assert.deepEqual(
    rows(l, { today: TODAY, days: 7 }).map((x) => `${x.key} ${x.w}/${x.n}`),
    ['z/top 5/10', 'b/full 3/3', 'c/full 3/3', 'a/half 3/6', 'm/one 1/1'],
  );
});

// ---------- rows(): row.days ----------

test('rows: row.days newest first, only days with a count (a right-only day counts; an all-zero day does not)', () => {
  const l = log({
    '2026-11-21': { 'a/1': c(1) },
    '2026-11-25': { 'a/1': c(0, 0, 2) },
    '2026-11-23': { 'a/1': c(0, 0, 0) },
    '2026-11-22': { 'a/1': c(0, 1, 0), 'b/1': c(1) },
  });
  const [row] = rows(l, { today: TODAY, days: 7 }).filter((x) => x.key === 'a/1');
  assert.deepEqual(row.days, [
    { day: '2026-11-25', w: 0, s: 0, r: 2 },
    { day: '2026-11-22', w: 0, s: 1, r: 0 },
    { day: '2026-11-21', w: 1, s: 0, r: 0 },
  ]);
});

// ---------- byDay() ----------

test('byDay: newest first; days without any w (or outside the window) are omitted', () => {
  const l = log({
    '2026-11-20': { 'a/1': c(1) },
    '2026-11-25': { 'a/1': c(2) },
    '2026-11-24': { 'a/1': c(0, 3, 4) }, // no w → no day
    '2026-11-23': { 'b/1': c(1) },
    '2026-11-18': { 'a/1': c(5) }, // today-7 → out of a 7-day window
  });
  assert.deepEqual(
    byDay(l, { today: TODAY, days: 7 }).map((d) => d.day),
    ['2026-11-25', '2026-11-23', '2026-11-20'],
  );
});

test('byDay: each day has the rows of that day only, in the rows() order, with days = [that day]', () => {
  const l = log({
    '2026-11-25': { 'b/x': c(2, 0, 0), 'a/x': c(2, 0, 2), 'c/x': c(0, 0, 3), 'd/x': c(4, 1, 0) },
    '2026-11-24': { 'a/x': c(9) },
  });
  const [today] = byDay(l, { today: TODAY, days: 7 });
  assert.equal(today.day, '2026-11-25');
  assert.deepEqual(today.rows, [
    { key: 'd/x', w: 4, s: 1, r: 0, n: 5, days: [{ day: '2026-11-25', w: 4, s: 1, r: 0 }] },
    { key: 'b/x', w: 2, s: 0, r: 0, n: 2, days: [{ day: '2026-11-25', w: 2, s: 0, r: 0 }] },
    { key: 'a/x', w: 2, s: 0, r: 2, n: 4, days: [{ day: '2026-11-25', w: 2, s: 0, r: 2 }] },
  ]);
});

test('byDay: days=1 is today only; empty log → []', () => {
  const l = log({ '2026-11-25': { 'a/1': c(1) }, '2026-11-24': { 'a/1': c(1) } });
  assert.deepEqual(
    byDay(l, { today: TODAY, days: 1 }).map((d) => d.day),
    ['2026-11-25'],
  );
  assert.deepEqual(byDay({ days: {}, ex: {} }, { today: TODAY, days: 30 }), []);
});

test('rows and byDay do not change the log they read', () => {
  const l = log({ '2026-11-25': { 'b/1': c(1), 'a/1': c(2, 1, 1) } });
  const before = JSON.stringify(l);
  rows(l, { today: TODAY, days: 7 });
  byDay(l, { today: TODAY, days: 7 });
  assert.equal(JSON.stringify(l), before);
});

// ---------- rows() stamps and isFixed (.pi/plan-exam-review.md §1–§2) ----------
// Counters written { w, s, r } as in the plan; stamps lr / lw = seconds since UTC midnight.

const st = (w, s, r, stamps = {}) => ({ r, s, w, ...stamps });
const YDAY = '2026-11-24';
// The row of key 'a/1' over 30 days: an older wrong (so the key is a row at all) + `latest` today.
const rowWith = (latest, older = st(1, 0, 0)) =>
  rows(log({ [TODAY]: { 'a/1': latest }, '2026-11-20': { 'a/1': older } }), { today: TODAY, days: 30 })[0];
const fixed = (row) => (need(), M.isFixed(row));

test('rows: row.days carry lr / lw when present, nothing extra when absent', () => {
  const l = log({ [TODAY]: { 'a/1': st(1, 0, 1, { lr: 200, lw: 100 }) }, [YDAY]: { 'a/1': st(1, 0, 0) } });
  assert.deepEqual(rows(l, { today: TODAY, days: 7 })[0].days, [
    { day: TODAY, w: 1, s: 0, r: 1, lr: 200, lw: 100 },
    { day: YDAY, w: 1, s: 0, r: 0 },
  ]);
});

test('isFixed without stamps (old data): only a latest day of clean rights fixes', () => {
  assert.equal(fixed(rowWith(st(0, 0, 1))), true, '{w0,s0,r1}');
  assert.equal(fixed(rowWith(st(0, 1, 0))), false, '{w0,s1,r0}: a hint does not fix');
  assert.equal(fixed(rowWith(st(0, 1, 1))), false, '{w0,s1,r1}: order unknown');
  assert.equal(fixed(rowWith(st(1, 0, 20))), false, '{w1,s0,r20}: order unknown');
  assert.equal(fixed(rowWith(st(1, 0, 0))), false, '{w1}');
});

test('isFixed with stamps: the last answer decides — a same-day fix counts, a later wrong or hint reopens', () => {
  assert.equal(fixed(rowWith(st(1, 0, 1, { lw: 100, lr: 200 }))), true, 'wrong then right today');
  assert.equal(fixed(rowWith(st(1, 0, 1, { lw: 300, lr: 200 }))), false, 'right then wrong');
  assert.equal(fixed(rowWith(st(0, 1, 1, { lw: 300, lr: 200 }))), false, 'right then a hint');
  assert.equal(fixed(rowWith(st(0, 1, 1, { lw: 300, lr: 400 }))), true, 'hint then clean right');
  assert.equal(fixed(rowWith(st(1, 0, 1, { lw: 200, lr: 200 }))), false, 'same second: lr > lw is required');
});

test('isFixed with one stamp: only lr (no w / s that day) → fixed; only lw → not fixed', () => {
  assert.equal(fixed(rowWith(st(0, 0, 2, { lr: 100 }))), true);
  assert.equal(fixed(rowWith(st(1, 0, 0, { lw: 100 }))), false);
  assert.equal(fixed(rowWith(st(0, 1, 0, { lw: 100 }))), false);
  // lr only but w / s that day without lw (a wrong logged before the stamps existed): order unknown → not fixed (fixer decision)
  assert.equal(fixed(rowWith(st(1, 0, 1, { lr: 100 }))), false);
  assert.equal(fixed(rowWith(st(0, 1, 1, { lr: 100 }))), false);
});

test('isFixed judges the newest non-empty day: an older fix is reopened by a newer wrong; an all-zero newer day is ignored', () => {
  const reopened = rows(log({ [TODAY]: { 'a/1': st(1, 0, 0, { lw: 10 }) }, [YDAY]: { 'a/1': st(1, 0, 1, { lw: 10, lr: 20 }) } }), {
    today: TODAY,
    days: 30,
  })[0];
  assert.equal(fixed(reopened), false);
  const zeroToday = rows(log({ [TODAY]: { 'a/1': st(0, 0, 0) }, [YDAY]: { 'a/1': st(1, 0, 1, { lw: 10, lr: 20 }) } }), {
    today: TODAY,
    days: 30,
  })[0];
  assert.equal(fixed(zeroToday), true);
  // A hand-made row whose first day is all zero: still the next day decides.
  assert.equal(
    fixed({
      days: [
        { day: TODAY, w: 0, s: 0, r: 0 },
        { day: YDAY, w: 0, s: 0, r: 1 },
      ],
    }),
    true,
  );
  assert.equal(
    fixed({
      days: [
        { day: TODAY, w: 0, s: 0, r: 0 },
        { day: YDAY, w: 1, s: 0, r: 0 },
      ],
    }),
    false,
  );
  assert.equal(fixed({ days: [] }), false);
});
