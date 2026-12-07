'use strict';
(() => {
  const slug = 'column-math';
  const E = ColumnEngine;
  const { $, h } = KFG;
  /** The 🇺🇦 translation of the Spanish problems / words: the uk site only. */
  const UA = KF.lang === 'uk';
  const T = KF.i18n({
    uk: {
      title: 'Стовпчиком! — Keeper Fun Games',
      coins: 'Монети',
      back: '← До каталогу',
      eyebrow: 'Математика · 🧮',
      h1: 'Стовпчиком!',
      sub: '12 прикладів у стовпчик: множення, додавання й віднімання впереміш. Дивись на знак!',
      'sub.m10': '12 швидких прикладів у голові: множимо на 10, 100 і 1000, «doce veces cien», «7 centenas».',
      'sub.prob': '6 задач іспанською: обери дію, порахуй стовпчиком і дай відповідь. 🇺🇦 — переклад.',
      'sub.exam': '10 завдань упереміш, як на справжньому іспиті: стовпчик, ×10, 100, 1000 і задачі.',
      'modes.aria': 'Що тренуємо',
      'mode.col': 'Стовпчиком',
      'mode.col.d': '12 прикладів',
      'mode.m10': '×10, 100, 1000',
      'mode.m10.d': '12 у голові',
      'mode.prob': 'Задачі',
      'mode.prob.d': '6 задач',
      'mode.exam': 'Як на іспиті',
      'mode.exam.d': '10 усього потроху',
      'op.add': 'Додавання',
      'op.sub': 'Віднімання',
      'op.mul': 'Множення',
      start: 'Почати →',
      'keys.note': 'Пиши справа наліво, від одиниць. Маленькі клітинки «в уме» — для себе, їх не перевіряють.',
      'keys.note.m10': 'Число пиши зліва направо. Кнопки 10 / 100 / 1000 — клавіші 1, 2, 3.',
      'keys.note.prob': 'Торкнися чисел у задачі або набери їх, знак — кнопкою чи клавішами + − ×.',
      'keys.note.exam': 'Усе разом, як на іспиті. Удачі! 🍀',
      round: 'ПРИКЛАД {n} ІЗ {total}',
      'round.prob': 'ЗАДАЧА {n} ІЗ {total}',
      'round.exam': 'ЗАВДАННЯ {n} ІЗ {total}',
      'dots.aria': 'Приклади',
      dot: 'Приклад {n}: {r}',
      'dot.ok': 'з першої спроби',
      'dot.miss': 'з помилкою',
      'dot.next': 'ще попереду',
      'keypad.aria': 'Цифри',
      memo: 'в уме',
      places: 'одиниці|десятки|сотні|тисячі|десятки тисяч',
      'cell.ans': 'Відповідь: {place}',
      'cell.memo': 'В уме: {place}',
      erase: 'Стерти',
      check: 'Перевірити',
      hint: 'Пиши відповідь справа наліво: спершу одиниці.',
      'hint.keys':
        '<kbd>0–9</kbd> цифри · <kbd>⌫</kbd> стерти · <kbd>Enter</kbd> перевірити · <kbd>↑</kbd><kbd>↓</kbd> «в уме» · <kbd>←</kbd><kbd>→</kbd> клітинка',
      'hint.num': '<kbd>0–9</kbd> цифри · <kbd>⌫</kbd> стерти · <kbd>Enter</kbd> перевірити',
      'hint.pick': '<kbd>1</kbd> = 10 · <kbd>2</kbd> = 100 · <kbd>3</kbd> = 1000',
      'hint.build':
        '<kbd>0–9</kbd> число · <kbd>+</kbd> <kbd>-</kbd> <kbd>*</kbd> знак · <kbd>⌫</kbd> стерти · <kbd>Enter</kbd> перевірити',
      empty: 'Спочатку впиши відповідь у клітинки.',
      right: 'Гол! ⚽ Усе правильно!|Точно в ціль! 🎯|Чудово! ✅ Так тримати!|Як справжній капітан! 💪',
      wrong: 'Майже! Червоні клітинки — виправ їх і перевір ще раз.',
      same: 'Зміни червоні цифри, а тоді перевіряй.',
      fixed: 'Виправлено! 👍 Наступного разу — з першої спроби.',
      solution: 'Ось правильно: {eq}. Маленькі цифри вгорі — що тримаємо в умі.',
      'solution.sub': 'Ось правильно: {eq}. Вгорі — нові цифри після позички в сусіда.',
      // ×10, 100, 1000
      'ua.label': 'Переклад українською (клавіша U)',
      'm10.aria': 'Приклад',
      'm10.field': 'Відповідь',
      'm10.idle': 'Впиши відповідь і натисни ✓.',
      'm10.pick': 'На скільки помножили? Обери кнопку.',
      'm10.empty': 'Спочатку впиши число.',
      'm10.wrong': 'Ні, не так. Порахуй нулі й спробуй ще раз.',
      'm10.wrongPick': 'Ні, не так. Порахуй нулі й обери ще раз.',
      'm10.same': 'Зміни число, а тоді перевіряй.',
      'm10.solution': 'Ось правильно: {eq}. {rule}',
      'rule.product': 'Множимо на {b} — дописуємо {z}.',
      'rule.factor': 'У {p} на {z} більше, ніж у {a}.',
      zeros: 'один нуль|два нулі|три нулі',
      'choices.aria': 'На скільки помножили',
      // Problems
      'build.aria': 'Яка дія',
      'slot.x': 'Перше число',
      'slot.op': 'Знак',
      'slot.y': 'Друге число',
      'ops.aria': 'Знак дії',
      'build.idle': 'Яка дія? Склади приклад: число, знак, число.',
      'build.idle2': 'Крок 2: що робимо з {n}? Склади приклад.',
      'build.empty': 'Потрібні два числа і знак між ними.',
      'build.op': 'Знак не той. Подумай: разом, забрали чи кілька разів?',
      'build.nums': 'Числа не ті. Перечитай задачу.',
      'build.order': 'У відніманні більше число йде першим.',
      'build.both': 'І знак, і числа не ті. Перечитай задачу.',
      'build.same': 'Зміни червоне, а тоді перевіряй.',
      'build.right': 'Так! {eq}. Тепер порахуй стовпчиком.',
      'build.shown': 'Треба так: {eq}. Тепер порахуй стовпчиком.',
      step: 'Крок {n}',
      step2: 'Крок 2 →',
      answer: 'Відповідь',
      next: 'Далі →',
      result: 'Результат →',
      over: 'Тренування завершено!',
      'fin.perfect': 'Усі приклади з першої спроби! Чемпіон!',
      'fin.good': 'Гарна робота! Спробуєш ще раз?',
      'fin.zero': 'Стовпчик — справа тренування. Спробуй ще раз!',
      'fin.zero.any': 'Усе вчиться тренуванням. Спробуй ще раз!',
      'tally.product': 'Множення',
      'tally.factor': 'На скільки?',
      'tally.words': 'Словами',
      'tally.units': 'Розряди',
      'tally.prob-add': '+ і −',
      'tally.prob-mul': 'Множення',
      'tally.prob-two': 'Два кроки',
      'tally.col': 'Стовпчик',
      'tally.m10': '×10, 100, 1000',
      'tally.prob': 'Задачі',
      earned: 'Зароблено {n} 🪙.',
      again: 'Ще раз ↗',
      catalog: 'До каталогу',
    },
    es: {
      title: '¡En columna! — Keeper Fun Games',
      coins: 'Monedas',
      back: '← Al catálogo',
      eyebrow: 'Mates · 🧮',
      h1: '¡En columna!',
      sub: '12 operaciones en columna: multiplicaciones, sumas y restas, todo mezclado. ¡Fíjate en el signo!',
      'sub.m10': '12 cálculos mentales rápidos: multiplica por 10, 100 y 1000, «doce veces cien», «7 centenas».',
      'sub.prob': '6 problemas: elige la operación, calcula en columna y da la respuesta.',
      'sub.exam': '10 ejercicios mezclados, como en el examen de verdad: columna, ×10, 100, 1000 y problemas.',
      'modes.aria': 'Qué practicas',
      'mode.col': 'En columna',
      'mode.col.d': '12 operaciones',
      'mode.m10': '×10, 100, 1000',
      'mode.m10.d': '12 de cabeza',
      'mode.prob': 'Problemas',
      'mode.prob.d': '6 problemas',
      'mode.exam': 'Como en el examen',
      'mode.exam.d': '10 de todo un poco',
      'op.add': 'Suma',
      'op.sub': 'Resta',
      'op.mul': 'Multiplicación',
      start: 'Empezar →',
      'keys.note': 'Escribe de derecha a izquierda, desde las unidades. Las casillas pequeñas de «me llevo» son para ti: no se corrigen.',
      'keys.note.m10': 'Escribe el número de izquierda a derecha. Los botones 10 / 100 / 1000: teclas 1, 2, 3.',
      'keys.note.prob': 'Toca los números del problema o escríbelos; el signo, con los botones o las teclas + − ×.',
      'keys.note.exam': 'Todo junto, como en el examen. ¡Suerte! 🍀',
      round: 'OPERACIÓN {n} DE {total}',
      'round.prob': 'PROBLEMA {n} DE {total}',
      'round.exam': 'EJERCICIO {n} DE {total}',
      'dots.aria': 'Operaciones',
      dot: 'Operación {n}: {r}',
      'dot.ok': 'a la primera',
      'dot.miss': 'con fallo',
      'dot.next': 'por hacer',
      'keypad.aria': 'Cifras',
      memo: 'me llevo',
      places: 'unidades|decenas|centenas|unidades de millar|decenas de millar',
      'cell.ans': 'Resultado: {place}',
      'cell.memo': 'Me llevo: {place}',
      erase: 'Borrar',
      check: 'Comprobar',
      hint: 'Escribe el resultado de derecha a izquierda: primero las unidades.',
      'hint.keys':
        '<kbd>0–9</kbd> cifras · <kbd>⌫</kbd> borrar · <kbd>Enter</kbd> comprobar · <kbd>↑</kbd><kbd>↓</kbd> «me llevo» · <kbd>←</kbd><kbd>→</kbd> casilla',
      'hint.num': '<kbd>0–9</kbd> cifras · <kbd>⌫</kbd> borrar · <kbd>Enter</kbd> comprobar',
      'hint.pick': '<kbd>1</kbd> = 10 · <kbd>2</kbd> = 100 · <kbd>3</kbd> = 1000',
      'hint.build':
        '<kbd>0–9</kbd> número · <kbd>+</kbd> <kbd>-</kbd> <kbd>*</kbd> signo · <kbd>⌫</kbd> borrar · <kbd>Enter</kbd> comprobar',
      empty: 'Primero escribe el resultado en las casillas.',
      right: '¡Gol! ⚽ ¡Todo bien!|¡A la escuadra! 🎯|¡Genial! ✅ ¡Sigue así!|¡Como un capitán! 💪',
      wrong: '¡Casi! Corrige las casillas rojas y vuelve a comprobar.',
      same: 'Cambia las cifras rojas y luego comprueba.',
      fixed: '¡Corregido! 👍 La próxima vez, a la primera.',
      solution: 'Así es: {eq}. Las cifras pequeñas de arriba son las que te llevas.',
      'solution.sub': 'Así es: {eq}. Arriba ves cómo queda cada cifra al pedir prestado.',
      'ua.label': 'Traducción al ucraniano (tecla U)',
      'm10.aria': 'Operación',
      'm10.field': 'Resultado',
      'm10.idle': 'Escribe el resultado y pulsa ✓.',
      'm10.pick': '¿Por cuánto se multiplica? Elige un botón.',
      'm10.empty': 'Primero escribe el número.',
      'm10.wrong': 'No es eso. Cuenta los ceros y prueba otra vez.',
      'm10.wrongPick': 'No es eso. Cuenta los ceros y elige otra vez.',
      'm10.same': 'Cambia el número y luego comprueba.',
      'm10.solution': 'Así es: {eq}. {rule}',
      'rule.product': 'Por {b}, añades {z}.',
      'rule.factor': '{p} tiene {z} más que {a}.',
      zeros: 'un cero|dos ceros|tres ceros',
      'choices.aria': 'Por cuánto se multiplica',
      'build.aria': 'Qué operación',
      'slot.x': 'Primer número',
      'slot.op': 'Signo',
      'slot.y': 'Segundo número',
      'ops.aria': 'Signo de la operación',
      'build.idle': '¿Qué operación es? Forma la cuenta: número, signo y número.',
      'build.idle2': 'Paso 2: ¿qué haces con {n}? Forma la cuenta.',
      'build.empty': 'Faltan los dos números y el signo entre ellos.',
      'build.op': 'Ese signo no es. Piensa: ¿juntas, quitas o repites?',
      'build.nums': 'Esos números no son. Vuelve a leer el problema.',
      'build.order': 'En la resta, el número mayor va primero.',
      'build.both': 'Ni el signo ni los números. Vuelve a leer el problema.',
      'build.same': 'Cambia lo rojo y luego comprueba.',
      'build.right': '¡Eso es! {eq}. Ahora calcula en columna.',
      'build.shown': 'Era así: {eq}. Ahora calcula en columna.',
      step: 'Paso {n}',
      step2: 'Paso 2 →',
      answer: 'Respuesta',
      next: 'Siguiente →',
      result: 'Resultado →',
      over: '¡Entrenamiento terminado!',
      'fin.perfect': '¡Todas a la primera! ¡Eres un crack!',
      'fin.good': '¡Buen trabajo! ¿Lo intentas otra vez?',
      'fin.zero': 'Las cuentas en columna se aprenden practicando. ¡Inténtalo otra vez!',
      'fin.zero.any': 'Todo se aprende practicando. ¡Inténtalo otra vez!',
      'tally.product': 'Multiplica',
      'tally.factor': '¿Por cuánto?',
      'tally.words': 'En palabras',
      'tally.units': 'Unidades',
      'tally.prob-add': '+ y −',
      'tally.prob-mul': 'Multiplicación',
      'tally.prob-two': 'Dos pasos',
      'tally.col': 'Columna',
      'tally.m10': '×10, 100, 1000',
      'tally.prob': 'Problemas',
      earned: 'Has ganado {n} 🪙.',
      again: 'Otra vez ↗',
      catalog: 'Al catálogo',
    },
  });
  document.title = T('title');
  T.apply();

  /** @typedef {'add' | 'sub' | 'mul'} Kind */
  /** @type {Record<ColumnTask['op'], Kind>} */
  const KIND = { '+': 'add', '-': 'sub', '×': 'mul' };
  /** @type {Record<ColumnTask['op'], string>} */
  const SIGN = { '+': '+', '-': '−', '×': '×' };
  const places = T('places').split('|');
  const NB = ' ';
  /** Digits of n, index 0 = units. @param {number} n */
  const digitsOf = (n) => String(n).split('').reverse().map(Number);
  /** @param {ColumnTask} t */
  const question = (t) => `${t.a} ${SIGN[t.op]} ${t.b}`;
  /** No line break inside an equation. @param {string} s */
  const tight = (s) => s.replace(/ /g, NB);
  /** @param {Event} e @param {string} selector */
  const hit = (e, selector) => /** @type {HTMLElement | null} */ (e.target instanceof Element ? e.target.closest(selector) : null);
  /** Buttons that must not keep focus after a tap: Enter would click them again instead of checking. @param {Event} e */
  const keepFocus = (e) => e.preventDefault();
  /** Shown / hidden by a flag. @param {string} id @param {boolean} on */
  const vis = (id, on) => {
    /** @type {HTMLElement} */ ($(id)).hidden = !on;
  };

  // ---------- Modes ----------
  /** @typedef {'col' | 'm10' | 'prob' | 'exam'} Mode */
  /** @type {Mode[]} */
  const MODES = ['col', 'm10', 'prob', 'exam'];
  const MODE_KEY = 'kf-column-math-mode';
  /** @type {Mode} */
  let mode = 'col';
  try {
    const saved = /** @type {Mode} */ (localStorage.getItem(MODE_KEY));
    if (MODES.includes(saved)) mode = saved;
  } catch {}

  /** @param {Mode} m @param {boolean} [focus] */
  function pickMode(m, focus) {
    mode = m;
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {}
    for (const b of /** @type {NodeListOf<HTMLButtonElement>} */ ($('modes')?.querySelectorAll('.mode') ?? [])) {
      const on = b.dataset.mode === m;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    }
    $('intro-sub').textContent = T(m === 'col' ? 'sub' : `sub.${m}`);
    $('keys-note').textContent = T(m === 'col' ? 'keys.note' : `keys.note.${m}`);
    $('intro').dataset.mode = m;
  }
  /** Small art per mode card. @param {Mode} m */
  const modeArt = (m) =>
    m === 'col'
      ? h('span', { class: 'mini-col' }, h('span', { text: '247' }), h('span', { text: '× 3' }), h('i'))
      : m === 'm10'
        ? h('span', { class: 'mini-big', text: '×10' })
        : h('span', { class: 'mini-emoji', text: m === 'prob' ? '📖' : '📝' });
  $('modes').append(
    ...MODES.map((m, i) =>
      h(
        'button',
        { type: 'button', class: 'mode', role: 'radio', 'data-mode': m, 'aria-checked': 'false', onclick: () => pickMode(m) },
        h('span', { class: 'mode-art', 'aria-hidden': 'true' }, modeArt(m)),
        h('span', { class: 'mode-txt' }, h('b', { text: T(`mode.${m}`) }), h('small', { text: T(`mode.${m}.d`) })),
        h('kbd', { class: 'mode-key', 'aria-hidden': 'true', text: String(i + 1) }),
      ),
    ),
  );
  pickMode(mode);

  // ---------- State ----------
  let screen = 'intro';
  const show = KFG.screens(['intro', 'play', 'finish'], { onShow: (name) => (screen = name) });

  /** @typedef {'col' | 'm10' | 'prob'} TaskKind */
  /** @param {any} t @returns {TaskKind} */
  const kindOf = (t) => (t.kind === 'm10' ? 'm10' : t.kind === 'prob' ? 'prob' : 'col');
  /**
   * What the keys and the keypad drive now: the column, the m10 number, the 10/100/1000 buttons, the operation builder,
   * or nothing (resolved: the next button is shown).
   * @typedef {'col' | 'num' | 'pick' | 'build' | 'wait'} Stage
   */
  /** @type {Stage} */
  let stage = 'wait';

  /** @type {AnyTask[]} */
  let tasks = [];
  /** @type {(boolean | undefined)[]} */
  let results = [];
  let index = 0,
    score = 0;
  /** @type {AnyTask} */
  let task;
  /** @type {Mode} */
  let playing = 'col';

  // Column (a col task, or a step of a problem)
  /** @type {ColumnTask} */
  let col;
  /** answer / «в уме» digits, index 0 = units */
  /** @type {(number | null)[]} */
  let ans = [];
  /** @type {(string | null)[]} */
  let memo = [];
  /** cursor: row + place index */
  let cur = { row: /** @type {'ans' | 'memo'} */ ('ans'), i: 0 };
  let tries = 0;
  /** the retry changed something since the first check */
  let dirty = false;
  /** answer cell to return to after a «в уме» note */
  let back = 0;
  /** wrong cells of the first check; edited cells leave the set */
  let wrong = new Set();
  /** cells of the sheet, index = place */
  /** @type {{ ans: HTMLButtonElement[], memo: HTMLButtonElement[], top: HTMLElement[] }} */
  let el = { ans: [], memo: [], top: [] };

  // ---------- Keypad ----------
  /** @param {string} k @param {string} text @param {string} cls @param {string} [label] */
  const key = (k, text, cls, label) =>
    h('button', {
      type: 'button',
      class: `key ${cls}`.trim(),
      'data-key': k,
      text,
      ...(label ? { 'aria-label': label } : {}),
      ...(k === 'check' ? { id: 'check' } : {}),
    });
  // DOM order 1–9, 0, ⌫, ✓: phones show 5 columns (1–5 / 6–0 / ⌫ ✓), wider screens a phone pad (CSS places ⌫ 0 ✓).
  $('keypad').append(
    ...['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d) => key(d, d, '')),
    key('back', '⌫', 'back', T('erase')),
    key('check', '✓', 'check', T('check')),
  );
  $('keypad').addEventListener('mousedown', keepFocus);
  $('keypad').addEventListener('click', (e) => {
    const b = hit(e, '.key');
    if (!b) return;
    const k = b.dataset.key;
    if (k === 'back') erase();
    else if (k === 'check') check();
    else digit(Number(k));
  });

  /** @param {number} d */
  function digit(d) {
    if (stage === 'col') type(d);
    else if (stage === 'num') numType(d);
    else if (stage === 'build') buildType(d);
  }
  function erase() {
    if (stage === 'col') colErase();
    else if (stage === 'num') numErase();
    else if (stage === 'build') buildErase();
  }
  function check() {
    if (stage === 'col') colCheck();
    else if (stage === 'num') numCheck();
    else if (stage === 'build') buildCheck();
  }

  /** @param {Stage} s */
  function setStage(s) {
    stage = s;
    $('play').dataset.stage = s;
    vis('keypad', s === 'col' || s === 'num' || s === 'build');
    vis('choices', s === 'pick');
    const hint = s === 'col' ? 'hint.keys' : s === 'num' ? 'hint.num' : s === 'pick' ? 'hint.pick' : s === 'build' ? 'hint.build' : '';
    if (hint) $('keys-hint').innerHTML = T(hint);
    vis('keys-hint', !!hint);
  }

  /** @param {'' | 'good' | 'bad' | 'solve' | 'idle'} tone @param {string | Node} body @param {HTMLElement} [button] */
  function say(tone, body, button) {
    const box = $('feedback');
    box.className = `feedback ${tone}`.trim();
    if (tone !== 'idle' && !KFG.reduced()) KFG.restart(box, 'pop');
    KFG.feedback(box, typeof body === 'string' ? h('p', { text: body }) : body, button, { scroll: false, focus: !!button });
  }

  // ---------- 🇺🇦 translation ----------
  const uaBtn = /** @type {HTMLButtonElement} */ ($('ua-btn'));
  const uaShown = () => UA && !uaBtn.hidden;
  /** @param {boolean} on */
  function setUa(on) {
    uaBtn.setAttribute('aria-pressed', String(on));
    $('play').classList.toggle('ua-on', on);
  }
  uaBtn.addEventListener('mousedown', keepFocus);
  uaBtn.addEventListener('click', () => setUa(uaBtn.getAttribute('aria-pressed') !== 'true'));
  /** Puts the 🇺🇦 button into `host` (the problem strip or the m10 card); null = hidden. @param {HTMLElement | null} host */
  function placeUa(host) {
    setUa(false);
    uaBtn.hidden = !UA || !host;
    if (UA && host) host.append(uaBtn);
  }
  /** A uk line under the Spanish one (uk site only, shown by the 🇺🇦 toggle). @param {string} text @param {string} [cls] */
  const uaLine = (text, cls = '') => (UA && text ? h('p', { class: `ua ${cls}`.trim(), lang: 'uk', text }) : null);

  // ---------- The column ----------
  function buildSheet() {
    const n = E.cells(col);
    const A = digitsOf(col.a),
      B = digitsOf(col.b);
    const order = Array.from({ length: n }, (_, k) => n - 1 - k); // left → right = high place → units
    /** @param {'ans' | 'memo'} row @param {number} i */
    const cell = (row, i) =>
      /** @type {HTMLButtonElement} */ (
        h('button', {
          type: 'button',
          class: `cell ${row}`,
          tabindex: '-1',
          'data-row': row,
          'data-i': String(i),
          'aria-label': T(row === 'ans' ? 'cell.ans' : 'cell.memo', { place: places[i] || '' }),
        })
      );
    el = { ans: [], memo: [], top: [] };
    for (const i of order) {
      el.memo[i] = cell('memo', i);
      el.ans[i] = cell('ans', i);
      el.top[i] = h('div', { class: 'digit', text: i < A.length ? String(A[i]) : '' });
    }
    const grid = h(
      'div',
      { class: 'grid' },
      h('div', { class: 'label', text: T('memo') }),
      ...order.map((i) => el.memo[i]),
      h('span'),
      ...order.map((i) => el.top[i]),
      h('div', { class: 'sign-big', text: SIGN[col.op], 'aria-hidden': 'true' }),
      ...order.map((i) => h('div', { class: 'digit', text: i < B.length ? String(B[i]) : '' })),
      h('div', { class: 'rule' }),
      h('span'),
      ...order.map((i) => el.ans[i]),
    );
    const sheet = $('column');
    sheet.hidden = false;
    sheet.style.setProperty('--cols', String(n));
    Object.assign(sheet.dataset, { op: col.op, a: String(col.a), b: String(col.b), cells: String(n) });
    sheet.setAttribute('aria-label', question(col));
    sheet.replaceChildren(grid);
    if (!KFG.reduced()) KFG.restart(sheet, 'enter');
    // No label for the operation: the child must read the sign.
    $('play').dataset.kind = KIND[col.op];
  }

  /** A column to compute: fresh cells, typing on. @param {ColumnTask} t */
  function startColumn(t) {
    col = t;
    const n = E.cells(col);
    ans = Array(n).fill(null);
    memo = Array(n).fill(null);
    cur = { row: 'ans', i: 0 };
    back = 0;
    tries = 0;
    dirty = false;
    wrong = new Set();
    buildSheet();
    setStage('col');
    paint();
  }

  function paint() {
    for (let i = 0; i < ans.length; i++) {
      const a = el.ans[i],
        m = el.memo[i];
      a.textContent = ans[i] == null ? '' : String(ans[i]);
      m.textContent = memo[i] ?? '';
      a.classList.toggle('wrong', wrong.has(i));
      const on = stage === 'col';
      a.classList.toggle('cur', on && cur.row === 'ans' && cur.i === i);
      m.classList.toggle('cur', on && cur.row === 'memo' && cur.i === i);
      a.disabled = m.disabled = !on;
    }
  }

  /** @param {number} d */
  function type(d) {
    const n = ans.length;
    if (cur.row === 'memo') {
      // A carry note, then straight back to the answer: the usual school rhythm.
      memo[cur.i] = String(d);
      cur = { row: 'ans', i: back };
      paint();
      return;
    }
    ans[cur.i] = d;
    if (wrong.delete(cur.i) || tries) dirty = true;
    const nextWrong = [...wrong].filter((i) => i > cur.i).sort((x, y) => x - y)[0];
    cur.i = nextWrong ?? Math.min(cur.i + 1, n - 1);
    paint();
  }
  function colErase() {
    if (cur.row === 'memo') memo[cur.i] = null;
    else if (ans[cur.i] != null) ans[cur.i] = null;
    else if (cur.i > 0) ans[--cur.i] = null;
    if (cur.row === 'ans') {
      wrong.delete(cur.i);
      if (tries) dirty = true;
    }
    paint();
  }
  /** @param {'ans' | 'memo'} row @param {number} i */
  function moveTo(row, i) {
    if (stage !== 'col') return;
    if (row === 'memo' && cur.row === 'ans') back = cur.i;
    cur = { row, i: Math.max(0, Math.min(ans.length - 1, i)) };
    paint();
  }
  $('column').addEventListener('mousedown', (e) => {
    if (hit(e, '.cell')) keepFocus(e);
  });
  $('column').addEventListener('click', (e) => {
    const c = hit(e, '.cell');
    if (c) moveTo(/** @type {'ans' | 'memo'} */ (c.dataset.row), Number(c.dataset.i));
  });

  function colCheck() {
    if (ans.every((d) => d == null)) {
      say('bad', T('empty'));
      KFG.shake(...el.ans);
      return;
    }
    if (tries === 1 && !dirty) {
      say('bad', T('same'));
      KFG.shake(...el.ans.filter((_, i) => wrong.has(i)));
      return;
    }
    const r = E.check(col, ans);
    tries++;
    if (r.ok) {
      if (tries === 1) firstTry(true, 'col');
      colResolve('good', tries === 1 ? KFG.pick(T('right').split('|')) : T('fixed'));
      return;
    }
    if (tries === 1) {
      firstTry(false, 'col');
      wrong = new Set(r.wrong);
      dirty = false;
      cur = { row: 'ans', i: Math.min(...r.wrong) };
      paint();
      KFG.shake(...r.wrong.map((i) => el.ans[i]));
      say('bad', T('wrong'));
      return;
    }
    showSolution();
  }

  /** Right digits in the answer row, the carries / borrows above the columns. */
  function showSolution() {
    const right = digitsOf(col.answer);
    const carries = E.carries(col);
    const A = digitsOf(col.a);
    ans.forEach((d, i) => {
      const want = i < right.length ? right[i] : null;
      el.ans[i].classList.toggle('shown', d !== want);
      el.ans[i].classList.toggle('ok', d === want && want != null);
      ans[i] = want;
    });
    memo = ans.map(() => null);
    if (col.op === '-') {
      // Each column that lent or borrowed: its top digit crossed, the new value above (6→5, 0→9, 0→10).
      for (let j = 0; j < memo.length; j++) {
        const lent = j > 0 ? carries[j - 1] : 0;
        const borrowed = carries[j] || 0;
        if (!lent && !borrowed) continue;
        memo[j] = String((A[j] ?? 0) - lent + 10 * borrowed);
        el.top[j].classList.add('crossed');
      }
    } else {
      carries.forEach((c, i) => {
        if (c) memo[i] = String(c);
      });
    }
    wrong.clear();
    setStage('wait');
    paint();
    memo.forEach((m, i) => el.memo[i].classList.toggle('sol', m != null));
    const eq = tight(`${question(col)} = ${col.answer}`);
    columnDone('solve', T(col.op === '-' ? 'solution.sub' : 'solution', { eq }));
  }

  /** @param {'good' | 'solve'} tone @param {string} text */
  function colResolve(tone, text) {
    wrong.clear();
    setStage('wait');
    ans.forEach((d, i) => el.ans[i].classList.toggle('ok', d != null));
    paint();
    columnDone(tone, text);
  }

  /** A column is resolved: the next task, or the problem goes on. @param {'good' | 'solve'} tone @param {string} text */
  function columnDone(tone, text) {
    if (kindOf(task) === 'prob') stepDone(tone, text);
    else taskDone(tone, text);
  }

  // ---------- Coins, the mistake log, the dots ----------
  /** @param {ColumnTask} t */
  const colEx = (t) => ({ q: question(t), a: String(t.answer) });

  /** Per problem: which parts had a first-try miss (logged once). */
  let probMiss = { op: false, col: false };

  /**
   * The first check of a part: coins into the purse, stats, the mistake log, the dot.
   * col task / m10 task: the whole task. Problem: the operation or the column of the current step.
   * @param {boolean} ok @param {'col' | 'op' | 'm10'} part
   */
  function firstTry(ok, part) {
    const kind = kindOf(task);
    if (kind === 'prob') {
      const p = /** @type {ProblemTask} */ (task);
      const steps = p.steps.length;
      const which = part === 'op' ? 'op' : 'col';
      // A part pays its coin once per problem: split over the steps of a two-step problem.
      KF.answer(slug, ok, ok ? { coin: E.coin(p, which) / steps } : undefined);
      if (!ok) {
        results[index] = false;
        if (!probMiss[which]) KF.mistake(slug, E.key(p, which), 'w', part === 'op' ? opEx(p) : colEx(col));
        probMiss[which] = true;
        drawDots();
      }
      return;
    }
    const k = E.key(task);
    const ex = kind === 'm10' ? m10Ex(/** @type {M10Task} */ (task)) : colEx(col);
    results[index] = ok;
    if (ok) {
      score++;
      KF.answer(slug, true, { coin: E.coin(task) });
      KF.mistake(slug, k, 'r');
    } else {
      KF.answer(slug, false);
      KF.mistake(slug, k, 'w', ex);
    }
    drawDots();
  }

  function drawDots() {
    KFG.dots($('dots'), results, index, {
      total: tasks.length,
      attrs: (i, r) => ({ 'aria-label': T('dot', { n: i + 1, r: T(r === true ? 'dot.ok' : r === false ? 'dot.miss' : 'dot.next') }) }),
    });
  }

  /** The task is over: feedback + «Далі» / «Результат». @param {'good' | 'solve'} tone @param {string | Node} body */
  function taskDone(tone, body) {
    setStage('wait');
    drawDots();
    const last = index === tasks.length - 1;
    const nextButton = h('button', {
      type: 'button',
      id: 'next',
      class: 'btn btn-dark',
      text: T(last ? 'result' : 'next'),
      onclick: () => {
        index++;
        if (index >= tasks.length) finish();
        else next();
      },
    });
    say(tone, body, nextButton);
  }

  // ---------- ×10, 100, 1000 ----------
  let num = '';
  /** the field holds the rejected first answer: the next digit starts afresh */
  let numStale = false;
  /** @param {M10Task} t @returns {[number, number]} the two factors as written */
  const m10Factors = (t) => (t.rev ? [t.b, t.a] : [t.a, t.b]);
  /** @param {M10Task} t */
  const m10Product = (t) => (t.form === 'factor' ? (t.p ?? t.a * t.answer) : t.answer);
  /** The task as one line (mistake log, solution). @param {M10Task} t @param {boolean} [solved] */
  function m10Line(t, solved) {
    if (t.form === 'factor') {
      const blank = solved ? String(t.answer) : '__';
      return t.rev ? `${blank} × ${t.a} = ${m10Product(t)}` : `${t.a} × ${blank} = ${m10Product(t)}`;
    }
    if (t.form === 'product') {
      const [x, y] = m10Factors(t);
      return `${x} × ${y} = ${solved ? t.answer : '?'}`;
    }
    return `${t.text?.es ?? ''} = ${solved ? t.answer : '?'}`;
  }
  /** @param {M10Task} t */
  const m10Ex = (t) => ({ q: m10Line(t).replace(/ = \?$/, ''), a: String(t.answer) });

  /** @param {M10Task} t */
  function startM10(t) {
    num = '';
    numStale = false;
    tries = 0;
    $('play').dataset.kind = 'mul';
    const card = $('m10');
    card.hidden = false;
    Object.assign(card.dataset, { form: t.form, a: String(t.a), b: String(t.b) });
    const field = () => h('span', { class: 'numbox', id: 'm10-field', role: 'status', 'aria-label': T('m10.field') });
    const op = (/** @type {string} */ s) => h('span', { class: 'm10-op', text: s });
    /** @type {KFGKid[]} */
    let eq;
    if (t.form === 'factor') {
      const blank = h('span', { class: 'numbox q', id: 'm10-field', text: '?' });
      eq = t.rev
        ? [blank, op('×'), String(t.a), op('='), String(m10Product(t))]
        : [String(t.a), op('×'), blank, op('='), String(m10Product(t))];
    } else if (t.form === 'product') {
      const [x, y] = m10Factors(t);
      eq = [String(x), op('×'), String(y), op('='), field()];
    } else eq = [op('='), field()];
    const words = t.form === 'words' || t.form === 'units';
    const eqLine = h('div', { class: 'm10-eq', 'aria-label': m10Line(t) }, ...eq);
    const wordsLine = h(
      'div',
      { class: 'm10-words' },
      h('p', { class: 'm10-es', lang: 'es', text: t.text?.es ?? '' }),
      uaLine(t.text?.uk ?? '', 'm10-ua'),
    );
    if (words) card.replaceChildren(wordsLine, eqLine);
    else card.replaceChildren(eqLine);
    placeUa(words ? card : null);
    if (!KFG.reduced()) KFG.restart(card, 'enter');
    if (t.form === 'factor') {
      const choices = t.choices ?? [10, 100, 1000];
      $('choices').replaceChildren(
        ...choices.map((v, i) =>
          h(
            'button',
            { type: 'button', class: 'choice', 'data-value': String(v), onclick: () => pickChoice(v) },
            h('span', { text: String(v) }),
            h('kbd', { 'aria-hidden': 'true', text: String(i + 1) }),
          ),
        ),
      );
      setStage('pick');
      say('idle', T('m10.pick'));
    } else {
      setStage('num');
      say('idle', T('m10.idle'));
      paintNum();
    }
  }

  function paintNum() {
    const f = $('m10-field');
    if (!f) return;
    f.textContent = num;
    f.classList.toggle('cur', stage === 'num');
  }
  /** @param {number} d */
  function numType(d) {
    if (numStale) {
      num = '';
      numStale = false;
      $('m10-field')?.classList.remove('wrong');
    }
    if (num.length >= 6 || (num === '0' && d === 0)) return;
    num = num === '0' ? String(d) : num + d;
    paintNum();
  }
  function numErase() {
    if (numStale) {
      numStale = false;
      $('m10-field')?.classList.remove('wrong');
    }
    num = num.slice(0, -1);
    paintNum();
  }
  function numCheck() {
    const t = /** @type {M10Task} */ (task);
    const f = $('m10-field');
    if (!num) {
      say('bad', T('m10.empty'));
      KFG.shake(f);
      return;
    }
    if (tries === 1 && numStale) {
      say('bad', T('m10.same'));
      KFG.shake(f);
      return;
    }
    tries++;
    if (E.checkM10(t, Number(num))) {
      if (tries === 1) firstTry(true, 'm10');
      f?.classList.add('ok');
      setStage('wait');
      paintNum();
      taskDone('good', tries === 1 ? KFG.pick(T('right').split('|')) : T('fixed'));
      return;
    }
    if (tries === 1) {
      firstTry(false, 'm10');
      numStale = true;
      f?.classList.add('wrong');
      KFG.shake(f);
      say('bad', T('m10.wrong'));
      return;
    }
    num = String(t.answer);
    f?.classList.remove('wrong');
    f?.classList.add('shown');
    setStage('wait');
    paintNum();
    m10Solution(t);
  }

  /** @param {number} v */
  function pickChoice(v) {
    if (stage !== 'pick') return;
    const t = /** @type {M10Task} */ (task);
    const btn = /** @type {HTMLButtonElement | null} */ ($('choices').querySelector(`[data-value="${v}"]`));
    if (!btn || btn.disabled) return;
    tries++;
    const f = $('m10-field');
    if (E.checkM10(t, v)) {
      if (tries === 1) firstTry(true, 'm10');
      btn.classList.add('ok');
      if (f) {
        f.textContent = String(v);
        f.classList.add('ok');
      }
      setStage('wait');
      taskDone('good', tries === 1 ? KFG.pick(T('right').split('|')) : T('fixed'));
      return;
    }
    btn.classList.add('wrong');
    btn.disabled = true;
    KFG.shake(btn);
    if (tries === 1) {
      firstTry(false, 'm10');
      say('bad', T('m10.wrongPick'));
      return;
    }
    $('choices').querySelector(`[data-value="${t.answer}"]`)?.classList.add('shown');
    if (f) {
      f.textContent = String(t.answer);
      f.classList.add('shown');
    }
    setStage('wait');
    m10Solution(t);
  }

  /** The right answer + the zeros rule. @param {M10Task} t */
  function m10Solution(t) {
    const zeros = T('zeros').split('|');
    const b = t.form === 'factor' ? t.answer : t.b;
    const z = zeros[String(b).length - 2] ?? '';
    const rule = t.form === 'factor' ? T('rule.factor', { p: m10Product(t), a: t.a, z }) : T('rule.product', { b, z });
    const eq = tight(t.form === 'factor' || t.form === 'product' ? m10Line(t, true) : `${t.a} × ${t.b} = ${t.answer}`);
    taskDone('solve', T('m10.solution', { eq, rule }));
  }

  // ---------- Problems ----------
  /** @type {Record<string, ColumnTask['op']>} */
  const OP_KEYS = { '+': '+', '-': '-', '−': '-', '*': '×', x: '×', X: '×', '×': '×' };
  /** @typedef {'x' | 'op' | 'y'} Slot */
  let step = 0;
  /** @type {{ x: string, op: ColumnTask['op'] | '', y: string }} */
  let slots = { x: '', op: '', y: '' };
  /** @type {'x' | 'y'} */
  let slotCur = 'x';
  /** slots marked wrong by the first check; edited slots leave the set */
  /** @type {Set<Slot>} */
  let badSlots = new Set();
  /** results of the finished steps */
  /** @type {number[]} */
  let stepResults = [];

  /** @param {ProblemTask} p */
  const opEx = (p) => {
    const s = p.steps[step];
    return { q: p.text.es.slice(0, 120), a: `${s.a} ${SIGN[s.op]} ${s.b}` };
  };
  /** @param {ProblemStep} s @param {boolean} [withResult] */
  const stepLine = (s, withResult) => `${s.a} ${SIGN[s.op]} ${s.b}${withResult ? ` = ${s.result}` : ''}`;

  /** A number chip: tap = into the builder. @param {number} n */
  const chip = (n) => h('button', { type: 'button', class: 'chip', tabindex: '-1', 'data-n': String(n), text: String(n) });

  /** The Spanish text with the numbers as chips. @param {ProblemTask} p */
  function problemText(p) {
    const nums = new Set(p.nums);
    return p.text.es.split(/(\d+)/).map((part) => (/^\d+$/.test(part) && nums.has(Number(part)) ? chip(Number(part)) : part));
  }

  /** @param {ProblemTask} p */
  function startProblem(p) {
    step = 0;
    stepResults = [];
    probMiss = { op: false, col: false };
    const prompt = $('prompt');
    prompt.hidden = false;
    prompt.dataset.tpl = p.tpl;
    prompt.dataset.steps = String(p.steps.length);
    $('prompt-es').replaceChildren(...problemText(p));
    $('prompt-ua').textContent = UA ? p.text.uk : '';
    placeUa(prompt);
    if (!KFG.reduced()) KFG.restart(prompt, 'enter');
    startBuild();
  }

  function drawSteps() {
    const p = /** @type {ProblemTask} */ (task);
    const list = $('steps');
    // Only two-step problems keep a log: step 1's result is a number to build step 2 with.
    list.hidden = p.steps.length < 2 || stepResults.length === 0;
    list.replaceChildren(
      ...stepResults.map((r, i) =>
        h(
          'li',
          { 'data-step': String(i + 1) },
          h('span', { class: 'step-no', text: T('step', { n: i + 1 }) }),
          h('span', { class: 'step-eq', text: tight(`${stepLine(p.steps[i])} =`) }),
          // The result of an earlier step is a number to build with, like the ones in the text.
          stage === 'build' && i < step ? chip(r) : h('b', { class: 'chip still', text: String(r) }),
        ),
      ),
    );
  }

  function startBuild() {
    slots = { x: '', op: '', y: '' };
    slotCur = 'x';
    badSlots = new Set();
    tries = 0;
    dirty = false;
    $('prompt').dataset.step = String(step + 1);
    $('play').dataset.kind = 'build';
    vis('column', false);
    vis('build', true);
    setStage('build');
    drawSteps();
    paintBuild();
    if (step > 0 && !KFG.reduced()) KFG.restart($('build'), 'enter');
    say('idle', step === 0 ? T('build.idle') : T('build.idle2', { n: stepResults[step - 1] }));
  }

  function paintBuild() {
    for (const s of /** @type {Slot[]} */ (['x', 'op', 'y'])) {
      const b = /** @type {HTMLElement} */ ($('build').querySelector(`.slot[data-slot="${s}"]`));
      const v = slots[s];
      b.textContent = s === 'op' ? (v ? SIGN[/** @type {ColumnTask['op']} */ (v)] : '') : v;
      b.classList.toggle('cur', stage === 'build' && s === slotCur);
      b.classList.toggle('wrong', badSlots.has(s));
      b.classList.toggle('filled', !!v);
      if (s === 'op') b.dataset.op = v;
    }
    for (const b of /** @type {NodeListOf<HTMLButtonElement>} */ ($('ops').querySelectorAll('.op-btn'))) {
      b.setAttribute('aria-pressed', String(b.dataset.op === slots.op));
      b.disabled = stage !== 'build';
    }
  }

  /** @param {Slot} s */
  function touched(s) {
    if (badSlots.delete(s) || tries) dirty = true;
  }
  /** @param {number} d */
  function buildType(d) {
    const s = slotCur;
    if (slots[s].length >= 5 || (slots[s] === '' && d === 0)) return;
    slots[s] += String(d);
    touched(s);
    paintBuild();
  }
  /** @param {number} n */
  function buildChip(n) {
    if (stage !== 'build') return;
    const s = slotCur;
    slots[s] = String(n);
    touched(s);
    if (s === 'x') slotCur = 'y';
    paintBuild();
  }
  /** @param {ColumnTask['op']} op */
  function buildOp(op) {
    if (stage !== 'build') return;
    slots.op = op;
    touched('op');
    if (slots.x) slotCur = 'y';
    paintBuild();
  }
  function buildErase() {
    if (slots[slotCur]) {
      slots[slotCur] = slots[slotCur].slice(0, -1);
      touched(slotCur);
    } else if (slotCur === 'y') {
      slotCur = 'x';
      if (slots.op) {
        slots.op = '';
        touched('op');
      }
    }
    paintBuild();
  }
  /** @param {Slot} s */
  function buildSlot(s) {
    if (stage !== 'build') return;
    if (s === 'op') {
      if (slots.op) {
        slots.op = '';
        touched('op');
      }
    } else slotCur = s;
    paintBuild();
  }

  function buildCheck() {
    const p = /** @type {ProblemTask} */ (task);
    const s = p.steps[step];
    const box = /** @type {HTMLElement} */ ($('build'));
    const slotEl = (/** @type {Slot} */ k) => box.querySelector(`.slot[data-slot="${k}"]`);
    if (!slots.x || !slots.op || !slots.y) {
      say('bad', T('build.empty'));
      KFG.shake(.../** @type {Slot[]} */ (['x', 'op', 'y']).filter((k) => !slots[k]).map(slotEl));
      return;
    }
    if (tries === 1 && !dirty) {
      say('bad', T('build.same'));
      KFG.shake(...[...badSlots].map(slotEl));
      return;
    }
    const pick = { op: /** @type {ColumnTask['op']} */ (slots.op), x: Number(slots.x), y: Number(slots.y) };
    const r = E.checkStep(s, pick);
    tries++;
    const eq = tight(stepLine(s));
    if (r.ok) {
      if (tries === 1) firstTry(true, 'op');
      badSlots.clear();
      setStage('wait');
      paintBuild();
      box.classList.add('ok');
      goColumn('good', T('build.right', { eq: tight(`${pick.x} ${SIGN[pick.op]} ${pick.y}`) }));
      return;
    }
    if (tries === 1) {
      firstTry(false, 'op');
      badSlots = new Set(/** @type {Slot[]} */ ([...(r.opOk ? [] : ['op']), ...(r.numsOk ? [] : ['x', 'y'])]));
      dirty = false;
      const swapped = s.op === '-' && pick.op === '-' && pick.x === s.b && pick.y === s.a;
      const msg = !r.opOk && !r.numsOk ? 'build.both' : !r.opOk ? 'build.op' : swapped ? 'build.order' : 'build.nums';
      paintBuild();
      KFG.shake(...[...badSlots].map(slotEl));
      say('bad', T(msg));
      return;
    }
    // Second miss: the right operation, then on to its column.
    slots = { x: String(s.a), op: s.op, y: String(s.b) };
    badSlots.clear();
    setStage('wait');
    paintBuild();
    box.classList.add('shown');
    goColumn('solve', T('build.shown', { eq }));
  }

  /** The operation is set: compute it in the notebook. @param {'good' | 'solve'} tone @param {string} text */
  function goColumn(tone, text) {
    const p = /** @type {ProblemTask} */ (task);
    const t = E.stepColumn(p.steps[step]);
    // A beat to see the built operation, then the notebook takes its place.
    window.setTimeout(
      () => {
        if (task !== p || screen !== 'play') return;
        $('build').classList.remove('ok', 'shown');
        vis('build', false);
        startColumn(t);
      },
      KFG.reduced() ? 0 : 450,
    );
    say(tone, text);
  }

  /** A problem's column is resolved. @param {'good' | 'solve'} tone @param {string} text */
  function stepDone(tone, text) {
    const p = /** @type {ProblemTask} */ (task);
    stepResults.push(p.steps[step].result);
    drawSteps();
    if (step < p.steps.length - 1) {
      setStage('wait');
      say(
        tone,
        text,
        h('button', {
          type: 'button',
          id: 'next',
          class: 'btn btn-dark',
          text: T('step2'),
          onclick: () => {
            step++;
            startBuild();
          },
        }),
      );
      return;
    }
    // The problem is over: the answer sentence, the log of the clean parts, the dot.
    if (results[index] !== false) {
      results[index] = true;
      score++;
    }
    if (!probMiss.op) KF.mistake(slug, E.key(p, 'op'), 'r');
    if (!probMiss.col) KF.mistake(slug, E.key(p, 'col'), 'r');
    const n = String(p.answer);
    taskDone(
      tone,
      h(
        'div',
        { class: 'fb-body' },
        h('p', { text }),
        h(
          'div',
          { class: 'answer', id: 'answer' },
          h('span', { class: 'answer-tag', text: T('answer') }),
          h('p', { class: 'answer-es', lang: 'es', text: p.say.es.replace('{n}', n) }),
          uaLine(p.say.uk.replace('{n}', n), 'answer-ua'),
        ),
      ),
    );
  }

  // Builder wiring: chips (in the text and the steps), slots, op buttons.
  for (const id of ['prompt-es', 'steps', 'build', 'ops', 'choices'])
    $(id).addEventListener('mousedown', (e) => hit(e, 'button') && keepFocus(e));
  $('prompt-es').addEventListener('click', (e) => {
    const c = hit(e, '.chip');
    if (c) buildChip(Number(c.dataset.n));
  });
  $('steps').addEventListener('click', (e) => {
    const c = hit(e, 'button.chip');
    if (c) buildChip(Number(c.dataset.n));
  });
  $('build').addEventListener('click', (e) => {
    const s = hit(e, '.slot');
    if (s) buildSlot(/** @type {Slot} */ (s.dataset.slot));
    const o = hit(e, '.op-btn');
    if (o) buildOp(/** @type {ColumnTask['op']} */ (o.dataset.op));
  });

  // ---------- Round ----------
  function next() {
    task = tasks[index];
    const kind = kindOf(task);
    $('play').dataset.task = kind;
    $('round-label').textContent = T(playing === 'prob' ? 'round.prob' : playing === 'exam' ? 'round.exam' : 'round', {
      n: index + 1,
      total: tasks.length,
    });
    vis('prompt', false);
    vis('m10', false);
    vis('build', false);
    vis('steps', false);
    vis('column', kind === 'col');
    placeUa(null);
    drawDots();
    if (kind === 'm10') startM10(/** @type {M10Task} */ (task));
    else if (kind === 'prob') startProblem(/** @type {ProblemTask} */ (task));
    else {
      startColumn(/** @type {ColumnTask} */ (task));
      say('idle', T('hint'));
    }
  }

  /** Problem stories (`variant` ids) of the last prob / exam round: the next one avoids them (also after a reload). */
  const RECENT_KEY = 'kf-column-math-recent';
  /** @type {string[]} */
  let recentStories = [];
  try {
    const saved = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    if (Array.isArray(saved)) recentStories = saved.filter((v) => typeof v === 'string').slice(0, 12);
  } catch {}

  function start() {
    playing = mode;
    tasks = playing === 'col' ? E.round() : E.roundFor(playing, Math.random, recentStories);
    const stories = tasks.flatMap((t) => (t.kind === 'prob' ? [t.variant] : []));
    if (stories.length) {
      recentStories = stories;
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(stories));
      } catch {}
    }
    results = [];
    index = 0;
    score = 0;
    KF.roundStart(slug);
    delete $('play').dataset.kind;
    $('play').dataset.mode = playing;
    show('play');
    next();
  }

  /** Finish tally rows: [data-kind, badge, label, tasks of that group]. @returns {[string, string, string, number[]][]} */
  function tallyGroups() {
    const idx = tasks.map((_, i) => i);
    /** @param {(t: AnyTask) => boolean} f */
    const where = (f) => idx.filter((i) => f(tasks[i]));
    if (playing === 'col')
      return /** @type {ColumnTask['op'][]} */ (['×', '+', '-']).map((op) => [
        KIND[op],
        SIGN[op],
        T(`op.${KIND[op]}`),
        where((t) => /** @type {ColumnTask} */ (t).op === op),
      ]);
    if (playing === 'm10')
      return [
        ['product', '×', T('tally.product'), where((t) => /** @type {M10Task} */ (t).form === 'product')],
        ['factor', '?', T('tally.factor'), where((t) => /** @type {M10Task} */ (t).form === 'factor')],
        ['words', 'Aa', T('tally.words'), where((t) => /** @type {M10Task} */ (t).form === 'words')],
        ['units', '100', T('tally.units'), where((t) => /** @type {M10Task} */ (t).form === 'units')],
      ];
    /** @param {AnyTask} t */
    const probGroup = (t) => `prob-${/** @type {ProblemTask} */ (t).cat}`;
    if (playing === 'prob')
      return [
        ['prob-add', '±', T('tally.prob-add'), where((t) => probGroup(t) === 'prob-add')],
        ['prob-mul', '×', T('tally.prob-mul'), where((t) => probGroup(t) === 'prob-mul')],
        ['prob-two', '2', T('tally.prob-two'), where((t) => probGroup(t) === 'prob-two')],
      ];
    return [
      ['col', '🧮', T('tally.col'), where((t) => kindOf(t) === 'col')],
      ['m10', '🧠', T('tally.m10'), where((t) => kindOf(t) === 'm10')],
      ['prob', '📖', T('tally.prob'), where((t) => kindOf(t) === 'prob')],
    ];
  }

  function finish() {
    show('finish');
    const total = tasks.length;
    const res = KF.finishGame(slug, { score, max: total });
    $('final-score').textContent = `${score} / ${total}`;
    $('final-ops').dataset.mode = playing;
    $('final-ops').replaceChildren(
      ...tallyGroups()
        .filter(([, , , list]) => list.length)
        .map(([kind, badge, label, list]) => {
          const got = list.filter((i) => results[i]).length;
          const count = `${got} / ${list.length}`;
          return h(
            'li',
            { 'data-kind': kind, 'aria-label': `${label}: ${count}` },
            h('span', { class: 'sign', 'aria-hidden': 'true', text: badge }),
            // The column mode keeps its compact «×6 / 6» chips; the other modes name each group.
            playing === 'col' ? null : h('span', { class: 'tally-label', 'aria-hidden': 'true', text: label }),
            count,
          );
        }),
    );
    const fin = score === total ? 'fin.perfect' : score > 0 ? 'fin.good' : playing === 'col' ? 'fin.zero' : 'fin.zero.any';
    $('final-message').textContent = `${T(fin)} ${T('earned', { n: res.credited })}`;
    KFUI.roundResult($('finish'), res);
    if (score > 0) KFUI.confetti();
  }

  /** Esc in a round: back to the intro (the shared warning first when the purse holds coins). */
  async function leaveRound() {
    const id = KF.round()?.id;
    if (!(await KFUI.confirmLeave())) return;
    const now = KF.round()?.id;
    if (screen !== 'play' || (now != null && now !== id)) return;
    KF.roundAbandon();
    setStage('wait');
    show('intro');
    /** @type {HTMLElement | null} */ ($('modes').querySelector(`[data-mode="${mode}"]`))?.focus();
  }

  $('start').addEventListener('click', start);
  $('again').addEventListener('click', start);

  // Keyboard. Intro: 1–4 / arrows pick a mode, Enter starts. Play: digits, Backspace, Enter = check / next;
  // the column: ←→ move along a row, ↑↓ switch to «в уме» and back; the builder: + - * x = the sign, ←→ = the number slot;
  // 10 / 100 / 1000: keys 1–3; U = the 🇺🇦 translation (uk site).
  KFG.keys({
    onKey: (e) => {
      if (screen === 'intro') {
        const i = MODES.indexOf(mode);
        if (/^[1-4]$/.test(e.key)) pickMode(MODES[Number(e.key) - 1], true);
        else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') pickMode(MODES[(i + 1) % 4], true);
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') pickMode(MODES[(i + 3) % 4], true);
        else if (e.key === 'Enter' && !(e.target instanceof Element && e.target.closest('a'))) start();
        else return false;
        return true;
      }
      if (screen === 'play' && e.key.toLowerCase() === 'u' && uaShown()) {
        uaBtn.click();
        return true;
      }
      return false;
    },
    ctrl: () => ({
      onKey: (e) => {
        if (screen !== 'play') {
          if (e.key !== 'Enter') return false;
          $('again').click();
          return true;
        }
        if (stage === 'wait') {
          if (e.key !== 'Enter') return false;
          $('next')?.click();
          return true;
        }
        if (stage === 'pick') {
          const m = /** @type {M10Task} */ (task);
          const v = (m.choices ?? [10, 100, 1000])[Number(e.key) - 1];
          if (!/^[1-9]$/.test(e.key) || v == null) return false;
          pickChoice(v);
          return true;
        }
        if (/^[0-9]$/.test(e.key)) digit(Number(e.key));
        else if (e.key === 'Backspace') erase();
        else if (e.key === 'Enter') check();
        else if (stage === 'build') {
          const op = OP_KEYS[e.key];
          if (op) buildOp(op);
          else if (e.key === 'Delete') {
            slots[slotCur] = '';
            touched(slotCur);
            paintBuild();
          } else if (e.key === 'ArrowLeft') buildSlot('x');
          else if (e.key === 'ArrowRight') buildSlot('y');
          else return false;
        } else if (stage === 'num') {
          if (e.key !== 'Delete') return false;
          num = '';
          numStale = false;
          paintNum();
        } else if (e.key === 'Delete') {
          if (cur.row === 'memo') memo[cur.i] = null;
          else {
            ans[cur.i] = null;
            if (wrong.delete(cur.i) || tries) dirty = true;
          }
          paint();
        } else if (e.key === 'ArrowLeft') moveTo(cur.row, cur.i + 1);
        else if (e.key === 'ArrowRight') moveTo(cur.row, cur.i - 1);
        else if (e.key === 'ArrowUp') moveTo('memo', cur.i);
        else if (e.key === 'ArrowDown') moveTo('ans', cur.row === 'memo' ? back : cur.i);
        else return false;
        return true;
      },
    }),
    onEscape: () => {
      if (screen === 'play') leaveRound();
      else location.href = '../../';
      return true;
    },
  });
})();
