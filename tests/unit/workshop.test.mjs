// The rules of the torch in the workshop: the pure module games/workshop/torch.js (KG-25).
// Expected values: the owner's plan of KG-25 (the order of the parts, the physics, the hints), not the module's output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { runs } from './amount.mjs';

// WORKSHOP_ROOT = a directory with a scratch (broken) copy of games/workshop/
const root = process.env.WORKSHOP_ROOT ? pathToFileURL(`${process.env.WORKSHOP_ROOT}/`) : new URL('../../', import.meta.url);
const {
  PARTS,
  blocksOff,
  blocksOn,
  canPress,
  circuit,
  flip,
  inTorch,
  isApart,
  isWhole,
  loose,
  mover,
  newTorch,
  nextIn,
  putIn,
  skipped,
  takeOff,
  twist,
} = await import(new URL('games/workshop/torch.js', root).href);

/** Every part of a 2×AA torch, from the nose to the tail. */
const ALL = 'ring glass oring reflector insulator led heatsink driver body battery1 battery2 spring switch boot cap'.split(' ');
/** The order things come off, from each end and out of the cap. «heatsink» = the whole block with the LED and the driver. */
const FRONT = ['ring', 'glass', 'oring', 'reflector', 'insulator', 'heatsink'];
const BACK = ['cap', 'battery2', 'battery1'];
const IN_CAP = ['spring', 'switch', 'boot'];
const ON_BLOCK = ['led', 'driver'];

const copy = (t) => structuredClone(t);
/** Takes these off one after the other; each must come. */
const off = (t, ...ids) => {
  for (const id of ids) assert.equal(takeOff(t, id), true, `${id} comes off`);
  return t;
};
const on = (t, ...ids) => {
  for (const id of ids) assert.equal(putIn(t, id).ok, true, `${id} goes in`);
  return t;
};
/** Refused, and nothing has moved. */
const refusesOff = (t, id) => {
  const before = copy(t);
  assert.equal(takeOff(t, id), false, `${id} must not come off`);
  assert.deepEqual(t, before);
};
const refusesOn = (t, id, why) => {
  const before = copy(t);
  assert.deepEqual(blocksOn(t, id), why, id);
  assert.equal(putIn(t, id).ok, false, `${id} must not go in`);
  assert.deepEqual(t, before);
};
const inPieces = () => off(newTorch(), ...FRONT, ...ON_BLOCK, ...BACK, ...IN_CAP);
/** A torch in any state, also one the order of the work does not allow. */
const torchWith = ({ without = [], flipped = [], loosened = false, pressed = true } = {}) => {
  const t = newTorch();
  for (const id of without) t.parts[id] = false;
  for (const id of flipped) t.flipped[id] = true;
  return Object.assign(t, { loosened, on: pressed });
};
const sorted = (list) => [...list].sort();

// ---------- taking apart ----------

test('a new torch: 15 parts from the nose to the tail, whole, tight, switched off', () => {
  const t = newTorch();
  assert.deepEqual([...PARTS], ALL);
  assert.equal(ALL.length, 15);
  assert.deepEqual(sorted(Object.keys(t.parts)), sorted(ALL));
  assert.equal(isWhole(t), true);
  assert.equal(isApart(t), false);
  assert.deepEqual(loose(t), []);
  assert.deepEqual([t.on, t.loosened, t.flipped], [false, false, { battery1: false, battery2: false }]);
  assert.equal(nextIn(t), null);
});

for (const [end, order, other] of [
  ['front', FRONT, BACK],
  ['back', BACK, FRONT],
])
  test(`from the ${end}: only the outermost part comes off, it is the one in the way of all the others; the other end does not matter`, () => {
    for (const otherGone of [false, true]) {
      const t = newTorch();
      if (otherGone) off(t, ...other);
      order.forEach((id, i) => {
        for (const inner of order.slice(i + 1)) {
          assert.equal(blocksOff(t, inner), id, `${inner} waits for ${id}`);
          refusesOff(t, inner);
        }
        assert.equal(blocksOff(t, id), null);
        off(t, id);
        assert.equal(inTorch(t, id), false);
      });
      for (const id of other) assert.equal(t.parts[id], !otherGone, `${id} was not touched`);
    }
  });

test('the LED, the driver and the heat sink leave the torch as one block, on the table it is divided in any order', () => {
  for (const order of [
    ['led', 'driver'],
    ['driver', 'led'],
  ]) {
    const t = off(newTorch(), 'ring', 'glass', 'oring', 'reflector', 'insulator');
    for (const id of ON_BLOCK) {
      assert.equal(mover(t, id), 'heatsink', `${id} pulls the block`);
      refusesOff(t, id);
    }
    off(t, 'heatsink');
    for (const id of ON_BLOCK) {
      assert.deepEqual([t.parts[id], inTorch(t, id), mover(t, id)], [true, false, id], `${id} is on the heat sink, on the table`);
    }
    off(t, ...order);
    assert.deepEqual(loose(t), ['ring', 'glass', 'oring', 'reflector', 'insulator', 'led', 'heatsink', 'driver']);
  }
});

test('the cap comes off with the spring, the switch and the boot; on the table: spring → switch → boot', () => {
  const t = newTorch();
  for (const id of IN_CAP) {
    assert.equal(mover(t, id), 'cap', `${id} pulls the cap`);
    refusesOff(t, id);
  }
  off(t, 'cap');
  assert.deepEqual(loose(t), ['cap']);
  for (const id of IN_CAP) assert.deepEqual([t.parts[id], inTorch(t, id)], [true, false], id);
  assert.equal(blocksOff(t, 'switch'), 'spring');
  assert.equal(blocksOff(t, 'boot'), 'spring');
  refusesOff(t, 'switch');
  refusesOff(t, 'boot');
  off(t, 'spring');
  assert.equal(blocksOff(t, 'boot'), 'switch');
  refusesOff(t, 'boot');
  off(t, 'switch', 'boot');
});

test('all in pieces: the body stays, 14 parts on the table, nothing comes off twice', () => {
  const t = off(newTorch(), ...FRONT, ...ON_BLOCK, ...BACK, ...IN_CAP.slice(0, 2));
  assert.equal(isApart(t), false, 'the boot is still in the cap');
  off(t, 'boot');
  assert.equal(isApart(t), true);
  assert.equal(isWhole(t), false);
  assert.deepEqual(
    loose(t),
    ALL.filter((id) => id !== 'body'),
  );
  for (const id of ALL) refusesOff(t, id);
});

// ---------- putting together ----------

test('the hints build it in the reverse order, every hinted part goes in at once, 14 steps', () => {
  const t = inPieces();
  const order = [];
  for (let id = nextIn(t); id; id = nextIn(t)) {
    assert.ok(order.length < 14, 'too many steps');
    assert.equal(blocksOn(t, id), null, id);
    on(t, id);
    order.push(id);
  }
  const only = (ids) => order.filter((id) => ids.includes(id));
  assert.equal(new Set(order).size, 14);
  assert.deepEqual(only(FRONT), ['heatsink', 'insulator', 'reflector', 'oring', 'glass', 'ring']);
  assert.deepEqual(only(BACK), ['battery1', 'battery2', 'cap']);
  assert.deepEqual(only(IN_CAP), ['boot', 'switch', 'spring']);
  assert.equal(isWhole(t), true);
  t.on = true;
  assert.deepEqual(circuit(t), { lit: true, strength: 1, wide: false, closed: true, breaks: [] });
});

test('the ends are built independently', () => {
  const t = inPieces();
  on(t, 'boot', 'switch', 'spring', 'battery1', 'battery2', 'cap');
  assert.deepEqual(loose(t), ['ring', 'glass', 'oring', 'reflector', 'insulator', 'led', 'heatsink', 'driver']);
  off(t, 'cap', 'battery2', 'battery1');
  on(t, 'led', 'driver', 'heatsink', 'insulator', 'reflector', 'oring', 'glass', 'ring');
  assert.deepEqual(loose(t), ['battery1', 'battery2', 'cap']);
});

test('what cannot be left out is asked for first', () => {
  const first = (id) => ({ why: 'first', id });
  for (const id of ['insulator', 'reflector', 'oring', 'glass', 'ring']) refusesOn(inPieces(), id, first('heatsink'));
  refusesOn(on(inPieces(), 'driver'), 'heatsink', first('led'));
  refusesOn(on(inPieces(), 'led'), 'heatsink', first('driver'));
  refusesOn(inPieces(), 'spring', first('switch'));
  refusesOn(on(inPieces(), 'boot'), 'spring', first('switch'));
  refusesOn(on(inPieces(), 'battery1', 'battery2'), 'cap', first('switch'));
  refusesOn(on(inPieces(), 'switch'), 'cap', first('battery1'));
  refusesOn(on(inPieces(), 'switch', 'battery1'), 'cap', first('battery2'));
});

test('the insulator, the reflector, the O-ring, the glass, the boot and the spring may be left out; `skipped` names the one just under', () => {
  const order = ['insulator', 'reflector', 'oring', 'glass', 'ring'];
  order.slice(0, -1).forEach((missing, i) => {
    const t = on(inPieces(), 'driver', 'led', 'heatsink', ...order.slice(0, i));
    assert.equal(skipped(t, order[i + 1]), missing);
    on(t, ...order.slice(i + 1));
  });
  const bare = on(inPieces(), 'driver', 'led', 'heatsink');
  assert.equal(skipped(bare, 'insulator'), null);
  assert.equal(skipped(bare, 'ring'), 'glass', 'the nearest of four');
  on(bare, 'ring');

  const noBoot = inPieces();
  assert.equal(skipped(noBoot, 'switch'), 'boot');
  on(noBoot, 'switch', 'spring', 'battery1', 'battery2');
  assert.equal(skipped(noBoot, 'cap'), 'boot');
  on(noBoot, 'cap');
  const noSpring = on(inPieces(), 'boot', 'switch', 'battery1', 'battery2');
  assert.equal(skipped(noSpring, 'cap'), 'spring');
  on(noSpring, 'cap');
  assert.equal(skipped(off(newTorch(), 'cap'), 'cap'), null, 'nothing was left out');
});

test('a part that was left out does not go in past the others: the outermost of them is in the way', () => {
  const inTheWay = (id) => ({ why: 'off', id });
  for (const missing of ['insulator', 'reflector', 'oring', 'glass']) {
    const t = on(
      off(newTorch(), 'ring', 'glass', 'oring', 'reflector', 'insulator'),
      ...['insulator', 'reflector', 'oring', 'glass', 'ring'].filter((id) => id !== missing),
    );
    assert.equal(nextIn(t), missing);
    refusesOn(t, missing, inTheWay('ring'));
  }
  const open = on(off(newTorch(), 'ring', 'glass', 'oring', 'reflector', 'insulator'), 'reflector', 'oring');
  refusesOn(open, 'insulator', inTheWay('oring'));

  const cap = on(inPieces(), 'switch');
  refusesOn(cap, 'boot', inTheWay('switch'));
  on(cap, 'spring');
  refusesOn(cap, 'boot', inTheWay('spring'));

  const noSpring = on(inPieces(), 'boot', 'switch', 'battery1', 'battery2', 'cap');
  refusesOn(noSpring, 'spring', inTheWay('cap'));
});

test('a part that is in does not go in again', () => {
  for (const id of ALL) {
    const t = newTorch();
    assert.equal(putIn(t, id).ok, false, id);
    assert.deepEqual(t, newTorch());
  }
});

// The boot was left out and the cap is on: blocksOn names the spring, but the spring is inside the cap and cannot come off.
// The child reads «first take off the spring», pulls it and hears «first take off the cap».
test('the part that is in the way can be taken off now (the boot was left out, the cap is on)', () => {
  const t = on(inPieces(), 'switch', 'spring', 'battery1', 'battery2', 'cap');
  assert.deepEqual(blocksOn(t, 'boot'), { why: 'off', id: 'cap' });
});

// ---------- batteries and the cap ----------

test('two batteries on the table are the same thing: any of them goes in first and keeps the way it looks', () => {
  for (const [turned, want] of [
    [[], { battery1: false, battery2: false }],
    [['battery2'], { battery1: true, battery2: false }],
    [['battery1'], { battery1: false, battery2: true }],
    [['battery1', 'battery2'], { battery1: true, battery2: true }],
  ]) {
    const t = off(newTorch(), 'cap', 'battery2', 'battery1');
    for (const id of turned) assert.equal(flip(t, id), true);
    assert.deepEqual(putIn(t, 'battery2'), { ok: true, id: 'battery1', swapped: true });
    assert.deepEqual([t.parts.battery1, t.parts.battery2, t.flipped], [true, false, want], `turned: ${turned}`);
    assert.deepEqual(putIn(t, 'battery2'), { ok: true, id: 'battery2', swapped: false });
    assert.deepEqual(t.flipped, want);
  }
  const t = off(newTorch(), 'cap', 'battery2', 'battery1');
  flip(t, 'battery1');
  assert.deepEqual(putIn(t, 'battery1'), { ok: true, id: 'battery1', swapped: false });
  assert.deepEqual(t.flipped, { battery1: true, battery2: false });
});

test('a battery turns only on the table, twice = as before; nothing else turns', () => {
  const t = newTorch();
  assert.equal(flip(t, 'battery1'), false);
  assert.equal(flip(t, 'battery2'), false);
  off(t, 'cap');
  assert.equal(flip(t, 'battery2'), false, 'the cap is off, but it is still in the body');
  assert.deepEqual(t.flipped, { battery1: false, battery2: false });
  off(t, 'battery2');
  assert.equal(flip(t, 'battery1'), false);
  assert.equal(flip(t, 'battery2'), true);
  assert.deepEqual(t.flipped, { battery1: false, battery2: true });
  assert.equal(flip(t, 'battery2'), true);
  assert.deepEqual(t.flipped, { battery1: false, battery2: false });
  assert.equal(flip(t, 'cap'), false);
  assert.deepEqual(sorted(Object.keys(t.flipped)), ['battery1', 'battery2']);
});

test('the cap is loosened and tightened only while it is on; taken off and put back it is tight', () => {
  const t = newTorch();
  assert.equal(twist(t), true);
  assert.deepEqual([t.loosened, isWhole(t)], [true, false]);
  assert.equal(twist(t), true);
  assert.deepEqual([t.loosened, isWhole(t)], [false, true]);
  twist(t);
  off(t, 'cap');
  assert.equal(twist(t), false);
  assert.equal(t.loosened, false);
  on(t, 'cap');
  assert.equal(isWhole(t), true);
});

test('a finger reaches the switch without the boot, but not when the cap is on the table', () => {
  assert.equal(canPress(newTorch()), true);
  assert.equal(canPress(torchWith({ without: ['boot'] })), true);
  assert.equal(canPress(off(newTorch(), 'cap')), false);
  assert.equal(canPress(torchWith({ without: ['switch'] })), false);
});

// ---------- physics ----------

const missing = (...ids) => ids.map((id) => ({ id, why: 'missing' }));
for (const [name, state, breaks] of [
  ['no battery 1', { without: ['battery1'] }, missing('battery1')],
  ['no battery 2', { without: ['battery2'] }, missing('battery2')],
  ['no driver', { without: ['driver'] }, missing('driver')],
  ['no LED', { without: ['led'] }, missing('led')],
  ['no heat sink, so none of the block', { without: ['heatsink'] }, missing('driver', 'led', 'heatsink')],
  ['no switch', { without: ['switch'] }, missing('switch')],
  ['no spring', { without: ['spring'] }, missing('spring')],
  ['no cap, so nothing of what is in it', { without: ['cap'] }, missing('cap', 'switch', 'spring')],
  ['a loosened cap', { loosened: true }, [{ id: 'cap', why: 'loose' }]],
  ['battery 1 the wrong way round', { flipped: ['battery1'] }, [{ id: 'battery1', why: 'flipped' }]],
  ['battery 2 the wrong way round', { flipped: ['battery2'] }, [{ id: 'battery2', why: 'flipped' }]],
  [
    'both batteries the wrong way round',
    { flipped: ['battery1', 'battery2'] },
    [
      { id: 'battery1', why: 'flipped' },
      { id: 'battery2', why: 'flipped' },
    ],
  ],
  ['no insulator under the metal reflector', { without: ['insulator'] }, [{ id: 'insulator', why: 'short' }]],
])
  test(`dark: ${name}`, () => {
    assert.deepEqual(circuit(torchWith(state)), { lit: false, strength: 0, wide: false, closed: false, breaks });
    assert.equal(circuit(torchWith({ ...state, pressed: false })).closed, false, 'the switch has nothing to do with it');
  });

test('several causes are all named, those of the way in the order of the current', () => {
  const t = torchWith({ without: ['insulator', 'led', 'spring'], flipped: ['battery1', 'battery2'], loosened: true });
  assert.deepEqual(circuit(t).breaks, [
    { id: 'battery1', why: 'flipped' },
    { id: 'led', why: 'missing' },
    { id: 'cap', why: 'loose' },
    { id: 'spring', why: 'missing' },
    { id: 'battery2', why: 'flipped' },
  ]);
  const short = circuit(torchWith({ without: ['insulator'], loosened: true })).breaks;
  assert.deepEqual(sorted(short.map(({ id, why }) => `${id} ${why}`)), ['cap loose', 'insulator short']);
});

test('full strength: whole, and without the glass, the O-ring, the boot, the ring or all of them', () => {
  for (const without of [[], ['glass'], ['oring'], ['boot'], ['ring'], ['glass', 'oring', 'boot', 'ring']])
    assert.deepEqual(
      circuit(torchWith({ without })),
      { lit: true, strength: 1, wide: false, closed: true, breaks: [] },
      `without ${without}`,
    );
});

test('without the reflector: weak and to all sides, with the insulator or without it', () => {
  for (const without of [['reflector'], ['reflector', 'insulator']]) {
    const c = circuit(torchWith({ without }));
    assert.deepEqual([c.lit, c.wide, c.closed, c.breaks], [true, true, true, []], `without ${without}`);
    assert.ok(c.strength > 0 && c.strength <= 0.5, `weak, but it shines: ${c.strength}`);
  }
});

test('the switch is off: dark, but the circuit is ready and nothing is broken', () => {
  assert.deepEqual(circuit(torchWith({ pressed: false })), { lit: false, strength: 0, wide: false, closed: true, breaks: [] });
});

test('parts pulled away from each other: dark; a real cause is named instead', () => {
  const c = circuit(torchWith(), { apart: true });
  assert.deepEqual([c.lit, c.strength, c.closed, c.breaks.map((b) => b.why)], [false, 0, false, ['apart']]);
  assert.deepEqual(circuit(torchWith({ loosened: true }), { apart: true }).breaks, [{ id: 'cap', why: 'loose' }]);
});

test('a flipped battery in the real torch: dark until it is taken out, turned and put back', () => {
  const t = off(newTorch(), 'cap', 'battery2');
  flip(t, 'battery2');
  on(t, 'battery2', 'cap');
  t.on = true;
  assert.equal(isWhole(t), true, 'every part is there');
  assert.deepEqual(circuit(t).breaks, [{ id: 'battery2', why: 'flipped' }]);
  off(t, 'cap', 'battery2');
  flip(t, 'battery2');
  on(t, 'battery2', 'cap');
  assert.equal(circuit(t).strength, 1);
});

// ---------- every state a child can reach ----------

/** Does only what the hints say, as the page shows them. Ends with a whole torch or fails. @returns the number of steps */
const followHints = (t, note) => {
  let steps = 0;
  for (let id = nextIn(t); id; id = nextIn(t)) {
    // everything off and everything on again is the longest sensible way
    assert.ok(++steps <= 28, `${note}: the hints go round in circles at ${id}`);
    const stop = blocksOn(t, id);
    if (!stop) on(t, id);
    else {
      // the page has words for «take this off first» only: a hint must never point to a part that is too early
      assert.equal(stop.why, 'off', `${note}: ${id} is hinted before ${stop.id}`);
      off(t, mover(t, stop.id));
    }
  }
  if (t.loosened) twist(t);
  assert.equal(isWhole(t), true, note);
  assert.deepEqual(loose(t), [], note);
  return steps;
};
const stateKey = (t) => JSON.stringify([ALL.map((id) => +t.parts[id]).join(''), t.flipped.battery1, t.flipped.battery2, t.loosened]);

const everyState = () => {
  const seen = new Map();
  const queue = [newTorch()];
  seen.set(stateKey(queue[0]), queue[0]);
  for (const t of queue)
    for (const move of [takeOff, putIn, flip, twist])
      for (const id of move === twist ? ['cap'] : ALL) {
        const next = copy(t);
        move(next, id);
        const key = stateKey(next);
        if (seen.has(key)) continue;
        seen.set(key, next);
        queue.push(next);
      }
  return seen;
};

test('every reachable state: 15 parts, only what nothing holds comes off, the hints always end with a whole torch', () => {
  const states = everyState();
  // front: the block in place × (4 parts that may be left out, the ring) = 32, the block on the table × (LED, driver) = 4
  // back: the cap on × (boot, spring) × tight or not = 8, the cap off × 0–2 batteries × (boot or not, nothing / switch / switch + spring) = 18
  // and each battery looks one way or the other = 4
  assert.equal(states.size, (32 + 4) * (8 + 18) * 4);
  for (const [key, t] of states) {
    assert.deepEqual(sorted(Object.keys(t.parts)), sorted(ALL), key);
    assert.equal(t.parts.body, true, key);
    for (const order of [FRONT, BACK, IN_CAP, ['led'], ['driver']])
      order.forEach((id, i) => {
        const held = (IN_CAP.includes(id) && t.parts.cap) || (ON_BLOCK.includes(id) && t.parts.heatsink);
        const free = t.parts[id] && !held && order.slice(0, i).every((outer) => !t.parts[outer]);
        assert.equal(takeOff(copy(t), id), free, `${key}: take off ${id}`);
      });
    followHints(copy(t), key);
  }
});

/** Seeded generator (mulberry32). */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

test('any play: a refused move changes nothing, batteries turn only by hand, the light follows the physics, and it can always shine again', () => {
  const met = { refused: 0, lit: 0, weak: 0, short: 0, flipped: 0, loose: 0, swapped: 0 };
  for (let seed = 1; seed <= runs(1000, 150); seed++) {
    const rnd = seeded(seed);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const t = newTorch();
    let mood = 'off';
    for (let step = 0; step < 80; step++) {
      const note = `seed ${seed}, step ${step}`;
      const before = copy(t);
      const turned = Object.values(t.flipped).filter(Boolean).length;
      // takes apart for a while, then puts together; mostly what is possible, chance alone never gets deep into the torch
      if (rnd() < 0.1) mood = mood === 'off' ? 'on' : 'off';
      const move = pick([mood, mood, mood, mood, 'hint', 'flip', 'twist', 'press']);
      const can = ALL.filter((x) => (mood === 'off' ? takeOff(copy(t), x) : putIn(copy(t), x).ok));
      const id =
        (move === 'hint' && nextIn(t)) || (move === 'flip' ? pick(['battery1', 'battery2']) : pick(can.length && rnd() < 0.8 ? can : ALL));
      let done = true;
      if (move === 'press') t.on = canPress(t) ? !t.on : t.on;
      else if (move === 'twist') done = twist(t);
      else if (move === 'flip') done = flip(t, id);
      else if (move === 'off') done = takeOff(t, id);
      else {
        const result = putIn(t, id);
        done = result.ok;
        if (result.swapped) met.swapped++;
      }
      if (!done) {
        met.refused++;
        assert.deepEqual(t, before, `${note}: ${move} ${id} was refused`);
      } else if (move === 'off' || move === 'on' || move === 'hint')
        assert.equal(Math.abs(loose(t).length - loose(before).length), 1, `${note}: one part moves`);
      if (move !== 'flip') assert.equal(Object.values(t.flipped).filter(Boolean).length, turned, `${note}: a battery turned by itself`);

      const { parts } = t;
      const way = ['battery1', 'battery2', 'driver', 'led', 'heatsink', 'cap', 'switch', 'spring'].every((x) => parts[x]);
      const short = parts.reflector && !parts.insulator;
      const ready = way && !short && !t.loosened && !t.flipped.battery1 && !t.flipped.battery2;
      const c = circuit(t);
      assert.deepEqual([c.closed, c.lit, c.wide], [ready, ready && t.on, !parts.reflector], note);
      if (c.lit) met[c.wide ? 'weak' : 'lit']++;
      for (const { why } of c.breaks) if (why in met) met[why]++;
    }
    const note = `seed ${seed}, the end`;
    followHints(t, note);
    off(t, 'cap', 'battery2', 'battery1');
    for (const id of ['battery1', 'battery2']) if (t.flipped[id]) flip(t, id);
    followHints(t, note);
    t.on = true;
    assert.equal(circuit(t).strength, 1, note);
  }
  for (const [what, times] of Object.entries(met)) assert.ok(times > 10, `the plays must meet «${what}»: ${times}`);
});
