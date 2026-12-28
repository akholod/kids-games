// Check page of the mixer (?parent only): what is picked and why, a round, and what it wrote. Not a game: no entry in KF.GAMES.
// @ts-check

import { prepare, subjects } from '../../shared/mixer/mixer.js';
import { playRound, subjectName } from '../../shared/mixer/round.js';
import { fillExample } from './example.js';

const SLUG = 'mixer';
const SHORT = 40; // a longer right answer (all the pairs, all the boxes) is left out of the lists
const T = KF.i18n({
  uk: {
    page: 'Мікс завдань',
    coins: 'Монети',
    back: '← До каталогу',
    intro: 'Які завдання потрапляють у раунд і чому. Справжній прогрес не змінюється.',
    empty: 'У тестовому режимі ще немає відповідей. Додай приклад історії: шість предметів, помилки й повторення.',
    fill: 'Додати приклад історії',
    refill: 'Повернути приклад історії',
    subjects: 'Предмет',
    mixed: 'Усі предмети',
    tasks: 'Завдання раунду: {n}',
    loading: 'Готую завдання…',
    none: 'Для цього предмета завдань немає.',
    failed: 'Не вдалося підготувати завдання. Онови сторінку.',
    start: 'Почати раунд',
    mistake: 'помилка',
    due: 'пора повторити',
    topic: 'давно не грали / слабка тема',
    done: 'Раунд завершено',
    score: 'Правильно: {score} з {max}',
    noCoins: 'Монет: 0',
    again: 'Новий раунд',
    written: 'Що записано і в яку гру',
    r: 'правильно',
    s: 'правильно, не одразу',
    w: 'помилка',
    nothing: 'не записано',
  },
  es: {
    page: 'Mezcla de ejercicios',
    coins: 'Monedas',
    back: '← Al catálogo',
    intro: 'Qué ejercicios entran en la ronda y por qué. El progreso real no cambia.',
    empty: 'En el modo de prueba aún no hay respuestas. Añade un historial de ejemplo: seis asignaturas, fallos y repasos.',
    fill: 'Añadir historial de ejemplo',
    refill: 'Restaurar el ejemplo',
    subjects: 'Asignatura',
    mixed: 'Todas las asignaturas',
    tasks: 'Ejercicios de la ronda: {n}',
    loading: 'Preparando los ejercicios…',
    none: 'No hay ejercicios de esta asignatura.',
    failed: 'No se han podido preparar los ejercicios. Recarga la página.',
    start: 'Empezar la ronda',
    mistake: 'fallo',
    due: 'toca repasar',
    topic: 'tiempo sin jugar / tema flojo',
    done: 'Ronda terminada',
    score: 'Aciertos: {score} de {max}',
    noCoins: 'Monedas: 0',
    again: 'Nueva ronda',
    written: 'Qué se ha guardado y en qué juego',
    r: 'correcto',
    s: 'correcto, no a la primera',
    w: 'fallo',
    nothing: 'sin guardar',
  },
});

const { h } = KFG;
const root = KFG.$('mixer');
/** @type {MixSubject | null} */
let subject = null;
/** @type {MixItem[]} */
let items = [];
let request = 0;

const gameTitle = (/** @type {string} */ slug) => KF.siteGames().find((g) => g.slug === slug)?.title ?? slug;
const show = (/** @type {HTMLElement} */ screen) => {
  root.replaceChildren(screen);
  scrollTo({ top: 0, behavior: 'instant' });
};

/** One line of a list of tasks. @param {MixItem} item @param {number} no @param {string} from @param {string} kind @param {string} label */
const taskRow = (item, no, from, kind, label) => {
  const { q, a } = item.math ? { q: item.math.q, a: item.math.answerText } : KFExam.describe(item.exam.task);
  return h(
    'li',
    { class: 'mx-task', 'data-key': item.key, 'data-slug': item.slug },
    h('span', { class: 'mx-no', text: String(no) }),
    h(
      'div',
      {},
      h('span', { class: 'mx-q', lang: item.exam?.unit.contentLang ?? 'es', text: a && a.length <= SHORT ? `${q} → ${a}` : q }),
      h('span', { class: 'mx-from', text: from }),
    ),
    h('span', { class: 'mx-tag', 'data-kind': kind, text: label }),
  );
};

// ---------- Start ----------
const showStart = () => {
  document.body.classList.remove('is-playing');
  const known = subjects();
  if (subject && !known.includes(subject)) subject = null;

  const fill = async () => {
    fillBtn.disabled = true;
    await fillExample();
    showStart();
  };
  const fillBtn = h('button', { type: 'button', id: 'mx-fill', class: `btn ${known.length ? 'btn-light' : 'btn-dark'}`, onclick: fill });
  fillBtn.textContent = T(known.length ? 'refill' : 'fill');
  if (!known.length) {
    show(
      h(
        'section',
        { class: 'panel mx-start is-empty' },
        h(
          'div',
          { class: 'mx-side' },
          h('h1', { text: T('page') }),
          h('p', { text: T('empty') }),
          h('div', { class: 'mx-actions' }, fillBtn),
        ),
      ),
    );
    fillBtn.focus();
    return;
  }

  const startBtn = h(
    'button',
    { type: 'button', id: 'mx-start', class: 'btn btn-dark', disabled: true, onclick: () => play() },
    T('start'),
  );
  const heading = h('h2', { role: 'status', text: T('loading') });
  const list = h('ol', { class: 'mx-tasks', id: 'mx-tasks' });

  const pick = async () => {
    const mine = ++request;
    startBtn.disabled = true;
    screen.classList.add('is-loading');
    heading.textContent = T('loading');
    let message = T('none');
    try {
      const got = await prepare({ subject });
      if (mine !== request) return; // another subject was chosen meanwhile
      items = got;
    } catch (e) {
      if (mine !== request) return;
      console.error(e);
      items = [];
      message = T('failed');
    }
    screen.classList.remove('is-loading');
    heading.textContent = items.length ? T('tasks', { n: items.length }) : message;
    list.replaceChildren(
      ...items.map((item, i) =>
        taskRow(item, i + 1, `${subjectName(item.subject)} · ${item.topicIcon} ${item.topicTitle}`, item.why, T(item.why)),
      ),
    );
    startBtn.disabled = !items.length;
    if (document.activeElement === document.body) startBtn.focus({ preventScroll: true });
  };

  const option = (/** @type {MixSubject | null} */ value) =>
    h(
      'label',
      { class: 'mx-subject' },
      h('input', {
        type: 'radio',
        name: 'subject',
        value: value ?? 'all',
        checked: subject === value,
        onchange: () => {
          subject = value;
          pick();
        },
      }),
      value ? subjectName(value) : T('mixed'),
    );
  const screen = h(
    'section',
    { class: 'panel mx-start' },
    h(
      'div',
      { class: 'mx-side' },
      h('h1', { text: T('page') }),
      h('p', { text: T('intro') }),
      h('fieldset', { class: 'mx-subjects' }, h('legend', { text: T('subjects') }), option(null), known.map(option)),
      h('div', { class: 'mx-actions' }, startBtn, fillBtn),
    ),
    h('div', {}, heading, list),
  );
  show(screen);
  pick();
};

// ---------- Round ----------
/** All answers of a task in the log of its game. @param {MixItem} item */
const logged = (item) => {
  const sum = { r: 0, s: 0, w: 0 };
  for (const day of Object.values(KF.mistakes(item.slug).days))
    for (const k of /** @type {const} */ (['r', 's', 'w'])) sum[k] += day[item.key]?.[k] ?? 0;
  return sum;
};

const play = () => {
  const round = items;
  const before = round.map(logged);
  document.body.classList.add('is-playing');
  root.replaceChildren();
  KF.roundStart(SLUG);
  playRound(root, {
    items: round,
    slug: SLUG,
    onFinish: (result) => showResult(round, before, result),
    onQuit: () => {
      KF.roundAbandon();
      showStart();
    },
  });
};

// ---------- Result ----------
/** @param {MixItem[]} round @param {{ r: number, s: number, w: number }[]} before @param {{ score: number, max: number }} result */
const showResult = (round, before, { score, max }) => {
  const receipt = KF.finishGame(SLUG, { score, max, bonus: 0 });
  document.body.classList.remove('is-playing');
  // Read back from the log, not from the answers: this is what was really written.
  const rows = round.map((item, i) => {
    const now = logged(item);
    const kind = /** @type {const} */ (['w', 's', 'r']).find((k) => now[k] > before[i][k]);
    return { slug: item.slug, el: taskRow(item, i + 1, `${item.topicIcon} ${item.topicTitle}`, kind ?? 'none', T(kind ?? 'nothing')) };
  });
  const coins = h('div', { id: 'mx-coins' });
  const again = h('button', { type: 'button', id: 'mx-again', class: 'btn btn-dark', onclick: showStart }, T('again'));
  const screen = h(
    'section',
    { class: 'panel mx-result' },
    h(
      'div',
      { class: 'mx-side' },
      h('h1', { text: T('done') }),
      h('div', { class: 'mx-score' }, h('b', { id: 'mx-score', text: T('score', { score, max }) }), coins),
      h('div', { class: 'mx-actions' }, again),
    ),
    h(
      'div',
      {},
      h('h2', { text: T('written') }),
      [...new Set(rows.map((r) => r.slug))].map((slug) =>
        h(
          'section',
          { class: 'mx-game', 'data-slug': slug },
          h('h3', { text: gameTitle(slug) }),
          h(
            'ol',
            { class: 'mx-tasks' },
            rows.filter((r) => r.slug === slug).map((r) => r.el),
          ),
        ),
      ),
    ),
  );
  show(screen);
  if (receipt.credited > 0) KFUI.roundResult(screen, receipt, { into: coins });
  else coins.append(h('p', { class: 'mx-note', text: T('noCoins') }));
  again.focus({ preventScroll: true });
};

if (KF.TEST_MODE) {
  document.title = `${T('page')} — Keeper Fun Games`;
  T.apply();
  showStart();
} else location.replace('../../');
