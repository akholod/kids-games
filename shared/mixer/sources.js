// Mixer: the registry of games, loading their scripts, turning KF progress into plan input (plan .pi/plan-mixer.md).
// Reads progress only, never writes gameData. Needs KF, KFExam (+ types.js), KFMistakes and KFG on the page.

import { columnSkills, mathExamSkills } from './math.js';

/** games/<slug>/: `global` is made by content.js (engine.js for math); `before` = scripts it needs, per stage. */
const unit = (
  /** @type {MixSubject} */ subject,
  /** @type {string} */ global,
  /** @type {string} */ art,
  /** @type {{ content?: string[], art?: string[] }} */ before = {},
) => ({ subject, global, art, before, engine: '' });
const math = (/** @type {string} */ global) => ({
  subject: /** @type {MixSubject} */ ('math'),
  global,
  art: '',
  before: /** @type {{ content?: string[], art?: string[] }} */ ({}),
  engine: 'engine.js',
});

const MAPS = ['sociales-planeta/maps.js'];
/** In the order of the subjects. */
const GAMES = {
  'math-exam': math('MathExam'),
  'column-math': math('ColumnEngine'),
  'english-animals': unit('english', 'EA_CONTENT', 'EAArt'),
  'english-bedroom': unit('english', 'EB_CONTENT', 'EBArt', { content: ['english-bedroom/rooms.js'] }),
  'lengua-mundo': unit('lengua', 'LE_CONTENT', 'LEArt'),
  'lengua-poemas': unit('lengua', 'LP_CONTENT', 'LPArt'),
  'naturales-entorno': unit('naturales', 'CN_CONTENT', 'CNArt'),
  'naturales-animales': unit('naturales', 'NA_CONTENT', 'NAArt'),
  'sociales-planeta': unit('sociales', 'SP_CONTENT', 'SPArt', { art: MAPS }),
  'sociales-clima': unit('sociales', 'SC_CONTENT', 'SCArt', { art: MAPS }),
  'cultura-asturiana': unit('cultura', 'CA_CONTENT', 'CAArt'),
  religion: unit('religion', 'RE_CONTENT', 'REArt'),
};

const GENERIC = new Set(['choice', 'tf', 'sort', 'order', 'pairs', 'label', 'fill', 'pick']);
const LOG_DAYS = 30;

const MATH_TOPICS = {
  valor: { title: 'Taquilla', icon: '🎟️' },
  columna: { title: 'Pase a la columna', icon: '🧮' },
  redondeo: { title: '¿A qué portería?', icon: '🥅' },
  problemas: { title: 'Problemas del club', icon: '📰' },
};

/**
 * A started game, ready for the planner.
 * @typedef {object} MixGame
 * @property {MixSource} source
 * @property {Map<string, { title: string, icon: string }>} topics
 * @property {ExamUnit} [unit]
 * @property {Map<string, ExamTask>} [tasks] unit tasks by log key
 * @property {ExamArt | null} [art] set by loadArt; null = it could not be loaded
 */

/** @type {Map<string, Promise<void>>} */
const loading = new Map();
const addScript = (/** @type {string} */ path) => {
  const src = new URL(`../../games/${path}`, import.meta.url).href;
  let done = loading.get(src);
  if (!done) {
    done = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = false; // downloaded in parallel, run in the order added
      script.onload = () => resolve();
      script.onerror = () => {
        loading.delete(src);
        script.remove();
        reject(new Error(`mixer: ${path} did not load`));
      };
      document.head.append(script);
    });
    loading.set(src, done);
  }
  return done;
};

/** The global the scripts make (they are not added if the page has it already); null = not available. */
const load = async (/** @type {string[]} */ paths, /** @type {string} */ global) => {
  const page = /** @type {any} */ (window);
  if (!page[global]) {
    try {
      await Promise.all(paths.map(addScript));
    } catch (e) {
      console.warn(e);
      return null;
    }
  }
  return page[global] || null;
};

export const utcDay = () => new Date().toISOString().slice(0, 10);

/** The game's answers of the last 30 UTC days: per key, plus the time of the latest one (epoch seconds). */
const readLog = (/** @type {string} */ slug, /** @type {string} */ today) => {
  const from = new Date(Date.parse(today) - (LOG_DAYS - 1) * 864e5).toISOString().slice(0, 10);
  /** @type {Map<string, { right: number, miss: number, lastDay: string }>} */
  const keys = new Map();
  let lastAt = 0;
  for (const [day, entries] of Object.entries(KF.mistakes(slug).days)) {
    if (day < from || day > today) continue;
    for (const [key, c] of Object.entries(entries)) {
      if (!(c.r + c.s + c.w)) continue;
      const k = keys.get(key) || { right: 0, miss: 0, lastDay: day };
      k.right += c.r;
      k.miss += c.w + c.s;
      if (day > k.lastDay) k.lastDay = day;
      keys.set(key, k);
      lastAt = Math.max(lastAt, Date.parse(day) / 1000 + Math.max(c.lr || 0, c.lw || 0));
    }
  }
  return { keys, lastAt };
};

/** The saved answers per topic of a game (KF.gameData, live object: read only). */
const savedTopics = (/** @type {string} */ slug) =>
  /** @type {Record<string, { right: number, total: number }>} */ (KF.gameData(slug).topics || {});

const isStarted = (/** @type {string} */ slug, /** @type {string} */ today) => {
  const { keys } = readLog(slug, today);
  // column-math also logs word problems, which the mixer cannot show
  if (slug === 'column-math') return columnSkills(undefined).some(({ key }) => keys.has(key));
  return keys.size > 0 || Object.entries(savedTopics(slug)).some(([id, t]) => t?.total > 0 && (slug !== 'math-exam' || id in MATH_TOPICS));
};

export const startedGames = (/** @type {string} */ today) => {
  const playable = new Set(
    KF.siteGames()
      .filter(KF.isPlayable)
      .map((g) => g.slug),
  );
  return Object.entries(GAMES)
    .filter(([slug]) => playable.has(slug) && isStarted(slug, today))
    .map(([slug, game]) => ({ slug, ...game }));
};

/** Started subjects; nothing is loaded. @returns {MixSubject[]} */
export const startedSubjects = () => [...new Set(startedGames(utcDay()).map((g) => g.subject))];

/**
 * @param {string} slug @param {MixSubject} subject @param {string} today
 * @param {Map<string, string>} showable key → topic, in the order of the topics
 * @param {(key: string) => boolean} open may be drawn by topic (an actionable review always may)
 * @param {(key: string) => string | undefined} topicOfKey for any key of the log, shown or not
 * @returns {MixSource}
 */
const makeSource = (slug, subject, today, showable, open, topicOfKey) => {
  const log = readLog(slug, today);
  const saved = savedTopics(slug);
  /** @type {MixReview[]} */
  const reviews = KFMistakes.reviewRows(KF.mistakes(slug), today)
    .filter((row) => showable.has(row.key))
    .map((row) => {
      const state = KFMistakes.reviewState(row, today);
      return {
        key: row.key,
        topic: showable.get(row.key),
        status: /** @type {MixReview['status']} */ (state.status),
        w: row.w,
        dueDay: state.dueDay,
        lastDay: row.days[0].day,
      };
    });
  const actionable = new Set(reviews.map((r) => r.key));
  /** @type {MixTopic[]} */
  const topics = [];
  for (const id of new Set(showable.values())) {
    let right = 0;
    let miss = 0;
    /** @type {string | null} */
    let lastDay = null;
    for (const [key, k] of log.keys) {
      if (topicOfKey(key) !== id) continue;
      right += k.right;
      miss += k.miss;
      if (!lastDay || k.lastDay > lastDay) lastDay = k.lastDay;
    }
    const total = saved[id]?.total || 0;
    if (!lastDay && !(total > 0)) continue;
    const weak = lastDay ? miss / (right + miss) : Math.max(0, Math.min(1, 1 - (saved[id].right || 0) / total));
    const tasks = [...showable]
      .filter(([key, topic]) => topic === id && (open(key) || actionable.has(key)))
      .map(([key]) => ({ key, lastDay: log.keys.get(key)?.lastDay ?? null }));
    topics.push({ id, weak, lastDay, tasks });
  }
  return { slug, subject, lastAt: log.lastAt, topics, reviews };
};

/** A task KFExam.renderOne can take. A label task also needs its scene: see hasScene. */
const isGeneric = (/** @type {ExamTask} */ task) =>
  GENERIC.has(task.type) && !task.listen && (task.type !== 'pick' || typeof task.text === 'string'); // dictado has its own «pick»

/** The same test renderOne makes once the art is there. */
export const hasScene = (/** @type {ExamTask} */ task, /** @type {ExamArt} */ art) => {
  if (task.type !== 'label') return true;
  const { scene, labels } = /** @type {ExamLabelTask} */ (task);
  return !!art.scene?.(scene)?.spots.some((spot) => labels.some((label) => label.id === spot.id));
};

/** @returns {Promise<MixGame | null>} */
const readUnit = async (/** @type {string} */ slug, /** @type {(typeof GAMES)['religion']} */ game, /** @type {string} */ today) => {
  /** @type {ExamUnit | null} */
  const content = await load([...(game.before.content || []), `${slug}/content.js`], game.global);
  if (!content) return null;
  /** @type {Map<string, string>} */
  const showable = new Map();
  /** @type {Map<string, ExamTask>} */
  const tasks = new Map();
  const topics = new Map();
  for (const station of content.stations) {
    topics.set(station.id, { title: station.title, icon: station.icon });
    if (station.aboutText) continue;
    for (const task of station.tasks) {
      if (!isGeneric(task)) continue;
      const key = KFExam.taskId(task, station.id);
      showable.set(key, station.id);
      tasks.set(key, task);
    }
  }
  const source = makeSource(
    slug,
    game.subject,
    today,
    showable,
    () => true,
    (key) => key.split('/')[0],
  );
  return { source, topics, unit: content, tasks };
};

/** @returns {Promise<MixGame | null>} */
const readMathExam = async (/** @type {string} */ today) => {
  const slug = 'math-exam';
  const E = await load([`${slug}/engine.js`], 'MathExam');
  if (!E) return null;
  const data = KF.gameData(slug);
  // levels saved before data version 3 numbered other exercises (games/math-exam/game.js drops them)
  const levels = { ...data.levels };
  if (data.v !== 3) for (const topic of ['valor', 'columna', 'redondeo']) delete levels[topic];
  const all = mathExamSkills(E, { valor: 99, columna: 99, redondeo: 99, problemas: 99 });
  const unlocked = new Set(mathExamSkills(E, levels).map((s) => s.key));
  const source = makeSource(
    slug,
    'math',
    today,
    new Map(all.map((s) => [s.key, s.topic])),
    (key) => unlocked.has(key),
    (key) => key.split('.')[0],
  );
  return { source, topics: new Map(Object.entries(MATH_TOPICS)) };
};

/** @returns {Promise<MixGame | null>} */
const readColumn = async (/** @type {string} */ today) => {
  const slug = 'column-math';
  const C = await load([`${slug}/engine.js`], 'ColumnEngine');
  if (!C) return null;
  const skills = new Map(columnSkills(C).map((s) => [s.key, s.topic]));
  const source = makeSource(
    slug,
    'math',
    today,
    skills,
    () => true,
    (key) => skills.get(key),
  );
  const uk = KF.lang !== 'es';
  const topics = new Map([
    ['col', { title: uk ? 'Стовпчик' : 'Columna', icon: '🧮' }],
    ['m10', { title: '×10, 100, 1000', icon: '🧠' }],
  ]);
  return { source, topics };
};

/**
 * The started games (of one subject) with their content loaded; a game whose script fails is left out.
 * @returns {Promise<MixGame[]>}
 */
export const collect = async (/** @type {string} */ today, /** @type {MixSubject | null} */ subject) => {
  const games = startedGames(today).filter((g) => !subject || g.subject === subject);
  const read = await Promise.all(
    games.map(({ slug, ...game }) => {
      if (slug === 'math-exam') return readMathExam(today);
      if (slug === 'column-math') return readColumn(today);
      return readUnit(slug, game, today);
    }),
  );
  return read.filter(Boolean);
};

/** Loads the drawings of a unit game into `game.art`. */
export const loadArt = async (/** @type {MixGame} */ game) => {
  const { slug } = game.source;
  const { art, before } = GAMES[slug];
  game.art = await load([...(before.art || []), `${slug}/art.js`], art);
};
