'use strict';

// ColumnEngine v2 contract: .pi/plan-column-math-2.md «Engine» (modes col / m10 / prob / exam).
// Expected values are computed by hand from the plan (number words, place values, sums), not taken from the engine.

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

const SEEDS = 300;
const roundsOf = (mode) => Array.from({ length: SEEDS }, (_, i) => C.roundFor(mode, seeded(i + 1)));
const M10 = roundsOf('m10');
const PROB = roundsOf('prob');
const EXAM = roundsOf('exam');
const kindOf = (t) => t.kind || 'col';
const j = (x) => JSON.stringify(x);
const CYR = /[Ѐ-ӿ]/;
const calc = (op, a, b) => (op === '+' ? a + b : op === '-' ? a - b : a * b);
/** digits of n right-to-left, padded with null to `cells` */
const cellsOf = (n, cells) => Array.from({ length: cells }, (_, i) => (i < String(n).length ? Math.floor(n / 10 ** i) % 10 : null));

const ADD_SUB = ['total', 'left', 'change', 'more', 'fewer', 'diff'];
const MUL = ['groups', 'price', 'double', 'triple', 'times', 'combos', 'laps'];
const TWO = ['buy-change', 'boxes-left', 'double-total', 'groups-plus', 'more-total'];
const TPL_OPS = {
  total: ['+'],
  left: ['-'],
  change: ['-'],
  more: ['+'],
  fewer: ['-'],
  diff: ['-'],
  groups: ['×'],
  price: ['×'],
  double: ['×'],
  triple: ['×'],
  times: ['×'],
  combos: ['×'],
  laps: ['×'],
  'buy-change': ['×', '-'],
  'boxes-left': ['×', '-'],
  'double-total': ['×', '+'],
  'groups-plus': ['×', '+'],
  'more-total': ['+', '+'],
};
const probKind = (t) => (t.steps.length === 2 ? 'two' : t.steps[0].op === '×' ? 'mul' : 'addsub');

// ---------- roundFor: composition ----------

test('roundFor col = round (12 column tasks, 6/3/3)', () => {
  const r = C.roundFor('col', seeded(7));
  assert.deepEqual(r, C.round(seeded(7)));
  assert.equal(r.length, 12);
});

test('roundFor: same rnd → same round, for every mode', () => {
  for (const mode of ['col', 'm10', 'prob', 'exam']) {
    assert.deepEqual(C.roundFor(mode, seeded(42)), C.roundFor(mode, seeded(42)), mode);
  }
});

test('roundFor m10: 12 tasks — 5 product, 3 factor, 2 words, 2 units; no repeated task', () => {
  for (const r of M10) {
    assert.equal(r.length, 12);
    const n = (f) => r.filter((t) => t.kind === 'm10' && t.form === f).length;
    assert.deepEqual([n('product'), n('factor'), n('words'), n('units')], [5, 3, 2, 2], j(r));
    const ids = r.map((t) => `${t.form}|${t.a}|${t.b}`);
    assert.equal(new Set(ids).size, 12, j(ids));
  }
});

test('roundFor prob: 6 problems — 2 add/sub one-step, 2 × one-step, 2 two-step; no template twice', () => {
  for (const r of PROB) {
    assert.equal(r.length, 6);
    assert.ok(r.every((t) => t.kind === 'prob'));
    const n = (k) => r.filter((t) => probKind(t) === k).length;
    assert.deepEqual([n('addsub'), n('mul'), n('two')], [2, 2, 2], j(r.map((t) => t.tpl)));
    assert.equal(new Set(r.map((t) => t.tpl)).size, 6, j(r.map((t) => t.tpl)));
  }
});

test('roundFor exam: 10 — 4 column ×, 3 m10, 3 problems (1 add/sub, 1 ×, 1 two-step)', () => {
  for (const r of EXAM) {
    assert.equal(r.length, 10);
    const cols = r.filter((t) => kindOf(t) === 'col');
    assert.equal(cols.length, 4, j(r));
    for (const t of cols) {
      assert.equal(t.op, '×', j(t));
      assert.ok(t.b >= 0 && t.b <= 9, j(t));
      assert.equal(t.answer, t.a * t.b, j(t));
    }
    assert.equal(r.filter((t) => t.kind === 'm10').length, 3, j(r));
    const probs = r.filter((t) => t.kind === 'prob');
    assert.deepEqual(probs.map(probKind).sort(), ['addsub', 'mul', 'two'], j(probs.map((t) => t.tpl)));
  }
});

test('roundFor exam: no kind three in a row; no repeated task', () => {
  for (const r of EXAM) {
    const k = r.map(kindOf);
    for (let i = 2; i < k.length; i++) assert.ok(!(k[i] === k[i - 1] && k[i] === k[i - 2]), k.join(' '));
    const ids = r.map((t) => (t.kind === 'prob' ? `p|${t.tpl}` : `${kindOf(t)}|${t.form || t.op}|${t.a}|${t.b}`));
    assert.equal(new Set(ids).size, 10, j(ids));
  }
});

test('roundFor exam: interleaving varies between rounds', () => {
  const patterns = new Set(EXAM.map((r) => r.map((t) => kindOf(t)[0]).join('')));
  assert.ok(patterns.size >= 10, `${patterns.size} patterns`);
});

test('roundFor: a constant rnd still gives a valid round (no hang, right sizes)', { timeout: 5000 }, () => {
  for (const v of [0, 0.5, 0.999999]) {
    assert.equal(C.roundFor('m10', () => v).length, 12);
    const p = C.roundFor('prob', () => v);
    assert.equal(p.length, 6);
    assert.equal(new Set(p.map((t) => t.tpl)).size, 6);
    const e = C.roundFor('exam', () => v);
    assert.equal(e.length, 10);
    const k = e.map(kindOf);
    for (let i = 2; i < k.length; i++) assert.ok(!(k[i] === k[i - 1] && k[i] === k[i - 2]), k.join(' '));
  }
});

// ---------- m10 ----------

const m10All = [...M10.flat(), ...EXAM.flat().filter((t) => t.kind === 'm10')];
const formOf = (f) => m10All.filter((t) => t.form === f);

test('m10 product: b ∈ {10, 100, 1000}; a 2–99, or 100–999 only with b = 10; answer = a × b', () => {
  for (const t of formOf('product')) {
    assert.ok([10, 100, 1000].includes(t.b), j(t));
    if (t.a >= 100) {
      assert.equal(t.b, 10, j(t));
      assert.ok(t.a <= 999, j(t));
    } else assert.ok(t.a >= 2, j(t));
    assert.equal(t.answer, t.a * t.b, j(t));
  }
  const big = formOf('product').filter((t) => t.a >= 100).length;
  assert.ok(big > 0, 'a 100–999 never comes up');
  assert.ok(big < formOf('product').length / 2, `a ≥ 100 in ${big} — should be «sometimes»`);
});

test('m10 product: every b ∈ {10, 100, 1000} comes up', () => {
  const bs = new Set(formOf('product').map((t) => t.b));
  assert.deepEqual(
    [...bs].sort((x, y) => x - y),
    [10, 100, 1000],
  );
});

test('m10 product: about 1 in 3 written reversed «b × a»', () => {
  const all = formOf('product');
  const share = all.filter((t) => t.rev === true).length / all.length;
  assert.ok(share > 0.25 && share < 0.42, String(share));
});

test('m10 factor: the shown product p = a × answer; every answer 10 / 100 / 1000 comes up', () => {
  const answers = new Set();
  for (const t of formOf('factor')) {
    assert.equal(t.p, t.a * t.answer, j(t));
    answers.add(t.answer);
  }
  assert.deepEqual(
    [...answers].sort((x, y) => x - y),
    [10, 100, 1000],
  );
  // hand-checked: 80 × __ = 8000 → 100; 300 × __ = 3000 → 10
  assert.equal(C.checkM10({ kind: 'm10', form: 'factor', a: 80, b: 100, p: 8000, answer: 100 }, 100), true);
  assert.equal(C.checkM10({ kind: 'm10', form: 'factor', a: 300, b: 10, p: 3000, answer: 10 }, 100), false);
});

test('m10 factor: choices [10, 100, 1000], answer one of them, a 2–9 / tens 20–90 / hundreds 200–900', () => {
  const kinds = new Set();
  for (const t of formOf('factor')) {
    assert.deepEqual(t.choices, [10, 100, 1000], j(t));
    assert.ok([10, 100, 1000].includes(t.answer), j(t));
    const ok = (t.a >= 2 && t.a <= 9) || (t.a >= 20 && t.a <= 90 && t.a % 10 === 0) || (t.a >= 200 && t.a <= 900 && t.a % 100 === 0);
    assert.ok(ok, j(t));
    kinds.add(t.a < 10 ? 'u' : t.a < 100 ? 't' : 'h');
  }
  assert.deepEqual([...kinds].sort(), ['h', 't', 'u']);
});

// Spanish number words, written down by hand.
const ES = {
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciséis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
};
const ES_B = { diez: 10, cien: 100, mil: 1000 };

test('m10 words: «<a> veces <b>» in Spanish words; the answer = the number the words say', () => {
  const seen = new Set();
  for (const t of formOf('words')) {
    const m = /([a-zé]+) veces ([a-z]+)/.exec(t.text.es.toLowerCase());
    assert.ok(m, j(t));
    const a = ES[m[1]];
    const b = ES_B[m[2]];
    assert.ok(a && b, `unknown words in ${j(t.text.es)}`);
    assert.equal(t.answer, a * b, j(t));
    assert.ok((a >= 2 && a <= 20) || (a >= 30 && a <= 90 && a % 10 === 0), j(t));
    assert.ok(!CYR.test(t.text.es), j(t.text));
    assert.ok(CYR.test(t.text.uk), j(t.text));
    seen.add(m[1]);
  }
  assert.ok(seen.size >= 15, `only ${seen.size} different numbers in words`);
});

test('m10 words: hand-checked examples, when they come up', () => {
  // worked out by hand: 12 × 100, 15 × 10, 30 × 100, 7 × 1000
  const want = { 'doce veces cien': 1200, 'quince veces diez': 150, 'treinta veces cien': 3000, 'siete veces mil': 7000 };
  let hits = 0;
  for (const t of formOf('words')) {
    for (const [w, n] of Object.entries(want)) {
      if (t.text.es.toLowerCase().includes(w)) {
        assert.equal(t.answer, n, j(t));
        assert.ok(C.checkM10(t, n), j(t));
        hits++;
      }
    }
  }
  assert.ok(hits > 0, 'none of the hand-checked examples came up');
});

test('m10 words: uk text says the same thing («дванадцять разів по сто»)', () => {
  const UK = { 10: 'десять', 100: 'сто', 1000: 'тисяч' };
  for (const t of formOf('words')) {
    const b = ES_B[/veces ([a-z]+)/.exec(t.text.es.toLowerCase())[1]];
    assert.match(t.text.uk, /раз/, j(t.text));
    assert.ok(t.text.uk.includes(UK[b]), j(t.text));
  }
});

const UNIT = { decenas: 10, centenas: 100, 'unidades de millar': 1000 };

test('m10 units: «<a> decenas|centenas|unidades de millar» → a × 10 / 100 / 1000', () => {
  const places = new Set();
  let teens = 0;
  for (const t of formOf('units')) {
    const m = /(\d+) (decenas|centenas|unidades de millar)/.exec(t.text.es);
    assert.ok(m, j(t.text));
    const a = Number(m[1]);
    assert.equal(t.answer, a * UNIT[m[2]], j(t));
    if (a >= 10) {
      assert.equal(m[2], 'decenas', j(t));
      assert.ok(a <= 19, j(t));
      teens++;
    } else assert.ok(a >= 2, j(t));
    assert.ok(CYR.test(t.text.uk) && t.text.uk.includes(String(a)), j(t.text));
    assert.ok(!CYR.test(t.text.es), j(t.text));
    places.add(m[2]);
  }
  assert.equal(places.size, 3);
  assert.ok(teens > 0, '10–19 decenas never comes up');
});

test('checkM10: right value only — no extra or missing zero', () => {
  for (const t of m10All.slice(0, 400)) {
    assert.equal(C.checkM10(t, t.answer), true, j(t));
    assert.equal(C.checkM10(t, t.answer * 10), false, j(t));
    assert.equal(C.checkM10(t, t.answer / 10), false, j(t));
    assert.equal(C.checkM10(t, t.answer + 1), false, j(t));
  }
});

// ---------- problems ----------

const probAll = [...PROB.flat(), ...EXAM.flat().filter((t) => t.kind === 'prob')];

test('problems: every template of the plan comes up, with its operations', () => {
  const seen = new Set(probAll.map((t) => t.tpl));
  assert.deepEqual([...seen].sort(), [...ADD_SUB, ...MUL, ...TWO].sort());
  for (const t of probAll) {
    assert.deepEqual(
      t.steps.map((s) => s.op),
      TPL_OPS[t.tpl],
      `${t.tpl}: ${t.text.es}`,
    );
  }
});

test('problems: each step result is right; answer = last step result; − a > b; ≤ 9999', () => {
  for (const t of probAll) {
    for (const s of t.steps) {
      assert.equal(s.result, calc(s.op, s.a, s.b), j(t));
      if (s.op === '-') assert.ok(s.a > s.b, j(t));
      for (const x of [s.a, s.b, s.result]) assert.ok(Number.isInteger(x) && x >= 1 && x <= 9999, j(t));
    }
    assert.equal(t.answer, t.steps[t.steps.length - 1].result, j(t));
  }
});

test('problems: × steps have the one-digit factor 2–9 as b, a 2–9999', () => {
  for (const t of probAll) {
    for (const s of t.steps.filter((x) => x.op === '×')) {
      assert.ok(s.b >= 2 && s.b <= 9, j(t));
      assert.ok(s.a >= 2 && s.a <= 9999, j(t));
    }
  }
});

test('problems: double → ×2, triple → ×3, double-total → ×2 then A + 2A', () => {
  for (const t of probAll) {
    if (t.tpl === 'double') assert.equal(t.steps[0].b, 2, j(t));
    if (t.tpl === 'triple') assert.equal(t.steps[0].b, 3, j(t));
    if (t.tpl === 'double-total') {
      const [s1, s2] = t.steps;
      assert.equal(s1.b, 2, j(t));
      assert.equal(t.answer, s1.a * 3, j(t));
      assert.deepEqual(
        [s2.a, s2.b].sort((x, y) => x - y),
        [s1.a, s1.result].sort((x, y) => x - y),
        j(t),
      );
    }
    if (t.tpl === 'combos') assert.ok(t.steps[0].a >= 2 && t.steps[0].a <= 9, j(t));
  }
});

test('problems: step 2 uses step 1 result as one operand', () => {
  for (const t of probAll.filter((x) => x.steps.length === 2)) {
    const [s1, s2] = t.steps;
    assert.ok(s2.a === s1.result || s2.b === s1.result, j(t));
  }
});

test('problems: buy-change pays with 50/100/200/500 €, more than the cost; change = X − N×P', () => {
  for (const t of probAll.filter((x) => x.tpl === 'buy-change')) {
    const [s1, s2] = t.steps;
    assert.ok([50, 100, 200, 500].includes(s2.a), j(t));
    assert.equal(s2.b, s1.result, j(t));
    assert.equal(t.answer, s2.a - s1.a * s1.b, j(t));
  }
});

test('problems: nums = the numbers of the es text in order; every operand is a chip (or step 1 result)', () => {
  for (const t of probAll) {
    const inText = (t.text.es.match(/\d+/g) || []).map(Number);
    assert.deepEqual(t.nums, inText, `${t.tpl}: ${t.text.es}`);
    t.steps.forEach((s, i) => {
      for (const x of [s.a, s.b]) {
        const implicit = ['double', 'triple', 'double-total'].includes(t.tpl) && i === 0 && x === s.b;
        const prev = i === 1 && x === t.steps[0].result;
        assert.ok(t.nums.includes(x) || prev || implicit, `${t.tpl}: operand ${x} not a chip in ${j(t)}`);
      }
    });
  }
});

// `say`: the plan says it keeps {n} (UI fills it); the engine now fills it itself. Either is accepted:
// a template with {n} / {n|one|few|many} and no other placeholder, or a filled sentence with the answer.
const SAY_N = /\{n(?:\|[^|}]+\|[^|}]+\|[^|}]+)?\}/;
const sayOk = (s, answer) => (SAY_N.test(s) ? !/[{}]/.test(s.replace(SAY_N, '')) : !/[{}]/.test(s) && s.includes(String(answer)));

test('problems: es has no Cyrillic, uk has; no placeholder in the text; say has {n} or the answer', () => {
  for (const t of probAll) {
    assert.ok(!CYR.test(t.text.es) && !CYR.test(t.say.es), j(t));
    assert.ok(CYR.test(t.text.uk) && CYR.test(t.say.uk), j(t));
    for (const s of [t.text.es, t.text.uk]) assert.ok(!/[{}|]/.test(s), s);
    assert.ok(sayOk(t.say.es, t.answer) && sayOk(t.say.uk, t.answer), j(t));
  }
});

test('sayOk (the test helper) accepts {n} or the filled answer, nothing else', () => {
  assert.equal(sayOk('▶ Quedan {n} balones.', 75), true);
  assert.equal(sayOk('▶ Залишилось {n|м’яч|м’ячі|м’ячів}.', 75), true);
  assert.equal(sayOk('▶ Quedan 75 balones.', 75), true);
  assert.equal(sayOk('▶ Quedan 74 balones.', 75), false);
  assert.equal(sayOk('▶ Quedan {a} balones.', 75), false);
  assert.equal(sayOk('▶ {n} y {b}.', 75), false);
});

// Ukrainian noun after a number, written from the grammar rule: …1 (not 11) one, …2–4 (not 12–14) few, else many.
const ukForm = (n, [one, few, many]) => {
  const t = n % 100;
  if (t >= 11 && t <= 14) return many;
  if (n % 10 === 1) return one;
  if (n % 10 >= 2 && n % 10 <= 4) return few;
  return many;
};
const esc = (s) => s.replace(/[.*+?^$()[\]\\]/g, '\\$&');
/** The content wording a task was made from: its es text with the placeholders as numbers. */
const wordingOf = (t) => {
  const tpl = globalThis.CM_PROBLEMS.templates.find((x) => x.id === t.tpl);
  return tpl.wordings.find((w) => new RegExp(`^${esc(w.es).replace(/\\?\{\w(?:\|[^}]*)?\\?\}/g, '\\d+')}$`).test(t.text.es));
};

test('ukForm (the test helper) on hand-picked numbers', () => {
  const f = ['картка', 'картки', 'карток'];
  assert.deepEqual(
    [1, 2, 5, 11, 12, 21, 22, 25, 111, 112, 1003].map((n) => ukForm(n, f)),
    ['картка', 'картки', 'карток', 'карток', 'карток', 'картка', 'картки', 'карток', 'карток', 'карток', 'картки'],
  );
});

test('problems: a filled uk answer sentence uses the right plural form of the noun', (ctx) => {
  let checked = 0;
  for (const t of probAll) {
    if (SAY_N.test(t.say.uk)) continue; // left as {n|…}: the UI picks the form
    const w = wordingOf(t);
    assert.ok(w, `no wording matches ${t.tpl}: ${t.text.es}`);
    const m = /\{n\|([^|}]+)\|([^|}]+)\|([^|}]+)\}/.exec(w.say.uk);
    if (!m) continue;
    assert.ok(t.say.uk.includes(`${t.answer} ${ukForm(t.answer, m.slice(1))}`), `${t.say.uk} (${m[0]})`);
    checked++;
  }
  if (!checked) return ctx.skip('say is not filled by the engine');
  assert.ok(checked > 100, String(checked));
});

test('problems: the uk text has the same numbers as the es text', () => {
  for (const t of probAll) {
    const es = (t.text.es.match(/\d+/g) || []).map(Number).sort((x, y) => x - y);
    const uk = (t.text.uk.match(/\d+/g) || []).map(Number).sort((x, y) => x - y);
    assert.deepEqual(uk, es, j(t.text));
  }
});

test('problems: ≥ 2 wordings per template', () => {
  const by = {};
  for (const t of probAll) (by[t.tpl] ||= new Set()).add(t.text.es.replace(/\d+/g, '#'));
  for (const [tpl, set] of Object.entries(by)) assert.ok(set.size >= 2, `${tpl}: ${[...set].join(' | ')}`);
});

// ---------- wording variety (added requirement: ≥ 36 wordings, none twice in a round) ----------

const mask = (s) => s.replace(/\d+/g, '#');
const RICH = ['total', 'left', 'change', 'groups', 'price', 'double', 'triple', 'buy-change'];

test('wordings: PROBLEM_VARIANTS ≥ 36 over the 18 templates; ≥ 2 each, ≥ 3 for the rich ones', () => {
  assert.ok(C.PROBLEM_VARIANTS >= 36, String(C.PROBLEM_VARIANTS));
  assert.equal(C.PROBLEM_TEMPLATES, 18);
  const tpls = globalThis.CM_PROBLEMS.templates;
  assert.equal(
    tpls.reduce((n, t) => n + t.wordings.length, 0),
    C.PROBLEM_VARIANTS,
  );
  for (const t of tpls) {
    const need = RICH.includes(t.id) ? 3 : 2;
    assert.ok(t.wordings.length >= need, `${t.id}: ${t.wordings.length} < ${need}`);
  }
  // no two wordings are the same story with other numbers
  const all = tpls.flatMap((t) => t.wordings.map((w) => w.es.replace(/\{[^}]*\}/g, '#')));
  assert.equal(new Set(all).size, all.length);
});

test('wordings: seeded prob rounds show ≥ 36 distinct wordings — in fact every one of them', () => {
  const seen = new Set(PROB.flat().map((t) => mask(t.text.es)));
  assert.ok(seen.size >= 36, String(seen.size));
  assert.equal(seen.size, C.PROBLEM_VARIANTS);
});

test('wordings: picked at random — each template shows all its wordings', () => {
  const by = {};
  for (const t of PROB.flat()) (by[t.tpl] ||= new Set()).add(mask(t.text.es));
  for (const t of globalThis.CM_PROBLEMS.templates) assert.equal(by[t.id]?.size, t.wordings.length, t.id);
});

test('wordings: never the same wording twice in a round (prob and exam)', () => {
  for (const r of [...PROB, ...EXAM]) {
    const texts = r.filter((t) => t.kind === 'prob').map((t) => mask(t.text.es));
    assert.equal(new Set(texts).size, texts.length, texts.join(' | '));
  }
});

test('problems: one-step add/sub operands are 3–4 digits, mostly with a carry/borrow', () => {
  let withCarry = 0;
  let n = 0;
  const digit = (x, i) => Math.floor(x / 10 ** i) % 10;
  for (const t of probAll.filter((x) => ADD_SUB.includes(x.tpl))) {
    const s = t.steps[0];
    assert.ok(s.a >= 100 && s.b >= 100, j(t));
    n++;
    let carry = false;
    for (let i = 0; i < 4; i++) {
      if (s.op === '+' ? digit(s.a, i) + digit(s.b, i) >= 10 : digit(s.a, i) < digit(s.b, i)) carry = true;
    }
    if (carry) withCarry++;
  }
  assert.ok(withCarry / n > 0.6, `${withCarry}/${n}`);
});

// ---------- checkStep ----------

test('checkStep +: any order of the two numbers', () => {
  const s = { op: '+', a: 1234, b: 567, result: 1801 };
  assert.deepEqual(C.checkStep(s, { op: '+', x: 1234, y: 567 }), { ok: true, opOk: true, numsOk: true });
  assert.deepEqual(C.checkStep(s, { op: '+', x: 567, y: 1234 }), { ok: true, opOk: true, numsOk: true });
});

test('checkStep ×: any order of the two numbers', () => {
  const s = { op: '×', a: 356, b: 7, result: 2492 };
  assert.deepEqual(C.checkStep(s, { op: '×', x: 7, y: 356 }), { ok: true, opOk: true, numsOk: true });
  assert.deepEqual(C.checkStep(s, { op: '×', x: 356, y: 7 }), { ok: true, opOk: true, numsOk: true });
});

test('checkStep «the double»: a + a is right too, and the child goes on with the sum', () => {
  const s = { op: '×', a: 356, b: 2, result: 712 };
  assert.deepEqual(C.checkStep(s, { op: '+', x: 356, y: 356 }), {
    ok: true,
    opOk: true,
    numsOk: true,
    step: { op: '+', a: 356, b: 356, result: 712 },
  });
  assert.equal(C.checkStep(s, { op: '+', x: 356, y: 2 }).ok, false);
  assert.equal(C.checkStep(s, { op: '+', x: 2, y: 2 }).ok, false);
  assert.equal(C.checkStep({ op: '×', a: 356, b: 3, result: 1068 }, { op: '+', x: 356, y: 356 }).ok, false);
});

test('two-step problems name their first step before the question, in both languages', () => {
  const texts = new Map(probAll.filter((t) => ['double-total', 'more-total'].includes(t.tpl)).map((t) => [t.variant, t.text]));
  assert.equal(texts.size, 6);
  for (const { es, uk } of texts.values()) {
    assert.match(es, /Primero calcula [^.]+\. ¿/);
    assert.match(uk, /Спочатку порахуй [^.]+\. Скільки/);
  }
});

test('checkStep −: order matters (bigger first)', () => {
  const s = { op: '-', a: 5000, b: 1234, result: 3766 };
  assert.deepEqual(C.checkStep(s, { op: '-', x: 5000, y: 1234 }), { ok: true, opOk: true, numsOk: true });
  assert.deepEqual(C.checkStep(s, { op: '-', x: 1234, y: 5000 }), { ok: false, opOk: true, numsOk: false });
});

test('checkStep: wrong operation → opOk false', () => {
  const s = { op: '-', a: 5000, b: 1234, result: 3766 };
  const r = C.checkStep(s, { op: '+', x: 5000, y: 1234 });
  assert.equal(r.ok, false);
  assert.equal(r.opOk, false);
  assert.equal(r.numsOk, true);
  const m = C.checkStep({ op: '×', a: 25, b: 4, result: 100 }, { op: '+', x: 25, y: 4 });
  assert.deepEqual([m.ok, m.opOk], [false, false]);
});

test('checkStep: wrong numbers → numsOk false', () => {
  const s = { op: '+', a: 1234, b: 567, result: 1801 };
  assert.deepEqual(C.checkStep(s, { op: '+', x: 1234, y: 1234 }), { ok: false, opOk: true, numsOk: false });
  assert.deepEqual(C.checkStep(s, { op: '+', x: 1234, y: 999 }), { ok: false, opOk: true, numsOk: false });
  const m = { op: '×', a: 356, b: 7, result: 2492 };
  assert.deepEqual(C.checkStep(m, { op: '×', x: 356, y: 6 }), { ok: false, opOk: true, numsOk: false });
});

test('checkStep: the step itself passes, on every generated step', () => {
  for (const t of probAll) {
    for (const s of t.steps) assert.deepEqual(C.checkStep(s, { op: s.op, x: s.a, y: s.b }), { ok: true, opOk: true, numsOk: true });
  }
});

// ---------- stepColumn ----------

test('stepColumn: + bigger on top; × one-digit factor as b; − keeps a − b', () => {
  const p = C.stepColumn({ op: '+', a: 567, b: 1234, result: 1801 });
  assert.deepEqual([p.op, p.a, p.b, p.answer], ['+', 1234, 567, 1801]);
  const m = C.stepColumn({ op: '×', a: 356, b: 7, result: 2492 });
  assert.deepEqual([m.op, m.a, m.b, m.answer], ['×', 356, 7, 2492]);
  const s = C.stepColumn({ op: '-', a: 5000, b: 1234, result: 3766 });
  assert.deepEqual([s.op, s.a, s.b, s.answer], ['-', 5000, 1234, 3766]);
});

test('stepColumn: hand-checked columns pass check with the step result', () => {
  assert.deepEqual(C.check(C.stepColumn({ op: '+', a: 567, b: 1234, result: 1801 }), [1, 0, 8, 1, null]), {
    ok: true,
    wrong: [],
  });
  assert.deepEqual(C.check(C.stepColumn({ op: '×', a: 356, b: 7, result: 2492 }), [2, 9, 4, 2]), { ok: true, wrong: [] });
  assert.deepEqual(C.check(C.stepColumn({ op: '-', a: 5000, b: 1234, result: 3766 }), [6, 6, 7, 3, null]), {
    ok: true,
    wrong: [],
  });
});

test('stepColumn: every generated step → a column that checks with its result', () => {
  for (const t of probAll) {
    for (const s of t.steps) {
      const col = C.stepColumn(s);
      assert.equal(col.answer, s.result, j(s));
      if (col.op === '×') assert.ok(col.b <= 9, j(col));
      if (col.op === '+') assert.ok(col.a >= col.b, j(col));
      assert.deepEqual(C.check(col, cellsOf(s.result, C.cells(col))), { ok: true, wrong: [] }, j(s));
    }
  }
});

// ---------- key / coin ----------

test('key: m10-<form>', () => {
  for (const f of ['product', 'factor', 'words', 'units']) {
    const t = formOf(f)[0];
    assert.equal(C.key(t), `m10-${f}`);
  }
});

test('key: prob-<tpl> for the column, prob-<tpl>-op for operation/numbers; column tasks unchanged', () => {
  const t = probAll.find((x) => x.tpl === 'buy-change');
  assert.equal(C.key(t), 'prob-buy-change');
  assert.equal(C.key(t, 'op'), 'prob-buy-change-op');
  assert.equal(C.key({ kind: 'col', op: '×', a: 4528, b: 7, answer: 31696 }), 'mul-7');
  assert.equal(C.key({ op: '-', a: 4003, b: 1278, answer: 2725 }), 'sub-zero');
});

test('coin: m10 0.5, problem 2, column as before', () => {
  for (const f of ['product', 'factor', 'words', 'units']) assert.equal(C.coin(formOf(f)[0]), 0.5, f);
  for (const t of probAll.slice(0, 50)) assert.equal(C.coin(t), 2, t.tpl);
  assert.equal(C.coin({ kind: 'col', op: '×', a: 4528, b: 7, answer: 31696 }), 1);
  assert.equal(C.coin({ kind: 'col', op: '×', a: 4528, b: 1, answer: 4528 }), 0.5);
  assert.equal(C.coin({ op: '+', a: 456, b: 1234, answer: 1690 }), 1);
});
