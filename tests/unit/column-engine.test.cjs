'use strict';

// ColumnEngine contract: .pi/plan-column-math.md «Engine contract».
// Expected values below are computed by hand from that contract, not taken from the engine.

const test = require('node:test');
const assert = require('node:assert/strict');

require('../../games/column-math/engine.js');
const C = globalThis.ColumnEngine;

const seeded = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const SEEDS = 500;
const rounds = Array.from({ length: SEEDS }, (_, i) => C.round(seeded(i + 1)));
const show = (r) => r.map((t) => `${t.a}${t.op}${t.b}`).join(' ');
const digit = (n, i) => Math.floor(n / 10 ** i) % 10;
const len = (n) => String(n).length;

// Column-by-column facts straight from the contract's wording.
const hasCarry = (a, b) => {
  let c = 0;
  for (let i = 0; i < 4; i++) {
    c = digit(a, i) + digit(b, i) + c >= 10 ? 1 : 0;
    if (c) return true;
  }
  return false;
};
const borrows = (a, b) => {
  const out = [];
  let br = 0;
  for (let i = 0; i < 4; i++) {
    br = digit(a, i) - br - digit(b, i) < 0 ? 1 : 0;
    out.push(br);
  }
  return out;
};
// «zeros» task: a has a 0 in the tens or hundreds place and the borrow passes through it
// (the column to its right borrowed from it).
const isZeros = (a, b) => {
  const br = borrows(a, b);
  return [1, 2].some((p) => digit(a, p) === 0 && br[p - 1] === 1);
};

const mul = (a, b) => ({ op: '×', a, b, answer: a * b });
const add = (a, b) => ({ op: '+', a, b, answer: a + b });
const sub = (a, b) => ({ op: '-', a, b, answer: a - b });

// ---------- round composition ----------

test('round: 12 tasks — 6 ×, 3 +, 3 −', () => {
  for (const r of rounds) {
    assert.equal(r.length, 12);
    const n = (op) => r.filter((t) => t.op === op).length;
    assert.deepEqual([n('×'), n('+'), n('-')], [6, 3, 3], show(r));
  }
});

test('round: the same rnd gives the same round (uses the rnd passed in)', () => {
  assert.deepEqual(C.round(seeded(42)), C.round(seeded(42)));
});

test('round: no op three times in a row', () => {
  for (const r of rounds) {
    for (let i = 2; i < r.length; i++) {
      assert.ok(!(r[i].op === r[i - 1].op && r[i].op === r[i - 2].op), show(r));
    }
  }
});

test('round: interleaving varies — × is not always at the same positions', () => {
  const patterns = new Set(rounds.map((r) => r.map((t) => (t.op === '×' ? 'x' : 'o')).join('')));
  assert.ok(patterns.size >= 10, `${patterns.size} patterns`);
});

test('round: no duplicate (op, a, b)', () => {
  for (const r of rounds) {
    const keys = r.map((t) => `${t.op}|${t.a}|${t.b}`);
    assert.equal(new Set(keys).size, 12, show(r));
  }
});

test('round: even a constant rnd gives a valid round — no duplicates, 6/3/3, no triple', () => {
  for (const v of [0, 0.5, 0.999999]) {
    const r = C.round(() => v);
    assert.equal(r.length, 12);
    assert.equal(new Set(r.map((t) => `${t.op}|${t.a}|${t.b}`)).size, 12, show(r));
    assert.deepEqual(
      ['×', '+', '-'].map((op) => r.filter((t) => t.op === op).length),
      [6, 3, 3],
    );
    for (let i = 2; i < 12; i++) assert.ok(!(r[i].op === r[i - 1].op && r[i].op === r[i - 2].op), show(r));
  }
});

test('round: every answer is right and an integer', () => {
  for (const r of rounds) {
    for (const t of r) {
      const want = t.op === '+' ? t.a + t.b : t.op === '-' ? t.a - t.b : t.a * t.b;
      assert.ok(Number.isInteger(t.a) && Number.isInteger(t.b), show([t]));
      assert.equal(t.answer, want, show([t]));
    }
  }
});

// ---------- + ----------

test('+: operands 100–9999, at least one 4-digit, at least one carry', () => {
  for (const r of rounds) {
    for (const t of r.filter((x) => x.op === '+')) {
      for (const x of [t.a, t.b]) assert.ok(x >= 100 && x <= 9999, show([t]));
      assert.ok(t.a >= 1000 || t.b >= 1000, `no 4-digit operand: ${show([t])}`);
      assert.ok(hasCarry(t.a, t.b), `no carry: ${show([t])}`);
    }
  }
});

test('+: operands are mostly 4-digit (~0.7) but 3-digit ones do come up', () => {
  const ops = rounds.flatMap((r) => r.filter((t) => t.op === '+').flatMap((t) => [t.a, t.b]));
  const share = ops.filter((x) => x >= 1000).length / ops.length;
  assert.ok(share > 0.6 && share < 0.88, String(share));
});

// ---------- − ----------

test('−: a 1000–9999, b 100–9999, answer ≥ 1, at least one borrow', () => {
  for (const r of rounds) {
    for (const t of r.filter((x) => x.op === '-')) {
      assert.ok(t.a >= 1000 && t.a <= 9999, show([t]));
      assert.ok(t.b >= 100 && t.b <= 9999, show([t]));
      assert.ok(t.answer >= 1, show([t]));
      assert.ok(borrows(t.a, t.b).includes(1), `no borrow: ${show([t])}`);
    }
  }
});

test('−: exactly one «zeros» task per round, keyed sub-zero; the other two keyed sub', () => {
  for (const r of rounds) {
    const subs = r.filter((t) => t.op === '-');
    const zeros = subs.filter((t) => isZeros(t.a, t.b));
    assert.equal(zeros.length, 1, show(subs));
    assert.equal(C.key(zeros[0]), 'sub-zero', show(zeros));
    for (const t of subs.filter((x) => x !== zeros[0])) assert.equal(C.key(t), 'sub', show([t]));
  }
});

// ---------- × ----------

test('×: a 100–9999, b 0–9', () => {
  for (const r of rounds) {
    for (const t of r.filter((x) => x.op === '×')) {
      assert.ok(t.a >= 100 && t.a <= 9999, show([t]));
      assert.ok(t.b >= 0 && t.b <= 9, show([t]));
    }
  }
});

test('×: a is mostly 4-digit (~0.7), 3-digit ones do come up', () => {
  const as = rounds.flatMap((r) => r.filter((t) => t.op === '×').map((t) => t.a));
  const share = as.filter((x) => x >= 1000).length / as.length;
  assert.ok(share > 0.6 && share < 0.8, String(share));
});

test('×: b 6–9 about twice as often as b 2–5', () => {
  const seen = {};
  for (const r of rounds) for (const t of r) if (t.op === '×') seen[t.b] = (seen[t.b] || 0) + 1;
  const hi = [6, 7, 8, 9].map((b) => seen[b] || 0);
  const lo = [2, 3, 4, 5].map((b) => seen[b] || 0);
  const ratio = hi.reduce((s, x) => s + x) / lo.reduce((s, x) => s + x);
  assert.ok(ratio > 1.6 && ratio < 2.5, `${ratio} ${JSON.stringify(seen)}`);
  // every 2–5 value shows up, and each 6–9 value beats each 2–5 value
  for (const h of hi) for (const l of lo) assert.ok(l > 0 && h > l * 1.3, JSON.stringify(seen));
});

test('×: at most one b ∈ {0, 1} per round; about a third of rounds have one', () => {
  let withOne = 0;
  const which = new Set();
  for (const r of rounds) {
    const easy = r.filter((t) => t.op === '×' && t.b <= 1);
    assert.ok(easy.length <= 1, show(r));
    if (easy.length) {
      withOne++;
      which.add(easy[0].b);
    }
  }
  const share = withOne / SEEDS;
  assert.ok(share > 0.2 && share < 0.47, String(share));
  assert.deepEqual([...which].sort(), [0, 1]);
});

// ---------- cells ----------

test('cells: digits of the longest operand + 1; × = digits(a) + 1', () => {
  assert.equal(C.cells(mul(4528, 7)), 5);
  assert.equal(C.cells(mul(123, 9)), 4);
  assert.equal(C.cells(mul(4528, 0)), 5);
  assert.equal(C.cells(add(9999, 9999)), 5);
  assert.equal(C.cells(add(456, 1234)), 5);
  assert.equal(C.cells(add(456, 789)), 4);
  assert.equal(C.cells(sub(4003, 1278)), 5);
  assert.equal(C.cells(sub(1000, 999)), 5);
});

test('cells: on generated tasks = longest operand + 1 and the answer always fits', () => {
  for (const r of rounds) {
    for (const t of r) {
      const want = (t.op === '×' ? len(t.a) : Math.max(len(t.a), len(t.b))) + 1;
      assert.equal(C.cells(t), want, show([t]));
      assert.ok(len(t.answer) <= want, show([t]));
    }
  }
});

// ---------- check ----------

test('check: 4528 × 7 = 31696, digits right-to-left', () => {
  const t = mul(4528, 7);
  assert.deepEqual(C.check(t, [6, 9, 6, 1, 3]), { ok: true, wrong: [] });
  assert.deepEqual(C.check(t, [6, 9, 6, 1, null]), { ok: false, wrong: [4] });
  assert.deepEqual(C.check(t, [3, 1, 6, 9, 6]), { ok: false, wrong: [0, 1, 3, 4] }); // written left-to-right
});

test('check: 4003 − 1278 = 2725 — blank beyond the answer, leading zero wrong, blank inside wrong', () => {
  const t = sub(4003, 1278);
  assert.deepEqual(C.check(t, [5, 2, 7, 2, null]), { ok: true, wrong: [] });
  assert.deepEqual(C.check(t, [5, 2, 7, 2, 0]), { ok: false, wrong: [4] });
  assert.deepEqual(C.check(t, [5, null, 7, 2, null]), { ok: false, wrong: [1] });
  assert.deepEqual(C.check(t, [1, 2, 7, 3, null]), { ok: false, wrong: [0, 3] });
  assert.deepEqual(C.check(t, [null, null, null, null, null]), { ok: false, wrong: [0, 1, 2, 3] });
});

test('check: 9999 + 9999 = 19998 uses every cell', () => {
  const t = add(9999, 9999);
  assert.deepEqual(C.check(t, [8, 9, 9, 9, 1]), { ok: true, wrong: [] });
  assert.deepEqual(C.check(t, [8, 9, 9, 9, null]), { ok: false, wrong: [4] });
});

test('check: × 0 = 0 — a single 0 in the units, the rest blank', () => {
  const t = mul(4528, 0);
  assert.deepEqual(C.check(t, [0, null, null, null, null]), { ok: true, wrong: [] });
  assert.deepEqual(C.check(t, [null, null, null, null, null]), { ok: false, wrong: [0] });
  assert.deepEqual(C.check(t, [0, 0, null, null, null]), { ok: false, wrong: [1] });
});

test('check: × 1 copies a', () => {
  assert.deepEqual(C.check(mul(705, 1), [5, 0, 7, null]), { ok: true, wrong: [] });
});

// ---------- carries ----------

test('carries +: the carry INTO column i', () => {
  assert.deepEqual(C.carries(add(9999, 9999)), [0, 1, 1, 1, 1]);
  assert.deepEqual(C.carries(add(456, 1234)), [0, 1, 0, 0, 0]); // 1690
  assert.deepEqual(C.carries(add(3070, 2050)), [0, 0, 1, 0, 0]); // 5120
});

test('carries ×: the carry INTO column i', () => {
  assert.deepEqual(C.carries(mul(4528, 7)), [0, 5, 1, 3, 3]);
  assert.deepEqual(C.carries(mul(999, 9)), [0, 8, 8, 8]); // 8991
  assert.deepEqual(C.carries(mul(4528, 0)), [0, 0, 0, 0, 0]);
  assert.deepEqual(C.carries(mul(1234, 1)), [0, 0, 0, 0, 0]);
});

test('carries −: 1 where column i borrowed', () => {
  assert.deepEqual(C.carries(sub(4003, 1278)), [1, 1, 1, 0, 0]);
  assert.deepEqual(C.carries(sub(5432, 1234)), [1, 1, 0, 0, 0]); // 4198
  assert.deepEqual(C.carries(sub(7000, 2468)), [1, 1, 1, 0, 0]); // 4532
  assert.deepEqual(C.carries(sub(5302, 1251)), [0, 1, 0, 0, 0]); // 4051
});

test('carries: length = cells and they reproduce the answer on generated tasks', () => {
  for (const r of rounds) {
    for (const t of r) {
      const c = C.carries(t);
      const n = C.cells(t);
      assert.equal(c.length, n, show([t]));
      if (t.op !== '-') assert.equal(c[0], 0, show([t]));
      else assert.equal(c[n - 1], 0, `${show([t])}: borrow past the top column`);
      for (let i = 0; i < n; i++) {
        const into = t.op === '-' ? (i ? c[i - 1] : 0) : c[i];
        let v;
        if (t.op === '+') v = digit(t.a, i) + digit(t.b, i) + into;
        else if (t.op === '×') v = digit(t.a, i) * t.b + into;
        else v = digit(t.a, i) - into - digit(t.b, i) + 10 * c[i];
        assert.equal(t.op === '-' ? v : v % 10, digit(t.answer, i), `${show([t])} column ${i}`);
        if (t.op !== '-' && i + 1 < n) assert.equal(c[i + 1], Math.floor(v / 10), `${show([t])} column ${i}`);
      }
    }
  }
});

// ---------- key / coin ----------

test('key: add, sub, sub-zero, mul-<b>', () => {
  assert.equal(C.key(add(456, 1234)), 'add');
  assert.equal(C.key(sub(5432, 1234)), 'sub');
  assert.equal(C.key(sub(4003, 1278)), 'sub-zero');
  assert.equal(C.key(sub(5020, 1347)), 'sub-zero'); // 0 in the hundreds
  assert.equal(C.key(sub(7000, 2468)), 'sub-zero');
  assert.equal(C.key(mul(4528, 7)), 'mul-7');
  assert.equal(C.key(mul(4528, 0)), 'mul-0');
  assert.equal(C.key(mul(4528, 1)), 'mul-1');
});

test('key: a zero the borrow does not pass through is not a zeros task', () => {
  // 5302 − 1251: the tens 0 borrows itself, units did not borrow from it
  assert.equal(C.key(sub(5302, 1251)), 'sub');
});

test('key: generated + and × tasks', () => {
  for (const r of rounds) {
    for (const t of r) {
      if (t.op === '+') assert.equal(C.key(t), 'add');
      if (t.op === '×') assert.equal(C.key(t), `mul-${t.b}`);
    }
  }
});

test('coin: 0.5 for ×0 and ×1, else 1', () => {
  assert.equal(C.coin(mul(4528, 0)), 0.5);
  assert.equal(C.coin(mul(4528, 1)), 0.5);
  assert.equal(C.coin(mul(4528, 2)), 1);
  assert.equal(C.coin(mul(4528, 9)), 1);
  assert.equal(C.coin(add(456, 1234)), 1);
  assert.equal(C.coin(sub(4003, 1278)), 1);
  assert.equal(C.coin(sub(5432, 1234)), 1);
});
