'use strict';

// EBRooms contract: .pi/plan-english-bedroom.md «Engine rooms.js» + the teacher's speaking sheet
// (books/english/SPEAKING (2).pdf, worked examples 1 and 2) + the teacher's chuleta for Part 2.
// Expected values come from those documents, never from the engine's output.

const test = require('node:test');
const assert = require('node:assert/strict');
const { runs } = require('./amount.mjs');

require('../../games/english-bedroom/rooms.js');
const R = globalThis.EBRooms;

const seeded = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const room = (id) => R.EXAM_ROOMS.find((r) => r.id === id);
const ask = (id, text) => {
  const q = R.parseQuestion(text);
  assert.ok(q, `parses: ${text}`);
  return R.answer(room(id), q);
};
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

// ---------- parseQuestion ----------

test('parseQuestion: «Is there a/an X?», «Are there X?», «Have you got a X?» = has, with the form', () => {
  const cases = [
    ['Is there a bed in your bedroom?', 'bed', 'is'],
    ['Is there a guitar?', 'guitar', 'is'],
    ['Is there an alarm clock?', 'alarm-clock', 'is'],
    ['Is there a hammock?', 'hammock', 'is'],
    ['Is there a futon?', 'futon', 'is'],
    ['Is there a speaker?', 'speaker', 'is'],
    ['Is there a rug?', 'rug', 'is'],
    ['Is there a chair?', 'chair', 'is'],
    ['Are there lights?', 'lights', 'are'],
    ['Are there cushions in your bedroom?', 'cushions', 'are'],
    ['Are there photos?', 'photos', 'are'],
    ['Are there bunk beds?', 'bunk-beds', 'are'],
    ['Have you got a rug in your bedroom?', 'rug', 'is'],
  ];
  for (const [text, thing, form] of cases) {
    const q = R.parseQuestion(text);
    assert.ok(q, text);
    assert.deepEqual(pick(q, ['kind', 'thing', 'ok']), { kind: 'has', thing, ok: true }, text);
    if (!text.startsWith('Have')) assert.equal(q.form, form, text);
  }
});

test('parseQuestion: messy child / ASR text (case, no punctuation, greetings, «in your bedroom») still parses', () => {
  const cases = [
    ['hello lets play is there a bed in your bedroom', 'bed'],
    ["Hello! Let's play! Is there a bed in your bedroom?", 'bed'], // the sheet's opening line
    ['IS THERE A GUITAR', 'guitar'],
    ['  is   there   an   alarm   clock  ', 'alarm-clock'],
    ['are there lights.', 'lights'],
    ['Are there cushions in your bedroom', 'cushions'],
  ];
  for (const [text, thing] of cases) {
    const q = R.parseQuestion(text);
    assert.ok(q, text);
    assert.equal(q.kind, 'has', text);
    assert.equal(q.thing, thing, text);
    assert.equal(q.ok, true, text);
  }
});

test('parseQuestion: a wrong form is understood but ok:false with the correct question in fix', () => {
  const cases = [
    // a vs an
    ['Is there a alarm clock?', 'alarm-clock', 'Is there an alarm clock?'],
    ['Is there an rug?', 'rug', 'Is there a rug?'],
    ['Is there an guitar?', 'guitar', 'Is there a guitar?'],
    // is there + plural
    ['Is there lights?', 'lights', 'Are there lights?'], // the plan's own UI example «Casi: Are there lights?»
    ['Is there a cushions?', 'cushions', 'Are there cushions?'],
    ['Is there bunk beds?', 'bunk-beds', 'Are there bunk beds?'],
    ['Is there a bunk bed?', 'bunk-beds', 'Are there bunk beds?'],
    // are there + singular
    ['Are there a guitar?', 'guitar', 'Is there a guitar?'],
    ['Are there alarm clock?', 'alarm-clock', 'Is there an alarm clock?'],
    // are there + a singular word of a plural thing
    ['Are there cushion?', 'cushions', 'Are there cushions?'],
  ];
  for (const [text, thing, fix] of cases) {
    const q = R.parseQuestion(text);
    assert.ok(q, text);
    assert.equal(q.kind, 'has', text);
    assert.equal(q.thing, thing, text);
    assert.equal(q.ok, false, text);
    assert.equal(q.fix, fix, text);
  }
});

test('parseQuestion: «Is the X <prep> the Y?» = rel, incl. between … and …', () => {
  const cases = [
    ['Is the guitar next to the bed?', { thing: 'guitar', prep: 'next-to', ref: 'bed' }],
    ['is the speaker behind the chair', { thing: 'speaker', prep: 'behind', ref: 'chair' }],
    ['Is the rug in front of the window?', { thing: 'rug', prep: 'in-front-of', ref: 'window' }],
    ['Is the alarm clock next to the bed?', { thing: 'alarm-clock', prep: 'next-to', ref: 'bed' }],
    ['Is the guitar next to the bunk beds?', { thing: 'guitar', prep: 'next-to', ref: 'bunk-beds' }],
    ['Are the lights above the bed?', { thing: 'lights', prep: 'above', ref: 'bed' }],
    ['Is the guitar between the bed and the door?', { thing: 'guitar', prep: 'between', ref: 'bed', ref2: 'door' }],
    // the sheet's example 2 says «behind a chair»
    ['Is the speaker behind a chair?', { thing: 'speaker', prep: 'behind', ref: 'chair' }],
  ];
  for (const [text, want] of cases) {
    const q = R.parseQuestion(text);
    assert.ok(q, text);
    assert.equal(q.kind, 'rel', text);
    assert.deepEqual(pick(q, ['thing', 'prep', 'ref', 'ref2']), want, text);
    assert.equal(q.ok, true, text);
  }
});

test('parseQuestion: «Is the» + plural thing is understood, ok:false, fix «Are the …?»', () => {
  const q = R.parseQuestion('Is the lights above the bed?');
  assert.deepEqual(pick(q || {}, ['kind', 'thing', 'prep', 'ref', 'ok', 'fix']), {
    kind: 'rel',
    thing: 'lights',
    prep: 'above',
    ref: 'bed',
    ok: false,
    fix: 'Are the lights above the bed?',
  });
});

test("parseQuestion: guesses — «It is Room C», «It's room see», «I know! It is Room A!», ASR letter names", () => {
  const cases = [
    ['I know! It is Room C!', 'C'],
    ["It's Room D!", 'D'],
    ['it is room b', 'B'],
    ['is it room a', 'A'],
    ['room see', 'C'],
    ["it's room sea", 'C'],
    ['it is room bee', 'B'],
    ['it is room dee', 'D'],
    ['it is room hey', 'A'],
    ['its room eh', 'A'],
  ];
  for (const [text, id] of cases) {
    assert.deepEqual(pick(R.parseQuestion(text) || {}, ['kind', 'room']), { kind: 'guess', room: id }, text);
  }
});

test('parseQuestion: not a question of the game → null', () => {
  for (const text of ['', '   ', 'banana', 'what is your name', 'hello', "let's play", 'Is there a crocodile?']) {
    assert.equal(R.parseQuestion(text), null, JSON.stringify(text));
  }
});

// ---------- EXAM_ROOMS = the 4 rooms of the teacher's sheet ----------

test('EXAM_ROOMS: four rooms A–D', () => {
  assert.deepEqual(
    R.EXAM_ROOMS.map((r) => r.id),
    ['A', 'B', 'C', 'D'],
  );
});

// Every row: the sheet's picture description or a worked example of the sheet.
test('EXAM_ROOMS: things match the sheet (has / has not)', () => {
  const has = {
    A: ['bed', 'cushions', 'alarm-clock', 'photos', 'rug', 'window'],
    B: ['bunk-beds', 'guitar', 'speaker', 'lights', 'desk', 'chair', 'window'],
    C: ['futon', 'hammock', 'photos', 'guitar', 'rug', 'window'],
    D: ['bed', 'cushions', 'lights', 'speaker', 'alarm-clock', 'rug', 'chair', 'window'],
  };
  // Example 1: bed? no → not A, D (so B and C have no «bed»); guitar? yes → B or C; lights? no → not B; hammock → C.
  // Example 2: cushions? yes → A or D (B, C have none); speaker? yes → not A.
  const hasNot = {
    A: ['guitar', 'speaker', 'lights', 'hammock', 'futon', 'bunk-beds'],
    B: ['bed', 'cushions', 'hammock', 'futon'],
    C: ['bed', 'bunk-beds', 'lights', 'cushions', 'speaker', 'alarm-clock'],
    D: ['guitar', 'hammock', 'futon', 'bunk-beds', 'photos'],
  };
  for (const id of 'ABCD') {
    const things = room(id).things;
    for (const t of has[id]) assert.ok(things.includes(t), `Room ${id} has ${t}`);
    for (const t of hasNot[id]) assert.ok(!things.includes(t), `Room ${id} has no ${t}`);
  }
});

test('EXAM_ROOMS: relations from the plan and the sheet', () => {
  const rel = (id, thing, prep, ref) => room(id).rel.some((r) => r.thing === thing && r.prep === prep && r.ref === ref);
  assert.ok(rel('D', 'lights', 'above', 'bed'), 'D: lights above the bed');
  assert.ok(rel('D', 'speaker', 'behind', 'chair'), 'D: speaker behind the chair');
  assert.ok(rel('B', 'lights', 'above', 'window'), 'B: lights above the window');
  assert.ok(rel('B', 'guitar', 'next-to', 'bunk-beds'), 'B: guitar next to the bunk beds');
  assert.ok(rel('C', 'guitar', 'next-to', 'hammock'), 'C: guitar next to the hammock');
  assert.ok(rel('A', 'alarm-clock', 'next-to', 'bed'), 'A: alarm clock next to the bed');
  for (const r of R.EXAM_ROOMS) {
    for (const x of r.rel) {
      assert.ok(r.things.includes(x.thing), `${r.id}: ${x.thing} of a rel is in the room`);
      assert.ok(r.things.includes(x.ref), `${r.id}: ${x.ref} of a rel is in the room`);
    }
  }
});

// ---------- answer ----------

test('answer: has questions on the sheet rooms (Is there / Are there)', () => {
  assert.equal(ask('C', 'Is there a bed in your bedroom?'), "No, there isn't.");
  assert.equal(ask('A', 'Is there a bed?'), 'Yes, there is.');
  assert.equal(ask('B', 'Is there a bed?'), "No, there isn't."); // bunk beds are not «a bed» (example 1)
  assert.equal(ask('C', 'Is there a guitar?'), 'Yes, there is.');
  assert.equal(ask('C', 'Is there a hammock?'), 'Yes, there is.');
  assert.equal(ask('C', 'Are there lights?'), "No, there aren't.");
  assert.equal(ask('B', 'Are there lights?'), 'Yes, there are.');
  assert.equal(ask('B', 'Are there bunk beds?'), 'Yes, there are.');
  assert.equal(ask('A', 'Are there bunk beds?'), "No, there aren't.");
  assert.equal(ask('D', 'Are there cushions in your bedroom?'), 'Yes, there are.');
  assert.equal(ask('D', 'Is there a speaker?'), 'Yes, there is.');
  assert.equal(ask('A', 'Is there a speaker?'), "No, there isn't.");
  assert.equal(ask('A', 'Is there an alarm clock?'), 'Yes, there is.');
});

test("answer: «Have you got …?» → Yes, I have. / No, I haven't.", () => {
  assert.equal(ask('A', 'Have you got a rug in your bedroom?'), 'Yes, I have.');
  assert.equal(ask('C', 'Have you got a speaker?'), "No, I haven't.");
});

test("answer: «Is the X <prep> the Y?» → Yes, it is. / No, it isn't.", () => {
  assert.equal(ask('D', 'Is the speaker behind the chair?'), 'Yes, it is.');
  assert.equal(ask('D', 'Is the speaker behind a chair?'), 'Yes, it is.'); // example 2
  assert.equal(ask('B', 'Is the guitar next to the bunk beds?'), 'Yes, it is.');
  assert.equal(ask('C', 'Is the guitar next to the hammock?'), 'Yes, it is.');
  assert.equal(ask('A', 'Is the alarm clock next to the bed?'), 'Yes, it is.');
  assert.equal(ask('B', 'Is the guitar next to the hammock?'), "No, it isn't."); // wrong ref
  assert.equal(ask('D', 'Is the speaker above the chair?'), "No, it isn't."); // wrong prep
  assert.equal(ask('A', 'Is the guitar next to the bed?'), "No, it isn't."); // no guitar at all
  assert.equal(ask('B', 'Is the guitar between the bed and the door?'), "No, it isn't.");
});

test("answer: «Are the lights …?» (plural) → Yes, they are. / No, they aren't.", () => {
  assert.equal(ask('D', 'Are the lights above the bed?'), 'Yes, they are.');
  assert.equal(ask('B', 'Are the lights above the bed?'), "No, they aren't."); // B: above the window
  assert.equal(ask('B', 'Are the lights above the window?'), 'Yes, they are.');
});

test('answer: the same place said the other way round gets the same answer («behind» ↔ «in front of»)', () => {
  assert.equal(ask('D', 'Is the speaker behind the chair?'), 'Yes, it is.');
  assert.equal(ask('D', 'Is the chair in front of the speaker?'), 'Yes, it is.');
  assert.equal(ask('D', 'Is the speaker in front of the chair?'), "No, it isn't.");
  assert.equal(ask('D', 'Is the chair behind the speaker?'), "No, it isn't.");
  assert.equal(ask('A', 'Is the chair in front of the speaker?'), "No, it isn't.");
});

test('answer: example 2 — «Are there lights above the bed?» in Room D → Yes, there are.', () => {
  assert.equal(ask('D', 'Are there lights above the bed?'), 'Yes, there are.');
});

// Regression: «Are there / Is there X <prep> the Y?» keeps the place (the sheet's own example-2 question).
test('answer: «Are there lights above the bed?» in Room B → No (its lights are above the window)', () => {
  assert.equal(ask('B', 'Are there lights above the bed?'), "No, there aren't.");
  assert.equal(ask('C', 'Is there a guitar next to the bed?'), "No, there isn't."); // C: guitar next to the hammock
});

// ---------- left ----------

test('left: worked example 1 of the sheet narrows A–D to Room C step by step', () => {
  const steps = [
    ['Is there a bed in your bedroom?', "No, there isn't.", ['B', 'C']],
    ['Is there a guitar?', 'Yes, there is.', ['B', 'C']],
    ['Are there lights?', "No, there aren't.", ['C']],
    ['Is there a hammock?', 'Yes, there is.', ['C']],
  ];
  const asked = [];
  for (const [text, reply, ids] of steps) {
    asked.push({ q: R.parseQuestion(text), answer: reply });
    assert.deepEqual(
      R.left(R.EXAM_ROOMS, asked).map((r) => r.id),
      ids,
      text,
    );
  }
});

test('left: worked example 2 of the sheet narrows to Room D', () => {
  const asked = [{ q: R.parseQuestion('Are there cushions in your bedroom?'), answer: 'Yes, there are.' }];
  assert.deepEqual(
    R.left(R.EXAM_ROOMS, asked).map((r) => r.id),
    ['A', 'D'],
  );
  asked.push({ q: R.parseQuestion('Is there a speaker?'), answer: 'Yes, there is.' });
  assert.deepEqual(
    R.left(R.EXAM_ROOMS, asked).map((r) => r.id),
    ['D'],
  );
});

test('left: no questions → all rooms; contradictory answers → none', () => {
  assert.deepEqual(
    R.left(R.EXAM_ROOMS, []).map((r) => r.id),
    ['A', 'B', 'C', 'D'],
  );
  const asked = [
    { q: R.parseQuestion('Is there a hammock?'), answer: 'Yes, there is.' },
    { q: R.parseQuestion('Is there a futon?'), answer: "No, there isn't." },
  ];
  assert.deepEqual(R.left(R.EXAM_ROOMS, asked), []);
});

// ---------- makeRooms ----------

// All the has questions over every thing, and all rel questions the rooms could be asked about.
const questionsFor = (rooms) => {
  const qs = Object.keys(R.THINGS).map((t) => ({ kind: 'has', thing: t, form: R.THINGS[t].plural ? 'are' : 'is', ok: true }));
  for (const r of rooms) for (const x of r.rel) qs.push({ kind: 'rel', ...x, ok: true });
  return qs;
};
// Depth of the best decision tree (yes/no questions) that tells the room among `rooms`.
const depth = (rooms, qs) => {
  if (rooms.length <= 1) return 0;
  let best = Infinity;
  for (const q of qs) {
    const yes = rooms.filter((r) => /^Yes/.test(R.answer(r, q)));
    if (yes.length === 0 || yes.length === rooms.length) continue;
    const no = rooms.filter((r) => !yes.includes(r));
    best = Math.min(best, 1 + Math.max(depth(yes, qs), depth(no, qs)));
  }
  return best;
};
const sameThings = (a, b) => [...a.things].sort().join() === [...b.things].sort().join();

test('makeRooms: 4 rooms A–D, 5–7 known things each, ≥ 1 rel between own things (many seeds)', () => {
  for (let seed = 1; seed <= runs(300, 60); seed++) {
    const rooms = R.makeRooms(seeded(seed));
    assert.deepEqual(
      rooms.map((r) => r.id),
      ['A', 'B', 'C', 'D'],
      `seed ${seed}`,
    );
    for (const r of rooms) {
      assert.ok(r.things.length >= 5 && r.things.length <= 7, `seed ${seed} room ${r.id}: ${r.things.length} things`);
      assert.equal(new Set(r.things).size, r.things.length, `seed ${seed} room ${r.id}: duplicate things`);
      for (const t of r.things) assert.ok(R.THINGS[t], `seed ${seed}: unknown thing ${t}`);
      assert.ok(r.rel.length >= 1, `seed ${seed} room ${r.id}: no rel`);
      for (const x of r.rel) {
        assert.ok(R.PREPS[x.prep], `seed ${seed}: unknown prep ${x.prep}`);
        assert.ok(r.things.includes(x.thing) && r.things.includes(x.ref), `seed ${seed} room ${r.id}: rel outside the room`);
        assert.equal(x.prep === 'between', Boolean(x.ref2), `seed ${seed}: ref2 iff between`);
        if (x.ref2) assert.ok(r.things.includes(x.ref2), `seed ${seed}: ref2 outside the room`);
      }
    }
  }
});

test('makeRooms: every room is found with ≤ 4 yes/no questions and one pair differs only by a rel (many seeds)', () => {
  for (let seed = 1; seed <= runs(300, 60); seed++) {
    const rooms = R.makeRooms(seeded(seed));
    assert.ok(depth(rooms, questionsFor(rooms)) <= 4, `seed ${seed}: rooms not identifiable in 4 questions`);
    const pairs = [];
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (sameThings(rooms[i], rooms[j])) pairs.push([i, j]);
    assert.ok(pairs.length >= 1, `seed ${seed}: no pair told apart only by a rel`);
  }
});

test('makeRooms: depends on rnd (not the same rooms for every seed) and is deterministic for one seed', () => {
  const key = (rooms) => JSON.stringify(rooms);
  assert.equal(key(R.makeRooms(seeded(7))), key(R.makeRooms(seeded(7))));
  const all = new Set(Array.from({ length: 20 }, (_, i) => key(R.makeRooms(seeded(i + 1)))));
  assert.ok(all.size >= 15, `only ${all.size} different room sets in 20 seeds`);
});

test('EXAM_ROOMS are identifiable too (the sheet does it in 4 questions)', () => {
  assert.ok(depth(R.EXAM_ROOMS, questionsFor(R.EXAM_ROOMS)) <= 4);
});

// ---------- askPlan ----------

test('askPlan: 3–4 well-formed questions whose expected answers are right and leave only the secret room', () => {
  const sets = [R.EXAM_ROOMS, ...Array.from({ length: 100 }, (_, i) => R.makeRooms(seeded(1000 + i)))];
  let n = 0;
  for (const rooms of sets) {
    for (const secret of rooms) {
      n++;
      const plan = R.askPlan(secret, rooms, seeded(n));
      assert.ok(plan.length >= 3 && plan.length <= 4, `plan of ${plan.length}`);
      const asked = [];
      for (const step of plan) {
        // the text the computer says is what counts: parse it back like the child would hear it
        const q = R.parseQuestion(step.text);
        assert.ok(q?.ok, `computer's question parses as correct English: ${step.text}`);
        assert.notEqual(q.kind, 'guess');
        assert.equal(step.expected, R.answer(secret, q), step.text);
        asked.push({ q, answer: step.expected });
      }
      assert.deepEqual(
        R.left(rooms, asked).map((r) => r.id),
        [secret.id],
        plan.map((s) => s.text).join(' / '),
      );
    }
  }
});

// ---------- parseShort ----------

test('parseShort: the six short answers of the sheet + «I have», with and without punctuation', () => {
  const cases = [
    ['Yes, there is.', true, 'there is'],
    ["No, there isn't.", false, 'there is'],
    ['no there is not', false, 'there is'],
    ['Yes, there are.', true, 'there are'],
    ["No, there aren't.", false, 'there are'],
    ['no there are not', false, 'there are'],
    ['Yes, it is!', true, 'it is'],
    ["No, it isn't!", false, 'it is'],
    ['no it is not', false, 'it is'],
    ['Yes, I have.', true, 'i have'],
    ["No, I haven't.", false, 'i have'],
    ['YES THERE IS', true, 'there is'],
    // ASR may drop the «no»: the negative verb alone still means no
    ["there isn't", false, 'there is'],
    ["it isn't", false, 'it is'],
    ["there aren't", false, 'there are'],
    ['yeah there are', true, 'there are'],
  ];
  for (const [text, yes, form] of cases) {
    assert.deepEqual(pick(R.parseShort(text) || {}, ['yes', 'form']), { yes, form }, text);
  }
});

test('parseShort: «yeah» alone is a yes; noise → null', () => {
  assert.equal(R.parseShort('yeah')?.yes, true);
  for (const text of ['', 'banana', 'is there a bed']) assert.equal(R.parseShort(text), null, text);
});

// ---------- sorryScript / matchLine ----------

const SORRY_THINGS = ['guitar', 'alarm clock', 'speaker', 'chair', 'lights', 'bed', 'tablet'];
const HELPERS = ['mum', 'dad', 'brother', 'sister', 'grandad', 'grandma', 'friend', 'teacher'];

test("sorryScript: A sorry → B don't worry → A repair → B good idea + helper; «them» only for lights", () => {
  const seenThings = new Set();
  const seenHelpers = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    for (const role of ['A', 'B']) {
      const turns = R.sorryScript(seeded(seed), role);
      assert.deepEqual(
        turns.map((t) => t.who),
        ['A', 'B', 'A', 'B'],
      );
      const m = /sorry for breaking your (.+?)\.?$/i.exec(turns[0].line);
      assert.ok(m, turns[0].line);
      const thing = m[1];
      assert.ok(SORRY_THINGS.includes(thing), thing);
      seenThings.add(thing);
      assert.match(turns[1].line, /^Don't worry!?$/);
      assert.equal(turns[2].line, thing === 'lights' ? "Let's repair them." : "Let's repair it.");
      const h = /^Good idea! Maybe my (\w+) can help\.$/.exec(turns[3].line);
      assert.ok(h, turns[3].line);
      assert.ok(HELPERS.includes(h[1]), h[1]);
      seenHelpers.add(h[1]);
      for (const t of turns) assert.ok(Array.isArray(t.keys) && t.keys.length > 0, t.line);
    }
  }
  assert.deepEqual([...seenThings].sort(), [...SORRY_THINGS].sort());
  assert.deepEqual([...seenHelpers].sort(), [...HELPERS].sort());
});

test('matchLine: the right line, also as messy ASR text, is ok', () => {
  const cases = [
    ["Oh no! I'm sorry for breaking your guitar.", 'oh no im sorry for brakeing your guitar'],
    ["Oh no! I'm sorry for breaking your alarm clock.", "I'm sorry for breaking your alarm clock"],
    ["Don't worry!", 'dont worry'],
    ["Let's repair it.", 'lets repair it'],
    ["Let's repair them.", "let's repair them"],
    ['Good idea! Maybe my dad can help.', 'good idea maybe my dad can help'],
  ];
  for (const [line, said] of cases) {
    assert.deepEqual(R.matchLine(line, said), { ok: true, missing: [] }, said);
  }
});

test('matchLine: missing or wrong key words are listed', () => {
  const miss = (line, said) => R.matchLine(line, said);
  const no = (missing) => ({ ok: false, missing });
  const SORRY = "Oh no! I'm sorry for breaking your guitar.";
  assert.deepEqual(miss(SORRY, 'sorry for breaking your'), no(['guitar']));
  assert.deepEqual(miss(SORRY, "I'm sorry for breaking your speaker"), no(['guitar']));
  assert.deepEqual(miss(SORRY, 'your guitar'), no(['sorry', 'breaking']));
  assert.deepEqual(miss('Good idea! Maybe my dad can help.', 'good idea maybe my mum can help'), no(['dad']));
  assert.deepEqual(miss('Good idea! Maybe my dad can help.', 'my dad can help'), no(['good idea', 'maybe']));
  assert.deepEqual(miss("Let's repair it.", 'lets fix it'), no(['repair']));
  assert.deepEqual(miss("Let's repair them.", 'lets repair'), no(['them']));
  assert.deepEqual(miss("Don't worry!", 'hello'), no(["don't worry"]));
  assert.deepEqual(miss("Don't worry!", 'worry'), no(["don't worry"]));
});

// ---------- PHRASES ----------

test('PHRASES: a finite list of unique English sentences that covers every answer, plan question and script line', () => {
  const P = R.PHRASES;
  assert.ok(Array.isArray(P));
  assert.ok(P.length > 20 && P.length < 3000, `${P.length} phrases`);
  assert.equal(new Set(P).size, P.length, 'unique');
  for (const p of P) assert.doesNotMatch(p, /[Ѐ-ӿ]/, p);
  const set = new Set(P);
  for (const a of [
    'Yes, there is.',
    "No, there isn't.",
    'Yes, there are.',
    "No, there aren't.",
    'Yes, it is.',
    "No, it isn't.",
    'Yes, I have.',
    "No, I haven't.",
  ]) {
    assert.ok(set.has(a), a);
  }
  for (let seed = 1; seed <= 200; seed++) {
    const rooms = R.makeRooms(seeded(seed));
    for (const secret of rooms) for (const s of R.askPlan(secret, rooms, seeded(seed))) assert.ok(set.has(s.text), s.text);
    for (const role of ['A', 'B']) for (const t of R.sorryScript(seeded(seed), role)) assert.ok(set.has(t.line), t.line);
  }
});

test('PHRASES: every question in it parses back as a correct question', () => {
  for (const p of R.PHRASES) {
    if (!p.endsWith('?')) continue;
    const q = R.parseQuestion(p);
    assert.ok(q, p);
    if (q.kind !== 'guess') assert.equal(q.ok, true, p);
  }
});
