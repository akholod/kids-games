// Task mixer: from a child's progress to the planner's input (shared/mixer/sources.js → collect, startedSubjects), a prepared round
// (mixer.js → prepare) and what an answer writes (mixer.js → record). Expected values: .pi/plan-mixer.md «sources.js», «mixer.js».
// The real kf.js (kf-boot.mjs, its own clock), mistakes.js, exam.js, content.js and engines; only the drawings are stand-ins.
// MIXER_DIR = a scratch copy of shared/mixer (to prove a test red).
import test, { mock } from 'node:test';
import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { boot, makeStorage, plain } from './kf-boot.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIR = process.env.MIXER_DIR || path.join(ROOT, 'shared/mixer');
const run = (rel) => vm.runInThisContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { filename: rel });

const TODAY = '2026-12-28';
const NOON = `${TODAY}T12:00:00Z`;
const ago = (n) => new Date(Date.parse(NOON) - n * 864e5).toISOString().slice(0, 10);
mock.timers.enable({ apis: ['Date'], now: Date.parse(NOON) });

globalThis.window = globalThis;
globalThis.KF = boot({ at: NOON }).KF;
for (const f of ['shared/mistakes.js', 'shared/exam/exam.js', 'shared/exam/types.js']) run(f);

/** Every unit of the registry: slug → [subject, global of content.js, global of art.js]. */
const UNITS = {
  'english-animals': ['english', 'EA_CONTENT', 'EAArt'],
  'english-bedroom': ['english', 'EB_CONTENT', 'EBArt'],
  'lengua-mundo': ['lengua', 'LE_CONTENT', 'LEArt'],
  'lengua-poemas': ['lengua', 'LP_CONTENT', 'LPArt'],
  'naturales-entorno': ['naturales', 'CN_CONTENT', 'CNArt'],
  'naturales-animales': ['naturales', 'NA_CONTENT', 'NAArt'],
  'sociales-planeta': ['sociales', 'SP_CONTENT', 'SPArt'],
  'sociales-clima': ['sociales', 'SC_CONTENT', 'SCArt'],
  'cultura-asturiana': ['cultura', 'CA_CONTENT', 'CAArt'],
  religion: ['religion', 'RE_CONTENT', 'REArt'],
};
run('games/english-bedroom/rooms.js');
run('games/math-exam/engine.js');
run('games/column-math/engine.js');
/** @type {Record<string, any>} */
const CONTENT = {};
for (const [slug, [, content, art]] of Object.entries(UNITS)) {
  run(`games/${slug}/content.js`);
  CONTENT[slug] = globalThis[content];
  globalThis[art] = { art: () => null, scene: () => null };
}

const { collect, startedSubjects } = await import(pathToFileURL(path.join(DIR, 'sources.js')).href);
const { dueSubjects, playableSubjects, prepare, record } = await import(pathToFileURL(path.join(DIR, 'mixer.js')).href);

/** A page of a child with this saved progress. log = { slug: { day: { key: { r, s, w } } } }; gameData = { slug: data }. */
const page = ({ log = {}, gameData = {}, search = '' } = {}) => {
  mock.timers.setTime(Date.parse(NOON));
  const localStorage = makeStorage();
  const full = (e) => ({ r: 0, s: 0, w: 0, ...e });
  const mistakes = {};
  for (const [slug, days] of Object.entries(log)) {
    mistakes[slug] = { days: {}, ex: {} };
    for (const [day, entries] of Object.entries(days))
      mistakes[slug].days[day] = Object.fromEntries(Object.entries(entries).map(([k, e]) => [k, full(e)]));
  }
  localStorage.setItem('kf-progress-v1', JSON.stringify({ v: 1, coins: 0, mistakes, gameData }));
  const p = boot({ at: NOON, localStorage, search });
  globalThis.KF = p.KF;
  /** Moves both clocks (the page's kf.js and the mixer's). */
  p.at = (iso) => {
    p.clock.set(iso);
    mock.timers.setTime(Date.parse(iso));
  };
  return p;
};
const sources = async (subject = null) => (await collect(TODAY, subject)).map((g) => plain(g.source));
const station = (slug, id) => CONTENT[slug].stations.find((s) => s.id === id);
const keyOf = (task, id) => KFExam.taskId(task, id);
const keysOf = (src, id) => src.topics.find((t) => t.id === id).tasks.map((t) => t.key);

// ---------- Content flag ----------

test('aboutText is on exactly the seven stations of the plan', () => {
  const flagged = Object.entries(CONTENT).flatMap(([slug, unit]) =>
    unit.stations.filter((s) => 'aboutText' in s).map((s) => [`${slug}/${s.id}`, s.aboutText]),
  );
  assert.deepEqual(Object.fromEntries(flagged), {
    'english-animals/story': true,
    'english-animals/helpers': true,
    'english-bedroom/sleep': true,
    'english-bedroom/alien': true,
    'lengua-mundo/baobab': true,
    'lengua-mundo/midas': true,
    'cultura-asturiana/lectura': true,
  });
});

// ---------- Progress → plan input ----------

test('nothing started → no games, no subjects', async () => {
  page();
  assert.deepEqual(await sources(), []);
  assert.deepEqual(startedSubjects(), []);
});

test('only started topics: an answer in the log or in the saved topics', async () => {
  const [a, b, c] = CONTENT.religion.stations.map((s) => s.id);
  page({
    log: { religion: { [ago(3)]: { [keyOf(station('religion', a).tasks[0], a)]: { r: 1 } } } },
    gameData: { religion: { topics: { [b]: { right: 3, total: 4 }, [c]: { right: 0, total: 0 } } } },
  });
  const [src] = await sources();
  assert.deepEqual({ slug: src.slug, subject: src.subject }, { slug: 'religion', subject: 'religion' });
  assert.deepEqual(
    src.topics.map(({ id, weak, lastDay }) => ({ id, weak, lastDay })),
    [
      { id: a, weak: 0, lastDay: ago(3) },
      { id: b, weak: 0.25, lastDay: null }, // no log: 1 − 3 / 4
    ],
  );
  assert.deepEqual(startedSubjects(), ['religion']);
});

test('an answer older than 30 days does not start a topic, also on a page left open overnight', async () => {
  const s = CONTENT.religion.stations[0];
  const p = page({ log: { religion: { [ago(29)]: { [keyOf(s.tasks[0], s.id)]: { w: 1 } } } } });
  assert.equal((await sources()).length, 1); // the 30th day still counts
  p.at('2026-12-29T00:00:00Z'); // kf.js drops old days only on load and on writing
  assert.deepEqual(await collect('2026-12-29', null), []);
});

test('weak = (w + s) / all answers of the topic; last day of the topic and of each task; lastAt = the latest answer', async () => {
  const s = CONTENT.religion.stations[0];
  const [k0, k1, k2] = s.tasks.map((t) => keyOf(t, s.id));
  page({
    log: {
      religion: { [ago(5)]: { [k0]: { r: 5, lr: 60 }, [k1]: { r: 1, s: 1, lr: 30, lw: 20 } }, [ago(2)]: { [k1]: { w: 1, lw: 3600 } } },
    },
    gameData: { religion: { topics: { [s.id]: { right: 100, total: 100 } } } }, // the log wins
  });
  const [src] = await sources();
  const [t] = src.topics;
  assert.equal(t.weak, 0.25); // 2 of 8
  assert.equal(t.lastDay, ago(2));
  assert.deepEqual(Object.fromEntries(t.tasks.filter((x) => [k0, k1, k2].includes(x.key)).map((x) => [x.key, x.lastDay])), {
    [k0]: ago(5),
    [k1]: ago(2),
    [k2]: null,
  });
  assert.equal(src.lastAt, Date.parse(`${ago(2)}T01:00:00Z`) / 1000);
});

test('reviews: unfixed and due with their day, fixed ones and unknown keys left out', async () => {
  const s = CONTENT.religion.stations[0];
  const [open, dueKey, fixed] = s.tasks.map((t) => keyOf(t, s.id));
  page({
    log: {
      religion: {
        [ago(4)]: { [dueKey]: { w: 2, r: 1, lw: 100, lr: 200 } }, // fixed that day → due the next one
        [ago(1)]: { [open]: { w: 3, lw: 100 }, [`${s.id}/edited`]: { w: 1, lw: 100 } },
        [TODAY]: { [fixed]: { w: 1, r: 1, lw: 100, lr: 200 } }, // due tomorrow
      },
    },
  });
  const [src] = await sources();
  assert.deepEqual(src.reviews, [
    { key: open, topic: s.id, status: 'unfixed', w: 3, lastDay: ago(1) },
    { key: dueKey, topic: s.id, status: 'due', w: 2, dueDay: ago(3), lastDay: ago(4) },
  ]);
});

test('stations about their reading are not used, not even their mistakes', async () => {
  const baobab = station('lengua-mundo', 'baobab');
  const other = CONTENT['lengua-mundo'].stations.find((s) => !s.aboutText);
  page({
    log: { 'lengua-mundo': { [ago(1)]: { [keyOf(baobab.tasks[0], 'baobab')]: { w: 1 }, [keyOf(other.tasks[0], other.id)]: { r: 1 } } } },
    gameData: { 'lengua-mundo': { topics: { midas: { right: 1, total: 5 } } } },
  });
  const [src] = await sources();
  assert.deepEqual(
    src.topics.map((t) => t.id),
    [other.id],
  );
  assert.deepEqual(src.reviews, []);
});

test('listening tasks and own task types are not used', async () => {
  // started: every station of the units that have them
  const started = (slug) => ({ [slug]: { topics: Object.fromEntries(CONTENT[slug].stations.map((s) => [s.id, { right: 1, total: 2 }])) } });
  const met = { listen: 0, own: 0, shown: 0 };
  for (const slug of Object.keys(UNITS)) {
    page({ gameData: started(slug) });
    const [src] = await sources();
    for (const t of src.topics) {
      const shown = new Set(keysOf(src, t.id));
      for (const task of station(slug, t.id).tasks) {
        const own = !(task.type in KFExam.types);
        if (task.listen) met.listen++;
        else if (own) met.own++;
        else met.shown++;
        assert.equal(shown.has(keyOf(task, t.id)), !task.listen && !own, `${slug} ${keyOf(task, t.id)} (${task.type})`);
      }
    }
  }
  for (const [name, n] of Object.entries(met)) assert.ok(n > 0, `the content has no «${name}» task: the test checks nothing`);
});

test('math-exam: started topics, levels up to the unlocked one, no packs / decompose', async () => {
  page({
    gameData: { 'math-exam': { v: 3, topics: { valor: { right: 1, total: 2 }, redondeo: { right: 1, total: 1 } }, levels: { valor: 6 } } },
  });
  const [src] = await sources('math');
  assert.equal(src.slug, 'math-exam');
  assert.deepEqual(Object.fromEntries(src.topics.map((t) => [t.id, t.tasks.map((x) => x.key)])), {
    valor: ['valor.1.v1', 'valor.2.v1', 'valor.3.v1', 'valor.6.v1'],
    redondeo: ['redondeo.1.v1'], // no saved level → 1
  });
});

test('math reviews: only the keys the mixer can draw', async () => {
  const w = { w: 1, lw: 100 };
  page({
    log: {
      'math-exam': { [ago(1)]: { 'valor.4.v1': w, 'valor.1.v1': w } },
      'column-math': { [ago(1)]: { 'prob-total': w, 'mul-1': w, 'mul-7': w } },
    },
  });
  const got = await sources('math');
  assert.deepEqual(Object.fromEntries(got.map((s) => [s.slug, s.reviews.map((r) => r.key)])), {
    'math-exam': ['valor.1.v1'],
    'column-math': ['mul-7'],
  });
});

test('column-math with word problems only is not started', async () => {
  page({ log: { 'column-math': { [ago(1)]: { 'prob-total': { w: 1 } } } } });
  assert.deepEqual(await sources(), []);
  assert.deepEqual(startedSubjects(), []);
});

test('a game that is not on this site, or not playable, is left out', async () => {
  const progress = {
    gameData: { religion: { topics: { noe: { right: 1, total: 2 } } }, 'math-exam': { v: 3, topics: { valor: { right: 1, total: 2 } } } },
  };
  const only = async (search, change) => {
    const { KF } = page({ ...progress, search });
    Object.assign(
      KF.GAMES.find((g) => g.slug === 'religion'),
      change,
    );
    return [(await sources()).map((s) => s.slug), startedSubjects()];
  };
  assert.deepEqual(await only('?lang=es', {}), [
    ['math-exam', 'religion'],
    ['math', 'religion'],
  ]);
  assert.deepEqual(await only('?lang=es', { sites: ['uk'] }), [['math-exam'], ['math']]);
  assert.deepEqual(await only('', { status: 'soon' }), [['math-exam'], ['math']]);
  assert.deepEqual(await only('', { status: 'beta' }), [['math-exam'], ['math']]);
});

test('scripts: content of the started games only; a game whose script fails is left out', async (t) => {
  const kept = ['LE_CONTENT', 'RE_CONTENT', 'CN_CONTENT'].map((g) => [g, globalThis[g]]);
  for (const [g] of kept) delete globalThis[g];
  const asked = [];
  globalThis.document = {
    createElement: () => ({ remove() {} }),
    head: {
      append(script) {
        const rel = script.src.slice(script.src.indexOf('/games/') + 1);
        asked.push(rel);
        if (rel.includes('naturales-entorno')) return void setImmediate(script.onerror);
        run(rel);
        setImmediate(script.onload);
      },
    },
  };
  t.mock.method(console, 'warn', () => {});
  t.after(() => {
    delete globalThis.document;
    for (const [g, value] of kept) globalThis[g] = value;
  });
  const topics = (slug) => ({ topics: { [CONTENT[slug].stations.find((s) => !s.aboutText).id]: { right: 1, total: 2 } } });
  page({ gameData: { religion: topics('religion'), 'naturales-entorno': topics('naturales-entorno') } });
  assert.deepEqual(
    (await sources()).map((s) => s.slug),
    ['religion'],
  );
  assert.deepEqual(asked.sort(), ['games/naturales-entorno/content.js', 'games/religion/content.js']);
});

// ---------- prepare ----------

/** Seeded generator (mulberry32). */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

test('prepare: 8 items, each with exactly one of exam / math, the asked task inside; nothing saved', async () => {
  const s = CONTENT.religion.stations[0];
  const mistake = keyOf(s.tasks[0], s.id);
  const { KF, localStorage } = page({
    log: { religion: { [ago(2)]: { [mistake]: { w: 1, lw: 9 } } }, 'column-math': { [ago(2)]: { 'mul-7': { w: 1, lw: 9 } } } },
    gameData: { 'math-exam': { v: 3, topics: { valor: { right: 1, total: 2 } } } },
  });
  const before = [plain(KF.get()), localStorage.getItem('kf-progress-v1')];
  const items = await prepare({ rnd: seeded(5) });
  assert.equal(items.length, 8);
  for (const it of items) {
    assert.equal(Number(!!it.exam) + Number(!!it.math), 1, it.key);
    if (it.exam) assert.equal(keyOf(it.exam.task, it.topic), it.key);
  }
  const by = Object.fromEntries(items.map((it) => [it.key, it]));
  assert.equal(by[mistake].why, 'mistake');
  assert.equal(by[mistake].topicTitle, s.title);
  assert.equal(by['mul-7'].math.column.b, 7);
  assert.deepEqual([plain(KF.get()), localStorage.getItem('kf-progress-v1')], before);
});

test('prepare: a label task without its drawn scene is replaced by another task', async () => {
  const s = CONTENT.religion.stations.find((x) => x.tasks.some((t) => t.type === 'label'));
  const label = keyOf(
    s.tasks.find((t) => t.type === 'label'),
    s.id,
  );
  page({ log: { religion: { [ago(2)]: { [label]: { w: 1, lw: 9 } } } } });
  const without = await prepare({ size: 3 });
  assert.equal(without.length, 3);
  assert.ok(!without.some((it) => it.key === label));

  const task = s.tasks.find((t) => t.type === 'label');
  const blank = globalThis.REArt;
  globalThis.REArt = { art: () => null, scene: () => ({ spots: [{ id: task.labels[0].id }] }) };
  try {
    page({ log: { religion: { [ago(2)]: { [label]: { w: 1, lw: 9 } } } } });
    assert.ok((await prepare({ size: 3 })).some((it) => it.key === label));
  } finally {
    globalThis.REArt = blank;
  }
});

test('prepare with `first`: the round begins with that subject; one that is not started changes nothing', async () => {
  const progress = {
    log: { 'column-math': { [ago(2)]: { 'mul-7': { w: 1, lw: 9 } } } },
    gameData: { religion: { topics: { [CONTENT.religion.stations[0].id]: { right: 1, total: 2 } } } },
  };
  const round = async (options) => {
    page(progress);
    return (await prepare({ rnd: seeded(5), ...options })).map((it) => ({ subject: it.subject, key: it.key }));
  };
  const usual = await round({});
  for (const first of ['religion', 'math']) {
    const items = await round({ first });
    assert.equal(items.length, 8);
    assert.equal(items[0].subject, first);
  }
  assert.deepEqual(await round({ first: 'lengua' }), usual);
  assert.deepEqual(await round({ first: null }), usual);
});

test('dueSubjects: started subjects with an unfixed or a due mistake, from the log alone', () => {
  const s = CONTENT.religion.stations[0];
  const open = keyOf(s.tasks[0], s.id);
  page();
  assert.deepEqual(dueSubjects(), []);
  page({
    log: {
      religion: { [ago(1)]: { [open]: { w: 1, lw: 100 } } }, // unfixed
      'column-math': { [ago(4)]: { 'mul-7': { w: 2, r: 1, lw: 100, lr: 200 } } }, // fixed that day → due the next one
      'english-animals': { [TODAY]: { 'animals/x': { w: 1, r: 1, lw: 100, lr: 200 } } }, // fixed today: due tomorrow
      'lengua-mundo': { [ago(1)]: { 'mundo/x': { r: 3, lr: 100 } } }, // no mistake
    },
    gameData: { 'sociales-planeta': { topics: { [CONTENT['sociales-planeta'].stations[0].id]: { right: 1, total: 2 } } } }, // no log
  });
  assert.deepEqual([...dueSubjects()].sort(), ['math', 'religion']);
  // two games of one subject: once
  page({
    log: { 'column-math': { [ago(1)]: { 'mul-7': { w: 1, lw: 1 } } }, 'math-exam': { [ago(1)]: { 'valor.1.v1': { w: 1, lw: 1 } } } },
  });
  assert.deepEqual(dueSubjects(), ['math']);
});

// ---------- record ----------

const SLUG = 'mixer-host';
const unitItem = () => {
  const s = CONTENT.religion.stations[0];
  const task = s.tasks[0];
  return {
    slug: 'religion',
    subject: 'religion',
    topic: s.id,
    key: keyOf(task, s.id),
    why: 'topic',
    exam: { unit: CONTENT.religion, art: {}, task },
  };
};
const { mathExamTask } = await import(pathToFileURL(path.join(DIR, 'math.js')).href);
const mathItem = () => ({
  slug: 'math-exam',
  subject: 'math',
  topic: 'valor',
  key: 'valor.1.v1',
  why: 'topic',
  math: mathExamTask(MathExam, 'valor.1.v1', seeded(2), 'es'),
});
/** r / s / w of an item in the log of its game that day. */
const logged = (KF, item, day = TODAY) => {
  const { r, s, w } = KF.mistakes(item.slug).days[day][item.key];
  return { r, s, w };
};

test('record: the coin goes to the round of the given slug, the answer to the log of the source game', () => {
  const { KF } = page();
  const item = unitItem();
  KF.roundStart(SLUG);
  record(item, true, {}, { slug: SLUG });
  assert.equal(KF.round().slug, SLUG);
  assert.equal(KF.round().coins, 1);
  assert.deepEqual(logged(KF, item), { r: 1, s: 0, w: 0 });
  assert.deepEqual(plain(KF.mistakes(SLUG)), { days: {}, ex: {} });
  assert.deepEqual(plain(KF.get().earned), { [TODAY]: { [SLUG]: 1 } });
  const receipt = KF.finishGame(SLUG, { score: 1, max: 1, bonus: 0 });
  assert.equal(receipt.credited, 1);
  assert.equal(KF.get().coins, 1);
  assert.deepEqual(Object.keys(plain(KF.get().games)), [SLUG]);
});

test('record: a second right answer of a key the same UTC day pays nothing, the next day pays again', () => {
  const p = page();
  const item = unitItem();
  const coins = () => p.KF.round()?.coins ?? 0;
  p.KF.roundStart(SLUG);
  record(item, true, {}, { slug: SLUG });
  record(item, true, {}, { slug: SLUG });
  assert.equal(coins(), 1);
  assert.deepEqual(logged(p.KF, item), { r: 2, s: 0, w: 0 });
  record({ ...item, key: 'noe/other' }, true, {}, { slug: SLUG });
  assert.equal(coins(), 2); // another key
  p.at(`${TODAY}T23:59:59Z`);
  record(item, true, {}, { slug: SLUG });
  assert.equal(coins(), 2);
  p.at('2026-12-29T00:00:00Z');
  record(item, true, {}, { slug: SLUG });
  assert.equal(coins(), 3);
});

test('record: a right answer after a hint counts as the first one of the day; after a wrong one it still pays', () => {
  const { KF } = page();
  const item = unitItem();
  KF.roundStart(SLUG);
  record(item, false, {}, { slug: SLUG });
  assert.equal(KF.round().coins, 0);
  record(item, true, { soft: true }, { slug: SLUG });
  assert.equal(KF.round().coins, 1);
  record(item, true, {}, { slug: SLUG });
  assert.equal(KF.round().coins, 1);
  assert.deepEqual(logged(KF, item), { r: 1, s: 1, w: 1 });
});

test('record: an answer already given in the source game today does not pay', () => {
  const { KF } = page();
  const item = unitItem();
  KF.mistake(item.slug, item.key, 'r');
  KF.roundStart(SLUG);
  record(item, true, {}, { slug: SLUG });
  assert.equal(KF.round().coins, 0);
});

test('record: `coin` sets the pay', () => {
  const { KF } = page();
  KF.roundStart(SLUG);
  record(unitItem(), true, {}, { slug: SLUG, coin: 3 });
  assert.equal(KF.round().coins, 3);
});

test('record: a wrong math answer keeps its example and code in the source game; a wrong unit answer keeps none', () => {
  const { KF } = page();
  const item = mathItem();
  const { q, answer, choices } = item.math;
  item.math.check(choices.find((c) => c.value !== answer).value);
  record(item, false, {}, { slug: SLUG });
  assert.deepEqual(logged(KF, item), { r: 0, s: 0, w: 1 });
  assert.deepEqual(plain(KF.mistakes('math-exam').ex), { 'valor.1.v1': { q, a: String(answer), code: 'place' } });
  record(unitItem(), false, {}, { slug: SLUG });
  assert.deepEqual(plain(KF.mistakes('religion').ex), {});
  assert.equal(KF.round(), null); // no coins, no round
});

test('record: records and levels of the source game stay as they were', () => {
  const gameData = {
    religion: { v: 1, st: { noe: { best: 5 } }, topics: { noe: { right: 1, total: 2 } } },
    'math-exam': { v: 3, topics: { valor: { right: 1, total: 2 } }, levels: { valor: 2 } },
  };
  const { KF } = page({ gameData });
  for (const correct of [true, false]) {
    record(unitItem(), correct, {}, { slug: SLUG });
    record(mathItem(), correct, {}, { slug: SLUG });
  }
  assert.deepEqual(plain(KF.get().gameData), gameData);
});

test('every game with a review round is in the mixer: a new school unit is not forgotten', async () => {
  const slugs = globalThis.KF.GAMES.filter((g) => g.reviewRound).map((g) => g.slug);
  assert.ok(slugs.length >= 11);
  for (const slug of slugs) {
    page({ log: { [slug]: { [TODAY]: { 'any/task': { r: 1 } } } } });
    assert.equal(startedSubjects().length, 1, `${slug} is missing in GAMES of shared/mixer/sources.js`);
  }
});

// ---------- subjects that really have tasks (review of 28 Dec 2026, F5) ----------

/** Stations without one task for a round: about a long reading, or only listening and own task types. */
const BARREN = {
  'english-animals': ['story', 'helpers', 'listen'],
  'english-bedroom': ['sleep', 'alien', 'guess', 'sorry'],
  'lengua-mundo': ['baobab', 'midas'],
  'cultura-asturiana': ['lectura'],
};
const played = (slug, ...ids) => ({ [slug]: { topics: Object.fromEntries(ids.map((id) => [id, { right: 3, total: 4 }])) } });

test('playableSubjects: a subject started only at a station without tasks for a round is not playable; prepare gives nothing', async () => {
  for (const [slug, stations] of Object.entries(BARREN))
    for (const id of stations) {
      assert.ok(station(slug, id), `${slug}/${id}`);
      page({ gameData: played(slug, id) });
      assert.equal(startedSubjects().length, 1, `${slug}/${id} is started`);
      assert.deepEqual(await playableSubjects(), [], `${slug}/${id}`);
      assert.deepEqual(await prepare({ rnd: () => 0.5 }), [], `${slug}/${id}`);
    }
});

test('playableSubjects: only the barren one of several is left out; a second station makes it playable', async () => {
  page({ gameData: { ...played('lengua-mundo', 'baobab'), ...played('religion', 'noe'), ...played('cultura-asturiana', 'lectura') } });
  assert.deepEqual(await playableSubjects(), ['religion']);
  assert.deepEqual([...startedSubjects()].sort(), ['cultura', 'lengua', 'religion']);
  assert.deepEqual([...new Set((await prepare({ rnd: () => 0.5 })).map((i) => i.subject))], ['religion']);
  const other = CONTENT['lengua-mundo'].stations.find(
    (s) => !BARREN['lengua-mundo'].includes(s.id) && s.tasks.some((t) => t.type === 'choice'),
  );
  page({ gameData: played('lengua-mundo', 'baobab', other.id) });
  assert.deepEqual(await playableSubjects(), ['lengua']);
});

test('playableSubjects: nothing started → nothing, without an error', async () => {
  page();
  assert.deepEqual(await playableSubjects(), []);
  assert.deepEqual(await prepare(), []);
});

test('playableSubjects and prepare reject when there is nothing because scripts did not load', async (t) => {
  t.mock.method(console, 'warn', () => {});
  /** In this page the content of the game is not there and its script fails. */
  const lose = (global) => {
    const kept = globalThis[global];
    delete globalThis[global];
    t.after(() => {
      globalThis[global] = kept;
    });
  };
  globalThis.document = {
    createElement: () => ({ remove() {} }),
    head: { append: (script) => queueMicrotask(() => script.onerror()) },
  };
  t.after(() => {
    delete globalThis.document;
  });
  lose('RE_CONTENT');
  page({ gameData: played('religion', 'noe') });
  await assert.rejects(playableSubjects(), Error);
  await assert.rejects(prepare(), Error);
  await assert.rejects(prepare({ subject: 'religion' }), Error);

  // one is lost, the other has nothing to give: that is not «go to the school first»
  page({ gameData: { ...played('religion', 'noe'), ...played('lengua-mundo', 'baobab') } });
  await assert.rejects(playableSubjects(), Error);
  await assert.rejects(prepare(), Error);
  // asked for the subject that did load and is barren: nothing, and no error
  assert.deepEqual(await prepare({ subject: 'lengua' }), []);

  // one is lost, another can be played: the round goes on with it
  page({ gameData: { ...played('religion', 'noe'), ...played('sociales-planeta', CONTENT['sociales-planeta'].stations[0].id) } });
  assert.deepEqual(await playableSubjects(), ['sociales']);
  assert.ok((await prepare({ rnd: () => 0.5 })).length > 0);
});
