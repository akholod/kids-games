// Example history for the check page of the mixer: a child who has played eight learning games (six subjects) over the last weeks.
// Writes into KF.get(), so it runs in the test sandbox (?parent) only; the task keys are the real ones of the units (KFExam.taskId).
// @ts-check

import { collect, utcDay } from '../../shared/mixer/sources.js';

/** Days ago → outcome: an unfixed mistake; a fixed one that is due by today; clean. «Before» = this game was left longer ago. @type {Record<string, [number, 'r' | 'w'][]>} */
const STORIES = {
  unfixed: [
    [6, 'w'],
    [2, 'w'],
  ],
  due: [
    [5, 'w'],
    [4, 'r'],
  ],
  unfixedBefore: [
    [9, 'w'],
    [5, 'w'],
  ],
  dueBefore: [
    [9, 'w'],
    [7, 'r'],
  ],
  recent: [[3, 'r']],
  old: [[19, 'r']],
};

/** Per unit: station (its number among those with tasks for the mixer) → stories of its first tasks. @type {Record<string, Record<number, string[]>>} */
const UNITS = {
  'english-animals': { 0: ['unfixed', 'recent'], 1: ['due', 'recent'], 2: ['old'] },
  'lengua-mundo': { 0: ['unfixed', 'recent'], 1: ['recent', 'recent'] },
  'lengua-poemas': { 0: ['old', 'old'] },
  'naturales-entorno': { 0: ['due', 'recent'], 1: ['old'] },
  'sociales-planeta': { 0: ['unfixed'], 1: ['old', 'old'] },
  religion: { 0: ['old', 'old'], 1: ['old'] },
};
/** The same for the two math games, by skill key. @type {Record<string, Record<string, string>>} */
const SKILLS = {
  'math-exam': {
    'columna.2.v1': 'unfixedBefore',
    'problemas.1.v1': 'dueBefore',
    'valor.2.v1': 'old',
    'redondeo.1.v1': 'old',
  },
  'column-math': { 'mul-7': 'unfixedBefore', 'sub-zero': 'dueBefore', add: 'old', 'm10-product': 'old' },
};
const LEVELS = { valor: 3, columna: 3, redondeo: 2, problemas: 2 };

/** Replaces the history of these games in the sandbox; other games and the coins stay. */
export const fillExample = async () => {
  if (!KF.TEST_MODE) return;
  const state = KF.get();
  const today = utcDay();
  const dayBefore = (/** @type {number} */ n) => new Date(Date.parse(today) - n * 864e5).toISOString().slice(0, 10);

  /** @param {string} slug @param {[string, string][]} stories key → story */
  const write = (slug, stories) => {
    /** @type {KFState['mistakes'][string]['days']} */
    const days = {};
    for (const [key, story] of stories) {
      for (const [ago, outcome] of STORIES[story]) {
        days[dayBefore(ago)] ??= {};
        days[dayBefore(ago)][key] = { r: 0, s: 0, w: 0, [outcome]: 1, [outcome === 'r' ? 'lr' : 'lw']: 61200 };
      }
    }
    state.mistakes[slug] = { days, ex: {} };
  };

  for (const [slug, skills] of Object.entries(SKILLS)) write(slug, Object.entries(skills));
  // A unit's task keys come from its content, and the mixer loads the content of started games: one saved answer starts them.
  for (const slug of Object.keys(UNITS)) {
    delete state.mistakes[slug];
    state.gameData[slug] = { ...state.gameData[slug], topics: { start: { right: 1, total: 1 } } };
  }
  for (const { source, tasks } of await collect(today, null)) {
    const plan = UNITS[source.slug];
    if (!plan) continue;
    /** @type {Map<string, string[]>} */
    const stations = new Map();
    for (const key of tasks.keys()) {
      const id = key.split('/')[0];
      stations.set(id, [...(stations.get(id) ?? []), key]);
    }
    const lists = [...stations.values()];
    write(
      source.slug,
      Object.entries(plan).flatMap(([at, stories]) => stories.map((story, i) => /** @type {[string, string]} */ ([lists[at][i], story]))),
    );
    state.gameData[source.slug] = { ...state.gameData[source.slug], topics: {} };
  }
  // the public call that saves all of the above
  KF.gameData('math-exam', { ...KF.gameData('math-exam'), v: 3, levels: LEVELS });
};
