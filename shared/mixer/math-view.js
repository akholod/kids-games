// Mixer: one math task on any page (contract .pi/plan-mixer.md, types in types/mixer.d.ts). Same rules as KFExam.renderOne:
//   renderMath(root, task, { lang, resolve }) → { el, lang, destroy }   resolve(correct, info) once; nothing is written, no feedback here.
// Kinds: choice (buttons, 1–4), number (keypad), column (digits typed right to left), problem (+ or − first, then the column).
// Needs kf.css, exam.css, mixer.css and shared/kf-game.js. The box carries .exam-one, so its prompt, choices and sizes are the exam ones.
// @ts-check

const PLACES = ['U', 'D', 'C', 'UM', 'DM'];
const SIGNS = { '+': '+', '-': '−', '×': '×' };
/** Order on phones (4 × 3); mixer.css puts them into the usual 3 × 4 on wide screens. */
const PAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'back', 'ok'];
const WORDS_FROM = 14; // a longer choice is a text, not a number: one column, like in the exam engine

/** @type {{ uk: KFDict, es: KFDict }} */
const DICT = {
  uk: {
    hint: 'Підказка',
    translation: 'Переклад',
    kChoice: 'Клавіші 1–{n}',
    kNumber: 'Клавіатура: цифри, ⌫ — стерти, Enter — перевірити',
    kColumn: 'Пиши справа наліво, спершу одиниці. Клавіатура: цифри, ⌫, Enter',
    kOp: 'Клавіші + і − або 1 і 2',
    erase: 'Стерти',
    check: 'Перевірити',
    op: 'Яка тут дія?',
    plus: 'Додавання',
    minus: 'Віднімання',
    typed: 'Твоя відповідь: {n}',
    opFirst: 'Пораховано правильно, але спершу була обрана не та дія. Тут потрібно: {op}.',
    opAgain: 'Прочитай питання ще раз.',
  },
  es: {
    hint: 'Pista',
    translation: 'Traducción',
    kChoice: 'Teclas 1–{n}',
    kNumber: 'Teclado: cifras, ⌫ para borrar, Enter para comprobar',
    kColumn: 'Escribe de derecha a izquierda, primero las unidades. Teclado: cifras, ⌫, Enter',
    kOp: 'Teclas + y − o 1 y 2',
    erase: 'Borrar',
    check: 'Comprobar',
    op: '¿Qué operación es?',
    plus: 'Suma',
    minus: 'Resta',
    typed: 'Tu respuesta: {n}',
    opFirst: 'La cuenta está bien, pero primero elegiste otra operación. Aquí toca: {op}.',
    opAgain: 'Lee otra vez la pregunta.',
  },
};

/** As in the textbook: a point only from 5 digits. @param {string} digits */
const pretty = (digits) => (digits.length > 4 ? digits.replace(/\B(?=(\d{3})+$)/g, '.') : digits);

/**
 * @param {HTMLElement} root
 * @param {MixMathTask} task
 * @param {{ lang?: string, resolve: (correct: boolean, info: ExamResolveInfo) => void }} options `lang` = language of the hint (the site's)
 * @returns {MixView}
 */
export const renderMath = (root, task, { lang = KF.lang, resolve }) => {
  const { h } = KFG;
  const T = KF.i18n(DICT);
  const life = new AbortController();
  let isOver = false;
  let isHelped = false; // the hint was opened before the answer: a right one counts as «with help»
  let missedOp = false;
  /** @type {((e: KeyboardEvent) => unknown) | null} */
  let onKey = null;

  /** The answer, once. @param {{ ok: boolean, note?: string }} result */
  const done = ({ ok, note }) => {
    if (isOver) return;
    isOver = true;
    onKey = null;
    el.classList.add('is-done');
    if (ok && missedOp) resolve(false, { note: T('opFirst', { op: T(task.column.op === '+' ? 'plus' : 'minus').toLowerCase() }) });
    else if (ok) resolve(true, { soft: isHelped });
    else resolve(false, { answer: task.answerText, note });
  };

  const kbdHint = (/** @type {string} */ text) => h('p', { class: 'kbd-hint', text });
  // A tap on a key must not take the focus: the next Enter would press the key again instead of checking.
  const keepFocus = (/** @type {Event} */ e) => e.preventDefault();

  /**
   * Digits from the keypad and the keyboard. rtl: every new digit goes to the left (column answers grow from the units).
   * @param {{ max: number, rtl?: boolean, draw: (value: string) => void, submit: (value: string) => void, full: () => HTMLElement }} o
   */
  const digitInput = ({ max, rtl = false, draw, submit, full }) => {
    let value = '';
    const press = (/** @type {string} */ k) => {
      if (isOver) return;
      if (k === 'ok') {
        if (value) submit(value);
        return;
      }
      if (k === 'back') value = rtl ? value.slice(1) : value.slice(0, -1);
      else if (!rtl && value === '0') value = k;
      else if (value.length < max) value = rtl ? k + value : value + k;
      else KFG.shake(full());
      show();
    };
    const keys = PAD.map((k) =>
      h(
        'button',
        {
          type: 'button',
          class: `mix-key${k === 'ok' ? ' ok' : ''}`,
          'data-key': k,
          'aria-label': k === 'back' ? T('erase') : k === 'ok' ? T('check') : null,
          onmousedown: keepFocus,
          onclick: () => press(k),
        },
        k === 'back' ? '⌫' : k === 'ok' ? 'OK' : k,
      ),
    );
    const show = () => {
      draw(value);
      for (const b of keys) if (/back|ok/.test(b.dataset.key)) b.disabled = !value;
    };
    show();
    onKey = (e) => {
      const k = /^\d$/.test(e.key) ? e.key : e.key === 'Backspace' || e.key === 'Delete' ? 'back' : e.key === 'Enter' ? 'ok' : null;
      if (k) press(k);
      return !!k;
    };
    return h('div', { class: 'mix-pad' }, keys);
  };

  const drawChoice = () => {
    const buttons = task.choices.map((c, i) =>
      h('button', { type: 'button', class: 'choice', onclick: () => choose(i) }, h('kbd', { text: String(i + 1) }), c.label),
    );
    const choose = (/** @type {number} */ i) => {
      if (isOver) return;
      const { value } = task.choices[i];
      const result = task.check(value);
      task.choices.forEach((c, j) => {
        buttons[j].disabled = true;
        const isRight = result.ok ? j === i : c.value === task.answer;
        buttons[j].classList.add(isRight ? 'right' : j === i ? 'wrong' : 'dim');
      });
      done(result);
    };
    const isWords = task.choices.some((c) => c.label.length > WORDS_FROM);
    work.append(
      h('div', { class: `choices${isWords ? ' words' : ''}`, lang: 'es' }, buttons),
      kbdHint(T('kChoice', { n: buttons.length })),
    );
    onKey = (e) => {
      const n = Number(e.key);
      if (!(n >= 1 && n <= buttons.length)) return false;
      choose(n - 1);
      return true;
    };
  };

  const drawNumber = () => {
    const box = h('output', { class: 'mix-num', 'aria-live': 'polite' });
    const row = h('div', { class: 'mix-nums' }, box);
    const pad = digitInput({
      max: Math.max(5, String(task.answer).length),
      full: () => box,
      draw: (v) => {
        box.textContent = v ? pretty(v) : '?';
        box.classList.toggle('is-empty', !v);
      },
      submit: (v) => {
        const result = task.check(Number(v));
        box.classList.add(result.ok ? 'is-right' : 'is-wrong');
        if (!result.ok) row.append(h('span', { class: 'mix-num is-right', text: task.answerText }));
        done(result);
      },
    });
    work.append(row, pad, kbdHint(T('kNumber')));
  };

  const drawColumn = () => {
    const { op, a, b } = task.column;
    const right = String(task.answer);
    const cols = Math.max(String(a).length, String(b).length, right.length);
    const places = Array.from({ length: cols }, (_, i) => cols - 1 - i); // left to right: … 2 1 0 (0 = units)
    const digitAt = (/** @type {string} */ s, /** @type {number} */ place) => s[s.length - 1 - place] ?? '';
    const line = (/** @type {number} */ n) => places.map((p) => h('span', { class: 'mix-digit', text: digitAt(String(n), p) }));
    const cells = places.map((p) => h('span', { class: 'mix-cell', 'data-place': PLACES[p] }));
    const said = h('p', { class: 'mix-sr', role: 'status' });
    const sheet = h(
      'div',
      { class: 'mix-sheet', style: `--cols:${cols}`, role: 'group', 'aria-label': `${a} ${SIGNS[op]} ${b}` },
      h(
        'div',
        { class: 'mix-grid', 'aria-hidden': 'true' },
        h('span'),
        places.map((p) => h('span', { class: 'mix-place', text: PLACES[p] ?? '' })),
        h('span'),
        line(a),
        h('span', { class: 'mix-digit mix-sign', text: SIGNS[op] }),
        line(b),
        h('span', { class: 'mix-line' }),
        h('span'),
        cells,
      ),
      said,
    );
    const pad = digitInput({
      max: cols,
      rtl: true,
      full: () => sheet,
      draw: (v) => {
        places.forEach((p, i) => {
          cells[i].textContent = digitAt(v, p);
          cells[i].classList.toggle('is-next', p === v.length);
        });
        said.textContent = v ? T('typed', { n: v }) : '';
      },
      submit: (v) => {
        const result = task.check(Number(v));
        // The right number stays in the answer row; a digit that was wrong is kept beside it, small and crossed out.
        const typed = String(Number(v));
        places.forEach((p, i) => {
          const want = digitAt(right, p);
          const got = digitAt(typed, p);
          const isSame = result.ok || want === got;
          cells[i].classList.remove('is-next');
          cells[i].classList.toggle('is-right', isSame && want !== '');
          cells[i].classList.toggle('is-fixed', !isSame);
          cells[i].replaceChildren(want, isSame ? '' : h('s', { text: got || '·' }));
        });
        done(result);
      },
    });
    work.replaceChildren(h('div', { class: 'mix-column' }, sheet, pad), kbdHint(T('kColumn')));
  };

  const drawProblem = () => {
    const hint = h('p', { class: 'inline-hint', role: 'status' });
    /** @type {('+' | '-')[]} */
    const ops = ['+', '-'];
    const buttons = ops.map((op, i) =>
      h(
        'button',
        { type: 'button', class: 'choice', 'data-op': op, onclick: () => pickOp(op) },
        h('kbd', { text: String(i + 1) }),
        h('b', { 'aria-hidden': 'true', text: SIGNS[op] }),
        T(op === '+' ? 'plus' : 'minus'),
      ),
    );
    const pickOp = (/** @type {'+' | '-'} */ op) => {
      const button = buttons[ops.indexOf(op)];
      if (button.disabled) return;
      const result = task.checkOp?.(op) ?? { ok: op === task.column.op };
      if (result.ok) {
        drawColumn();
        return;
      }
      missedOp = true;
      button.disabled = true;
      button.classList.add('wrong');
      hint.textContent = result.note || T('opAgain');
      KFG.shake(button);
    };
    work.append(h('p', { class: 'mix-ask', text: T('op') }), h('div', { class: 'choices tf' }, buttons), hint, kbdHint(T('kOp')));
    onKey = (e) => {
      const i = ['+', '1'].includes(e.key) ? 0 : ['-', '−', '2'].includes(e.key) ? 1 : -1;
      if (i < 0) return false;
      pickOp(ops[i]);
      return true;
    };
  };

  // The question with its help: the translation and the explanation of the game, closed until asked for.
  const help = [KF.lang === 'uk' && task.uk, task.hint].filter(Boolean);
  const helpBox = h(
    'div',
    { class: 'mix-help', hidden: true, lang },
    help.map((text) => h('p', { text })),
  );
  const toggleHelp = () => {
    helpBox.hidden = !helpBox.hidden;
    helpBtn.setAttribute('aria-expanded', String(!helpBox.hidden));
    if (task.hint && !isOver) isHelped = true;
  };
  const helpBtn = h(
    'button',
    { type: 'button', class: 'mix-help-btn', 'aria-expanded': 'false', onmousedown: keepFocus, onclick: toggleHelp },
    h('span', { 'aria-hidden': 'true', text: task.hint ? '💡' : '🇺🇦' }),
    h('span', { class: 'mix-help-word', text: T(task.hint ? 'hint' : 'translation') }),
    h('kbd', { text: 'H' }),
  );
  const prompt = h(
    'div',
    { class: 'prompt' },
    h('p', { class: `prompt-text${task.q.length > 90 ? ' long' : ''}`, lang: 'es', text: task.q }),
    help.length > 0 && helpBtn,
    help.length > 0 && helpBox,
  );
  const work = h('div', { class: 'work' });
  const el = h('div', { class: 'exam-one mix-math', 'data-kind': task.kind }, prompt, work);
  root.append(el);
  ({ choice: drawChoice, number: drawNumber, column: drawColumn, problem: drawProblem })[task.kind]();

  // Same as renderOne: exam.css and mixer.css size the work area to the height left below its top.
  const fit = () => el.style.setProperty('--work-top', `${Math.round(work.getBoundingClientRect().top + scrollY)}px`);
  const sizes = new ResizeObserver(fit);
  for (const part of [root, prompt]) sizes.observe(part);
  addEventListener('resize', fit, { signal: life.signal });
  fit();
  const offKeys = KFG.keys({
    // KeyH: the same key on every layout (Ukrainian «р»)
    onKey: (e) => e.code === 'KeyH' && help.length > 0 && (toggleHelp(), true),
    ctrl: () => onKey && { onKey },
  });

  return {
    el,
    lang: 'es',
    destroy() {
      isOver = true;
      onKey = null;
      life.abort();
      sizes.disconnect();
      offKeys();
      el.remove();
    },
  };
};
