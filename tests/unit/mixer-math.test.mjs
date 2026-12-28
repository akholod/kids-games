// Task mixer, math tasks: shared/mixer/math.js, a skill key of math-exam / column-math → a fresh task in one shape.
// Expected values: .pi/plan-mixer.md «math.js» + the texts of games/column-math/game.js. MIXER_DIR = a scratch copy of shared/mixer.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import '../../games/math-exam/engine.js';
import '../../games/column-math/engine.js';

const DIR = process.env.MIXER_DIR || fileURLToPath(new URL('../../shared/mixer', import.meta.url));
const { mathExamSkills, mathExamTask, columnSkills, columnTask } = await import(pathToFileURL(path.join(DIR, 'math.js')).href);
const { MathExam: E, ColumnEngine: C } = globalThis;

/** Seeded generator (mulberry32). */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const SEEDS = Array.from({ length: 15 }, (_, i) => i + 1);
const CYRILLIC = /[\u0400-\u04ff]/;

/** key → the kinds it may have (contract: choice → choice, number and round → number, column → column, problema → problem). */
const EXAM = {
  'valor.1.v1': ['choice'],
  'valor.2.v1': ['choice'],
  'valor.3.v1': ['choice'],
  'valor.6.v1': ['number'],
  'valor.7.v1': ['number'],
  'valor.8.v1': ['choice', 'number'], // «¿Cómo se lee?» or «Escribe con cifras»
  'valor.9.v1': ['number'],
  'columna.1.v1': ['column'],
  'columna.2.v1': ['column'],
  'columna.3.v1': ['column'],
  'columna.5.v1': ['column'],
  'columna.6.v1': ['number'],
  'redondeo.1.v1': ['number'],
  'redondeo.2.v1': ['number'],
  'problemas.1.v1': ['problem'],
  'problemas.2.v1': ['problem'],
};
const COL = ['add', 'sub', 'sub-zero', 'mul-2', 'mul-3', 'mul-4', 'mul-5', 'mul-6', 'mul-7', 'mul-8', 'mul-9'];
const M10 = { 'm10-product': 'number', 'm10-factor': 'choice', 'm10-words': 'number', 'm10-units': 'number' };

/** A value that is not the answer: another option, else the next number. */
const wrongValue = (task) => (task.choices ? task.choices.find((c) => c.value !== task.answer).value : task.answer + 1);
const COMPUTE = { '+': (a, b) => a + b, '-': (a, b) => a - b, '×': (a, b) => a * b };

/** What every task must do, whatever its key. */
const checkTask = (task, msg) => {
  assert.equal(task.check(task.answer).ok, true, `${msg}: the answer is refused`);
  assert.equal(task.check(wrongValue(task)).ok, false, `${msg}: a wrong answer is accepted`);
  assert.ok(task.q.length > 0 && task.example.q.length > 0, `${msg}: no text`);
  assert.equal(task.example.a, task.answerText, `${msg}: example`);
  if (task.kind === 'choice') {
    assert.equal(task.choices.find((c) => c.value === task.answer)?.label, task.answerText, `${msg}: the answer is not an option`);
    assert.ok(task.choices.length >= 2 && task.choices.length <= 4, `${msg}: ${task.choices.length} options (keys 1–4)`);
  }
  if (task.kind === 'column' || task.kind === 'problem') {
    const { op, a, b } = task.column;
    assert.equal(task.answer, COMPUTE[op](a, b), `${msg}: ${a} ${op} ${b}`);
  }
};

// ---------- Lists of skills ----------

test('math-exam skills: levels up to the unlocked one, at least 1; packs, decompose and find-the-error never', () => {
  const list = (unlocked) => mathExamSkills(E, unlocked).map((s) => `${s.topic} ${s.key}`);
  assert.deepEqual(list({}), ['valor valor.1.v1', 'columna columna.1.v1', 'redondeo redondeo.1.v1', 'problemas problemas.1.v1']);
  assert.deepEqual(list({ valor: 6, columna: 4, redondeo: 2 }), [
    'valor valor.1.v1',
    'valor valor.2.v1',
    'valor valor.3.v1',
    'valor valor.6.v1',
    'columna columna.1.v1',
    'columna columna.2.v1',
    'columna columna.3.v1',
    'redondeo redondeo.1.v1',
    'redondeo redondeo.2.v1',
    'problemas problemas.1.v1',
  ]);
  assert.deepEqual(
    mathExamSkills(E, { valor: 9, columna: 6, redondeo: 2, problemas: 2 }).map((s) => s.key),
    Object.keys(EXAM),
  );
});

test('column-math skills: columns and ×10 / 100 / 1000, no word problems', () => {
  assert.deepEqual(columnSkills(C), [
    ...COL.map((key) => ({ key, topic: 'col' })),
    ...Object.keys(M10).map((key) => ({ key, topic: 'm10' })),
  ]);
});

// ---------- A task for every key ----------

for (const [key, kinds] of Object.entries(EXAM)) {
  test(`math-exam ${key} → ${kinds.join(' / ')}: only the right answer passes`, () => {
    const seen = new Set();
    for (const seed of SEEDS) {
      const task = mathExamTask(E, key, seeded(seed), 'uk');
      seen.add(task.kind);
      checkTask(task, `${key}, seed ${seed}`);
      assert.equal(typeof task.checkOp, task.kind === 'problem' ? 'function' : 'undefined');
    }
    assert.deepEqual([...seen].sort(), kinds);
  });
}

for (const key of COL) {
  test(`column-math ${key}: the drawn column has this key, only the right answer passes`, () => {
    for (const seed of SEEDS) {
      const task = columnTask(C, key, seeded(seed), 'uk');
      assert.equal(task.kind, 'column');
      checkTask(task, `${key}, seed ${seed}`);
      assert.equal(C.key({ ...task.column, answer: task.answer }), key);
    }
  });
}

const M10_TEXT = {
  'm10-product': /^\d+ × \d+ = \?$/,
  'm10-factor': /^(\d+ × __|__ × \d+) = \d+$/,
  'm10-words': /^[a-zé]+ veces (diez|cien|mil) = \?$/,
  'm10-units': /^\d+ (decenas|centenas|unidades de millar) = \?$/,
};
for (const [key, kind] of Object.entries(M10)) {
  test(`column-math ${key} → ${kind}: the text of its form, only the right answer passes`, () => {
    for (const seed of SEEDS) {
      const task = columnTask(C, key, seeded(seed), 'uk');
      assert.equal(task.kind, kind);
      assert.match(task.q, M10_TEXT[key]);
      checkTask(task, `${key}, seed ${seed}`);
    }
  });
}

test('keys the mixer cannot show → null', () => {
  for (const key of ['valor.4.v1', 'valor.5.v1', 'columna.4.v1']) assert.equal(mathExamTask(E, key, seeded(1), 'uk'), null, key);
  for (const key of ['prob-total', 'prob-total-op', 'mul-0', 'mul-1']) assert.equal(columnTask(C, key, seeded(1), 'uk'), null, key);
});

test('broken keys → null', () => {
  const broken = [
    '',
    'valor',
    'valor.1',
    'valor.1.v2',
    'valor.01.v1',
    'valor.0.v1',
    'valor.10.v1',
    'otro.1.v1',
    'constructor.1.v1',
    'mul-',
    'mul-10',
    'm10',
    'col',
  ];
  for (const key of [...broken, null, undefined, 7]) {
    assert.equal(mathExamTask(E, key, seeded(1), 'uk'), null, `math-exam ${key}`);
    assert.equal(columnTask(C, key, seeded(1), 'uk'), null, `column-math ${key}`);
  }
});

// ---------- Texts ----------

test('a wrong answer: note in the site language, code of the engine', () => {
  const wrong = (lang) => {
    const task = mathExamTask(E, 'valor.1.v1', seeded(3), lang);
    return task.check(wrongValue(task));
  };
  assert.deepEqual(wrong('uk'), {
    ok: false,
    note: 'Ця цифра стоїть на іншому місці. Справа наліво: одиниці, десятки, сотні, тисячі.',
    code: 'place',
  });
  assert.deepEqual(wrong('es'), {
    ok: false,
    note: 'Esa cifra está en otro lugar. De derecha a izquierda: unidades, decenas, centenas y unidades de millar.',
    code: 'place',
  });
});

test('a problem: checkOp takes only its own sign and explains the other one', () => {
  const ops = new Set();
  for (const seed of SEEDS) {
    const task = mathExamTask(E, 'problemas.1.v1', seeded(seed), 'es');
    const { op } = task.column;
    const other = { '+': '-', '-': '+' }[op];
    ops.add(op);
    assert.equal(task.checkOp(op).ok, true);
    const miss = task.checkOp(other);
    assert.equal(miss.ok, false);
    assert.match(miss.note, { '+': /^No es una resta\. /, '-': /^No es una suma\. / }[op]);
  }
  assert.deepEqual([...ops].sort(), ['+', '-']);
});

test('×10 / 100 / 1000: question, example and rule as in the column-math game', () => {
  const draw = (task, lang) => columnTask({ ...C, roundFor: () => [{ kind: 'm10', ...task }] }, `m10-${task.form}`, seeded(1), lang);
  const factor = { form: 'factor', a: 7, b: 100, answer: 100, p: 700, zeros: 2, rev: false, choices: [10, 100, 1000] };
  const f = draw(factor, 'es');
  assert.equal(f.q, '7 × __ = 700');
  assert.deepEqual(f.example, { q: '7 × __ = 700', a: '100' });
  assert.deepEqual(
    f.choices.map((c) => c.label),
    ['10', '100', '1000'],
  );
  assert.equal(f.check(10).note, '700 tiene dos ceros más que 7.');
  assert.equal(draw({ ...factor, rev: true }, 'es').q, '__ × 7 = 700');

  const p = draw({ form: 'product', a: 12, b: 1000, answer: 12000, zeros: 3, rev: true }, 'uk');
  assert.equal(p.q, '1000 × 12 = ?');
  assert.deepEqual(p.example, { q: '1000 × 12', a: '12000' });
  assert.equal(p.check(1200).note, 'Множимо на 1000 — дописуємо три нулі.');

  const words = { form: 'words', a: 12, b: 100, answer: 1200, zeros: 2, text: { es: 'doce veces cien', uk: '12 разів по сто' } };
  assert.equal(draw(words, 'uk').q, 'doce veces cien = ?');
  assert.equal(draw(words, 'uk').uk, '12 разів по сто');
  assert.equal(draw(words, 'es').uk, undefined);
});

test('Spanish site: no Cyrillic in any task, note or hint', () => {
  const draw = (key, seed) => (key in EXAM ? mathExamTask(E, key, seeded(seed), 'es') : columnTask(C, key, seeded(seed), 'es'));
  for (const key of [...Object.keys(EXAM), ...COL, ...Object.keys(M10)]) {
    for (const seed of SEEDS) {
      const task = draw(key, seed);
      const said = [task, task.check(wrongValue(task)), task.check(task.answer), task.checkOp?.('+'), task.checkOp?.('-')];
      assert.doesNotMatch(JSON.stringify(said), CYRILLIC, `${key}, seed ${seed}`);
    }
  }
});

test('Ukrainian site: the task stays Spanish, the hint of math-exam is Ukrainian', () => {
  for (const key of Object.keys(EXAM)) {
    const task = mathExamTask(E, key, seeded(4), 'uk');
    assert.doesNotMatch(task.q, CYRILLIC, key);
    assert.match(task.hint, CYRILLIC, key);
  }
});

// ---------- A stuck rnd ----------

const STUCK = [() => 0, () => 0.999];

test('column-math with a stuck rnd ends: the asked task or null', () => {
  for (const rnd of STUCK) {
    for (const key of [...COL, ...Object.keys(M10)]) {
      const task = columnTask(C, key, rnd, 'es');
      if (task) checkTask(task, key);
      else assert.equal(task, null, key);
    }
  }
});

// A real rnd never gets stuck; the engine then gives up with its own error, as in the game. What matters: it never hangs.
test('math-exam with a stuck rnd ends: the asked task or the error of the engine', () => {
  for (const rnd of STUCK) {
    for (const key of Object.keys(EXAM)) {
      let task;
      try {
        task = mathExamTask(E, key, rnd, 'es');
      } catch (e) {
        assert.equal(e.message, 'generator failed', key);
        continue;
      }
      checkTask(task, key);
    }
  }
});
