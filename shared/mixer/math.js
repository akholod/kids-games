// Mixer: PURE math tasks (plan .pi/plan-mixer.md): a skill key of math-exam or column-math → a fresh task in one shape (MixMathTask).
// No globals, no DOM, no Date, no Math.random: the engines (E = MathExam, C = ColumnEngine), `rnd` and the site language are passed in.
// A wrong check() writes its error code into task.example: what is logged for the answer then carries it.

/** Levels the mixer can draw. Not: valor 4 (packs), 5 (decompose), columna 4 (find the error). @type {Record<string, number[]>} */
const LEVELS = {
  valor: [1, 2, 3, 6, 7, 8, 9],
  columna: [1, 2, 3, 5, 6],
  redondeo: [1, 2],
  problemas: [1, 2],
};

/** @type {Record<string, MixMathTask['kind']>} */
const KINDS = { choice: 'choice', number: 'number', round: 'number', column: 'column', problema: 'problem' };

/** Column-math skills by topic (word problems are not in v1). @type {Record<string, string[]>} */
const COLUMN = {
  col: ['add', 'sub', 'sub-zero', 'mul-2', 'mul-3', 'mul-4', 'mul-5', 'mul-6', 'mul-7', 'mul-8', 'mul-9'],
  m10: ['m10-product', 'm10-factor', 'm10-words', 'm10-units'],
};

/** A round holds a given key with a chance of 4 in 10 or better: this many never miss with a real rnd, and a stuck rnd ends. */
const DRAWS = 60;

/** The zeros rule of games/column-math/game.js. */
const RULES = {
  uk: {
    product: (b, z) => `Множимо на ${b} — дописуємо ${z}.`,
    factor: (p, a, z) => `У ${p} на ${z} більше, ніж у ${a}.`,
    zeros: ['один нуль', 'два нулі', 'три нулі'],
  },
  es: {
    product: (b, z) => `Por ${b}, añades ${z}.`,
    factor: (p, a, z) => `${p} tiene ${z} más que ${a}.`,
    zeros: ['un cero', 'dos ceros', 'tres ceros'],
  },
};

/** Keys `topic.level.v1` up to the unlocked level of each topic (at least 1). */
export const mathExamSkills = (/** @type {MathExamAPI} */ E, /** @type {Record<string, number>} */ unlocked) =>
  Object.entries(LEVELS).flatMap(([topic, levels]) =>
    levels
      .filter((level) => level <= Math.max(1, unlocked?.[topic] || 1) && E.parseSkillKey(`${topic}.${level}.v1`))
      .map((level) => ({ key: `${topic}.${level}.v1`, topic })),
  );

/**
 * @param {MathExamAPI} E @param {string} key @param {() => number} rnd @param {KFLang} lang
 * @returns {MixMathTask | null} null = a key the mixer cannot show
 */
export const mathExamTask = (E, key, rnd, lang) => {
  const skill = E.parseSkillKey(key);
  if (!skill || !LEVELS[skill.topic].includes(skill.level)) return null;
  const task = E.makeTask(skill.topic, skill.level, rnd, lang);
  const kind = KINDS[task.kind];
  const answerText = task.choices?.find((c) => c.value === task.answer)?.label ?? E.fmt(task.answer);
  const note = (/** @type {MathExamError} */ error) => (lang === 'es' ? error.es : error.ua);
  /** @type {MixMathTask} */
  const out = {
    kind,
    // as the game shows it: no line break between a number and its place
    q: task.es.replace(/(\d|__) (UM|C|D|U)\b/g, '$1\u00a0$2'),
    hint: task.hint,
    answer: task.answer,
    answerText,
    example: { q: task.es, a: answerText },
    check(value) {
      const r = E.checkAnswer(task, value);
      if (r.correct) return { ok: true };
      out.example.code = r.error.code;
      return { ok: false, note: note(r.error), code: r.error.code };
    },
  };
  if (task.choices) out.choices = task.choices.map(({ value, label }) => ({ value, label }));
  if (kind === 'column' || kind === 'problem') out.column = { op: task.data.op, a: task.data.a, b: task.data.b };
  if (kind === 'problem') {
    out.checkOp = (op) => {
      const r = E.checkOp(task, op);
      if (r.correct) return { ok: true };
      out.example.code = r.error.code;
      return { ok: false, note: note(r.error) };
    };
  }
  return out;
};

/** Every column-math key the mixer can show. */
export const columnSkills = (/** @type {ColumnEngineApi} */ C) =>
  Object.entries(COLUMN).flatMap(([topic, keys]) => keys.map((key) => ({ key, topic })));

/** @param {ColumnTask} t @returns {MixMathTask} */
const columnShape = (t) => {
  const q = `${t.a} ${t.op === '-' ? '−' : t.op} ${t.b}`;
  const answerText = String(t.answer);
  return {
    kind: 'column',
    q,
    column: { op: t.op, a: t.a, b: t.b },
    answer: t.answer,
    answerText,
    example: { q, a: answerText },
    check: (value) => ({ ok: value === t.answer }),
  };
};

/** @param {M10Task} t @param {KFLang} lang @returns {MixMathTask} */
const m10Shape = (t, lang) => {
  const rules = RULES[lang === 'es' ? 'es' : 'uk'];
  const product = t.form === 'factor' ? t.a * t.b : t.answer;
  const zeros = rules.zeros[String(t.b).length - 2];
  const [x, y] = t.rev ? [t.b, t.a] : [t.a, t.b];
  let line = `${t.text?.es} = ?`;
  if (t.form === 'product') line = `${x} × ${y} = ?`;
  if (t.form === 'factor') line = t.rev ? `__ × ${t.a} = ${product}` : `${t.a} × __ = ${product}`;
  const answerText = String(t.answer);
  const note = t.form === 'factor' ? rules.factor(product, t.a, zeros) : rules.product(t.b, zeros);
  /** @type {MixMathTask} */
  const out = {
    kind: t.form === 'factor' ? 'choice' : 'number',
    q: line,
    answer: t.answer,
    answerText,
    example: { q: line.replace(/ = \?$/, ''), a: answerText },
    check: (value) => (value === t.answer ? { ok: true } : { ok: false, note }),
  };
  if (t.form === 'factor') out.choices = (t.choices ?? [10, 100, 1000]).map((value) => ({ value, label: String(value) }));
  if (lang !== 'es' && t.text) out.uk = t.text.uk;
  return out;
};

/**
 * Draws rounds from the engine until one holds a task with this key.
 * @param {ColumnEngineApi} C @param {string} key @param {() => number} rnd @param {KFLang} lang
 * @returns {MixMathTask | null}
 */
export const columnTask = (C, key, rnd, lang) => {
  const skill = columnSkills(C).find((s) => s.key === key);
  if (!skill) return null;
  for (let i = 0; i < DRAWS; i++) {
    const round = skill.topic === 'col' ? C.round(rnd) : C.roundFor('m10', rnd);
    const task = round.find((t) => C.key(t) === key);
    if (task) return skill.topic === 'col' ? columnShape(/** @type {ColumnTask} */ (task)) : m10Shape(/** @type {M10Task} */ (task), lang);
  }
  return null;
};
