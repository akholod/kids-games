// Review round of logged mistakes: KFExam.reviewPlan(unit, log, today, eligible?) → { count, tasks }.
// Expected values: .pi/plan-exam-review.md §3 (30-day rows minus fixed minus unknown/unplayable; count = all eligible;
// top 8 by rank; interleave stations: the largest remaining group other than the previous station, tie → the group
// whose first task ranks higher; a station repeats only when no other group is left).
import test from 'node:test';
import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const read = (rel) => fs.readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), 'utf8');
const boot = () => {
  const sb = { console, KF: { lang: 'uk', i18n: () => (key) => key } };
  sb.window = sb;
  vm.createContext(sb);
  for (const f of ['shared/mistakes.js', 'shared/exam/exam.js', 'shared/exam/types.js']) {
    vm.runInContext(read(f), sb, { filename: f });
  }
  return sb;
};
const { KFExam } = boot();
const plain = (x) => JSON.parse(JSON.stringify(x));
const plan = (...a) => {
  assert.equal(typeof KFExam.reviewPlan, 'function', 'KFExam.reviewPlan is missing');
  return plain(KFExam.reviewPlan(...a));
};

const TODAY = '2026-11-25';
const day = (offset) => new Date(Date.parse(`${TODAY}T00:00:00Z`) + offset * 864e5).toISOString().slice(0, 10);
const c = (w, s = 0, r = 0, stamps = {}) => ({ r, s, w, ...stamps });

const tf = (id, q = `Q ${id}`) => ({ id, type: 'tf', q, truth: true });
/** A unit with stations { id: [taskIds] }; every task a tf with an explicit id, so its log key is `<station>/<id>`. */
const unitOf = (spec) => ({
  slug: 'demo',
  title: 'Demo',
  practice: { strikes: 3 },
  stations: Object.entries(spec).map(([id, ids]) => ({ id, title: id, icon: '•', intro: id, tasks: ids.map((t) => tf(t)) })),
  exam: { perStation: 1 },
});
const logOf = (days) => ({ days, ex: {} });
const keys = (p) => p.tasks.map((t) => `${t.station}/${t.id}`);

// ---------- pool ----------

test('empty log → count 0, no tasks', () => {
  assert.deepEqual(plan(unitOf({ a: ['t1'] }), logOf({}), TODAY), { count: 0, tasks: [] });
});

test('one wrong task → a one-task round (no minimum), tagged with its station, content as authored', () => {
  const p = plan(unitOf({ a: ['t1', 't2'], b: ['t3'] }), logOf({ [TODAY]: { 'b/t3': c(1) } }), TODAY);
  assert.equal(p.count, 1);
  assert.deepEqual(p.tasks, [{ id: 't3', type: 'tf', q: 'Q t3', truth: true, station: 'b' }]);
});

test('only right answers in 30 days → not a candidate; a hint-only history neither (no w)', () => {
  const l = logOf({ [TODAY]: { 'a/t1': c(0, 0, 3), 'a/t2': c(0, 2, 0) }, [day(-3)]: { 'a/t3': c(2) } });
  const p = plan(unitOf({ a: ['t1', 't2', 't3'] }), l, TODAY);
  assert.deepEqual(keys(p), ['a/t3']);
  assert.equal(p.count, 1);
});

test('the 30-day window: a wrong on today−29 is in, on today−30 is out', () => {
  const l = logOf({ [day(-29)]: { 'a/t1': c(1) }, [day(-30)]: { 'a/t2': c(5) } });
  const p = plan(unitOf({ a: ['t1', 't2'] }), l, TODAY);
  assert.deepEqual(keys(p), ['a/t1']);
  assert.equal(p.count, 1);
});

test('fixed tasks leave the pool (latest clean right), unfixed stay: hint after the fix, wrong after the fix, old data', () => {
  const l = logOf({
    [TODAY]: {
      'a/fixed': c(1, 0, 1, { lw: 100, lr: 200 }), // wrong then right today
      'a/hint': c(0, 1, 1, { lw: 300, lr: 200 }), // right then a hint
      'a/again': c(1, 0, 1, { lw: 300, lr: 200 }), // right then wrong
    },
    [day(-1)]: { 'a/fixed': c(2), 'a/hint': c(1), 'a/old': c(1, 0, 20), 'a/oldfix': c(3) },
    [day(-2)]: {},
  });
  l.days[TODAY]['a/oldfix'] = c(0, 0, 1); // no stamps: a day of clean rights only
  const p = plan(unitOf({ a: ['fixed', 'hint', 'again', 'old', 'oldfix'] }), l, TODAY);
  assert.deepEqual(keys(p).sort(), ['a/again', 'a/hint', 'a/old']);
  assert.equal(p.count, 3);
});

test('unknown keys (task removed, station removed) and an edited task (its hash changed) are dropped before count', () => {
  const plainTask = { type: 'tf', q: 'El sol es una estrella.', truth: true }; // no id: the key is a hash
  const unit = unitOf({ a: ['t1'] });
  unit.stations[0].tasks.push(plainTask);
  const liveKey = KFExam.taskId(plainTask, 'a');
  const editedKey = KFExam.taskId({ ...plainTask, q: 'El sol es un planeta.' }, 'a');
  assert.notEqual(liveKey, editedKey);
  const l = logOf({ [TODAY]: { 'a/gone': c(9), 'zz/t1': c(8), [editedKey]: c(7), [liveKey]: c(2), 'a/t1': c(1) } });
  const p = plan(unit, l, TODAY);
  assert.equal(p.count, 2);
  assert.deepEqual(
    p.tasks.map((t) => KFExam.taskId(t, t.station)),
    [liveKey, 'a/t1'],
  );
});

test('the eligible filter is applied before count and before the top 8', () => {
  const ids = Array.from({ length: 9 }, (_, i) => `t${i + 1}`);
  const day0 = Object.fromEntries(ids.map((id, i) => [`a/${id}`, c(20 - i)])); // t1 ranks first
  const p = plan(unitOf({ a: ids }), logOf({ [TODAY]: day0 }), TODAY, (t) => t.id !== 't2');
  assert.equal(p.count, 8);
  assert.deepEqual(keys(p), ['a/t1', 'a/t3', 'a/t4', 'a/t5', 'a/t6', 'a/t7', 'a/t8', 'a/t9']);
});

// ---------- size and order ----------

test('10 eligible → count 10, the round is the top 8 by rank (w desc, then w/n desc, then key asc)', () => {
  const ids = Array.from({ length: 10 }, (_, i) => `t${i + 1}`);
  const l = logOf({
    [TODAY]: {
      'a/t1': c(10),
      'a/t2': c(9),
      'a/t3': c(8),
      'a/t4': c(7),
      'a/t5': c(6),
      'a/t6': c(5),
      'a/t7': c(4),
      'a/t9': c(3), // same w as t8 but n 3 < 6 → higher rate → ranks above t8
      'a/t8': c(3, 0, 3),
      'a/t10': c(3, 0, 3), // ties t8 on w and rate → key asc: 'a/t10' < 'a/t8' → t10 8th, t8 9th
    },
  });
  const p = plan(unitOf({ a: ids }), l, TODAY);
  assert.equal(p.count, 10);
  assert.deepEqual(keys(p), ['a/t1', 'a/t2', 'a/t3', 'a/t4', 'a/t5', 'a/t6', 'a/t7', 'a/t9']);
});

test('interleave A,A,B,B,C (rank order) → A,B,A,B,C; each station keeps its rank order', () => {
  const l = logOf({ [TODAY]: { 'a/a1': c(9), 'a/a2': c(8), 'b/b1': c(7), 'b/b2': c(6), 'c/c1': c(5) } });
  const p = plan(unitOf({ a: ['a1', 'a2'], b: ['b1', 'b2'], c: ['c1'] }), l, TODAY);
  assert.deepEqual(keys(p), ['a/a1', 'b/b1', 'a/a2', 'b/b2', 'c/c1']);
});

test('interleave A,A,A,A,B → A,B,A,A,A (a station repeats only when no other is left)', () => {
  const l = logOf({ [TODAY]: { 'a/a1': c(9), 'a/a2': c(8), 'a/a3': c(7), 'a/a4': c(6), 'b/b1': c(5) } });
  const p = plan(unitOf({ a: ['a1', 'a2', 'a3', 'a4'], b: ['b1'] }), l, TODAY);
  assert.deepEqual(keys(p), ['a/a1', 'b/b1', 'a/a2', 'a/a3', 'a/a4']);
});

test('interleave: the largest group goes first even when another station has the top task', () => {
  const l = logOf({ [TODAY]: { 'b/b1': c(9), 'a/a1': c(8), 'a/a2': c(7), 'a/a3': c(6) } });
  const p = plan(unitOf({ a: ['a1', 'a2', 'a3'], b: ['b1'] }), l, TODAY);
  assert.deepEqual(keys(p), ['a/a1', 'b/b1', 'a/a2', 'a/a3']);
});

test('interleave tie between equal groups: the group whose next task ranks higher', () => {
  // ranks: a1, b1, c1, a2 → a (largest) · then b vs c (b1 ranks higher) · then a vs c, not b: c1 ranks above a2 · a2
  const l = logOf({ [TODAY]: { 'a/a1': c(9), 'b/b1': c(8), 'c/c1': c(7), 'a/a2': c(6) } });
  const p = plan(unitOf({ a: ['a1', 'a2'], b: ['b1'], c: ['c1'] }), l, TODAY);
  assert.deepEqual(keys(p), ['a/a1', 'b/b1', 'c/c1', 'a/a2']);
});

test('interleave works on the top 8 only: the 9th-ranked task’s station does not take part', () => {
  const l = logOf({
    [TODAY]: {
      'a/a1': c(20),
      'a/a2': c(19),
      'a/a3': c(18),
      'a/a4': c(17),
      'a/a5': c(16),
      'a/a6': c(15),
      'a/a7': c(14),
      'a/a8': c(13),
      'b/b1': c(1),
    },
  });
  const p = plan(unitOf({ a: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8'], b: ['b1'] }), l, TODAY);
  assert.equal(p.count, 9);
  assert.deepEqual(keys(p), ['a/a1', 'a/a2', 'a/a3', 'a/a4', 'a/a5', 'a/a6', 'a/a7', 'a/a8']);
});

test('reviewPlan does not change the unit or the log', () => {
  const unit = unitOf({ a: ['a1', 'a2'], b: ['b1'] });
  const l = logOf({ [TODAY]: { 'a/a1': c(2), 'b/b1': c(1, 0, 1, { lw: 5, lr: 1 }) } });
  const before = JSON.stringify([unit, l]);
  plan(unit, l, TODAY);
  assert.equal(JSON.stringify([unit, l]), before);
});

test('default eligible: a generic label task with no scene name or no labels is not playable → dropped before count', () => {
  const unit = unitOf({ a: ['t1'] });
  unit.stations[0].tasks.push(
    { id: 'lab-ok', type: 'label', q: 'L', scene: 'map', labels: [{ id: 'x', text: 'X' }] },
    { id: 'lab-noscene', type: 'label', q: 'L', scene: '', labels: [{ id: 'x', text: 'X' }] },
    { id: 'lab-nolabels', type: 'label', q: 'L', scene: 'map', labels: [] },
  );
  const l = logOf({ [TODAY]: { 'a/lab-noscene': c(9), 'a/lab-nolabels': c(8), 'a/lab-ok': c(2), 'a/t1': c(1) } });
  const p = plan(unit, l, TODAY);
  assert.equal(p.count, 2);
  assert.deepEqual(keys(p), ['a/lab-ok', 'a/t1']);
});

// ---------- spaced return (.pi/plan-review-reminder.md §2): pool = KFMistakes.reviewRows (unfixed, then due by oldest dueDay) ----------

const fixedOn = (w = 1) => c(w, 0, 1, { lw: 100, lr: 200 }); // wrong then clean that day → level 1, due the next day

test('a task fixed yesterday is due today → back in the pool; fixed today (not due yet) stays out', () => {
  const l = logOf({ [day(-1)]: { 'a/due': fixedOn() }, [TODAY]: { 'a/today': fixedOn(5) } });
  const p = plan(unitOf({ a: ['due', 'today'] }), l, TODAY);
  assert.equal(p.count, 1);
  assert.deepEqual(keys(p), ['a/due']);
});

test('unfixed before due (even with a lower w), due by oldest due day, then cap 8; count = the whole pool', () => {
  // due rows: fixed on day(-k) → due day(-k+1); d1 is the newest due and has the highest w
  const days = {
    [TODAY]: { 'a/u1': c(1), 'a/u2': c(2) },
    [day(-1)]: { 'a/d1': fixedOn(9) },
    [day(-2)]: { 'a/d2': fixedOn(8) },
    [day(-3)]: { 'a/d3': fixedOn(7) },
    [day(-4)]: { 'a/d4': fixedOn(6) },
    [day(-5)]: { 'a/d5': fixedOn(5) },
    [day(-6)]: { 'a/d6': fixedOn(4) },
    [day(-7)]: { 'a/d7': fixedOn(3) },
  };
  const p = plan(unitOf({ a: ['u1', 'u2', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7'] }), logOf(days), TODAY);
  assert.equal(p.count, 9);
  assert.deepEqual(keys(p), ['a/u2', 'a/u1', 'a/d7', 'a/d6', 'a/d5', 'a/d4', 'a/d3', 'a/d2']);
});

test('interleave runs on the new order: one task per station → unfixed, oldest due, newer due (not by w)', () => {
  const l = logOf({
    [TODAY]: { 'a/u1': c(1) },
    [day(-10)]: { 'b/old': fixedOn(2) },
    [day(-2)]: { 'c/new': fixedOn(9) },
  });
  const p = plan(unitOf({ a: ['u1'], b: ['old'], c: ['new'] }), l, TODAY);
  assert.deepEqual(keys(p), ['a/u1', 'b/old', 'c/new']);
});

test('a learned task (fixed + returns on day 1, 3, 7) is not in the pool', () => {
  // fixed on day(-12) → return day(-11) (level 2, due day(-8)) → day(-8) (level 3, due day(-1)) → day(-1) → level 4
  const R = c(0, 0, 1, { lr: 200 });
  const l = logOf({ [day(-12)]: { 'a/l': fixedOn() }, [day(-11)]: { 'a/l': R }, [day(-8)]: { 'a/l': R }, [day(-1)]: { 'a/l': R } });
  assert.deepEqual(plan(unitOf({ a: ['l'] }), l, TODAY), { count: 0, tasks: [] });
});
