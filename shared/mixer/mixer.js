// Mixer: a round of tasks from the learning games a child has started (plan .pi/plan-mixer.md). ES module, types: types/mixer.d.ts.
//   subjects()                                  → started subjects, nothing is loaded
//   await prepare({ subject, size, rnd }?)      → MixItem[] ([] = nothing started)
//   render(root, item, resolve)                 → MixView | null; resolve(correct, info) once, destroy() before the next
//   record(item, correct, info, { slug, coin }) → coins to `slug`, the log to the item's game
// The page needs kf.js, mistakes.js, sfx.js, kf-ui.js, kf-game.js, exam/exam.js, exam/types.js, exam/exam.css and mixer.css.
// The caller owns the round: KF.roundStart(slug) … KF.finishGame(slug, { score, max, bonus: 0 }).

import { columnTask, mathExamTask } from './math.js';
import { renderMath } from './math-view.js';
import { planRound } from './plan.js';
import { collect, hasScene, loadArt, startedSubjects, utcDay } from './sources.js';

export const subjects = () => startedSubjects();

/** @returns {MixItem | null} null = the task cannot be shown after all */
const build = (/** @type {import('./sources.js').MixGame} */ game, /** @type {MixPick} */ pick, /** @type {() => number} */ rnd) => {
  const topic = game.topics.get(pick.topic);
  const item = { ...pick, topicTitle: topic.title, topicIcon: topic.icon };
  if (game.unit) {
    const task = game.tasks.get(pick.key);
    return hasScene(task, game.art) ? { ...item, exam: { unit: game.unit, art: game.art, task } } : null;
  }
  const math =
    pick.slug === 'math-exam' ? mathExamTask(MathExam, pick.key, rnd, KF.lang) : columnTask(ColumnEngine, pick.key, rnd, KF.lang);
  return math ? { ...item, math } : null;
};

/** @param {{ subject?: MixSubject | null, size?: number, rnd?: () => number }} [options] @returns {Promise<MixItem[]>} */
export const prepare = async ({ subject = null, size = 8, rnd = Math.random } = {}) => {
  const today = utcDay();
  let games = await collect(today, subject);
  // Drawings are loaded for the picked games only, so a task can turn out unshowable: it is dropped and the round planned again.
  for (;;) {
    const picks = planRound({ sources: games.map((g) => g.source), today, rnd, size, subject });
    const gameOf = (/** @type {MixPick} */ pick) => games.find((g) => g.source.slug === pick.slug);
    await Promise.all([...new Set(picks.map(gameOf))].filter((g) => g.unit).map(loadArt));
    if (picks.some((p) => gameOf(p).art === null)) {
      games = games.filter((g) => g.art !== null);
      continue;
    }
    // built only now: rnd is used in the order of the picks, not of the downloads
    const items = picks.map((p) => build(gameOf(p), p, rnd));
    const bad = picks.filter((_, i) => !items[i]);
    if (!bad.length) return items;
    for (const pick of bad) {
      const { source } = gameOf(pick);
      source.reviews = source.reviews.filter((r) => r.key !== pick.key);
      for (const topic of source.topics) topic.tasks = topic.tasks.filter((t) => t.key !== pick.key);
    }
  }
};

/**
 * @param {HTMLElement} root @param {MixItem} item
 * @param {(correct: boolean, info: ExamResolveInfo) => void} resolve
 * @returns {MixView | null}
 */
export const render = (root, item, resolve) =>
  item.math ? renderMath(root, item.math, { lang: KF.lang, resolve }) : KFExam.renderOne(root, { ...item.exam, resolve });

/**
 * One answer: the coin goes to the caller's game, the answer to the mistake log of the task's own game.
 * @param {MixItem} item @param {boolean} correct @param {ExamResolveInfo | undefined} info
 * @param {{ slug: string, coin?: number }} options
 */
export const record = (item, correct, info, { slug, coin = 1 }) => {
  // read before writing: only the first right answer of a task in a day pays
  const before = KF.mistakes(item.slug).days[utcDay()]?.[item.key];
  KF.answer(slug, correct, { coin: correct && !(before?.r || before?.s) ? coin : 0 });
  const outcome = correct ? (info?.soft ? 's' : 'r') : 'w';
  KF.mistake(item.slug, item.key, outcome, item.math ? { ...item.math.example } : undefined);
};
