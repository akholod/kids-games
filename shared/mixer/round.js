// Mixer: plays a round of prepared tasks (contract .pi/plan-mixer.md). Neutral: no story, no strikes, no coins of its own.
//   playRound(root, { items, slug, onFinish, onQuit }) → { destroy() }
// The caller owns the round: KF.roundStart(slug) before, KF.finishGame(slug, …) in onFinish({ score, max }). Answers go through record().
// Everything lives in one box inside root; it is gone (with its listeners) before onFinish / onQuit is called.
// Needs kf.css, exam.css, mixer.css; kf.js, kf-ui.js, kf-game.js, exam/exam.js, exam/types.js.
// @ts-check

import { record, render } from './mixer.js';

/** @type {{ uk: KFDict, es: KFDict }} */
const DICT = {
  uk: {
    math: 'Математика',
    english: 'Англійська',
    lengua: 'Іспанська мова',
    naturales: 'Природа',
    sociales: 'Географія',
    cultura: 'Культура Астурії',
    religion: 'Релігія',
    quit: 'Вийти',
    count: 'Завдання {i} з {n}',
    soft: 'Добре!',
    almost: 'Майже!',
    answer: 'Правильна відповідь:',
    look: 'Подивись, як правильно.',
    fix: 'Правильно так:',
    next: 'Далі →',
    result: 'Результат →',
  },
  es: {
    math: 'Matemáticas',
    english: 'Inglés',
    lengua: 'Lengua',
    naturales: 'Naturales',
    sociales: 'Sociales',
    cultura: 'Cultura asturiana',
    religion: 'Religión',
    quit: 'Salir',
    count: 'Pregunta {i} de {n}',
    soft: '¡Bien hecho!',
    almost: '¡Casi!',
    answer: 'La respuesta es:',
    look: 'Mira cómo queda bien.',
    fix: 'Así es correcto:',
    next: 'Siguiente →',
    result: 'Ver resultado →',
  },
};
const PRAISE = {
  uk: ['Правильно!', 'Чудово!', 'Так!', 'Супер!'],
  es: ['¡Correcto!', '¡Muy bien!', '¡Eso es!', '¡Genial!'],
};
/** What shows the right answer in a task (exam renderers and math-view.js): it must stay on the screen beside the feedback. */
const ANSWER_MARKS =
  '.right,.good,.fixed,.filled,.matched,.is-good,.is-missed,.is-right,.is-fixed,.fill-word,.bin-items span,.ord-card.bad,.mix-num,.mix-cell';

/** Subject name in the site language. @param {MixSubject} subject */
export const subjectName = (subject) => KF.i18n(DICT)(subject);

/**
 * @param {HTMLElement} root
 * @param {{ items: MixItem[], slug: string, onFinish: (result: { score: number, max: number }) => void, onQuit: () => void }} options
 * @returns {{ destroy(): void }}
 */
export const playRound = (root, { items, slug, onFinish, onQuit }) => {
  const { h } = KFG;
  const T = KF.i18n(DICT);
  const tasks = [...items];
  /** @type {boolean[]} */
  const results = [];
  let index = 0;
  let isOver = false;
  let isAsking = false;
  /** @type {MixView | null} */
  let view = null;
  /** @type {HTMLButtonElement | null} the «next» button: the task is answered */
  let next = null;

  const quitBtn = h(
    'button',
    { type: 'button', class: 'play-quit', 'aria-label': T('quit'), title: T('quit'), onclick: () => quit() },
    '✕',
  );
  const subject = h('span', { class: 'mix-subject' });
  const topic = h('span', { class: 'mix-topic' });
  const count = h('span', { class: 'mix-count' });
  const dots = h('div', { class: 'dots', 'aria-hidden': 'true' });
  const stage = h('div', { class: 'mix-stage', tabindex: '-1' });
  const feedback = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
  const el = h(
    'section',
    { class: 'panel kf-panel mix-round' },
    h('div', { class: 'play-head' }, quitBtn, h('div', { class: 'mix-label' }, subject, topic), count, dots),
    stage,
    feedback,
  );
  root.append(el);

  const drawDots = () => KFG.dots(dots, results, index, { total: tasks.length });

  const showTask = () => {
    next = null;
    feedback.replaceChildren();
    el.classList.remove('is-answered');
    // A task that cannot be drawn is skipped: the round just gets shorter.
    while (index < tasks.length) {
      const item = tasks[index];
      subject.textContent = T(item.subject);
      topic.textContent = `${item.topicIcon} ${item.topicTitle}`.trim();
      count.textContent = `${index + 1}/${tasks.length}`;
      count.setAttribute('aria-label', T('count', { i: index + 1, n: tasks.length }));
      drawDots();
      view = render(stage, item, (correct, info) => answered(item, correct, info ?? {}));
      if (view) break;
      tasks.splice(index, 1);
    }
    if (!view) return finish();
    stage.focus({ preventScroll: true });
    if (el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  /** @param {MixItem} item @param {boolean} correct @param {ExamResolveInfo} info */
  const answered = (item, correct, info) => {
    if (isOver || next) return;
    results[index] = correct;
    record(item, correct, info, { slug });
    drawDots();
    const lang = view?.lang ?? 'es';
    const task = item.exam?.task;
    const fix = task?.type === 'tf' && !task.truth && task.fix;
    // Notes of the school units are in the unit's language, notes of math tasks in the site language.
    const noteLang = item.exam ? lang : KF.lang;
    const title = correct
      ? [info.soft ? T('soft') : KFG.pick(PRAISE[KF.lang === 'es' ? 'es' : 'uk'])]
      : info.answer
        ? [`${T('almost')} ${T('answer')} `, h('span', { class: 'mix-answer', lang, text: info.answer })]
        : [info.note ? T('almost') : `${T('almost')} ${T('look')}`];
    // Some notes of math-exam open with «Almost!» themselves: the title has said it.
    const note = info.note?.replace(/^(Майже|¡Casi)!\s*/, '');
    const box = h(
      'div',
      { class: `fb ${correct ? 'ok' : 'miss'}` },
      h('p', { class: 'fb-title' }, title),
      note && h('p', { lang: noteLang, text: note }),
      fix && h('p', { class: 'fb-fix' }, `${T('fix')} `, h('span', { lang, text: fix })),
      task?.fact && h('p', { class: 'fb-fact', lang, text: `💡 ${task.fact}` }),
    );
    const isLast = index === tasks.length - 1;
    next = h('button', { type: 'button', class: 'btn btn-dark mix-next', onclick: () => goNext() }, T(isLast ? 'result' : 'next'));
    el.classList.add('is-answered');
    KFG.feedback(feedback, box, h('div', { class: 'fb-actions' }, next), { scroll: false });
    requestAnimationFrame(settle);
  };

  // The feedback is a sheet over the bottom of the screen. When it covers the end of the task, the page moves up just enough to
  // uncover it, but never so far that the right answer leaves the top of the screen.
  const settle = () => {
    if (isOver || !next) return;
    const covered = document.documentElement.scrollHeight - innerHeight - scrollY;
    const tops = [...stage.querySelectorAll(ANSWER_MARKS)].map((x) => x.getBoundingClientRect()).filter((r) => r.height > 0);
    const spare = tops.length ? Math.min(...tops.map((r) => r.top)) - 12 : covered;
    const by = Math.min(covered, spare);
    if (by > 0) scrollBy({ top: by, behavior: KFG.reduced() ? 'instant' : 'smooth' });
  };

  const goNext = () => {
    if (isOver || !next) return;
    view?.destroy();
    view = null;
    index++;
    if (index < tasks.length) showTask();
    else finish();
  };

  const finish = () => {
    if (isOver) return;
    destroy();
    onFinish({ score: results.filter(Boolean).length, max: results.length });
  };

  const quit = async () => {
    if (isOver || isAsking) return;
    isAsking = true;
    const isLeaving = await KFUI.confirmLeave();
    isAsking = false;
    if (isOver) return;
    if (!isLeaving) {
      // not back to ✕: there the next Enter would ask again instead of checking the answer
      (next ?? stage).focus({ preventScroll: true });
      return;
    }
    destroy();
    onQuit();
  };

  const offKeys = KFG.keys({
    onEscape: () => {
      quit();
      return true; // the same Esc must not close the question it opens
    },
    onKey: (e) => {
      if (e.key !== 'Enter' || !next) return false;
      const button = e.target instanceof Element ? e.target.closest('button,a') : null;
      if (button && button !== next) return false;
      // Enter that is still held from the answer must not skip the feedback.
      if (!e.repeat) goNext();
      return true;
    },
  });

  const destroy = () => {
    isOver = true;
    view?.destroy();
    view = null;
    offKeys();
    el.remove();
  };

  showTask();
  return { destroy };
};
