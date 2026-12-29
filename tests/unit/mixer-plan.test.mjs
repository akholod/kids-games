// Task mixer, choice of a round: shared/mixer/plan.js → planRound. Expected values: .pi/plan-mixer.md «plan.js», rules 1–6
// (worked out by hand from the rules, never from the output). MIXER_DIR = a scratch copy of shared/mixer (to prove a test red).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runs } from './amount.mjs';

const DIR = process.env.MIXER_DIR || fileURLToPath(new URL('../../shared/mixer', import.meta.url));
const { planRound } = await import(pathToFileURL(path.join(DIR, 'plan.js')).href);

const TODAY = '2026-12-28';
/** UTC day `n` days before TODAY; null = never. */
const ago = (n) => (n === null ? null : new Date(Date.parse(`${TODAY}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10));
/** Seeded generator (mulberry32). */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** A topic; tasks = { key: days ago | null }. */
const topic = (id, weak, last, tasks) => ({
  id,
  weak,
  lastDay: ago(last),
  tasks: Object.entries(tasks).map(([key, n]) => ({ key, lastDay: ago(n) })),
});
/** Tasks <id>1…<id>n with a fixed order: <id>1 was answered longest ago. */
const many = (id, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${id}${i + 1}`, 29 - i]));
const unfixed = (key, topicId, w, last = 2) => ({ key, topic: topicId, status: 'unfixed', w, lastDay: ago(last) });
const due = (key, topicId, dueAgo) => ({ key, topic: topicId, status: 'due', w: 1, dueDay: ago(dueAgo), lastDay: ago(dueAgo + 1) });
const source = (subject, topics, reviews = [], { slug = `${subject}-game`, lastAt = 1000 } = {}) => ({
  slug,
  subject,
  lastAt,
  topics,
  reviews,
});
const plan = (sources, opts = {}) => planRound({ sources, today: TODAY, rnd: seeded(1), ...opts });
const keys = (picks) => picks.map((p) => p.key);
const count = (list) => {
  const n = {};
  for (const x of list) n[x] = (n[x] || 0) + 1;
  return n;
};
const subjects = (picks) => count(picks.map((p) => p.subject));

/** Reviews r1…rn (w falling, so r1 goes first) of one topic with nothing else in it. */
const reviewsOnly = (subject, id, n, opts) =>
  source(
    subject,
    [topic(id, 1, 2, Object.fromEntries(Array.from({ length: n }, (_, i) => [`${id}${i + 1}`, 2])))],
    Array.from({ length: n }, (_, i) => unfixed(`${id}${i + 1}`, id, 20 - i)),
    opts,
  );

// ---------- The whole round ----------

test('4 subjects, 8 tasks: reviews first, then topics to 2 each; subjects take turns', () => {
  const picks = plan([
    source('sociales', [topic('s', 0.1, 3, many('s', 5))]), // score 0.2
    source('lengua', [topic('l', 0, 0, { l0: 2, ...many('l', 5) })], [unfixed('l0', 'l', 1)], { lastAt: 500 }),
    source('naturales', [topic('n', 0.5, 3, many('n', 5))]), // score 0.6
    source('math', [topic('m', 0, 0, { mx: 2, my: 9, ...many('m', 5) })], [due('my', 'm', 4), unfixed('mx', 'm', 1)], { lastAt: 100 }),
  ]);
  const p = (subject, t, key, why) => ({ slug: `${subject}-game`, subject, topic: t, key, why });
  assert.deepEqual(picks, [
    p('math', 'm', 'mx', 'mistake'),
    p('lengua', 'l', 'l0', 'mistake'),
    p('naturales', 'n', 'n1', 'topic'),
    p('sociales', 's', 's1', 'topic'),
    p('math', 'm', 'my', 'due'),
    p('lengua', 'l', 'l1', 'topic'),
    p('naturales', 'n', 'n2', 'topic'),
    p('sociales', 's', 's2', 'topic'),
  ]);
});

test('8 tasks by default, `size` changes it', () => {
  const sources = [source('math', [topic('m', 0, 0, many('m', 20))])];
  assert.equal(plan(sources).length, 8);
  assert.equal(plan(sources, { size: 3 }).length, 3);
  assert.equal(plan(sources, { size: 12 }).length, 12);
});

test('nothing started → []', () => {
  assert.deepEqual(plan([]), []);
  assert.deepEqual(plan([source('math', [])]), []);
  assert.deepEqual(plan([source('math', [topic('m', 1, null, {})])]), []);
  assert.deepEqual(plan([source('math', [topic('m', 1, null, many('m', 9))])], { subject: 'lengua' }), []);
});

test('fewer tasks than places → a shorter round with each task once', () => {
  const picks = plan([
    source('math', [topic('m', 0, 0, { m1: null, m2: 4 })], [unfixed('m2', 'm', 1)]),
    source('lengua', [topic('l', 0, 0, { l1: 1 })]),
  ]);
  assert.deepEqual(keys(picks).sort(), ['l1', 'm1', 'm2']);
});

test('the same key in two games is two tasks', () => {
  const picks = plan([
    source('math', [topic('t', 0, 0, { same: 1 })], [], { slug: 'math-exam' }),
    source('math', [topic('t', 0, 0, { same: 1 })], [], { slug: 'column-math' }),
  ]);
  assert.deepEqual(picks.map((p) => `${p.slug}:${p.key}`).sort(), ['column-math:same', 'math-exam:same']);
});

test('the input is not changed', () => {
  const sources = [
    source(
      'math',
      [topic('b', 0, 1, many('b', 4)), topic('a', 1, 9, { a1: 1, a2: null })],
      [unfixed('b2', 'b', 1), unfixed('b1', 'b', 7), due('b3', 'b', 1)],
    ),
    source('lengua', [topic('l', 0, 0, many('l', 3))]),
  ];
  const before = structuredClone(sources);
  assert.equal(plan(sources).length, 8);
  assert.deepEqual(sources, before);
});

// ---------- Reviews ----------

test('order of reviews: unfixed not today (w, key), due (oldest, key), unfixed answered today (w, key)', () => {
  const list = [
    unfixed('today-w1', 't', 1, 0),
    unfixed('today-w9', 't', 9, 0),
    due('due-new', 't', 0),
    due('due-old-b', 't', 5),
    due('due-old-a', 't', 5),
    unfixed('b-w2', 't', 2),
    unfixed('a-w2', 't', 2, 9),
    unfixed('z-w5', 't', 5, 1),
  ];
  const sources = [source('math', [topic('t', 1, 0, Object.fromEntries(list.map((r) => [r.key, 0])))], list)];
  const order = ['z-w5', 'a-w2', 'b-w2', 'due-old-a', 'due-old-b', 'due-new', 'today-w9', 'today-w1'];
  assert.deepEqual(keys(plan(sources)), order);
  assert.deepEqual(keys(plan(sources, { size: 4 })), order.slice(0, 4));
  assert.deepEqual(
    plan(sources).map((p) => p.why),
    ['mistake', 'mistake', 'mistake', 'due', 'due', 'due', 'mistake', 'mistake'],
  );
});

test('reviews of two games of a subject are one list', () => {
  const picks = plan(
    [
      source('math', [topic('t', 0, 0, { a1: 2, a3: 2 })], [unfixed('a1', 't', 1), unfixed('a3', 't', 3)], { slug: 'math-exam' }),
      source('math', [topic('t', 0, 0, { c2: 2 })], [unfixed('c2', 't', 2)], { slug: 'column-math' }),
    ],
    { size: 2 },
  );
  assert.deepEqual(keys(picks), ['a3', 'c2']);
});

test('an unfinished review is a mistake or due, never a topic task', () => {
  const picks = plan([
    source('math', [topic('m', 1, null, { m1: 1, m2: 1, m3: null })], [unfixed('m1', 'm', 1), due('m2', 'm', 1)]),
    source('lengua', [topic('l', 0, 0, many('l', 9))]),
  ]);
  const why = Object.fromEntries(picks.filter((p) => p.subject === 'math').map((p) => [p.key, p.why]));
  assert.deepEqual(why, { m1: 'mistake', m2: 'due', m3: 'topic' });
});

// ---------- Subjects ----------

test('without reviews: the 4 subjects with the best topic (weak + stale), best first', () => {
  const picks = plan([
    source('religion', [topic('r', 0.1, 3, many('r', 9))]), // 0.2
    source('math', [topic('m0', 0, 0, many('mz', 9)), topic('m', 0.9, 0, many('m', 9))]), // best of 0 and 0.9
    source('cultura', [topic('c', 0, 24, many('c', 9))]), // 0.8
    source('sociales', [topic('s', 0.2, null, many('s', 9))]), // never = 1 → 1.2
    source('lengua', [topic('l', 0.3, 3, many('l', 9))]), // 0.4
    source('english', [topic('e', 0.5, 15, many('e', 9))]), // 1.0
  ]);
  assert.deepEqual(
    picks.map((p) => p.subject),
    ['sociales', 'english', 'math', 'cultura', 'sociales', 'english', 'math', 'cultura'],
  );
});

test('subjects with reviews go before better topics', () => {
  const strong = ['math', 'english', 'lengua', 'naturales'].map((s) => source(s, [topic(s, 1, null, many(s, 9))]));
  const picks = plan([...strong, source('religion', [topic('r', 0, 0, { r1: 5 })], [due('r1', 'r', 0)])]);
  assert.deepEqual(
    picks.filter((p) => p.subject === 'religion').map((p) => p.why),
    ['due'],
  );
  assert.equal(Object.keys(subjects(picks)).length, 4);
});

test('reviews never push a chosen subject out: each of the 4 gets at least one task', () => {
  const picks = plan([
    reviewsOnly('math', 'm', 5, { lastAt: 1 }),
    reviewsOnly('english', 'e', 5, { lastAt: 2 }),
    reviewsOnly('lengua', 'l', 5, { lastAt: 3 }),
    source('naturales', [topic('n', 0, 0, many('n', 9))]),
  ]);
  assert.deepEqual(subjects(picks), { math: 3, english: 2, lengua: 2, naturales: 1 });
});

test('of 5 subjects with reviews the longest not practised go first, the freshest is left out', () => {
  const at = { math: 500, english: 100, lengua: 300, naturales: 400, cultura: 200 };
  const picks = plan(Object.entries(at).map(([s, lastAt]) => reviewsOnly(s, s, 2, { lastAt })));
  assert.deepEqual(
    picks.slice(0, 4).map((p) => p.subject),
    ['english', 'cultura', 'lengua', 'naturales'],
  );
  assert.deepEqual(subjects(picks), { english: 2, cultura: 2, lengua: 2, naturales: 2 });
});

test('a subject was practised when its latest game was', () => {
  const picks = plan([
    reviewsOnly('math', 'a', 1, { slug: 'math-exam', lastAt: 100 }),
    reviewsOnly('math', 'c', 1, { slug: 'column-math', lastAt: 900 }),
    reviewsOnly('lengua', 'l', 2, { lastAt: 500 }),
  ]);
  assert.equal(picks[0].subject, 'lengua');
});

test('equal subjects: rnd decides', () => {
  const five = ['math', 'english', 'lengua', 'naturales', 'cultura'];
  const seen = (sources) => new Set(Array.from({ length: 60 }, (_, i) => plan(sources, { rnd: seeded(i) })[0].subject));
  assert.deepEqual([...seen(five.map((s) => source(s, [topic(s, 0.5, 3, many(s, 5))])))].sort(), [...five].sort());
  assert.deepEqual([...seen(five.map((s) => reviewsOnly(s, s, 2)))].sort(), [...five].sort());
});

// ---------- Places ----------

test('3 subjects: at most 3 tasks each while the others have some', () => {
  const picks = plan([
    reviewsOnly('math', 'm', 6, { lastAt: 1 }),
    reviewsOnly('lengua', 'l', 1, { lastAt: 2 }),
    source('english', [topic('e', 0, 0, many('e', 9))]),
  ]);
  // lengua has one task only: math 3, lengua 1, english 3, then the caps are lifted for the 8th: a review of math
  assert.deepEqual(subjects(picks), { math: 4, lengua: 1, english: 3 });
  assert.deepEqual(keys(picks.filter((p) => p.subject === 'math')), ['m1', 'm2', 'm3', 'm4']);
});

test('3 subjects with enough tasks: 3 + 3 + 2, the caps hold', () => {
  const picks = plan([
    reviewsOnly('math', 'm', 6, { lastAt: 1 }),
    source('lengua', [topic('l', 0, 0, { lr: 2, ...many('l', 9) })], [unfixed('lr', 'l', 1)], { lastAt: 2 }),
    source('english', [topic('e', 0, 0, many('e', 9))]),
  ]);
  assert.deepEqual(subjects(picks), { math: 3, lengua: 3, english: 2 });
});

test('2 subjects: at most 4 each', () => {
  const picks = plan([reviewsOnly('math', 'm', 7), source('lengua', [topic('l', 0, 0, many('l', 9))])]);
  assert.deepEqual(subjects(picks), { math: 4, lengua: 4 });
});

test('caps lifted: remaining reviews first, then topics', () => {
  const picks = plan([
    source(
      'math',
      [topic('m', 0, 0, { r1: 2, r2: 2, r3: 2, r4: 2, ...many('m', 9) })],
      [1, 2, 3, 4].map((n) => unfixed(`r${n}`, 'm', 9 - n)),
    ),
    source('lengua', [topic('l', 0, 0, { l1: 1 })]),
    source('english', [topic('e', 0, 0, { e1: 1 })]),
  ]);
  assert.deepEqual(subjects(picks), { math: 6, lengua: 1, english: 1 });
  assert.deepEqual(keys(picks.filter((p) => p.subject === 'math')), ['r1', 'r2', 'r3', 'r4', 'm1', 'm2']);
});

test('one subject fills the whole round, chosen or the only one', () => {
  const math = reviewsOnly('math', 'm', 9);
  const other = source('lengua', [topic('l', 1, null, many('l', 9))]);
  const first8 = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'];
  assert.deepEqual(keys(plan([math])), first8);
  assert.deepEqual(keys(plan([other, math], { subject: 'math' })), first8);
});

// ---------- Topics ----------

test('topics by weak + stale; each topic once, then from the start', () => {
  const picks = plan(
    [
      source('lengua', [
        topic('low', 0.1, 3, many('low', 5)), // 0.2
        topic('old', 0, 60, many('old', 5)), // stale stops at 30 days → 1, not 2
        topic('weak', 0.3, 27, many('weak', 5)), // 0.3 + 0.9 = 1.2
      ]),
    ],
    { size: 5 },
  );
  assert.deepEqual(keys(picks), ['weak1', 'old1', 'low1', 'weak2', 'old2']);
});

test('a used-up topic is skipped', () => {
  const picks = plan([source('lengua', [topic('a', 1, 9, { a1: 1 }), topic('b', 0, 0, many('b', 9))])], { size: 4 });
  assert.deepEqual(count(picks.map((p) => p.topic)), { a: 1, b: 3 });
});

test('in a topic: never answered first, then the longest ago', () => {
  const picks = plan([source('lengua', [topic('a', 0, 0, { recent: 1, never: null, oldest: 10, middle: 5 })])]);
  assert.deepEqual(keys(picks), ['never', 'oldest', 'middle', 'recent']);
});

test('equal topics and equal tasks: rnd decides', () => {
  const sources = [
    source(
      'lengua',
      ['a', 'b', 'c'].map((id) => topic(id, 0.5, 3, { [`${id}1`]: null, [`${id}2`]: null })),
    ),
  ];
  const first = new Set(Array.from({ length: 80 }, (_, i) => plan(sources, { rnd: seeded(i), size: 1 })[0].key));
  assert.deepEqual([...first].sort(), ['a1', 'a2', 'b1', 'b2', 'c1', 'c2']);
});

// ---------- Order of the round ----------

test('a big subject is spread out; it repeats only when nothing else is left', () => {
  const picks = plan([
    reviewsOnly('math', 'm', 6, { lastAt: 1 }),
    source('lengua', [topic('l', 0, 0, { l1: 1 })]),
    source('english', [topic('e', 0.9, 0, { e1: 1 })]),
  ]);
  assert.deepEqual(keys(picks), ['m1', 'e1', 'm2', 'l1', 'm3', 'm4', 'm5', 'm6']);
});

test('one subject: topics take turns, a topic of another game counts as another one', () => {
  const game = (slug, id, w) =>
    source('math', [topic('t', 0, 0, { [`${id}1`]: 2, [`${id}2`]: 2 })], [unfixed(`${id}1`, 't', w), unfixed(`${id}2`, 't', w - 1)], {
      slug,
    });
  assert.deepEqual(keys(plan([game('math-exam', 'a', 9), game('column-math', 'c', 5)])), ['a1', 'c1', 'a2', 'c2']);
});

// ---------- `first`: the subject that opens the round (.pi/plan-island-1.md «Mixer») ----------

test('first: a subject that would be left out is in the round and opens it', () => {
  const at = { math: 500, english: 100, lengua: 300, naturales: 400, cultura: 200 };
  const sources = Object.entries(at).map(([s, lastAt]) => reviewsOnly(s, s, 2, { lastAt }));
  assert.equal(subjects(plan(sources)).math, undefined);
  const picks = plan(sources, { first: 'math' });
  assert.equal(picks[0].subject, 'math');
  assert.deepEqual(subjects(picks), { math: 2, english: 2, cultura: 2, lengua: 2 });
});

test('first: a chosen subject only comes to the front, the same tasks are asked', () => {
  const sources = [
    reviewsOnly('math', 'm', 6, { lastAt: 1 }),
    source('lengua', [topic('l', 0, 0, { l1: 1 })]),
    source('english', [topic('e', 0.9, 0, { e1: 1 })]),
  ];
  assert.deepEqual(keys(plan(sources, { first: 'lengua' })), ['l1', 'm1', 'e1', 'm2', 'm3', 'm4', 'm5', 'm6']);
  assert.deepEqual(keys(plan(sources, { first: 'math' })), ['m1', 'e1', 'm2', 'l1', 'm3', 'm4', 'm5', 'm6']);
});

test('first: a round of one task is of that subject', () => {
  const sources = [reviewsOnly('math', 'm', 3), source('lengua', [topic('l', 0, 0, many('l', 3))])];
  assert.deepEqual(keys(plan(sources, { size: 1 })), ['m1']);
  assert.deepEqual(keys(plan(sources, { size: 1, first: 'lengua' })), ['l1']);
});

// ---------- Any input ----------

const ALL = ['math', 'english', 'lengua', 'naturales', 'sociales', 'cultura', 'religion'];

/** Random history: 0–7 subjects, some with two games, topics of 0–6 tasks, some of the tasks unfixed / due. */
const randomSources = (rnd) => {
  const int = (n) => Math.floor(rnd() * n);
  const day = () => (rnd() < 0.3 ? null : int(30));
  const reviewRate = [0, 0.15, 0.6][int(3)];
  const out = [];
  for (const subject of ALL.filter(() => rnd() < 0.55)) {
    for (let g = 0; g <= (rnd() < 0.25 ? 1 : 0); g++) {
      const reviews = [];
      const topics = Array.from({ length: 1 + int(3) }, (_, t) => {
        const tasks = Object.fromEntries(Array.from({ length: int(7) }, (_, i) => [`t${t}/${i}`, day()]));
        for (const [key, last] of Object.entries(tasks)) {
          if (last === null || rnd() >= reviewRate) continue;
          reviews.push(rnd() < 0.5 ? unfixed(key, `t${t}`, 1 + int(4), last) : due(key, `t${t}`, int(9)));
        }
        return topic(`t${t}`, rnd(), day(), tasks);
      });
      out.push(source(subject, topics, reviews, { slug: `${subject}-${g}`, lastAt: int(5) }));
    }
  }
  return out;
};

/** Neighbours of one group that no order can avoid. */
const forced = (groups) => Math.max(0, 2 * Math.max(...Object.values(count(groups))) - groups.length - 1);
/** The same when the first one is given: another big group has one place less to stand in. */
const forcedAfter = (first, groups) =>
  Math.max(0, ...Object.entries(count(groups)).map(([group, n]) => 2 * n - groups.length - (group === first ? 1 : 0)));
const repeats = (groups) => groups.filter((g, i) => i > 0 && g === groups[i - 1]).length;

test('any input: length, no duplicates, 3–4 subjects, caps, reviews before topics, no avoidable neighbours', () => {
  const met = { four: 0, short: 0, single: 0, over: 0 };
  for (let seed = 1; seed <= runs(3000, 600); seed++) {
    const make = seeded(seed);
    const sources = randomSources(make);
    const size = make() < 0.6 ? 8 : 1 + Math.floor(make() * 12);
    const before = structuredClone(sources);
    const picks = planRound({ sources, today: TODAY, rnd: seeded(seed), size });
    const msg = `seed ${seed}, size ${size}`;
    assert.deepEqual(sources, before, `${msg}: input changed`);
    assert.deepEqual(planRound({ sources, today: TODAY, rnd: seeded(seed), size }), picks, `${msg}: not repeatable`);

    /** `slug|key` → what the round must say about the task */
    const all = new Map();
    for (const s of sources) {
      for (const t of s.topics)
        for (const { key } of t.tasks) all.set(`${s.slug}|${key}`, { slug: s.slug, subject: s.subject, topic: t.id, key, why: 'topic' });
      for (const r of s.reviews) all.get(`${s.slug}|${r.key}`).why = r.status === 'due' ? 'due' : 'mistake';
    }
    const total = count([...all.values()].map((t) => t.subject));
    const available = Object.keys(total).length;
    const got = subjects(picks);

    const ids = picks.map((p) => `${p.slug}|${p.key}`);
    assert.equal(new Set(ids).size, ids.length, `${msg}: a task twice`);
    for (const [i, p] of picks.entries()) assert.deepEqual(p, all.get(ids[i]), `${msg}: pick ${i}`);

    // with more than 4 subjects the four chosen ones may have few tasks: at least what the four smallest have
    const least = Object.values(total)
      .sort((a, b) => a - b)
      .slice(0, 4)
      .reduce((a, b) => a + b, 0);
    assert.ok(picks.length <= size && picks.length >= Math.min(size, least), `${msg}: length ${picks.length}`);

    assert.ok(Object.keys(got).length <= 4, `${msg}: more than 4 subjects`);
    // every chosen subject has a task (a round shorter than 4 has no place for four)
    assert.equal(Object.keys(got).length, Math.min(4, available, size), `${msg}: ${Object.keys(got).length} of ${available} subjects`);

    const cap = available >= 3 ? 3 : available === 2 ? 4 : size;
    if (Object.values(got).some((n) => n > cap)) {
      met.over++;
      for (const [s, n] of Object.entries(got)) assert.ok(n >= Math.min(cap, total[s]), `${msg}: cap lifted while ${s} had tasks`);
    }

    for (const s of new Set(picks.filter((p) => p.why === 'topic').map((p) => p.subject))) {
      const left = [...all].filter(([id, t]) => t.subject === s && t.why !== 'topic' && !ids.includes(id));
      assert.equal(left.length, 0, `${msg}: a topic task of ${s} before its reviews`);
    }

    if (picks.length) {
      const groups = picks.map((p) => (available === 1 ? `${p.slug}|${p.topic}` : p.subject));
      assert.equal(repeats(groups), forced(groups), `${msg}: neighbours ${groups}`);
    }
    if (available >= 4 && Object.keys(got).length === 4) met.four++;
    if (picks.length < size) met.short++;
    if (available === 1) met.single++;
  }
  // the generator really reaches the interesting inputs
  for (const [name, n] of Object.entries(met)) assert.ok(n >= runs(50, 10), `only ${n} inputs of kind «${name}»`);
});

test('a rnd stuck at an end still gives a full round', () => {
  const sources = ALL.map((s) => source(s, [topic(s, 0.5, 3, many(s, 5))]));
  for (const rnd of [() => 0, () => 0.999999]) {
    const picks = plan(sources, { rnd });
    assert.equal(picks.length, 8);
    assert.equal(new Set(keys(picks)).size, 8);
  }
});

test('any input with `first`: it opens the round, the other rules stay; not started, null or nothing → no effect', () => {
  let brought = 0;
  for (let seed = 1; seed <= runs(2000, 300); seed++) {
    const make = seeded(seed);
    const sources = randomSources(make);
    const size = make() < 0.6 ? 8 : 1 + Math.floor(make() * 12);
    const round = (extra) => planRound({ sources, today: TODAY, rnd: seeded(seed), size, ...extra });
    const plain = round({});
    const total = count(sources.flatMap((s) => s.topics.flatMap((t) => t.tasks.map(() => s.subject))));
    const available = Object.keys(total);
    assert.deepEqual(round({ first: null }), plain, `seed ${seed}: null`);
    assert.deepEqual(round({ first: undefined }), plain, `seed ${seed}: undefined`);
    for (const first of ALL) {
      const msg = `seed ${seed}, size ${size}, first ${first}`;
      const picks = round({ first });
      if (!available.includes(first)) {
        assert.deepEqual(picks, plain, msg);
        continue;
      }
      assert.equal(picks[0].subject, first, msg);
      if (!plain.some((p) => p.subject === first)) brought++;
      assert.equal(new Set(picks.map((p) => `${p.slug}|${p.key}`)).size, picks.length, `${msg}: a task twice`);
      const got = subjects(picks);
      assert.equal(Object.keys(got).length, Math.min(4, available.length, size), `${msg}: subjects`);
      const cap = available.length >= 3 ? 3 : available.length === 2 ? 4 : size;
      if (Object.values(got).some((n) => n > cap))
        for (const [s, n] of Object.entries(got)) assert.ok(n >= Math.min(cap, total[s]), `${msg}: cap lifted while ${s} had tasks`);
      if (available.length > 1) {
        const groups = picks.map((p) => p.subject);
        assert.equal(repeats(groups), forcedAfter(first, groups), `${msg}: neighbours ${groups}`);
      }
    }
  }
  assert.ok(brought > runs(100, 15), `a left out subject was brought in only ${brought} times`);
});
