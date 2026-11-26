// Spaced review schedule (shared/mistakes.js → KFMistakes.reviewState / reviewRows), return after 1 / 3 / 7 UTC days.
// Expected values: .pi/plan-review-reminder.md §1 and the §5 table (D = 2026-11-01; F = wrong then clean that day,
// lw:100 lr:200; R = clean right only). Levels: 0 unfixed · 1 fixed (anchor+1) · 2 (anchor+3) · 3 (anchor+7) · 4 learned.
import test from 'node:test';
import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const FILE = 'shared/mistakes.js';
const sb = { console, KF: { lang: 'uk', i18n: () => (key) => key } };
sb.window = sb;
vm.createContext(sb);
vm.runInContext(fs.readFileSync(fileURLToPath(new URL(`../../${FILE}`, import.meta.url)), 'utf8'), sb, { filename: FILE });
const M = sb.KFMistakes;
const plain = (x) => JSON.parse(JSON.stringify(x));
const need = (name) => assert.equal(typeof M[name], 'function', `KFMistakes.${name} is missing`);

const D = '2026-11-01';
const F = { w: 1, r: 1, lw: 100, lr: 200 }; // wrong, then a clean right later that day
const R = { r: 1, lr: 200 }; // clean right only
const W = { w: 1, lw: 100 }; // wrong only
const log = (days) => ({ days, ex: {} });
/** history = { day: entry } for the one key 'a/k' */
const logK = (history) => log(Object.fromEntries(Object.entries(history).map(([d, e]) => [d, { 'a/k': e }])));
const rowOf = (l, today) => plain(M.rows(l, { today, days: 30 })).find((r) => r.key === 'a/k');
/** reviewState of 'a/k' on `today`; dueDay normalised to null when absent. */
const st = (history, today) => {
  need('reviewState');
  const row = rowOf(logK(history), today);
  assert.ok(row, 'a/k should be a 30-day row');
  const s = plain(M.reviewState(row, today));
  return { level: s.level, status: s.status, dueDay: s.dueDay ?? null };
};
const reviewKeys = (l, today) => (need('reviewRows'), plain(M.reviewRows(l, today)).map((r) => r.key));

// ---------- §5 table ----------

test('D:W, today D → level 0, unfixed', () => {
  const s = st({ [D]: W }, D);
  assert.equal(s.level, 0);
  assert.equal(s.status, 'unfixed');
});

test('D:F, today D → level 1, fixed, due 11-02 (a same-day fix is due the next UTC day)', () => {
  assert.deepEqual(st({ [D]: F }, D), { level: 1, status: 'fixed', dueDay: '2026-11-02' });
});

test('D:F, today 11-02 → level 1, due', () => {
  assert.deepEqual(st({ [D]: F }, '2026-11-02'), { level: 1, status: 'due', dueDay: '2026-11-02' });
});

test('D:F + 11-02:R → level 2, due 11-05 (anchor 11-02 + 3)', () => {
  assert.deepEqual(st({ [D]: F, '2026-11-02': R }, '2026-11-02'), { level: 2, status: 'fixed', dueDay: '2026-11-05' });
});

test('+ 11-04:R (before due) → still level 2, due 11-05: an early clean answer neither advances nor postpones', () => {
  assert.deepEqual(st({ [D]: F, '2026-11-02': R, '2026-11-04': R }, '2026-11-04'), {
    level: 2,
    status: 'fixed',
    dueDay: '2026-11-05',
  });
});

test('+ 11-05:R → level 3, due 11-12 (anchor 11-05 + 7)', () => {
  const h = { [D]: F, '2026-11-02': R, '2026-11-04': R, '2026-11-05': R };
  assert.deepEqual(st(h, '2026-11-05'), { level: 3, status: 'fixed', dueDay: '2026-11-12' });
});

test('level 3: today 11-11 → fixed; today 11-12 → due', () => {
  const h = { [D]: F, '2026-11-02': R, '2026-11-05': R };
  assert.deepEqual(st(h, '2026-11-11'), { level: 3, status: 'fixed', dueDay: '2026-11-12' });
  assert.deepEqual(st(h, '2026-11-12'), { level: 3, status: 'due', dueDay: '2026-11-12' });
});

test('+ 11-12:R → level 4, learned, no dueDay; it stays learned later', () => {
  const h = { [D]: F, '2026-11-02': R, '2026-11-05': R, '2026-11-12': R };
  assert.deepEqual(st(h, '2026-11-12'), { level: 4, status: 'learned', dueDay: null });
  assert.deepEqual(st(h, '2026-11-25'), { level: 4, status: 'learned', dueDay: null });
});

test('clean every day from 11-02: advances only on 11-02, 11-05, 11-12', () => {
  const h = { [D]: F };
  const got = [];
  for (let i = 2; i <= 14; i++) {
    const d = `2026-11-${String(i).padStart(2, '0')}`;
    h[d] = R;
    got.push(`${d.slice(8)}:${st(h, d).level}`);
  }
  assert.deepEqual(got, ['02:2', '03:2', '04:2', '05:3', '06:3', '07:3', '08:3', '09:3', '10:3', '11:3', '12:4', '13:4', '14:4']);
});

test('first return delayed to 11-04 → level 2, due 11-07 (anchor = the return day, not the old due day)', () => {
  assert.deepEqual(st({ [D]: F, '2026-11-04': R }, '2026-11-04'), { level: 2, status: 'fixed', dueDay: '2026-11-07' });
});

test('level 2, then 11-03:W → level 0, unfixed', () => {
  const s = st({ [D]: F, '2026-11-02': R, '2026-11-03': W }, '2026-11-03');
  assert.equal(s.level, 0);
  assert.equal(s.status, 'unfixed');
});

test('level 2, then 11-03:F → reset and fixed again: level 1, due 11-04', () => {
  assert.deepEqual(st({ [D]: F, '2026-11-02': R, '2026-11-03': F }, '2026-11-03'), {
    level: 1,
    status: 'fixed',
    dueDay: '2026-11-04',
  });
});

test('a hint after the clean answer → level 0 (a hint is lw: not clean)', () => {
  const s = st({ [D]: F, '2026-11-02': { r: 1, s: 1, lr: 100, lw: 200 } }, '2026-11-02');
  assert.equal(s.level, 0);
  assert.equal(s.status, 'unfixed');
});

test('a hint-only day after level 2 → level 0', () => {
  const s = st({ [D]: F, '2026-11-02': R, '2026-11-03': { s: 1, lw: 100 } }, '2026-11-03');
  assert.equal(s.level, 0);
  assert.equal(s.status, 'unfixed');
});

test('equal lr / lw (same second) → not clean: level 0', () => {
  const s = st({ [D]: { w: 1, r: 1, lw: 150, lr: 150 } }, D);
  assert.equal(s.level, 0);
  assert.equal(s.status, 'unfixed');
});

test('unstamped mixed wrong / right day → not clean (existing fallback): level 0', () => {
  const s = st({ [D]: { w: 1, r: 1 } }, D);
  assert.equal(s.level, 0);
  assert.equal(s.status, 'unfixed');
});

test('legacy unstamped: a wrong day, then a day of clean rights only → level 1 anchored on that day', () => {
  assert.deepEqual(st({ [D]: { w: 2 }, '2026-11-03': { r: 1 } }, '2026-11-03'), { level: 1, status: 'fixed', dueDay: '2026-11-04' });
});

test('only right history → no review row', () => {
  assert.deepEqual(reviewKeys(logK({ [D]: R, '2026-11-02': R }), '2026-11-02'), []);
});

test('reviewRows window: a wrong on today−29 is in, on today−30 is out', () => {
  const today = '2026-11-30'; // today−29 = 11-01, today−30 = 10-31
  const l = log({ '2026-11-01': { 'a/in': W }, '2026-10-31': { 'a/out': { w: 5, lw: 100 } } });
  assert.deepEqual(reviewKeys(l, today), ['a/in']);
});

test('the original wrong pruned (out of the window), only rights remain → no review row, even if it would be overdue', () => {
  // F on 10-20 then a return on 10-21 → would be level 2 due 10-24; 10-20 and 10-21's wrong are gone from the 30 days
  const l = logK({ '2026-11-05': R, '2026-11-10': R });
  assert.deepEqual(reviewKeys(l, '2026-11-25'), []);
});

test('the window cuts the old wrong but the row stays (a later wrong in the window): schedule from the window only', () => {
  // today 11-30: 10-31 (out) W; 11-01 F → level 1 on 11-01; 11-02 R → level 2, due 11-05 → due on 11-30
  assert.deepEqual(st({ '2026-10-31': W, '2026-11-01': F, '2026-11-02': R }, '2026-11-30'), {
    level: 2,
    status: 'due',
    dueDay: '2026-11-05',
  });
});

// ---------- reviewRows: membership and order ----------

test('reviewRows keeps unfixed + due, drops fixed-not-due and learned', () => {
  const today = '2026-11-12';
  const l = log({
    [D]: { 'a/unfixed': W, 'a/due': F, 'a/learned': F, 'a/fixed': { w: 1, lw: 100 } },
    '2026-11-02': { 'a/learned': R },
    '2026-11-05': { 'a/learned': R },
    '2026-11-12': { 'a/learned': R, 'a/fixed': R }, // a/fixed: fixed today → due 11-13; a/learned → level 4
  });
  assert.deepEqual(reviewKeys(l, today).sort(), ['a/due', 'a/unfixed']);
});

test('reviewRows order: unfixed first (by w), then due by oldest dueDay, then by rank (w desc)', () => {
  const today = '2026-11-20';
  const l = log({
    // due rows (level 1): fixed on their day → dueDay = day + 1
    '2026-11-10': { 'd/new': { w: 9, r: 1, lw: 100, lr: 200 } }, // due 11-11, ranks highest by w
    '2026-11-05': { 'd/old': { w: 1, r: 1, lw: 100, lr: 200 }, 'd/oldB': { w: 3, r: 1, lw: 100, lr: 200 } }, // due 11-06
    // unfixed, lower w than every due row
    '2026-11-19': { 'u/one': { w: 1, lw: 100 }, 'u/two': { w: 2, lw: 100 } },
  });
  assert.deepEqual(reviewKeys(l, today), ['u/two', 'u/one', 'd/oldB', 'd/old', 'd/new']);
});

test('reviewRows rows are full rows (same shape as rows())', () => {
  need('reviewRows');
  const l = logK({ [D]: F });
  assert.deepEqual(plain(M.reviewRows(l, '2026-11-02')), plain(M.rows(l, { today: '2026-11-02', days: 30 })));
});

test('isFixed stays exported and judges only the newest day', () => {
  assert.equal(typeof M.isFixed, 'function');
  assert.equal(M.isFixed({ days: [{ day: D, w: 1, s: 0, r: 1, lw: 100, lr: 200 }] }), true);
  assert.equal(M.isFixed({ days: [{ day: D, w: 1, s: 0, r: 1, lw: 200, lr: 200 }] }), false);
});

test('reviewState / reviewRows do not change the row or the log', () => {
  need('reviewState');
  need('reviewRows');
  const l = logK({ [D]: F, '2026-11-02': R });
  const before = JSON.stringify(l);
  const row = M.rows(l, { today: '2026-11-03', days: 30 })[0];
  const rowBefore = JSON.stringify(row);
  M.reviewState(row, '2026-11-03');
  M.reviewRows(l, '2026-11-03');
  assert.equal(JSON.stringify(l), before);
  assert.equal(JSON.stringify(row), rowBefore);
});
