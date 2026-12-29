// The saved town of a child: the pure module games/island/store.js, alone and through the real three-way merge of shared/kf.js.
// A town must never be lost. Expected values: .pi/plan-island-1.md «Saved data», «store.js», .pi/plan-island-2.md «Pure modules» (KG-9), not the module's output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { boot, plain } from './kf-boot.mjs';
import { runs } from './amount.mjs';

// ISLAND_ROOT = a directory with a scratch (broken) copy of games/island/
const root = process.env.ISLAND_ROOT ? pathToFileURL(`${process.env.ISLAND_ROOT}/`) : new URL('../../', import.meta.url);
const { DECOR_LIMIT, bagThing, buy, celebrate, countRound, give, islandOf, offer, putThing, readSave, takeOffer, thank } = await import(
  new URL('games/island/store.js', root).href
);
const { level, newLevel, progress } = await import(new URL('games/island/town.js', root).href);

const DAY = '2026-12-28';
const SHORE = ['ark', 'lighthouse'];
const BIG = ['stadium', 'airport'];
const ONE = ['townhall', 'ark', 'stadium', 'observatory', 'lighthouse', 'airport'];
const DECOR = ['tree', 'bench', 'lantern', 'flag', 'flowers', 'fountain', 'statue', 'pitch', 'xmastree'];
const EMPTY = { v: 1, things: {}, offers: {}, thanked: {}, levels: {}, days: {} };

const deepFreeze = (value) => {
  if (value && typeof value === 'object') Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
};
/** A frozen save: a function that writes into its input throws. */
const saved = (parts = {}) => deepFreeze({ ...structuredClone(EMPTY), ...structuredClone(parts) });
const town = (things) => saved({ things });
/** Things that push the level up without being drawn: buildings in the bag. */
const inBag = (n, kind = 'house') => Object.fromEntries(Array.from({ length: n }, (_, i) => [`zz-${String(i).padStart(3, '0')}`, kind]));

/** The gift every child has. While nothing is written about its things they lie in the bag. */
const STARTER = { 'start-house': 'house', 'start-road-1': 'road', 'start-road-2': 'road', 'start-road-3': 'road', 'start-road-4': 'road' };

/** Everything the child has: id → 'kind x,y turn' with x, y from the middle; things of the bag → 'kind bag'. */
const everything = (save) => {
  const { model, bag } = islandOf(save);
  const middle = (model.size - 1) / 2;
  const out = {};
  for (const { id, thing, x, y, turn } of model.placed) {
    assert.ok(!(id in out), `${id} stands twice`);
    out[id] = `${thing} ${x - middle},${y - middle} ${turn}`;
  }
  for (const [kind, ids] of Object.entries(bag))
    for (const id of ids) {
      assert.ok(!(id in out), `${id} is doubled`);
      out[id] = `${kind} bag`;
    }
  for (const [id, kind] of Object.entries(STARTER)) if (!(id in save.things)) assert.equal(out[id], `${kind} bag`, id);
  return out;
};
/** The same without the things of the starter gift nobody has touched. */
const shown = (save) => Object.fromEntries(Object.entries(everything(save)).filter(([id]) => id in save.things));
/** Rules every island keeps, read directly from the model. */
const expectSound = ({ model }, note = '') => {
  const cells = new Set();
  for (const { id, thing, x, y } of model.placed) {
    const allowed = ['road', ...DECOR].includes(thing) ? ['grass', 'sand'] : SHORE.includes(thing) ? ['sand'] : ['grass'];
    const far = BIG.includes(thing) ? [0, 1] : [0];
    for (const [cx, cy] of far.flatMap((dy) => far.map((dx) => [x + dx, y + dy]))) {
      const ground = cx >= 0 && cy >= 0 && cx < model.size && cy < model.size ? model.land[cy * model.size + cx] : 'sea';
      assert.ok(allowed.includes(ground), `${note} ${id} ${thing} stands on ${ground}`);
      assert.ok(!cells.has(`${cx},${cy}`), `${note} two things on ${cx},${cy}`);
      cells.add(`${cx},${cy}`);
    }
  }
};
const sorted = (value) =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(
        Object.keys(value)
          .sort()
          .map((key) => [key, sorted(value[key])]),
      )
    : value;

// ---------- readSave ----------

test('readSave: nothing or nonsense → an empty town', () => {
  for (const raw of [
    undefined,
    null,
    0,
    7,
    '',
    'house',
    true,
    [],
    [1, 'house'],
    {},
    { v: 1 },
    { things: null, offers: 5, thanked: 'x', days: [] },
  ])
    assert.deepEqual(readSave(raw), EMPTY, JSON.stringify(raw));
});

test('readSave: a good save comes back as it is, and the input is not changed', () => {
  const save = saved({
    things: { a: 'house', b: 'house:0:-3:2', 'r1-r1': 'road:-5:4:0' },
    offers: { r2: 'shop,park,house' },
    thanked: { 'b:road': 1 },
    levels: { 1: 1 },
    days: { [DAY]: { r1: 1 } },
  });
  assert.deepEqual(readSave(save), save);
  assert.deepEqual(readSave(readSave(save)), save);
});

test('readSave: broken entries are dropped, the good ones beside them stay', () => {
  const raw = deepFreeze({
    v: 1,
    things: {
      good: 'shop:1:2:3',
      bag: 'park',
      number: 5,
      nothing: null,
      empty: '',
      object: { kind: 'house' },
      short: 'house:1:2',
      letters: 'house:x:1:0',
      half: 'house:1.5:2:0',
      turn: 'house:1:2:7',
      noKind: ':1:2:0',
    },
    offers: { r1: 'shop,park,house', r2: 5, r3: null },
    thanked: { 'good:road': 1, 'good:water': 'yes' },
    days: { [DAY]: { r1: 1 }, '2026-12-27': 4 },
  });
  const save = readSave(raw);
  assert.deepEqual(save.things, { good: 'shop:1:2:3', bag: 'park' });
  assert.deepEqual(save.offers, { r1: 'shop,park,house' });
  assert.equal(save.thanked['good:road'], 1);
  assert.deepEqual(save.days[DAY], { r1: 1 });
  assert.equal(typeof (save.days['2026-12-27'] ?? {}), 'object');
});

test('readSave: a save without some parts gets them, its things stay', () => {
  assert.deepEqual(readSave(deepFreeze({ things: { a: 'house:0:0:0' } })), { ...EMPTY, things: { a: 'house:0:0:0' } });
});

// ---------- kinds this page does not draw ----------

const HIDDEN = {
  castle: 'castle:1:1:0', // from a newer page
  ship: 'ship',
  odd: 'castle:1:1:0:gold', // a newer way of writing
  proto: 'constructor:2:2:0', // no kind, though every object has it
};

test('unknown kinds: not on the island, not in the bag, never deleted by any function', () => {
  const save = readSave(saved({ things: { ...HIDDEN, a: 'house:0:0:0', b: 'house' }, offers: { r1: 'shop,park,house' } }));
  const steps = {
    readSave: readSave(save),
    put: putThing(save, 'b', { x: 5, y: 5 }, 1),
    'put a hidden one': putThing(save, 'castle', { x: 5, y: 5 }, 1),
    bag: bagThing(save, 'a'),
    'bag a hidden one': bagThing(save, 'castle'),
    offer: offer(save, 'r2', ['shop', 'park', 'house']),
    takeOffer: takeOffer(save, 'r1', 'park'),
    give: give(save, 'r1-g', 'tree'),
    'give with a taken id': give(save, 'castle', 'tree'),
    countRound: countRound(save, DAY, 'r1'),
    thank: thank(save, 'a', 'road'),
    buy: buy(save, 'buy-1', 'tree'),
    'buy with a taken id': buy(save, 'castle', 'tree'),
    celebrate: celebrate(save, 1),
  };
  for (const [name, after] of Object.entries(steps)) {
    assert.deepEqual(Object.fromEntries(Object.keys(HIDDEN).map((id) => [id, after.things[id]])), HIDDEN, name);
    const seen = shown(after);
    for (const id of Object.keys(HIDDEN)) assert.ok(!(id in seen), `${name}: ${id} is shown`);
  }
});

// Not in the plan in words, but the same danger as with unknown kinds: what an old page drops, the merge deletes on every device.
test('a part that a newer page added to the save is kept', () => {
  const save = deepFreeze({ ...EMPTY, things: { a: 'house' }, fountains: { f1: 'big' } });
  assert.deepEqual(readSave(save).fountains, { f1: 'big' });
  assert.deepEqual(putThing(readSave(save), 'a', { x: 7, y: 7 }, 0).fountains, { f1: 'big' });
});

test('a hidden thing does not take its cell', () => {
  assert.deepEqual(shown(town({ castle: 'castle:0:0:0', ship: 'spaceship:0:0:0', z: 'house:0:0:3' })), { z: 'house 0,0 3' });
});

// ---------- every change: new object, input unchanged, not allowed → the same object ----------

test('starter gift: in the bag of everyone, nothing is written about it', () => {
  const save = saved();
  assert.deepEqual(everything(save), Object.fromEntries(Object.entries(STARTER).map(([id, kind]) => [id, `${kind} bag`])));
  assert.deepEqual(readSave(undefined).things, {});
  assert.equal(bagThing(save, 'start-house'), save, 'it lies there already');
  assert.equal(give(save, 'start-road-1', 'tree'), save, 'the id exists');
});

test('starter gift: written when it is put down and when it goes back into the bag', () => {
  const put = putThing(saved(), 'start-house', { x: 7, y: 7 }, 1);
  assert.deepEqual(put.things, { 'start-house': 'house:0:0:1' });
  assert.deepEqual(everything(put)['start-house'], 'house 0,0 1');
  assert.deepEqual(bagThing(put, 'start-house').things, { 'start-house': 'house' });
  assert.deepEqual(putThing(put, 'start-road-3', { x: 7, y: 8 }, 0).things, { 'start-house': 'house:0:0:1', 'start-road-3': 'road:0:1:0' });
});

test('putThing: from the bag, to another place, turned on its own cell', () => {
  const bag = town({ a: 'house', b: 'road:3:0:0' });
  const put = putThing(bag, 'a', { x: 7, y: 5 }, 1); // 15 × 15, the middle is 7,7
  assert.deepEqual(put, { ...EMPTY, things: { a: 'house:0:-2:1', b: 'road:3:0:0' } });
  assert.deepEqual(putThing(put, 'a', { x: 9, y: 8 }, 1).things, { a: 'house:2:1:1', b: 'road:3:0:0' });
  assert.deepEqual(putThing(put, 'a', { x: 7, y: 5 }, 2).things, { a: 'house:0:-2:2', b: 'road:3:0:0' });
  assert.deepEqual(putThing(put, 'a', { x: 7, y: 5 }, 1), put); // once more: harmless
});

test('putThing: not allowed → the same object', () => {
  const save = town({ a: 'house', b: 'shop:0:0:0', r: 'road' });
  const { model } = islandOf(save);
  const sand = model.land.indexOf('sand');
  const beach = { x: sand % 15, y: Math.floor(sand / 15) };
  assert.equal(putThing(save, 'a', { x: 7, y: 7 }, 0), save, 'a taken cell');
  assert.equal(putThing(save, 'a', beach, 0), save, 'a building on sand');
  assert.notEqual(putThing(save, 'r', beach, 0), save, 'a road goes on sand');
  assert.equal(putThing(save, 'r', { x: 0, y: 0 }, 0), save, 'the sea');
  assert.equal(putThing(save, 'r', { x: 15, y: 7 }, 0), save, 'outside');
  assert.equal(putThing(save, 'r', { x: -1, y: 7 }, 0), save, 'outside');
  assert.equal(putThing(save, 'nobody', { x: 7, y: 5 }, 0), save, 'no such thing');
  assert.equal(putThing(save, 'b', { x: 0, y: 0 }, 0), save, 'from its place into the sea');
});

test('putThing: the cell of a thing that was moved aside is taken too', () => {
  const save = town({ a: 'house:0:0:0', b: 'shop:0:0:0', c: 'park' });
  assert.equal(shown(save).b, 'shop 0,-1 0');
  assert.equal(putThing(save, 'c', { x: 7, y: 6 }, 0), save);
});

test('bagThing: back into the bag; already there or unknown → the same object', () => {
  const save = town({ a: 'house:0:0:3', b: 'road' });
  const next = bagThing(save, 'a');
  assert.deepEqual(next, { ...EMPTY, things: { a: 'house', b: 'road' } });
  assert.equal(bagThing(next, 'a'), next);
  assert.equal(bagThing(save, 'nobody'), save);
});

test('offer: waits as it was shown; a second one of the same round changes nothing', () => {
  const save = saved();
  const next = offer(save, 'r1', ['shop', 'park', 'house']);
  assert.deepEqual(next, { ...EMPTY, offers: { r1: 'shop,park,house' } });
  assert.equal(offer(next, 'r1', ['shop', 'park', 'house']), next);
  assert.equal(offer(next, 'r1', ['cafe', 'solar', 'church']), next);
  assert.equal(offer(takeOffer(next, 'r1', 'park'), 'r1', ['cafe', 'solar', 'church']).offers.r1, undefined, 'answered already');
});

test('takeOffer: the building comes into the bag and the offer is gone; only one of the three, only once', () => {
  const save = saved({ offers: { r1: 'shop,park,house', r2: 'cafe,house,school' } });
  const next = takeOffer(save, 'r1', 'park');
  assert.deepEqual(next, { ...EMPTY, things: { 'r1-b-park': 'park' }, offers: { r2: 'cafe,house,school' } });
  assert.equal(takeOffer(next, 'r1', 'shop'), next, 'answered already');
  assert.equal(takeOffer(save, 'r1', 'church'), save, 'not one of the three');
  assert.equal(takeOffer(save, 'r9', 'shop'), save, 'no such offer');
});

test('an offer that came back after its building was taken: reading ends it, the building stays as it stands', () => {
  const save = saved({ things: { 'r1-b-park': 'park:1:1:2' }, offers: { r1: 'shop,park,house' } });
  assert.deepEqual(readSave(save), { ...EMPTY, things: { 'r1-b-park': 'park:1:1:2' } });
});

test('one building a round: of two answers the one that stands stays, else the smaller id; other rounds are not touched', () => {
  const kept = (things) => readSave({ things }).things;
  assert.deepEqual(kept({ 'r1-b-park': 'park', 'r1-b-shop': 'shop:1:1:0' }), { 'r1-b-shop': 'shop:1:1:0' });
  assert.deepEqual(kept({ 'r1-b-park': 'park:1:1:0', 'r1-b-shop': 'shop' }), { 'r1-b-park': 'park:1:1:0' });
  assert.deepEqual(kept({ 'r1-b-shop': 'shop', 'r1-b-park': 'park' }), { 'r1-b-park': 'park' });
  assert.deepEqual(kept({ 'r1-b-shop': 'shop:1:1:0', 'r1-b-park': 'park:2:2:0' }), { 'r1-b-park': 'park:2:2:0' });
  const others = { 'r1-b-park': 'park', 'r2-b-shop': 'shop', 'r1-r1': 'road', 'r1-g': 'tree' };
  assert.deepEqual(kept(others), others);
});

test('give: into the bag; an id that exists → the same object', () => {
  const save = town({ a: 'house:0:0:0' });
  const next = give(save, 'r1-g', 'flowers');
  assert.deepEqual(next.things, { a: 'house:0:0:0', 'r1-g': 'flowers' });
  assert.equal(give(next, 'r1-g', 'tree'), next);
  assert.equal(give(save, 'a', 'house'), save);
});

test('countRound: today only; the same round once', () => {
  const save = saved({ days: { '2026-12-27': { r0: 1 } } });
  const next = countRound(save, DAY, 'r1');
  assert.deepEqual(next.days, { [DAY]: { r1: 1 } });
  assert.equal(countRound(next, DAY, 'r1'), next);
  assert.deepEqual(countRound(next, DAY, 'r2').days, { [DAY]: { r1: 1, r2: 1 } });
});

test('thank: once for a need of a house', () => {
  const next = thank(saved(), 'a', 'road');
  assert.deepEqual(next.thanked, { 'a:road': 1 });
  assert.equal(thank(next, 'a', 'road'), next);
  assert.deepEqual(thank(next, 'a', 'water').thanked, { 'a:road': 1, 'a:water': 1 });
});

test('a change leaves everything else as it was', () => {
  const save = saved({
    things: { a: 'house:0:0:0', b: 'road' },
    offers: { r1: 'shop,park,house', r2: 'cafe,house,school' },
    thanked: { 'a:road': 1 },
    days: { [DAY]: { r1: 1 } },
  });
  const parts = (next, changed) => {
    for (const part of ['v', 'things', 'offers', 'thanked', 'levels', 'days'])
      if (!changed.includes(part)) assert.deepEqual(next[part], save[part], `${changed}: ${part}`);
  };
  parts(putThing(save, 'b', { x: 7, y: 8 }, 0), ['things']);
  parts(bagThing(save, 'a'), ['things']);
  parts(give(save, 'x', 'tree'), ['things']);
  parts(offer(save, 'r3', ['shop', 'park', 'house']), ['offers']);
  parts(takeOffer(save, 'r1', 'shop'), ['things', 'offers']);
  parts(countRound(save, DAY, 'r5'), ['days']);
  parts(thank(save, 'a', 'water'), ['thanked']);
  parts(buy(save, 'x', 'fountain'), ['things']);
  parts(celebrate(save, 1), ['levels']);
});

// ---------- cells and the growing land ----------

for (const [buildings, size, middle] of [
  [0, 15, 7],
  [8, 19, 9],
  [20, 23, 11],
  [40, 27, 13],
])
  test(`${size} × ${size}: stored numbers count from the middle ${middle},${middle}`, () => {
    // the house of the gift and a park are two of the buildings
    const save = town({ ...inBag(Math.max(0, buildings - 2)), a: buildings ? 'park:2:-3:1' : 'road:2:-3:1', r: 'road' });
    const { model } = islandOf(save);
    assert.equal(model.size, size);
    assert.equal(model.land.length, size * size);
    const { x, y, turn } = model.placed.find((item) => item.id === 'a');
    assert.deepEqual({ x, y, turn }, { x: middle + 2, y: middle - 3, turn: 1 });
    assert.equal(putThing(save, 'r', { x: middle, y: middle }, 0).things.r, 'road:0:0:0');
    assert.equal(putThing(save, 'r', { x: middle - 4, y: middle + 1 }, 3).things.r, 'road:-4:1:3');
  });

test('a town keeps its places when the land grows', () => {
  const things = { a: 'house:0:0:0', b: 'shop:-4:2:1', c: 'road:5:-1:0', d: 'tree:0:5:2' };
  const before = shown(town(things));
  assert.deepEqual(before, { a: 'house 0,0 0', b: 'shop -4,2 1', c: 'road 5,-1 0', d: 'tree 0,5 2' });
  for (const more of [5, 17, 37]) {
    const after = shown(town({ ...things, ...inBag(more) }));
    for (const id of Object.keys(things)) assert.equal(after[id], before[id], `${more + 3} buildings: ${id}`);
  }
});

// ---------- the bag and collisions ----------

test('islandOf: the bag has the ids of each kind, sorted; nothing is changed by reading', () => {
  const save = town({ r2: 'road', a: 'house:0:0:0', r10: 'road', r1: 'road', t: 'tree' });
  const { bag } = islandOf(save);
  assert.deepEqual(bag.road, ['r1', 'r10', 'r2', 'start-road-1', 'start-road-2', 'start-road-3', 'start-road-4']);
  assert.deepEqual(bag.tree, ['t']);
  assert.deepEqual(bag.house, ['start-house']);
  assert.deepEqual(bag.cafe ?? [], []);
});

test('two things on one cell: the first by id stays, the later ones go to the nearest free cells (distance, then y, then x)', () => {
  const things = Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => [id, 'house:0:0:0']));
  assert.deepEqual(shown(town(things)), {
    a: 'house 0,0 0',
    b: 'house 0,-1 0',
    c: 'house -1,0 0',
    d: 'house 1,0 0',
    e: 'house 0,1 0',
    f: 'house -1,-1 0',
    g: 'house 1,-1 0',
  });
});

test('a thing on its own cell is not pushed away by one that looks for a place', () => {
  // b has to leave 0,0 and 0,-1 would be the first choice, but c stands there
  assert.deepEqual(shown(town({ a: 'house:0:0:0', b: 'house:0:0:1', c: 'house:0:-1:2' })), {
    a: 'house 0,0 0',
    b: 'house -1,0 1',
    c: 'house 0,-1 2',
  });
});

test('a thing outside the land comes to the nearest ground it may stand on', () => {
  const save = town({ a: 'house:100:0:0', b: 'road:100:0:0' });
  const { model } = islandOf(save);
  const row = model.land.slice(7 * 15, 8 * 15);
  const at = (id) => model.placed.find((item) => item.id === id);
  assert.deepEqual([at('a').x, at('a').y], [row.lastIndexOf('grass'), 7]);
  assert.deepEqual([at('b').x, at('b').y], [row.lastIndexOf('sand'), 7]);
});

test('no free cell left → the bag; nothing is lost', () => {
  const ground = islandOf(saved()).model.land.filter((l) => l !== 'sea').length;
  const ids = Array.from({ length: ground + 3 }, (_, i) => `r-${String(i).padStart(4, '0')}`);
  const island = islandOf(town(Object.fromEntries(ids.map((id) => [id, 'road:0:0:0']))));
  assert.equal(island.model.placed.length, ground);
  assert.deepEqual(island.bag.road, [...ids.slice(-3), ...Object.keys(STARTER).slice(1)]);
  expectSound(island);
});

test('the island is the same whatever the order of the saved things', () => {
  const things = {
    b: 'house:0:0:0',
    B: 'shop:0:0:1',
    a: 'road:0:0:2',
    z: 'tree:0:-1:0',
    c: 'park:50:50:0',
    y: 'road',
    x: 'road',
    k: 'cafe',
  };
  const entries = Object.entries(things);
  const first = islandOf(town(things));
  for (let i = 1; i < entries.length; i++) {
    const turned = Object.fromEntries([...entries.slice(i), ...entries.slice(0, i)].reverse());
    assert.deepEqual(islandOf(town(turned)), first);
  }
});

// ---------- two devices, the real merge of kf.js ----------

const { KF } = boot();
const SLUG = 'island';

/** One account on the server and devices that sync with it, as `absorb` / `doPush` of kf.js do it. */
const account = (start) => {
  const server = { state: start ? { gameData: { [SLUG]: plain(start) } } : {} };
  const device = (base = server.state) => {
    const d = { base: plain(base), state: plain(base) };
    d.save = () => readSave(d.state.gameData?.[SLUG]);
    /** Every change: read anew → one store function → write. */
    d.do = (change) => {
      const next = change(deepFreeze(plain(d.save())));
      d.state.gameData = { ...d.state.gameData, [SLUG]: plain(next) };
    };
    d.sync = () => {
      d.state = plain(KF._merge3(plain(d.base), plain(d.state), plain(server.state)));
      server.state = plain(d.state);
      d.base = plain(d.state);
    };
    return d;
  };
  return { server, device };
};
/** Both send and take everything; then nothing may change any more and both see one island. @returns {Record<string, string>} */
const settle = (a, b, note = '') => {
  a.sync();
  b.sync();
  a.sync();
  const [one, two] = [sorted(a.save()), sorted(b.save())];
  assert.deepEqual(one, two, `${note} the saves differ`);
  assert.deepEqual(islandOf(a.save()), islandOf(b.save()), `${note} the islands differ`);
  expectSound(islandOf(a.save()), note);
  for (const d of [a, b, a, b]) d.sync();
  assert.deepEqual(sorted(a.save()), one, `${note} a second merge changed something`);
  assert.deepEqual(sorted(b.save()), one, `${note} a second merge changed something`);
  return shown(a.save());
};
const at = (x, y) => ({ x: 7 + x, y: 7 + y }); // 15 × 15

test('merge: both move the same house → one house, on one of the two places', () => {
  const { device } = account(town({ h: 'house:0:0:0', s: 'shop:4:0:0' }));
  const [a, b] = [device(), device()];
  a.do((s) => putThing(s, 'h', at(2, 3), 1));
  b.do((s) => putThing(s, 'h', at(-3, -1), 2));
  const seen = settle(a, b);
  assert.deepEqual(Object.keys(seen).sort(), ['h', 's']);
  assert.ok(['house 2,3 1', 'house -3,-1 2'].includes(seen.h), seen.h);
});

test('merge: two things put on one cell → both stand, the first by id on its cell', () => {
  const { device } = account(town({ a: 'house', b: 'shop' }));
  const [one, two] = [device(), device()];
  one.do((s) => putThing(s, 'b', at(0, 0), 0));
  two.do((s) => putThing(s, 'a', at(0, 0), 0));
  assert.deepEqual(settle(one, two), { a: 'house 0,0 0', b: 'shop 0,-1 0' });
});

test('merge: both finish different rounds → everything of both, once', () => {
  const { device } = account(saved());
  const [a, b] = [device(), device()];
  for (const [d, round, kind] of [
    [a, 'ra', 'shop'],
    [b, 'rb', 'park'],
  ]) {
    d.do((s) => offer(s, round, ['shop', 'park', 'house']));
    d.do((s) => countRound(s, DAY, round));
    d.do((s) => takeOffer(s, round, kind));
    for (let i = 1; i <= 4; i++) d.do((s) => give(s, `${round}-r${i}`, 'road'));
  }
  const seen = settle(a, b);
  assert.equal(Object.keys(seen).length, 5 + 5);
  assert.deepEqual([seen['ra-b-shop'], seen['rb-b-park']], ['shop bag', 'park bag']);
  assert.deepEqual(Object.keys(a.save().days[DAY]).sort(), ['ra', 'rb']);
  assert.deepEqual(a.save().offers, {});
});

test('merge: the same offer answered on both → one building: the one that stands, whoever is first; no offer', () => {
  for (const isAFirst of [true, false]) {
    const { device } = account(saved({ offers: { r1: 'shop,park,house' } }));
    const [a, b] = [device(), device()];
    a.do((s) => takeOffer(s, 'r1', 'house')); // the smaller id, but only in the bag
    b.do((s) => takeOffer(s, 'r1', 'park'));
    b.do((s) => putThing(s, 'r1-b-park', at(1, 1), 0));
    const seen = isAFirst ? settle(a, b) : settle(b, a);
    assert.deepEqual(seen, { 'r1-b-park': 'park 1,1 0' });
    assert.deepEqual(a.save().offers, {});
  }
});

test('merge: an offer answered on one device is gone on the other, which only built meanwhile', () => {
  const { device } = account(saved({ things: { h: 'house' }, offers: { r1: 'shop,park,house' } }));
  const [a, b] = [device(), device()];
  a.do((s) => takeOffer(s, 'r1', 'shop'));
  b.do((s) => putThing(s, 'h', at(0, 0), 0));
  assert.deepEqual(settle(b, a), { h: 'house 0,0 0', 'r1-b-shop': 'shop bag' });
  assert.deepEqual(b.save().offers, {});
});

test('merge: one puts into the bag what the other moves → it is in one of the two places', () => {
  for (const order of [0, 1]) {
    const { device } = account(town({ h: 'house:0:0:0' }));
    const [a, b] = [device(), device()];
    a.do((s) => bagThing(s, 'h'));
    b.do((s) => putThing(s, 'h', at(2, 0), 0));
    const seen = order ? settle(b, a) : settle(a, b);
    assert.deepEqual(Object.keys(seen), ['h']);
    assert.ok(['house bag', 'house 2,0 0'].includes(seen.h), seen.h);
  }
});

test('merge: both open the island for the first time and build → one house and four roads', () => {
  const { device } = account(null);
  const [a, b] = [device(), device()];
  a.do((s) => putThing(s, 'start-house', at(0, 0), 0));
  b.do((s) => putThing(s, 'start-road-1', at(0, 1), 0));
  settle(a, b);
  assert.deepEqual(everything(a.save()), {
    'start-house': 'house 0,0 0',
    'start-road-1': 'road 0,1 0',
    'start-road-2': 'road bag',
    'start-road-3': 'road bag',
    'start-road-4': 'road bag',
  });
});

test('merge: a new device that builds before its first sync does not throw the standing house back into the bag', () => {
  for (const order of [0, 1]) {
    const { device } = account(null);
    const [old, fresh] = [device(), device()];
    old.do((s) => putThing(s, 'start-house', at(2, 1), 3));
    old.do((s) => thank(s, 'start-house', 'road'));
    old.sync();
    fresh.do((s) => s); // opened: read and written back
    fresh.do((s) => give(s, 'r1-g', 'tree'));
    fresh.do((s) => putThing(s, 'start-road-1', at(0, -2), 0));
    const seen = order ? settle(old, fresh) : settle(fresh, old);
    assert.deepEqual(seen, { 'start-house': 'house 2,1 3', 'start-road-1': 'road 0,-2 0', 'r1-g': 'tree bag' });
  }
});

test('merge: a device with an empty base (its memory of the last sync is gone) loses and doubles nothing', () => {
  const start = saved({
    things: { h: 'house:0:0:0', r: 'road' },
    offers: { r1: 'shop,park,house', r2: 'cafe,house,school' },
    thanked: { 'h:road': 1 },
    days: { [DAY]: { r0: 1 } },
  });
  const { device } = account(start);
  const [fresh, old] = [device(), device()];
  old.base = {};
  fresh.do((s) => takeOffer(s, 'r1', 'park'));
  fresh.do((s) => putThing(s, 'r1-b-park', at(3, 0), 0));
  fresh.do((s) => give(s, 'r1-r1', 'road'));
  old.do((s) => give(s, 'r3-g', 'tree'));
  const seen = settle(fresh, old);
  assert.deepEqual(seen, { h: 'house 0,0 0', r: 'road bag', 'r1-b-park': 'park 3,0 0', 'r1-r1': 'road bag', 'r3-g': 'tree bag' });
  // the marks were on both sides and are still marks: hearts do not come again, the round still counts
  for (const d of [fresh, old]) {
    const save = d.save();
    assert.equal(thank(save, 'h', 'road'), save);
    assert.ok('r0' in d.save().days[DAY]);
  }
  // the answered offer may have come back: taking it again gives no second building and does not touch the first
  old.do((s) => takeOffer(s, 'r1', 'shop'));
  assert.deepEqual(settle(old, fresh), seen);
});

test('merge: marks that both devices made stay marks through many merges (the generic merge adds numbers up)', () => {
  const { device } = account(null);
  const [a, b] = [device(), device()];
  for (const d of [a, b]) {
    d.do((s) => thank(s, 'start-house', 'road'));
    d.do((s) => countRound(s, DAY, 'r0'));
  }
  for (let i = 0; i < 6; i++) {
    a.do((s) => give(s, `a${i}`, 'tree'));
    b.do((s) => give(s, `b${i}`, 'tree'));
    settle(a, b, `round ${i}:`);
    for (const d of [a, b]) {
      const save = d.save();
      assert.equal(Object.keys(save.things).length, 2 * (i + 1));
      assert.deepEqual(save.thanked, { 'start-house:road': 1 });
      assert.deepEqual(save.days, { [DAY]: { r0: 1 } });
      assert.equal(save.v, 1);
      assert.equal(thank(save, 'start-house', 'road'), save);
      assert.equal(countRound(save, DAY, 'r0'), save);
    }
  }
});

test('merge: a guest who played is taken into an account (as KF.auth.adoptGuest does): the things of both, once', () => {
  const mine = saved({
    things: {
      'start-house': 'house:0:0:0',
      'start-road-1': 'road:0:1:0',
      'start-road-2': 'road',
      'start-road-3': 'road',
      'start-road-4': 'road',
      'r1-b-shop': 'shop:3:0:0',
    },
    offers: { r2: 'cafe,house,school' },
    thanked: { 'start-house:road': 1 },
    days: { [DAY]: { r1: 1 } },
  });
  const guest = saved({
    things: {
      'start-house': 'house:0:0:2',
      'start-road-1': 'road',
      'start-road-2': 'road',
      'start-road-3': 'road',
      'start-road-4': 'road',
      'g1-b-park': 'park:3:0:0',
    },
    offers: { g2: 'solar,house,church' },
    thanked: { 'start-house:road': 1 },
    days: { [DAY]: { g1: 1 } },
  });
  const state = (save) => ({ gameData: { [SLUG]: plain(save) } });
  const both = readSave(plain(KF._merge3({}, state(guest), state(mine))).gameData[SLUG]);
  assert.deepEqual(Object.keys(shown(both)).sort(), [
    'g1-b-park',
    'r1-b-shop',
    'start-house',
    'start-road-1',
    'start-road-2',
    'start-road-3',
    'start-road-4',
  ]);
  assert.deepEqual([shown(both)['g1-b-park'], shown(both)['r1-b-shop']], ['park 3,0 0', 'shop 3,-1 0']);
  assert.deepEqual(both.offers, { r2: 'cafe,house,school', g2: 'solar,house,church' });
  assert.deepEqual(Object.keys(both.days[DAY]).sort(), ['g1', 'r1']);
  assert.deepEqual(both.thanked, { 'start-house:road': 1 });
  expectSound(islandOf(both));
});

test('merge: things of a newer page survive changes of an older one', () => {
  const { device } = account(town({ ...HIDDEN, h: 'house' }));
  const [a, b] = [device(), device()];
  a.do((s) => putThing(s, 'h', at(1, 1), 0));
  b.do((s) => give(s, 'g', 'tree'));
  settle(a, b);
  for (const [id, value] of Object.entries(HIDDEN)) assert.equal(a.save().things[id], value);
});

/** Seeded generator (mulberry32). */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

for (const forgets of [false, true])
  test(`any play on two devices with syncs in between${forgets ? ', one of which forgets its last sync' : ''}: nothing lost, nothing doubled`, () => {
    const met = { clash: 0, both: 0, put: 0, big: 0, bought: 0, celebrated: 0, second: 0 };
    for (let seed = 1; seed <= runs(250, 50); seed++) {
      const rnd = seeded(seed);
      const pick = (list) => list[Math.floor(rnd() * list.length)];
      // a new player, or a town a few buildings before the next level: the land grows while they play
      const houses = inBag(pick([0, 5, 16, 35]));
      const { device } = account(rnd() < 0.4 ? null : saved({ things: { castle: 'castle:1:1:0', ...houses } }));
      const devices = [device(), device()];
      const castle = devices[0].save().things.castle;
      /** What the child got: id → kinds it may be. */
      const got = new Map([['start-house', ['house']], ...[1, 2, 3, 4].map((n) => [`start-road-${n}`, ['road']])]);
      if (castle) for (const id of Object.keys(houses)) got.set(id, ['house']);
      const offers = new Map();
      const thanked = new Set();
      const counted = new Set();
      const celebrated = new Set();
      let n = 0;
      for (let i = 0; i < 40; i++) {
        const d = pick(devices);
        const act = rnd();
        const mine = Object.keys(everything(d.save()));
        if (act < 0.4) {
          const special = mine.filter((name) => [...BIG, ...SHORE].includes((d.save().things[name] ?? '').split(':')[0]));
          const id = special.length && rnd() < 0.3 ? pick(special) : pick(mine);
          const before = d.save().things[id];
          const kind = (before ?? STARTER[id]).split(':')[0];
          const { land, size } = islandOf(d.save()).model;
          const shore = land.flatMap((ground, i) => (ground === 'sand' ? [{ x: i % size, y: Math.floor(i / size) }] : []));
          const cell = SHORE.includes(kind) ? pick(shore) : { x: Math.floor(rnd() * 5) + 5, y: Math.floor(rnd() * 5) + 5 };
          d.do((s) => putThing(s, id, cell, Math.floor(rnd() * 4)));
          if (d.save().things[id] !== before) {
            met.put++;
            if (BIG.includes(kind)) met.big++;
          }
        } else if (act < 0.5) d.do((s) => bagThing(s, pick(mine)));
        else if (act < 0.65) {
          const round = `r${++n}`;
          const kinds = pick([
            ['shop', 'park', 'house'],
            ['cafe', 'house', 'school'],
            ['stadium', 'terrace', 'bridge'],
            ['stadium', 'flats', 'airport'],
            ['ark', 'lighthouse', 'farm'],
          ]);
          d.do((s) => offer(s, round, kinds));
          offers.set(round, kinds);
          for (let k = 1; k <= 4; k++) {
            d.do((s) => give(s, `${round}-r${k}`, 'road'));
            got.set(`${round}-r${k}`, ['road']);
          }
          d.do((s) => countRound(s, DAY, round));
          counted.add(round);
        } else if (act < 0.8) {
          const round = pick([...Object.keys(d.save().offers), null]);
          if (round) {
            const id = `${round}-b`;
            if (got.has(id)) met.both++;
            // what still waits: a one-of-a-kind the island has is no choice any more
            const left = d.save().offers[round].split(',');
            const prize = left.filter((kind) => ONE.includes(kind));
            d.do((s) => takeOffer(s, round, prize.length && rnd() < 0.8 ? prize[0] : pick(left)));
            got.set(id, offers.get(round));
          }
        } else if (act < 0.83) {
          const house = pick(mine);
          d.do((s) => thank(s, house, 'road'));
          thanked.add(`${house}:road`);
        } else if (act < 0.86) {
          const [id, kind] = [`buy-${++n}`, pick(DECOR)];
          d.do((s) => buy(s, id, kind));
          got.set(id, [kind]);
          met.bought++;
        } else if (act < 0.88) {
          const grown = newLevel(d.save());
          if (grown) {
            d.do((s) => celebrate(s, grown));
            celebrated.add(String(grown));
            met.celebrated++;
          }
        } else {
          if (forgets && d === devices[1] && rnd() < 0.5) d.base = {};
          d.sync();
        }
      }
      settle(...devices, `seed ${seed}:`);
      const save = devices[0].save();
      // one building a round, whichever of the answers won
      const seen = Object.fromEntries(Object.entries(everything(save)).map(([id, what]) => [id.replace(/-b-[a-z]+$/, '-b'), what]));
      const kindSeen = (kind) => Object.values(seen).filter((what) => what.split(' ')[0] === kind).length;
      // a second one-of-a-kind (each device took one) stays in the save and is not shown
      const unseen = Object.entries(save.things)
        .filter(([id, value]) => id !== 'castle' && !(id.replace(/-b-[a-z]+$/, '-b') in seen) && ONE.includes(value.split(':')[0]))
        .map(([id, value]) => [id.replace(/-b-[a-z]+$/, '-b'), value.split(':')[0]]);
      if (unseen.length) met.second++;
      for (const [id, kind] of unseen) assert.equal(kindSeen(kind), 1, `seed ${seed}: ${id}, another ${kind}`);
      for (const kind of ONE) assert.ok(kindSeen(kind) <= 1, `seed ${seed}: ${kind} twice`);
      assert.deepEqual([...Object.keys(seen), ...unseen.map(([id]) => id)].sort(), [...got.keys()].sort(), `seed ${seed}`);
      const kindOfId = {
        ...Object.fromEntries(Object.entries(seen).map(([id, what]) => [id, what.split(' ')[0]])),
        ...Object.fromEntries(unseen),
      };
      for (const [id, kinds] of got) assert.ok(kinds.includes(kindOfId[id]), `seed ${seed}: ${id} is ${kindOfId[id]}`);
      assert.deepEqual(Object.keys(save.levels).sort(), [...celebrated].sort(), `seed ${seed}: levels`);
      for (const done of Object.values(save.levels)) assert.equal(done, 1, `seed ${seed}: a level is a mark`);
      assert.equal(save.things.castle, castle, `seed ${seed}`);
      assert.deepEqual(Object.keys(save.thanked).sort(), [...thanked].sort(), `seed ${seed}`);
      assert.deepEqual(Object.keys(save.days[DAY] ?? {}).sort(), [...counted].sort(), `seed ${seed}`);
      for (const [round, kinds] of offers) {
        const [open, answered] = [round in save.offers, got.has(`${round}-b`)];
        const owns = (kind) => Object.values(save.things).some((value) => value.split(':')[0] === kind);
        // the same cards in the same order; only a one-of-a-kind may be gone, and one the island has must be
        const left = open ? save.offers[round].split(',') : [];
        const isRight = (kind) => (ONE.includes(kind) ? !(owns(kind) && left.includes(kind)) : left.includes(kind));
        if (open) assert.ok(kinds.every(isRight), `seed ${seed}: ${round} offers ${left} of ${kinds}`);
        if (open)
          assert.deepEqual(
            left,
            kinds.filter((kind) => left.includes(kind)),
            `seed ${seed}: ${round}`,
          );
        // without its memory of the last sync an answered offer may come back; taking it is harmless (tests above)
        assert.ok(forgets ? open || answered : open !== answered, `seed ${seed}: ${round} open ${open}, answered ${answered}`);
      }
      const spots = Object.values(save.things).filter((value) => value.includes(':'));
      if (new Set(spots.map((value) => value.split(':').slice(1, 3).join())).size < spots.length) met.clash++;
    }
    for (const [name, times] of Object.entries(met))
      assert.ok(times > runs(20, 1), `«${name}» happened ${times} times: the test checks little`);
  });

test('details a newer page adds after the turn: the house stands, keeps them when it moves, and is not lost in the bag', () => {
  const save = readSave({ things: { a: 'house:1:2:0:red' } });
  assert.deepEqual(save.things, { a: 'house:1:2:0:red' });
  assert.deepEqual(shown(save), { a: 'house 1,2 0' });
  const { size } = islandOf(save).model;
  const middle = (size - 1) / 2;
  assert.equal(putThing(save, 'a', { x: middle, y: middle - 1 }, 3).things.a, 'house:0:-1:3:red');
  assert.equal(bagThing(save, 'a').things.a, 'house');
});

test('an answered offer that a merge brought back is over; one that waits stays', () => {
  const save = readSave({ things: { 'r1-b-park': 'park' }, offers: { r1: 'shop,park,house', r2: 'cafe,house,school' } });
  assert.deepEqual(save.offers, { r2: 'cafe,house,school' });
  assert.deepEqual(save.things, { 'r1-b-park': 'park' });
});

// ---------- stage 2: big things, the shore, levels, the shop (.pi/plan-island-2.md) ----------

/** 15 × 15: grid cells of a place counted from the middle. */
const standing = (things) => {
  const save = town(things);
  expectSound(islandOf(save));
  return shown(save);
};

test('a stage 1 save reads exactly as before: every place, turn and bag, and nothing is celebrated or bought yet', () => {
  const raw = deepFreeze({
    v: 1,
    things: {
      'start-house': 'house:0:0:2',
      'start-road-1': 'road:0:1:0',
      'r1-b-shop': 'shop:-3:2:1',
      'r1-r1': 'road:1:1:0',
      'r2-b-park': 'park:0:0:3', // a merge put both here: the first by id stays
      'r3-g': 'flowers:0:6:0',
      'r4-b-church': 'church',
    },
    offers: { r5: 'cafe,house,school' },
    thanked: { 'start-house:road': 1 },
    days: { [DAY]: { r1: 1 } },
  });
  const save = readSave(raw);
  assert.deepEqual(save, { ...raw, levels: {} });
  assert.equal(islandOf(save).model.size, 15);
  assert.deepEqual(everything(save), {
    'start-house': 'house 0,-1 2',
    'start-road-1': 'road 0,1 0',
    'start-road-2': 'road bag',
    'start-road-3': 'road bag',
    'start-road-4': 'road bag',
    'r1-b-shop': 'shop -3,2 1',
    'r1-r1': 'road 1,1 0',
    'r2-b-park': 'park 0,0 3',
    'r3-g': 'flowers 0,6 0',
    'r4-b-church': 'church bag',
  });
  assert.equal(newLevel(save), null);
});

test('2 × 2: x, y in the save is its cell with the smallest x and y; it moves onto its own cells and not over the edge', () => {
  const save = town({ s: 'stadium', h: 'house:3:0:0' });
  const put = putThing(save, 's', { x: 7, y: 7 }, 1);
  assert.equal(put.things.s, 'stadium:0:0:1');
  assert.equal(putThing(put, 's', { x: 8, y: 7 }, 1).things.s, 'stadium:1:0:1', 'half on its own cells');
  assert.equal(putThing(put, 's', { x: 6, y: 6 }).things.s, 'stadium:-1:-1:1', 'keeps its turn');
  assert.equal(putThing(put, 's', { x: 9, y: 7 }, 1), put, 'its right column is on the house');
  assert.equal(putThing(put, 'h', { x: 8, y: 8 }, 0), put, 'the house onto its far corner');
  // the middle row of a 15 × 15 island: grass up to 5 from the middle
  assert.notEqual(putThing(put, 's', { x: 11, y: 7 }, 1), put);
  assert.equal(putThing(put, 's', { x: 12, y: 7 }, 1), put, 'its right column would be on the sand');
});

test('2 × 2 on small things: the first by id stays, the others find the nearest place with room', () => {
  // the stadium is first: both small ones go
  assert.deepEqual(standing({ m: 'stadium:0:0:0', x: 'tree:1:0:0', y: 'house:1:1:2' }), {
    m: 'stadium 0,0 0',
    x: 'tree 1,-1 0',
    y: 'house 2,1 2',
  });
  // the small ones are first: the stadium goes where all its four cells are free
  assert.deepEqual(standing({ a: 'tree:1:0:0', b: 'house:0:1:0', m: 'stadium:0:0:3' }), {
    a: 'tree 1,0 0',
    b: 'house 0,1 0',
    m: 'stadium -1,-1 3',
  });
  // one first, one later: that one is on its own cell and is not pushed off by the stadium that looks for a place
  assert.deepEqual(standing({ a: 'tree:1:1:0', m: 'stadium:0:0:0', z: 'tree:0:0:0' }), {
    a: 'tree 1,1 0',
    m: 'stadium 1,-1 0',
    z: 'tree 0,0 0',
  });
});

test('2 × 2 on 2 × 2: they part, and none stands on the sand', () => {
  assert.deepEqual(standing({ a: 'airport:0:0:0', b: 'stadium:1:1:0' }), { a: 'airport 0,0 0', b: 'stadium 2,1 0' });
  assert.deepEqual(standing({ a: 'stadium:0:0:0', b: 'airport:0:0:0' }), { a: 'stadium 0,0 0', b: 'airport 0,-2 0' });
});

test('2 × 2 without room anywhere → the bag', () => {
  const cells = [];
  for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if ((x + y) % 2 === 0) cells.push([x, y]);
  const trees = Object.fromEntries(cells.map(([x, y]) => [`a${x},${y}`, `tree:${x}:${y}:0`]));
  const save = town({ ...trees, s: 'stadium:0:0:0' });
  const { model, bag } = islandOf(save);
  assert.deepEqual(bag.stadium, ['s']);
  assert.ok(!model.placed.some((item) => item.id === 's'));
  assert.equal(save.things.s, 'stadium:0:0:0', 'the save remembers its place');
});

// Shores in the middle row (plan of stage 1: grass, a ring of sand, sea): 8, 10 and 12 cells from the middle.
test('the land grew: the ark goes to the nearest free shore, everything on grass keeps its place', () => {
  const things = { ark: 'ark:8:0:1', h: 'house:7:0:0', t: 'tree:8:1:0' };
  const seen = (buildings, more = {}) => {
    const save = town({ ...inBag(buildings - 3), ...things, ...more });
    expectSound(islandOf(save));
    const all = shown(save);
    assert.equal(save.things.ark, 'ark:8:0:1', 'reading writes nothing');
    return [all.ark, all.h, all.t];
  };
  assert.deepEqual(seen(8), ['ark 8,0 1', 'house 7,0 0', 'tree 8,1 0']);
  assert.deepEqual(seen(19), ['ark 8,0 1', 'house 7,0 0', 'tree 8,1 0']);
  assert.deepEqual(seen(20), ['ark 10,0 1', 'house 7,0 0', 'tree 8,1 0']);
  assert.deepEqual(seen(40), ['ark 12,0 1', 'house 7,0 0', 'tree 8,1 0']);
  assert.equal(seen(20, { b: 'bench:10:0:0' })[0], 'ark 10,-1 1', 'the nearest shore is taken');
});

test('the ark and the lighthouse are put on sand and on nothing else', () => {
  for (const kind of SHORE) {
    const save = town({ a: kind });
    assert.equal(putThing(save, 'a', { x: 7, y: 7 }, 0), save, 'grass');
    assert.equal(putThing(save, 'a', { x: 14, y: 14 }, 0), save, 'sea');
    assert.equal(putThing(save, 'a', { x: 13, y: 7 }, 0).things.a, `${kind}:6:0:0`);
  }
});

// ---------- one of a kind ----------

test('two of a one-of-a-kind: the first by id is shown, the other stays in the save, unseen and not counted', () => {
  for (const kind of ONE) {
    const [first, second] = SHORE.includes(kind) ? ['6:0', '-6:0'] : ['-3:0', '2:0'];
    const both = town({ a: `${kind}:${first}:0`, b: `${kind}:${second}:0` });
    assert.deepEqual(shown(both), { a: `${kind} ${first.replace(':', ',')} 0` });
    assert.deepEqual(readSave(both).things, both.things);
    assert.deepEqual(shown(town({ a: kind, b: kind })), { a: `${kind} bag` });
  }
  // the cell of the unseen one is free
  assert.deepEqual(shown(town({ a: 'townhall:0:0:0', b: 'townhall:3:0:0', c: 'house:3:0:0' })), { a: 'townhall 0,0 0', c: 'house 3,0 0' });
  assert.equal(progress(town({ ...inBag(6), a: 'townhall', b: 'townhall' })).owned, 8, 'six houses, the gift, one town hall');
});

test('two of a one-of-a-kind: when the shown one goes into the bag, the other does not turn up in its place', () => {
  const save = town({ a: 'stadium:0:0:0', b: 'stadium:-4:0:0' });
  const next = bagThing(save, 'a');
  assert.deepEqual(shown(next), { a: 'stadium bag' });
  assert.deepEqual(shown(putThing(next, 'a', { x: 9, y: 7 }, 0)), { a: 'stadium 2,0 0' });
});

test('two of a one-of-a-kind: the one that stands is shown, also when the first by id lies in the bag', () => {
  for (const kind of ONE) {
    const spot = SHORE.includes(kind) ? '6:0' : '0:0';
    const seen = { b: `${kind} ${spot.replace(':', ',')} 0` };
    assert.deepEqual(shown(town({ a: kind, b: `${kind}:${spot}:0` })), seen);
    assert.deepEqual(shown(town({ a: kind, b: `${kind}:${spot}:0`, c: kind })), seen);
  }
});

test('merge: the stadium that stands does not go because the other device has one with a smaller id in its bag', () => {
  for (const order of [0, 1]) {
    const { device } = account(saved({ offers: { r1: 'stadium,shop,park', r2: 'stadium,cafe,house' } }));
    const [a, b] = [device(), device()];
    a.do((s) => takeOffer(s, 'r1', 'stadium'));
    b.do((s) => takeOffer(s, 'r2', 'stadium'));
    b.do((s) => putThing(s, 'r2-b-stadium', at(0, 0), 1));
    assert.deepEqual(order ? settle(b, a) : settle(a, b), { 'r2-b-stadium': 'stadium 0,0 1' });
  }
});

test('an offer of which nothing is left becomes a house: the round is not lost', () => {
  const three = 'airport,stadium,observatory';
  const owned = { x: 'airport', y: 'stadium:0:0:0', z: 'observatory' };
  const save = readSave(saved({ things: owned, offers: { r1: three, r2: 'stadium,shop' } }));
  assert.deepEqual(save.offers, { r1: 'house', r2: 'shop' });
  assert.deepEqual(readSave(save).offers, save.offers);
  assert.equal(takeOffer(save, 'r1', 'house').things['r1-b-house'], 'house');
  // the island has only two of them: the third is still a choice
  assert.deepEqual(readSave(saved({ things: { x: 'airport', y: 'stadium' }, offers: { r1: three } })).offers, { r1: 'observatory' });
  // names of a newer page are kept
  assert.deepEqual(readSave(saved({ things: owned, offers: { r1: 'stadium,moonbase' } })).offers, { r1: 'moonbase' });
});

test('merge: the three of a waiting offer were got on the other device → a house waits on both', () => {
  const { device } = account(saved({ offers: { r1: 'airport,stadium,observatory' } }));
  const [a, b] = [device(), device()];
  a.do((s) => give(s, 'g', 'tree'));
  for (const [i, kind] of ['airport', 'stadium', 'observatory'].entries()) {
    b.do((s) => offer(s, `s${i}`, [kind, 'shop', 'park']));
    b.do((s) => takeOffer(s, `s${i}`, kind));
  }
  settle(a, b);
  assert.deepEqual([a.save().offers, b.save().offers], [{ r1: 'house' }, { r1: 'house' }]);
  a.do((s) => takeOffer(s, 'r1', 'house'));
  assert.equal(settle(a, b)['r1-b-house'], 'house bag');
});

test('merge: each device takes the stadium of its own round → one is shown, both stay in the save', () => {
  for (const order of [0, 1]) {
    const { device } = account(saved({ offers: { r1: 'stadium,shop,park', r2: 'stadium,cafe,house' } }));
    const [a, b] = [device(), device()];
    a.do((s) => takeOffer(s, 'r1', 'stadium'));
    a.do((s) => putThing(s, 'r1-b-stadium', at(0, 0), 0));
    b.do((s) => takeOffer(s, 'r2', 'stadium'));
    b.do((s) => putThing(s, 'r2-b-stadium', at(1, 1), 2));
    assert.deepEqual(order ? settle(b, a) : settle(a, b), { 'r1-b-stadium': 'stadium 0,0 0' });
    assert.deepEqual(a.save().things, { 'r1-b-stadium': 'stadium:0:0:0', 'r2-b-stadium': 'stadium:1:1:2' });
    assert.deepEqual(a.save().offers, {});
  }
});

test('a one-of-a-kind that is there is no choice in an offer that still waits; the other cards stay', () => {
  const save = saved({ offers: { r1: 'stadium,shop,park', r2: 'cafe,stadium,house' } });
  assert.deepEqual(readSave(save).offers, save.offers);
  const next = readSave(takeOffer(save, 'r1', 'stadium'));
  assert.deepEqual(next.offers, { r2: 'cafe,house' });
  assert.deepEqual(readSave(takeOffer(save, 'r1', 'shop')).offers, { r2: 'cafe,stadium,house' });
});

// ---------- merges with big things ----------

test('merge: a stadium on one device, two small things under it on the other → all three stand, on their own cells', () => {
  for (const order of [0, 1]) {
    const { device } = account(town({ s: 'stadium', x: 'tree', y: 'house' }));
    const [a, b] = [device(), device()];
    a.do((s) => putThing(s, 's', at(0, 0), 1));
    b.do((s) => putThing(s, 'x', at(1, 0), 0));
    b.do((s) => putThing(s, 'y', at(1, 1), 2));
    assert.deepEqual(order ? settle(b, a) : settle(a, b), { s: 'stadium 0,0 1', x: 'tree 1,-1 0', y: 'house 2,1 2' });
  }
});

test('merge: the stadium and the airport put over each other → both stand', () => {
  const { device } = account(town({ a: 'airport', b: 'stadium' }));
  const [one, two] = [device(), device()];
  one.do((s) => putThing(s, 'a', at(0, 0), 0));
  two.do((s) => putThing(s, 'b', at(1, 1), 0));
  assert.deepEqual(settle(one, two), { a: 'airport 0,0 0', b: 'stadium 2,1 0' });
});

test('merge: the land grows by the buildings of the other device → the ark goes to the new shore on both', () => {
  const { device } = account(town({ ...inBag(18), ark: 'ark' })); // with the gift 20 – 1 building = 23 × 23 already
  const [a, b] = [device(town(inBag(16))), device(town(inBag(16)))];
  a.base = b.base = { gameData: { [SLUG]: plain(town({ ...inBag(16), ark: 'ark' })) } };
  a.state = plain(a.base);
  b.state = plain(b.base);
  assert.equal(level(a.save()), 1);
  a.do((s) => putThing(s, 'ark', { x: 9 + 8, y: 9 }, 0)); // 19 × 19
  assert.equal(a.save().things.ark, 'ark:8:0:0');
  b.do((s) => give(s, 'r9-b-shop', 'shop'));
  b.do((s) => give(s, 'r8-b-bank', 'bank'));
  assert.equal(settle(a, b).ark, 'ark 10,0 0');
});

// ---------- celebrate ----------

test('celebrate: a mark for the level, once', () => {
  const save = saved({ things: inBag(8) });
  const next = celebrate(save, 1);
  assert.deepEqual(next, { ...save, levels: { 1: 1 } });
  assert.equal(celebrate(next, 1), next);
  assert.deepEqual(celebrate(next, 2).levels, { 1: 1, 2: 1 });
});

test('readSave: celebrated levels are marks whatever number a merge made of them; no levels in a stage 1 save', () => {
  assert.deepEqual(readSave({ levels: { 1: 2, 2: 5 } }).levels, { 1: 1, 2: 1 });
  assert.deepEqual(readSave({ levels: { 1: 'yes', 2: null, 3: 1 } }).levels, { 3: 1 });
  assert.deepEqual(readSave({ levels: 3 }).levels, {});
});

test('merge: a level celebrated on both devices or on one never comes again on any of them', () => {
  for (const both of [true, false]) {
    const { device } = account(town(inBag(8)));
    const [a, b] = [device(), device()];
    assert.deepEqual([newLevel(a.save()), newLevel(b.save())], [1, 1]);
    a.do((s) => celebrate(s, 1));
    if (both) b.do((s) => celebrate(s, 1));
    for (let i = 0; i < 4; i++) {
      a.do((s) => give(s, `a${i}`, 'tree'));
      b.do((s) => give(s, `b${i}`, 'tree'));
      settle(a, b);
      for (const d of [a, b]) {
        assert.equal(newLevel(d.save()), null);
        assert.deepEqual(d.save().levels, { 1: 1 });
      }
    }
  }
});

test('merge: the buildings of two devices together jump over a level → only the highest is celebrated, once', () => {
  const { device } = account(town(inBag(6))); // 7 with the gift
  const [a, b] = [device(), device()];
  for (let i = 0; i < 7; i++) {
    a.do((s) => give(s, `a${i}`, 'shop'));
    b.do((s) => give(s, `b${i}`, 'park'));
  }
  a.do((s) => celebrate(s, newLevel(s))); // 14 buildings: a village
  settle(a, b); // 21: a town
  assert.deepEqual([newLevel(a.save()), newLevel(b.save())], [2, 2]);
  b.do((s) => celebrate(s, 2));
  settle(a, b);
  assert.deepEqual([newLevel(a.save()), newLevel(b.save())], [null, null]);
});

// ---------- buy ----------

test('buy: every decoration comes into the bag; nothing that has no price', () => {
  for (const kind of DECOR) assert.deepEqual(buy(saved(), 'buy-1', kind).things, { 'buy-1': kind });
  const save = saved();
  for (const kind of ['house', 'stadium', 'townhall', 'bridge', 'road', 'castle', 'constructor', '', undefined])
    assert.equal(buy(save, 'buy-1', kind), save, String(kind));
});

test('buy: an id that exists → the same object, so nobody pays for nothing', () => {
  const save = town({ 'buy-1': 'fountain:0:0:0' });
  assert.equal(buy(save, 'buy-1', 'tree'), save);
  assert.equal(buy(save, 'start-road-1', 'tree'), save, 'the gift');
});

test('buy: at most 80 decorations, bought or given, standing or in the bag; nothing else counts', () => {
  assert.equal(DECOR_LIMIT, 80);
  const decor = (n) =>
    Object.fromEntries(
      Array.from({ length: n }, (_, i) => [`d${i}`, i % 2 ? DECOR[i % 9] : `${DECOR[i % 9]}:${(i % 9) - 4}:${(i % 7) - 3}:0`]),
    );
  const others = { ...inBag(30), r1: 'road', r2: 'road:0:1:0', c: 'castle' };
  const almost = town({ ...decor(79), ...others });
  const full = buy(almost, 'last', 'pitch');
  assert.equal(full.things.last, 'pitch');
  assert.equal(buy(full, 'more', 'tree'), full);
  const over = town(decor(95));
  assert.equal(buy(over, 'more', 'tree'), over);
  // a gift of a round still comes
  assert.equal(give(full, 'r7-g', 'tree').things['r7-g'], 'tree');
});

test('merge: both devices buy up to the limit → everything that was paid for is there', () => {
  const start = Object.fromEntries(Array.from({ length: 78 }, (_, i) => [`d${i}`, 'tree']));
  const { device } = account(town(start));
  const [a, b] = [device(), device()];
  for (const [d, name] of [
    [a, 'a'],
    [b, 'b'],
  ])
    for (const i of [1, 2]) d.do((s) => buy(s, `buy-${name}${i}`, 'statue'));
  const seen = settle(a, b);
  assert.equal(Object.keys(seen).length, 82);
  for (const id of ['buy-a1', 'buy-a2', 'buy-b1', 'buy-b2']) assert.equal(seen[id], 'statue bag', id);
  const save = a.save();
  assert.equal(buy(save, 'more', 'tree'), save);
});
