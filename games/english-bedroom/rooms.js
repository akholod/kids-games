// English «Bedroom» — pure engine of the two speaking tasks (no DOM, no network, no Math.random: `rnd` is injected).
// Part 1 «guess the room»: the rooms (the teacher's 4 + random ones), questions parsed from child / ASR speech, answers,
// the computer's own questions. Part 2 «I'm sorry for breaking…»: the role-play script and a lenient line matcher.
// Loads via <script src="rooms.js"> or require('./rooms.js'); either way the API lands on globalThis.EBRooms.
// Plan: .pi/plan-english-bedroom.md. Types: types/english-bedroom.d.ts.
'use strict';

(() => {
  const ATTEMPTS = 600;

  /** @param {number} lo @param {number} hi @param {() => number} rnd inclusive */
  const int = (lo, hi, rnd) => lo + Math.min(Math.floor(rnd() * (hi - lo + 1)), hi - lo);
  /** @template T @param {T[]} arr @param {() => number} rnd */
  const pick = (arr, rnd) => arr[Math.min(Math.floor(rnd() * arr.length), arr.length - 1)];
  /** @template T @param {T[]} arr @param {() => number} rnd */
  const shuffle = (arr, rnd) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.min(Math.floor(rnd() * (i + 1)), i);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  // ───────────────────────────── vocabulary ─────────────────────────────

  /** @type {Record<string, EBThing>} */
  const THINGS = {
    bed: { en: 'bed', plural: false, an: false },
    rug: { en: 'rug', plural: false, an: false },
    guitar: { en: 'guitar', plural: false, an: false },
    speaker: { en: 'speaker', plural: false, an: false },
    'alarm-clock': { en: 'alarm clock', plural: false, an: true },
    lights: { en: 'lights', plural: true, an: false },
    photos: { en: 'photos', plural: true, an: false },
    cushions: { en: 'cushions', plural: true, an: false },
    hammock: { en: 'hammock', plural: false, an: false },
    futon: { en: 'futon', plural: false, an: false },
    'bunk-beds': { en: 'bunk beds', plural: true, an: false },
    chair: { en: 'chair', plural: false, an: false },
    desk: { en: 'desk', plural: false, an: false },
    window: { en: 'window', plural: false, an: false },
    door: { en: 'door', plural: false, an: false },
    cupboard: { en: 'cupboard', plural: false, an: false },
    tablet: { en: 'tablet', plural: false, an: false },
    book: { en: 'book', plural: false, an: false },
  };

  /** @type {Record<string, { en: string }>} */
  const PREPS = {
    above: { en: 'above' },
    behind: { en: 'behind' },
    between: { en: 'between' },
    'in-front-of': { en: 'in front of' },
    'next-to': { en: 'next to' },
  };

  /** The things random rooms are made of (one sleeping thing + the rest). */
  const SLEEP_THINGS = ['bed', 'bunk-beds', 'futon', 'hammock'];
  const OTHER_THINGS = ['cushions', 'alarm-clock', 'photos', 'rug', 'guitar', 'speaker', 'lights', 'chair', 'desk', 'window'];
  const POOL_THINGS = [...SLEEP_THINGS, ...OTHER_THINGS];
  /** The 8 words of the teacher's list: «Have you got a …?» is asked about these only. */
  const HAVE_THINGS = ['bed', 'rug', 'guitar', 'speaker', 'alarm-clock', 'lights', 'photos', 'cushions'];

  /** @param {string} thing @param {string} prep @param {string} ref @param {string} [ref2] @returns {EBRel} */
  const R = (thing, prep, ref, ref2) => (ref2 ? { thing, prep, ref, ref2 } : { thing, prep, ref });

  /** Every relation random rooms (and the computer's questions) may use — a finite set, so the audio is finite too. */
  const REL_POOL = [
    R('lights', 'above', 'bed'),
    R('lights', 'above', 'window'),
    R('lights', 'above', 'desk'),
    R('photos', 'above', 'bed'),
    R('photos', 'above', 'desk'),
    R('hammock', 'above', 'rug'),
    R('speaker', 'above', 'desk'),
    R('speaker', 'behind', 'chair'),
    R('guitar', 'behind', 'desk'),
    R('guitar', 'behind', 'chair'),
    R('alarm-clock', 'behind', 'speaker'),
    R('alarm-clock', 'between', 'bed', 'desk'),
    R('guitar', 'between', 'bed', 'window'),
    R('guitar', 'between', 'bed', 'desk'),
    R('rug', 'between', 'bed', 'desk'),
    R('chair', 'between', 'desk', 'window'),
    R('chair', 'between', 'bed', 'desk'),
    R('speaker', 'between', 'bed', 'window'),
    R('rug', 'in-front-of', 'bed'),
    R('rug', 'in-front-of', 'window'),
    R('chair', 'in-front-of', 'desk'),
    R('chair', 'in-front-of', 'window'),
    R('desk', 'in-front-of', 'window'),
    R('bed', 'in-front-of', 'window'),
    R('hammock', 'in-front-of', 'window'),
    R('futon', 'in-front-of', 'window'),
    R('guitar', 'in-front-of', 'bed'),
    R('alarm-clock', 'next-to', 'bed'),
    R('alarm-clock', 'next-to', 'speaker'),
    R('guitar', 'next-to', 'bed'),
    R('guitar', 'next-to', 'bunk-beds'),
    R('guitar', 'next-to', 'hammock'),
    R('guitar', 'next-to', 'futon'),
    R('guitar', 'next-to', 'desk'),
    R('speaker', 'next-to', 'chair'),
    R('speaker', 'next-to', 'bed'),
    R('hammock', 'next-to', 'window'),
    R('desk', 'next-to', 'window'),
    R('bunk-beds', 'next-to', 'desk'),
    R('bunk-beds', 'next-to', 'window'),
    R('futon', 'next-to', 'rug'),
    R('chair', 'next-to', 'desk'),
    R('chair', 'next-to', 'bed'),
    R('rug', 'next-to', 'bed'),
  ];

  /** @param {EBRel | EBQuestion} rel */
  const relKey = (rel) =>
    rel.prep === 'between' ? `${rel.thing}|between|${[rel.ref, rel.ref2].sort().join('+')}` : `${rel.thing}|${rel.prep}|${rel.ref}`;

  /** @template T @param {T} o @returns {T} */
  const deepFreeze = (o) => {
    if (o && typeof o === 'object') {
      Object.freeze(o);
      for (const v of Object.values(o)) deepFreeze(v);
    }
    return o;
  };

  /** The 4 rooms of the teacher's speaking sheet (A–D). */
  const EXAM_ROOMS = deepFreeze(
    /** @type {EBRoom[]} */ ([
      {
        id: 'A',
        things: ['bed', 'cushions', 'alarm-clock', 'photos', 'rug', 'window'],
        rel: [R('alarm-clock', 'next-to', 'bed')],
      },
      {
        id: 'B',
        things: ['bunk-beds', 'guitar', 'speaker', 'lights', 'desk', 'chair', 'window'],
        rel: [R('lights', 'above', 'window'), R('guitar', 'next-to', 'bunk-beds')],
      },
      {
        id: 'C',
        things: ['futon', 'hammock', 'photos', 'guitar', 'rug', 'window'],
        rel: [R('guitar', 'next-to', 'hammock')],
      },
      {
        id: 'D',
        things: ['bed', 'cushions', 'lights', 'speaker', 'alarm-clock', 'rug', 'chair', 'window'],
        rel: [R('lights', 'above', 'bed'), R('speaker', 'behind', 'chair'), R('speaker', 'next-to', 'chair')],
      },
    ]),
  );

  // ───────────────────────────── texts ─────────────────────────────

  /** «a bed», «an alarm clock», «lights». @param {string} key */
  const thingText = (key) => {
    const t = THINGS[key];
    if (!t) throw new Error(`EBRooms: unknown thing ${key}`);
    return t.plural ? t.en : `${t.an ? 'an' : 'a'} ${t.en}`;
  };
  /** «the bed». @param {string} key */
  const theText = (key) => `the ${THINGS[key].en}`;

  /** @param {EBRel | EBQuestion} rel */
  const relText = (rel) => {
    const base = `${theText(rel.ref)}${rel.ref2 ? ` and ${theText(rel.ref2)}` : ''}`;
    return `the ${THINGS[rel.thing].en} ${PREPS[rel.prep].en} ${base}`;
  };

  /** Canonical English text of a question. @param {EBQuestion} q */
  const questionText = (q) => {
    if (q.kind === 'guess') return `I know! It is Room ${q.room}!`;
    if (q.kind === 'has') {
      const t = THINGS[q.thing];
      if (q.have) return `Have you got ${thingText(q.thing)}?`;
      return t.plural ? `Are there ${t.en}?` : `Is there ${thingText(q.thing)}?`;
    }
    if (q.there) {
      const base = `${q.ref ? `the ${THINGS[q.ref].en}` : ''}${q.ref2 ? ` and the ${THINGS[q.ref2].en}` : ''}`;
      return `${THINGS[q.thing].plural ? 'Are' : 'Is'} there ${thingText(q.thing)} ${PREPS[q.prep].en} ${base}?`;
    }
    const verb = THINGS[q.thing].plural ? 'Are' : 'Is';
    return `${verb} ${relText(q)}?`;
  };

  /** @param {string} id */
  const guessLine = (id) => `I know! It is Room ${id}!`;

  // ───────────────────────────── answers ─────────────────────────────

  /** @param {string} a */
  const isYes = (a) => /^yes/i.test(a);

  /** The relations a room's picture shows: its own plus «between X and Y» = also «next to X» and «next to Y».
   *  @param {EBRoom} room @returns {EBRel[]} */
  const shownRels = (room) =>
    room.rel.flatMap((r) => (r.prep === 'between' ? [r, R(r.thing, 'next-to', r.ref), R(r.thing, 'next-to', r.ref2 || r.ref)] : [r]));

  /** The same picture said the other way round. @type {Record<string, string>} */
  const REVERSE = { 'next-to': 'next-to', behind: 'in-front-of', 'in-front-of': 'behind' };

  /** Does the room hold this relation? («next to» both ways, «behind» = «in front of» the other way round, «between» in either order, «between» implies «next to».)
   *  @param {EBRoom} room @param {EBRel | EBQuestion} rel */
  const holds = (room, rel) => {
    if (!room.things.includes(rel.thing)) return false;
    const key = relKey(rel);
    const back = REVERSE[rel.prep];
    const swapped = back ? relKey(R(rel.ref, back, rel.thing)) : '';
    return shownRels(room).some((r) => {
      const k = relKey(r);
      return k === key || (swapped && k === swapped);
    });
  };

  /** Can these relations of one room be drawn together in a flat side view? One relation per thing, except the D-style pair
   *  (behind / in front of + next to, same thing and place); no chains; different things never share a place. @param {EBRel[]} rels */
  const compatible = (rels) => {
    for (let i = 0; i < rels.length; i++)
      for (let j = i + 1; j < rels.length; j++) {
        const a = rels[i];
        const b = rels[j];
        if (a.thing !== b.thing) continue;
        const preps = [a.prep, b.prep].sort().join();
        const pair = preps === 'behind,next-to' || preps === 'in-front-of,next-to';
        if (!(pair && a.ref === b.ref && !a.ref2 && !b.ref2)) return false;
      }
    // no chains (a thing placed relative to something that is itself placed)
    const placed = new Set(rels.map((r) => r.thing));
    if (rels.some((r) => placed.has(r.ref) || (r.ref2 && placed.has(r.ref2)))) return false;
    // different things never share a place (stacked things on one ref touch each other: window included)
    for (let i = 0; i < rels.length; i++)
      for (let j = i + 1; j < rels.length; j++) {
        if (rels[i].thing === rels[j].thing) continue;
        const a = [rels[i].ref, rels[i].ref2];
        if ([rels[j].ref, rels[j].ref2].some((k) => k && a.includes(k))) return false;
      }
    return true;
  };

  /** The spoken answer of the room to a question. @param {EBRoom} room @param {EBQuestion} q */
  const answer = (room, q) => {
    if (q.kind === 'guess') return room.id === q.room ? 'Yes, it is! Great job!' : "No, it isn't!";
    if (q.kind === 'has') {
      const yes = room.things.includes(q.thing);
      if (q.have) return yes ? 'Yes, I have.' : "No, I haven't.";
      const pl = THINGS[q.thing].plural;
      return yes ? (pl ? 'Yes, there are.' : 'Yes, there is.') : pl ? "No, there aren't." : "No, there isn't.";
    }
    const yes = holds(room, q);
    const pl = THINGS[q.thing].plural;
    if (q.there) return yes ? (pl ? 'Yes, there are.' : 'Yes, there is.') : pl ? "No, there aren't." : "No, there isn't.";
    return yes ? (pl ? 'Yes, they are.' : 'Yes, it is.') : pl ? "No, they aren't." : "No, it isn't.";
  };

  /** Rooms still possible after the asked questions, with the answers heard.
   *  @param {EBRoom[]} rooms @param {{ q: EBQuestion, answer?: string, yes?: boolean }[]} asked */
  const left = (rooms, asked) =>
    rooms.filter((room) =>
      asked.every((a) => {
        if (a.q.kind === 'guess') return true;
        const yes = typeof a.yes === 'boolean' ? a.yes : isYes(a.answer || '');
        return isYes(answer(room, a.q)) === yes;
      }),
    );

  // ───────────────────────────── identification ─────────────────────────────

  /** The questions that can tell these rooms apart. @param {EBRoom[]} rooms @returns {EBQuestion[]} */
  const usefulQuestions = (rooms) => {
    /** @type {EBQuestion[]} */
    const qs = [];
    const things = new Set();
    for (const r of rooms) for (const t of r.things) things.add(t);
    for (const thing of things) qs.push({ kind: 'has', thing, form: THINGS[thing].plural ? 'are' : 'is', ok: true });
    const seen = new Set();
    for (const r of rooms)
      for (const rel of r.rel) {
        const k = relKey(rel);
        if (seen.has(k)) continue;
        seen.add(k);
        qs.push({ kind: 'rel', ...rel, form: THINGS[rel.thing].plural ? 'are' : 'is', ok: true });
      }
    return qs;
  };

  /** The most yes/no questions needed to find any of the rooms (adaptive decision tree); Infinity = two rooms are
   *  indistinguishable. @param {EBRoom[]} rooms */
  const minQuestions = (rooms) => {
    const qs = usefulQuestions(rooms);
    /** @type {Map<string, number>} */
    const memo = new Map();
    /** @param {EBRoom[]} set @returns {number} */
    const depth = (set) => {
      if (set.length <= 1) return 0;
      const key = set
        .map((r) => r.id)
        .sort()
        .join('');
      const hit = memo.get(key);
      if (hit !== undefined) return hit;
      let best = Number.POSITIVE_INFINITY;
      for (const q of qs) {
        const yes = set.filter((r) => isYes(answer(r, q)));
        if (yes.length === 0 || yes.length === set.length) continue;
        const no = set.filter((r) => !yes.includes(r));
        best = Math.min(best, 1 + Math.max(depth(yes), depth(no)));
      }
      memo.set(key, best);
      return best;
    };
    return depth(rooms);
  };

  /** Pairs of rooms with the same things that differ only by a relation. @param {EBRoom[]} rooms */
  const relOnlyPairs = (rooms) => {
    /** @type {[string, string][]} */
    const out = [];
    for (let i = 0; i < rooms.length; i++)
      for (let j = i + 1; j < rooms.length; j++) {
        const a = [...rooms[i].things].sort().join();
        const b = [...rooms[j].things].sort().join();
        if (a !== b) continue;
        const ra = rooms[i].rel.map(relKey).sort().join();
        const rb = rooms[j].rel.map(relKey).sort().join();
        if (ra !== rb) out.push([rooms[i].id, rooms[j].id]);
      }
    return out;
  };

  /** Relations of the pool whose things are all in the set. @param {string[]} things */
  const eligibleRels = (things) =>
    REL_POOL.filter((r) => things.includes(r.thing) && things.includes(r.ref) && (!r.ref2 || things.includes(r.ref2)));

  /** @param {number} lo @param {number} hi @param {() => number} rnd */
  const randomThings = (lo, hi, rnd) => {
    const n = int(lo, hi, rnd);
    const sleep = [pick(SLEEP_THINGS, rnd)];
    if (sleep[0] === 'futon' && rnd() < 0.5) sleep.push('hammock');
    const rest = shuffle([...OTHER_THINGS], rnd).slice(0, Math.max(0, n - sleep.length));
    return [...sleep, ...rest];
  };

  /** Four random rooms: 5–7 things each, ≥ 1 relation each, every room found by ≤ 4 yes/no questions and at least one
   *  pair of rooms told apart only by a relation (so a preposition question is needed). A room's relations can be drawn
   *  together (`compatible`). `accept(room)` (optional, e.g. the picture check) must pass for every room.
   *  @param {() => number} rnd @param {(room: EBRoom) => boolean} [accept] @returns {EBRoom[]} */
  const makeRooms = (rnd, accept) => {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const base = randomThings(5, 7, rnd);
      const el = eligibleRels(base);
      if (el.length < 2) continue;
      const [r1, r2] = shuffle([...el], rnd);
      const extras = el.filter((r) => r !== r1 && r !== r2);
      /** @param {EBRel} first */
      const relsWith = (first) => {
        const rel = [first];
        const more = extras.filter((e) => compatible([first, e]));
        if (more.length && rnd() < 0.4) rel.push(pick(more, rnd));
        return rel;
      };
      /** @type {{ things: string[], rel: EBRel[] }[]} */
      const rooms = [
        { things: [...base], rel: relsWith(r1) },
        { things: [...base], rel: relsWith(r2) },
      ];
      // a pair must differ by a relation only: neither room may hold the other's own relation
      if (holds({ id: 'A', things: base, rel: rooms[0].rel }, r2) || holds({ id: 'A', things: base, rel: rooms[1].rel }, r1)) continue;
      let bad = false;
      for (let k = 0; k < 2 && !bad; k++) {
        const things = randomThings(5, 7, rnd);
        const rels = eligibleRels(things);
        if (!rels.length) {
          bad = true;
          break;
        }
        const rel = [pick(rels, rnd)];
        const more = rels.filter((o) => relKey(o) !== relKey(rel[0]) && compatible([rel[0], o]));
        if (more.length && rnd() < 0.4) rel.push(pick(more, rnd));
        rooms.push({ things, rel });
      }
      if (bad) continue;
      shuffle(rooms, rnd);
      const made = /** @type {EBRoom[]} */ (rooms.map((r, i) => ({ id: 'ABCD'[i], things: r.things, rel: r.rel })));
      if (minQuestions(made) > 4) continue;
      if (relOnlyPairs(made).length < 1) continue;
      if (accept && !made.every((r) => accept(r))) continue;
      return made;
    }
    throw new Error('EBRooms.makeRooms: no valid rooms found');
  };

  /** The computer's questions for role «answer»: 3–4 that identify the room among `rooms`; each with the expected short
   *  answer. Every question is from the finite phrase set.
   *  @param {EBRoom} room @param {EBRoom[]} rooms @param {() => number} rnd
   *  @returns {EBPlanStep[]} */
  const askPlan = (room, rooms, rnd) => {
    /** @type {EBQuestion[]} */
    const pool = usefulQuestions(rooms).map((q) =>
      q.kind === 'has' && HAVE_THINGS.includes(q.thing) && rnd() < 0.25 ? { ...q, have: true } : q,
    );
    const inRooms = new Set(rooms.flatMap((r) => r.things));
    const decoyThings = shuffle(
      POOL_THINGS.filter((t) => !inRooms.has(t)),
      rnd,
    ).slice(0, 2);
    for (const thing of decoyThings) pool.push({ kind: 'has', thing, form: THINGS[thing].plural ? 'are' : 'is', ok: true });
    const used = new Set(rooms.flatMap((r) => r.rel.map(relKey)));
    for (const rel of shuffle(
      REL_POOL.filter((r) => !used.has(relKey(r))),
      rnd,
    ).slice(0, 2))
      pool.push({ kind: 'rel', ...rel, form: THINGS[rel.thing].plural ? 'are' : 'is', ok: true });

    /** @param {EBQuestion[]} qs */
    const toSteps = (qs) =>
      qs.map((q) => {
        const expected = answer(room, q);
        return { q, text: questionText(q), expected, answer: expected };
      });
    /** @param {EBQuestion} q @param {EBRoom[]} cand */
    const splits = (q, cand) => {
      const a = cand.filter((r) => isYes(answer(r, q)) === isYes(answer(room, q)));
      return a.length < cand.length ? a : null;
    };
    /** @param {EBQuestion} q */
    const sig = (q) => (q.kind === 'has' ? `has|${q.thing}` : q.kind === 'rel' ? relKey(q) : 'guess');

    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      let cand = rooms.slice();
      /** @type {EBQuestion[]} */
      const steps = [];
      const taken = new Set();
      while (cand.length > 1 && steps.length < 4) {
        const options = pool.filter((q) => !taken.has(sig(q)) && splits(q, cand));
        if (!options.length) break;
        const q = pick(options, rnd);
        taken.add(sig(q));
        steps.push(q);
        cand = /** @type {EBRoom[]} */ (splits(q, cand));
      }
      if (cand.length > 1) continue;
      let guard = 0;
      while (steps.length < 3 && guard++ < 50) {
        const options = pool.filter((q) => !taken.has(sig(q)));
        if (!options.length) break;
        const q = pick(options, rnd);
        taken.add(sig(q));
        steps.splice(int(0, steps.length, rnd), 0, q);
      }
      if (steps.length < 3) continue;
      const out = toSteps(steps);
      const yes = out.filter((s) => isYes(s.expected)).length;
      // a mix of yes and no answers makes a better exercise (tried first; accepted late when it never happens)
      if ((yes === 0 || yes === out.length) && attempt < ATTEMPTS / 2) continue;
      return out;
    }
    throw new Error('EBRooms.askPlan: cannot identify the room');
  };

  // ───────────────────────────── lenient parsing ─────────────────────────────

  /** Lowercase words only: no punctuation, no apostrophes («it's» → «its», «isn't» → «isnt»). @param {string} text */
  const norm = (text) =>
    String(text ?? '')
      .toLowerCase()
      .replace(/[’‘`´]/g, "'")
      .replace(/'/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  /** @type {Record<string, { sg: string[], pl: string[] }>} */
  const ALIASES = {
    bed: { sg: ['bed', 'bad'], pl: ['beds'] },
    rug: { sg: ['rug', 'rag', 'rog'], pl: ['rugs'] },
    guitar: { sg: ['guitar', 'gitar', 'guittar', 'getar', 'guiter', 'guitaar'], pl: ['guitars'] },
    speaker: { sg: ['speaker', 'speeker', 'spiker', 'spika'], pl: ['speakers'] },
    'alarm-clock': {
      sg: ['alarm clock', 'alarmclock', 'alarm', 'clock', 'a larm clock'],
      pl: ['alarm clocks', 'alarmclocks', 'alarms', 'clocks'],
    },
    lights: { sg: ['light', 'lite'], pl: ['lights', 'lites', 'lighs'] },
    photos: { sg: ['photo', 'foto'], pl: ['photos', 'fotos', 'photographs'] },
    cushions: { sg: ['cushion', 'cushin', 'cushun', 'cushon'], pl: ['cushions', 'cushons', 'kushions'] },
    hammock: { sg: ['hammock', 'hamock', 'hamok', 'hammok'], pl: ['hammocks', 'hamocks'] },
    futon: { sg: ['futon', 'footon', 'futton', 'futo'], pl: ['futons', 'footons'] },
    'bunk-beds': {
      sg: ['bunk bed', 'bunkbed', 'bunk bad'],
      pl: ['bunk beds', 'bunkbeds', 'bunk bets', 'bunk bats', 'bunk'],
    },
    chair: { sg: ['chair', 'chare', 'share', 'cheer'], pl: ['chairs'] },
    desk: { sg: ['desk', 'dask'], pl: ['desks'] },
    window: { sg: ['window', 'windo', 'widow'], pl: ['windows'] },
    door: { sg: ['door', 'dore'], pl: ['doors'] },
    cupboard: { sg: ['cupboard', 'cup board', 'cubboard'], pl: ['cupboards', 'cup boards'] },
    tablet: { sg: ['tablet', 'tablit'], pl: ['tablets'] },
    book: { sg: ['book', 'buk'], pl: ['books'] },
  };

  /** @type {{ words: string[], key: string, pl: boolean }[]} */
  const THING_ALIASES = [];
  for (const [key, { sg, pl }] of Object.entries(ALIASES)) {
    for (const w of sg) THING_ALIASES.push({ words: w.split(' '), key, pl: false });
    for (const w of pl) THING_ALIASES.push({ words: w.split(' '), key, pl: true });
  }
  THING_ALIASES.sort((a, b) => b.words.length - a.words.length);

  /** @type {{ words: string[], key: string }[]} */
  const PREP_ALIASES = [];
  /** @param {string} key @param {string[]} forms */
  const prepForms = (key, forms) => {
    for (const f of forms) PREP_ALIASES.push({ words: f.split(' '), key });
  };
  prepForms('above', ['above', 'abov', 'abuv', 'a bove']);
  prepForms('behind', ['behind', 'be hind', 'behine', 'behinds']);
  prepForms('between', ['between', 'in between', 'betwen', 'betwin', 'beetween', 'be tween', 'bitween']);
  prepForms('in-front-of', [
    'in front of',
    'in front off',
    'in front to',
    'in front a',
    'in the front of',
    'infront of',
    'infront',
    'in front',
  ]);
  prepForms('next-to', ['next to', 'next too', 'next 2', 'nexto', 'nextto', 'beside', 'besides', 'next']);
  PREP_ALIASES.sort((a, b) => b.words.length - a.words.length);

  /** @param {string[]} t @param {string[]} words @param {number} i */
  const at = (t, words, i) => words.every((w, k) => t[i + k] === w);

  const DETS = new Set(['the', 'a', 'an', 'any', 'some', 'one', 'this', 'my', 'your']);
  const THERE = new Set(['there', 'their', 'ther', 'thare', 'theyre']);
  const IS = new Set(['is', 'iz', 'his']);
  const ARE = new Set(['are', 'ar', 'r']);

  /** Skip determiners from i; return the first a/an seen. @param {string[]} t @param {number} i */
  const skipDets = (t, i) => {
    /** @type {string} */
    let article = '';
    let det = '';
    while (i < t.length && DETS.has(t[i])) {
      if ((t[i] === 'a' || t[i] === 'an') && !article) article = t[i];
      if (!det) det = t[i];
      i++;
    }
    return { i, article, det };
  };

  /** @param {string[]} t @param {number} i */
  const thingAt = (t, i) => {
    for (const a of THING_ALIASES) if (at(t, a.words, i)) return { key: a.key, pl: a.pl, next: i + a.words.length };
    return null;
  };
  /** @param {string[]} t @param {number} i */
  const prepAt = (t, i) => {
    for (const a of PREP_ALIASES) if (at(t, a.words, i)) return { key: a.key, next: i + a.words.length };
    return null;
  };

  const FILLERS = [
    /\b(hello|hi|please|okay|ok|um|uh|erm|ehm|well|ready|alright|right)\b/g,
    /\blets play( the game)?\b/g,
    /\blet us play( the game)?\b/g,
    /\bin (your|the|my) (bed ?)?room\b(?! (a|b|c|d|ay|eh|hey|bee|be|see|sea|dee|di)\b)/g,
  ];

  /** @param {string} text */
  const clean = (text) => {
    let s = norm(text)
      .replace(/\bisthere\b/g, 'is there')
      .replace(/\barethere\b/g, 'are there');
    for (const re of FILLERS) s = s.replace(re, ' ');
    return s.replace(/\s+/g, ' ').trim();
  };

  const LETTERS = {
    A: ['a', 'ay', 'eh', 'hey', 'ei'],
    B: ['b', 'bee', 'be', 'bea', 'bi'],
    C: ['c', 'see', 'sea', 'si', 'cee'],
    D: ['d', 'dee', 'di'],
  };
  /** @param {string} w */
  const letterOf = (w) => {
    for (const [id, forms] of Object.entries(LETTERS)) if (forms.includes(w)) return id;
    return '';
  };

  /** Canonical form check shared by has / rel. @param {string} thing @param {boolean} wordPl */
  const formOk = (thing, wordPl) => wordPl === THINGS[thing].plural;

  /** The place after a preposition: «the bed», «the bed and the desk» (between). @param {string[]} t @param {string} prep
   *  @param {number} i @returns {{ ref: string, ref2?: string } | null} */
  const refsAt = (t, prep, i) => {
    const ref = thingAt(t, skipDets(t, i).i);
    if (!ref) return null;
    if (prep !== 'between') return t[ref.next] === 'and' ? null : { ref: ref.key }; // «next to the bed and the door» = not understood
    if (t[ref.next] !== 'and') return null;
    const ref2 = thingAt(t, skipDets(t, ref.next + 1).i);
    return ref2 ? { ref: ref.key, ref2: ref2.key } : null;
  };

  /** @param {string[]} t @param {number} i @param {'is' | 'are'} head
   *  @param {boolean} have */
  const parseHas = (t, i, head, have) => {
    const d = skipDets(t, i);
    const th = thingAt(t, d.i);
    if (!th) return null;
    const canon = THINGS[th.key].plural ? 'are' : 'is';
    const form = have ? canon : head;
    let ok = formOk(th.key, th.pl) && form === canon;
    if (ok && !THINGS[th.key].plural && d.article) ok = d.article === (THINGS[th.key].an ? 'an' : 'a');
    /** @type {EBQuestion} */
    let q = { kind: 'has', thing: th.key, form, ok };
    if (have) q.have = true;
    // «Are there lights above the bed?» keeps its place
    const p = have ? null : prepAt(t, th.next);
    const refs = p && refsAt(t, p.key, p.next);
    if (p && !refs) return null; // a place we cannot read: never answer as a plain «has»
    if (p && refs) q = { kind: 'rel', thing: th.key, prep: p.key, ...refs, there: true, form, ok };
    if (!ok) q.fix = questionText({ ...q, form: canon, ok: true });
    return q;
  };

  /** @param {string[]} t @returns {EBQuestion | null} */
  const parseQuestionTokens = (t) => {
    const s = t.join(' ');
    // Have you got a …? / Do you have …?
    const hv = /(?:^| )(?:have you got|do you have|have you|you have got|you got|you have)(?: got)? (.+)$/.exec(s);
    if (hv) {
      const q = parseHas(hv[1].split(' '), 0, 'is', true);
      if (q) return q;
    }
    // Is there …? / Are there …? / Is the X above the Y?
    for (let h = 0; h < Math.min(t.length, 4); h++) {
      const head = IS.has(t[h]) ? 'is' : ARE.has(t[h]) ? 'are' : '';
      if (!head) continue;
      const i = h + 1;
      if (THERE.has(t[i])) {
        const q = parseHas(t, i + 1, head, false);
        if (q) return q;
        continue;
      }
      const d = skipDets(t, i);
      const th = thingAt(t, d.i);
      if (!th) continue;
      const p = prepAt(t, th.next);
      if (!p) {
        // «is the guitar» = «is there a guitar» heard wrongly (only when it starts the sentence)
        const q = h === 0 && th.next >= t.length ? parseHas(t, i, head, false) : null; // «Are the cushions on the bed?» stays null
        if (q) return q;
        continue;
      }
      const refs = refsAt(t, p.key, p.next);
      if (!refs) continue;
      /** @type {EBQuestion} */
      const q = { kind: 'rel', thing: th.key, prep: p.key, ...refs, form: head, ok: true };
      const canon = THINGS[th.key].plural ? 'are' : 'is';
      q.ok = head === canon && formOk(th.key, th.pl);
      if (!q.ok) q.fix = questionText({ ...q, form: canon, ok: true });
      return q;
    }
    // It is Room C!
    for (let i = 0; i < t.length - 1; i++) {
      if (['room', 'rooms', 'rum', 'roon', 'roomb'].includes(t[i])) {
        const id = letterOf(t[i + 1]);
        if (id) return { kind: 'guess', room: id, ok: true };
        if (t[i] === 'roomb') return { kind: 'guess', room: 'B', ok: true };
      }
    }
    const m = /^(?:i know )?(?:it is|its|is it) (\w+)$/.exec(s);
    if (m && letterOf(m[1])) return { kind: 'guess', room: letterOf(m[1]), ok: true };
    return null;
  };

  /** Understand a question said by a child (or heard by speech recognition); null = not a question we know.
   *  @param {string} text @returns {EBQuestion | null} */
  const parseQuestion = (text) => {
    const s = clean(text);
    if (!s) return null;
    return parseQuestionTokens(s.split(' '));
  };

  /** The best reading among several recognition alternatives: a right question beats a «Casi», that beats nothing; ties
   *  keep the recogniser's order. @param {string[]} texts @returns {(EBQuestion & { heard: string }) | null} */
  const bestQuestion = (texts) => {
    /** @type {(EBQuestion & { heard: string }) | null} */
    let best = null;
    let bestScore = 0;
    for (const text of texts || []) {
      const q = parseQuestion(text);
      if (!q) continue;
      const score = q.ok ? 2 : 1;
      if (score > bestScore) {
        best = { ...q, heard: text };
        bestScore = score;
      }
    }
    return best;
  };

  // short answers

  /** @param {string} text */
  const parseShort = (text) => {
    const s = norm(text)
      .replace(/\b(oh|well|um|uh|erm|ehm)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!s) return null;
    const neg = /\b(isnt|arent|havent|aint|not|nope|nah)\b|\bno\b|\bdont\b/.test(s) || s === 'know';
    const pos = /\b(yes|yeah|yea|yep|yup|yas|ya|sure|ok|okay)\b|^of course$/.test(s);
    /** @type {'there is'|'there are'|'it is'|'they are'|'i have'|null} */
    let form = null;
    if (/\b(they are|theyre|they arent|they r|they not)\b|\btheyre\b/.test(s)) form = 'they are';
    else if (/\b(there are|there r|their are|there arent|there are not|there ar)\b/.test(s)) form = 'there are';
    else if (/\b(there is|theres|there isnt|there is not|their is|there iz|there s)\b/.test(s)) form = 'there is';
    else if (/\b(it is|its|it isnt|it is not|it s)\b/.test(s)) form = 'it is';
    else if (/\b(i have|ive|i havent|i have not|have|havent|i hav)\b/.test(s)) form = 'i have';
    if (/\b(dont know|do not know|dunno|not sure|unsure|no idea|maybe|perhaps)\b/.test(s)) return null;
    if (!neg && !pos && !form) return null;
    // «no», or a negative verb, wins; a bare form («there is») is a yes
    return { yes: !neg, form };
  };

  /** @param {string[]} texts */
  const bestShort = (texts) => {
    /** @type {(NonNullable<ReturnType<typeof parseShort>> & { heard: string }) | null} */
    let best = null;
    let bestScore = 0;
    for (const text of texts || []) {
      const p = parseShort(text);
      if (!p) continue;
      const score = p.form ? 2 : 1;
      if (score > bestScore) {
        best = { ...p, heard: text };
        bestScore = score;
      }
    }
    return best;
  };

  /** Compare what was said with the expected spoken answer («Yes, there is.»).
   *  ok = the yes/no is right and a said form is not wrong; exact = a form was said too.
   *  @param {string} expected @param {string[]} texts */
  const checkShort = (expected, texts) => {
    const want = parseShort(expected);
    if (!want) throw new Error(`EBRooms.checkShort: bad expected «${expected}»`);
    /** @param {string | null} f */
    const family = (f) => (f === 'they are' ? 'it is' : f);
    let best = { ok: false, yes: /** @type {boolean | null} */ (null), exact: false, heard: '' };
    let bestScore = -1;
    for (const text of texts || []) {
      const got = parseShort(text);
      if (!got) continue;
      const yesOk = got.yes === want.yes;
      const formWrong = got.form !== null && family(got.form) !== family(want.form);
      const ok = yesOk && !formWrong;
      const exact = ok && got.form !== null;
      const score = (ok ? 4 : 0) + (exact ? 2 : 0) + (yesOk ? 1 : 0);
      if (score > bestScore) {
        best = { ok, yes: got.yes, exact, heard: text };
        bestScore = score;
      }
    }
    return best;
  };

  // ───────────────────────────── part 2: sorry ─────────────────────────────

  const SORRY_THINGS = ['guitar', 'alarm-clock', 'speaker', 'chair', 'lights', 'bed', 'tablet'];
  const HELPERS = ['mum', 'dad', 'brother', 'sister', 'grandad', 'grandma', 'friend', 'teacher'];

  /** @param {string} thing */
  const sorryLine = (thing) => `Oh no! I'm sorry for breaking your ${THINGS[thing].en}.`;
  /** @param {string} thing */
  const repairLine = (thing) => (THINGS[thing].plural ? "Let's repair them." : "Let's repair it.");
  /** @param {string} helper */
  const helperLine = (helper) => `Good idea! Maybe my ${helper} can help.`;
  const WORRY_LINE = "Don't worry!";

  /** The role-play: A breaks a thing, B says don't worry, A offers to repair, B suggests a helper.
   *  `role` = the child's part; `mine` marks the child's turns.
   *  @param {() => number} rnd @param {'A'|'B'} role */
  const sorryScript = (rnd, role) => {
    if (role !== 'A' && role !== 'B') throw new Error(`EBRooms.sorryScript: bad role ${role}`);
    const thing = pick(SORRY_THINGS, rnd);
    const helper = pick(HELPERS, rnd);
    const plural = THINGS[thing].plural;
    /** @type {[ 'A'|'B', string, string[] ][]} */
    const lines = [
      ['A', sorryLine(thing), ['sorry', 'breaking', THINGS[thing].en]],
      ['B', WORRY_LINE, ["don't worry"]],
      ['A', repairLine(thing), ['repair', plural ? 'them' : 'it']],
      ['B', helperLine(helper), ['good idea', 'maybe', helper, 'help']],
    ];
    return lines.map(([who, line, keys]) => ({ who, line, keys, mine: who === role, thing, helper }));
  };

  /** Spoken variants (ASR spellings, child speech) of each key word; tested on the normalised text.
   *  @type {Record<string, RegExp>} */
  const KEY_TESTS = {
    sorry: /\b(sorry|sori|sory|sorri|sorrie|soory|sorrys)\b/,
    breaking: /\b(breaking|brakeing|braking|breakin|brakin|breaking|break|brake|breaks|breaked|breakink|brekin)\b/,
    "don't worry": /\b(dont|donut|dun|do not|donot|doesnt)\b.*\b(worry|worri|wory|worrie|worried|worrying|warry|wary)\b/,
    repair: /\b(repair|repairs|repairing|repaired|repear|ripair|rapair|repare|rapare|repire)\b/,
    it: /\b(it|its|eat|id|at)\b/,
    them: /\b(them|dem|then|they)\b/,
    'good idea': /\b(good|gud|goods|great)\b.*\b(idea|ideas|idear|ideer|aidea|ideia)\b/,
    maybe: /\b(maybe|may be|maybee|mabe|mayby|maybi)\b/,
    help: /\b(help|helps|helping|hep|helped)\b/,
    guitar: /\b(guitar|guitars|gitar|guittar|getar|guiter|guitaar)\b/,
    'alarm clock': /\b(alarm|alarmclock|clock|clocks|alarms)\b/,
    speaker: /\b(speaker|speakers|speeker|spiker|spika)\b/,
    chair: /\b(chair|chairs|chare|share|cheer|chairs)\b/,
    lights: /\b(lights|light|lites|lighs|lies)\b/,
    bed: /\b(bed|beds|bad|bet)\b/,
    tablet: /\b(tablet|tablets|table|tablit)\b/,
    mum: /\b(mum|mom|mam|mummy|mommy|mother|mama|mamma|mumma)\b/,
    dad: /\b(dad|daddy|dads|dud|father|papa)\b/,
    brother: /\b(brother|brothers|bro|brudder|brotha|brother's)\b/,
    sister: /\b(sister|sisters|cister|sista|sistar)\b/,
    grandad: /\b(grandad|granddad|grandpa|grand dad|grandfather|granddat|granpa|grandpap|grandaad)\b/,
    grandma: /\b(grandma|grandmother|granny|grand ma|grandmum|grandmom|granma|nan|nana)\b/,
    friend: /\b(friend|friends|fren|frend|freind)\b/,
    teacher: /\b(teacher|teachers|tea cher|ticher|titcher|techer)\b/,
  };

  /** Which key words of an expected line are not in what was said.
   *  @param {string | { line: string, keys: string[] }} expected a script turn (or just its line)
   *  @param {string} text @returns {{ ok: boolean, missing: string[] }} */
  const matchLine = (expected, text) => {
    const keys = typeof expected === 'string' ? keysOfLine(expected) : expected.keys;
    const s = ` ${norm(text)} `.replace(/\s+/g, ' ').trim();
    const missing = keys.filter((k) => {
      const re = KEY_TESTS[k];
      if (!re) throw new Error(`EBRooms.matchLine: unknown key ${k}`);
      return !re.test(s);
    });
    return { ok: missing.length === 0, missing };
  };

  /** Key words of a line built by the script. @param {string} line */
  const keysOfLine = (line) => {
    const l = line.toLowerCase();
    if (l.includes("don't worry")) return ["don't worry"];
    if (l.includes('sorry'))
      return ['sorry', 'breaking', SORRY_THINGS.map((k) => THINGS[k].en).find((en) => l.includes(`your ${en}.`)) || ''];
    if (l.includes('repair')) return ['repair', l.includes('them') ? 'them' : 'it'];
    if (l.includes('good idea')) return ['good idea', 'maybe', HELPERS.find((h) => l.includes(`my ${h} `)) || '', 'help'];
    throw new Error(`EBRooms.matchLine: unknown line «${line}»`);
  };

  /** The best of several recognition alternatives for a line. @param {Parameters<typeof matchLine>[0]} expected
   *  @param {string[]} texts */
  const bestLine = (expected, texts) => {
    let best = { ok: false, missing: /** @type {string[]} */ ([]), text: '' };
    let found = false;
    for (const text of texts || []) {
      const m = matchLine(expected, text);
      if (!found || m.missing.length < best.missing.length) {
        best = { ...m, text };
        found = true;
      }
    }
    if (!found) best = { ...matchLine(expected, ''), text: '' };
    return best;
  };

  // ───────────────────────────── audio phrases ─────────────────────────────

  /** @type {string[] | null} */
  let phrases = null;
  /** Every English sentence the game may say (to record as clips). */
  const buildPhrases = () => {
    /** @type {Set<string>} */
    const out = new Set();
    for (const key of Object.keys(THINGS)) out.add(questionText({ kind: 'has', thing: key, form: 'is', ok: true }));
    for (const key of HAVE_THINGS) out.add(questionText({ kind: 'has', thing: key, form: 'is', ok: true, have: true }));
    for (const rel of [...REL_POOL, ...EXAM_ROOMS.flatMap((r) => r.rel)])
      out.add(questionText({ kind: 'rel', ...rel, form: 'is', ok: true }));
    for (const a of [
      'Yes, there is.',
      "No, there isn't.",
      'Yes, there are.',
      "No, there aren't.",
      'Yes, it is.',
      "No, it isn't.",
      'Yes, they are.',
      "No, they aren't.",
      'Yes, I have.',
      "No, I haven't.",
      'Yes, it is! Great job!',
      "No, it isn't!",
    ])
      out.add(a);
    for (const id of 'ABCD') out.add(guessLine(id));
    for (const thing of SORRY_THINGS) {
      out.add(sorryLine(thing));
      out.add(repairLine(thing));
    }
    out.add(WORRY_LINE);
    for (const h of HELPERS) out.add(helperLine(h));
    return [...out];
  };

  const api = {
    THINGS,
    PREPS,
    POOL_THINGS,
    HAVE_THINGS,
    REL_POOL,
    EXAM_ROOMS,
    SORRY_THINGS,
    HELPERS,
    get PHRASES() {
      if (!phrases) phrases = buildPhrases();
      return phrases.slice();
    },
    thingText,
    relText,
    questionText,
    guessLine,
    relKey,
    isYes,
    makeRooms,
    minQuestions,
    relOnlyPairs,
    parseQuestion,
    bestQuestion,
    answer,
    left,
    askPlan,
    parseShort,
    bestShort,
    checkShort,
    sorryScript,
    matchLine,
    bestLine,
  };
  /** @type {any} */ (globalThis).EBRooms = api;
})();
