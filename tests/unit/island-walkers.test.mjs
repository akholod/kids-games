// The people in the streets: the pure module games/island/walkers.js.
// Expected values: .pi/plan-island-2.md «walkers.js» and types/island.d.ts «IslandPerson», «IslandWalkers» (KG-9), not the module's output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { runs } from './amount.mjs';

// ISLAND_ROOT = a directory with a scratch (broken) copy of games/island/
const root = process.env.ISLAND_ROOT ? pathToFileURL(`${process.env.ISLAND_ROOT}/`) : new URL('../../', import.meta.url);
const { createWalkers, populationOf } = await import(new URL('games/island/walkers.js', root).href);

const FRAME = 16;
/** No plan names a speed; a person who covers more than this in one frame has jumped (it would be 5 cells a second). */
const JUMP = 0.08;

const deepFreeze = (value) => {
  if (value && typeof value === 'object') Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
};
/** An island drawn with letters: `+` road, `=` bridge, `H` house, `W` water tower, `.` grass. Frozen. */
const KIND = { '+': 'road', '=': 'bridge', H: 'house', W: 'watertower' };
const island = (...rows) =>
  deepFreeze({
    size: rows.length,
    next: 1,
    land: Array(rows.length ** 2).fill('grass'),
    placed: rows.flatMap((line, y) =>
      [...line].flatMap((c, x) => (KIND[c] ? [{ id: `${c}${x}-${y}`, thing: KIND[c], x, y, turn: 0 }] : [])),
    ),
  });
const TOWN = island(
  '.........', //
  '.+++++++.',
  '.+.H.+.+.',
  '.+...=.+.',
  '.+++++++.',
  '...+.H...',
  '...+.....',
  '...++++..',
  '.........',
);
const STREET = island('.......', '.......', '.......', '+++++++', '.......', '...H...', '.......');

const cellOf = ({ x, y }) => `${Math.round(x)},${Math.round(y)}`;
const roadsOf = (model) => new Set(model.placed.filter(({ thing }) => ['road', 'bridge'].includes(thing)).map(cellOf));
const copy = (walkers) => walkers.people.map((p) => ({ ...p }));
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Walks and looks at everybody after every frame. */
const walk = (walkers, seconds, look = () => {}) => {
  for (let i = 0; i < (seconds * 1000) / FRAME; i++) {
    const before = copy(walkers);
    walkers.step(FRAME);
    look(before, walkers.people);
  }
};
const expectOnRoads = (walkers, model, note = '') => {
  const roads = roadsOf(model);
  for (const [i, p] of walkers.people.entries()) assert.ok(roads.has(cellOf(p)), `${note} person ${i} at ${p.x},${p.y} is on no road`);
};
/** From the middle of the front of a home: near = on its cell or beside it. */
const expectNearHome = (walkers, model, note = '') => {
  const homes = model.placed.filter(({ thing }) => thing === 'house');
  for (const [i, p] of walkers.people.entries())
    assert.ok(
      homes.some((home) => far(home, p) <= 1.5),
      `${note} person ${i} at ${p.x},${p.y} is near no home`,
    );
};

test('people stay on road cells and never jump, in ten minutes with a full street', () => {
  const walkers = createWalkers({ model: TOWN, count: 24, seed: 7 });
  assert.equal(walkers.people.length, 24);
  expectOnRoads(walkers, TOWN, 'at the start:');
  walk(walkers, runs(600, 120), (before, after) => {
    expectOnRoads(walkers, TOWN);
    for (const [i, p] of after.entries()) assert.ok(far(before[i], p) <= JUMP, `person ${i} jumped ${far(before[i], p)}`);
  });
});

test('they go everywhere: all roads and the bridge, every way at a crossing, back from the ends', () => {
  const walkers = createWalkers({ model: TOWN, count: 3, seed: 1 });
  const seen = walkers.people.map(() => new Set());
  walk(walkers, 1800, (_, after) => {
    for (const [i, p] of after.entries()) seen[i].add(cellOf(p));
  });
  const all = [...roadsOf(TOWN)].sort();
  for (const cells of seen) assert.deepEqual([...cells].sort(), all);
});

test('they walk on the right side of the street, look where they go, and turn back at its ends', () => {
  const walkers = createWalkers({ model: STREET, count: 6, seed: 3 });
  const sides = { east: 0, west: 0 };
  walk(walkers, 300, (before, after) => {
    for (const [i, p] of after.entries()) {
      const dx = p.x - before[i].x;
      // the last cell at each end is for turning round
      if (Math.abs(dx) < 1e-6 || p.x < 1.1 || p.x > 4.9) continue;
      // y grows to the south: the right hand of one who goes east is south
      assert.ok(dx > 0 ? p.y > 3 : p.y < 3, `person ${i} goes ${dx > 0 ? 'east' : 'west'} at y ${p.y}`);
      assert.ok(Math.abs(p.angle - (dx > 0 ? Math.PI / 2 : -Math.PI / 2)) % (2 * Math.PI) < 0.5, `person ${i} looks to ${p.angle}`);
      sides[dx > 0 ? 'east' : 'west']++;
    }
  });
  assert.ok(sides.east > 1000 && sides.west > 1000, JSON.stringify(sides));
});

test('on a street from north to south too: down on the west side, up on the east side', () => {
  const model = island('...+...', '...+...', '...+...', '...+...', '...+...', '...+...', '...+...');
  const walkers = createWalkers({ model, count: 6, seed: 3 });
  const ways = { down: 0, up: 0 };
  walk(walkers, 200, (before, after) => {
    for (const [i, p] of after.entries()) {
      const dy = p.y - before[i].y;
      if (Math.abs(dy) < 1e-6 || p.y < 1.1 || p.y > 4.9) continue;
      assert.ok(dy > 0 ? p.x < 3 : p.x > 3, `person ${i} goes ${dy > 0 ? 'down' : 'up'} at x ${p.x}`);
      ways[dy > 0 ? 'down' : 'up']++;
    }
  });
  assert.ok(ways.down > 500 && ways.up > 500, JSON.stringify(ways));
});

test('they pause now and then; `at` counts the cells walked and stands still meanwhile', () => {
  const walkers = createWalkers({ model: TOWN, count: 5, seed: 11 });
  const [stops, moves, walked] = [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  ];
  const start = copy(walkers);
  walk(walkers, 300, (before, after) => {
    for (const [i, p] of after.entries()) {
      const way = far(before[i], p);
      walked[i] += way;
      if (way === 0) {
        stops[i]++;
        assert.equal(p.at, before[i].at, `person ${i} stands and its bob goes on`);
      } else moves[i]++;
      assert.ok(p.at >= before[i].at);
    }
  });
  for (let i = 0; i < 5; i++) {
    assert.ok(stops[i] > 0, `person ${i} never stops`);
    assert.ok(moves[i] > stops[i], `person ${i} mostly stands`);
    // the straight line of a frame cuts the bends a little
    const at = walkers.people[i].at - start[i].at;
    assert.ok(at >= walked[i] - 1e-6 && at <= walked[i] * 1.05, `person ${i}: at ${at}, walked ${walked[i]}`);
  }
});

test('the same seed and the same steps give the same walk, whatever Math.random says; another seed another one', (t) => {
  const run = (seed) => {
    const walkers = createWalkers({ model: TOWN, count: 8, seed });
    const path = [copy(walkers)];
    for (const ms of [16, 33, 7, 1000, 16, 250, 16, 500, 900, 40]) {
      walkers.step(ms);
      path.push(copy(walkers));
    }
    return path;
  };
  const first = run(5);
  t.mock.method(Math, 'random', () => 0.123);
  assert.deepEqual(run(5), first);
  assert.notDeepEqual(run(6), first);
});

test('person 0 is the player, the others wear clothes 1 … 6, and at most 24 come', () => {
  const walkers = createWalkers({ model: TOWN, count: 100, seed: 2 });
  assert.equal(walkers.people.length, 24);
  assert.equal(walkers.people[0].look, 0);
  for (const { look } of walkers.people.slice(1)) assert.ok(Number.isInteger(look) && look >= 1 && look <= 6, `look ${look}`);
  assert.ok(new Set(walkers.people.map((p) => p.look)).size >= 4, 'they do not all look the same');
  walkers.update(TOWN, 1000);
  assert.equal(walkers.people.length, 24);
  assert.equal(createWalkers({ model: TOWN, count: 0, seed: 2 }).people.length, 0);
});

test('no roads: they stand near a home', () => {
  const model = island('.......', '.H.....', '.......', '.......', '.......', '....H..', '.......');
  const walkers = createWalkers({ model, count: 9, seed: 4 });
  assert.equal(walkers.people.length, 9);
  expectNearHome(walkers, model);
  const before = copy(walkers);
  walk(walkers, 5);
  assert.deepEqual(copy(walkers), before, 'they stand');
});

test('the first road comes: those who stood go for a walk; the last one goes: they stand near a home', () => {
  const none = deepFreeze({ ...STREET, placed: STREET.placed.filter(({ thing }) => thing === 'house') });
  const walkers = createWalkers({ model: none, count: 4, seed: 4 });
  walkers.update(STREET, 4);
  expectOnRoads(walkers, STREET);
  const start = copy(walkers);
  walk(walkers, 10, () => expectOnRoads(walkers, STREET));
  for (const [i, p] of walkers.people.entries()) assert.ok(p.at > start[i].at, `person ${i} still stands`);
  walkers.update(none, 4);
  expectNearHome(walkers, none);
  const before = copy(walkers);
  walk(walkers, 3);
  assert.deepEqual(copy(walkers), before);
  // the same street once more
  walkers.update(STREET, 4);
  walk(walkers, 10, () => expectOnRoads(walkers, STREET));
  for (const [i, p] of walkers.people.entries()) assert.ok(p.at > before[i].at, `person ${i} stands for ever`);
});

test('a road is taken away under a walker: everybody goes on along the roads that are left', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const walkers = createWalkers({ model: TOWN, count: 12, seed });
    walk(walkers, 10);
    let model = TOWN;
    // cell after cell under the feet of the player, as long as two roads side by side are left
    for (let i = 0; i < 6; i++) {
      const under = cellOf(walkers.people[0]);
      model = deepFreeze({ ...model, placed: model.placed.filter((item) => cellOf(item) !== under) });
      walkers.update(model, 12);
      assert.equal(walkers.people.length, 12);
      expectOnRoads(walkers, model, `seed ${seed}, road ${under} gone:`);
      walk(walkers, 4, (before, after) => {
        expectOnRoads(walkers, model, `seed ${seed}, after ${under}:`);
        for (const [n, p] of after.entries()) assert.ok(far(before[n], p) <= JUMP, `seed ${seed}: person ${n} jumped`);
      });
    }
  }
});

test('an update that leaves the roads as they are moves nobody', () => {
  const walkers = createWalkers({ model: TOWN, count: 10, seed: 9 });
  walk(walkers, 7);
  const before = copy(walkers);
  const more = deepFreeze({ ...TOWN, placed: [...TOWN.placed, { id: 'new', thing: 'park', x: 0, y: 0, turn: 0 }] });
  walkers.update(more, 10);
  for (const [i, p] of walkers.people.entries()) assert.ok(far(before[i], p) < 1e-9, `person ${i}`);
});

test('count up and down: those who are there walk on, new ones appear on a road; `near`: at the family that is thanked', () => {
  const walkers = createWalkers({ model: STREET, count: 2, seed: 6 });
  walk(walkers, 3);
  const before = copy(walkers);
  walkers.update(STREET, 5, { x: 6, y: 5 });
  assert.equal(walkers.people.length, 5);
  assert.deepEqual(copy(walkers).slice(0, 2), before);
  expectOnRoads(walkers, STREET);
  for (const p of walkers.people.slice(2)) assert.ok(far(p, { x: 6, y: 3 }) <= 1, `a new one at ${p.x},${p.y}`);
  const five = copy(walkers);
  walkers.update(STREET, 3);
  assert.deepEqual(copy(walkers), five.slice(0, 3));
  walkers.update(STREET, 0);
  assert.equal(walkers.people.length, 0);
  walkers.step(FRAME);
  walkers.update(STREET, 1);
  assert.equal(walkers.people[0].look, 0, 'the player comes back first');
});

test('the land grows on all sides: everybody keeps their place in the street', () => {
  const walkers = createWalkers({ model: TOWN, count: 10, seed: 12 }); // 9 × 9
  walk(walkers, 6);
  const before = copy(walkers);
  const size = TOWN.size + 4;
  const model = deepFreeze({
    ...TOWN,
    size,
    land: Array(size * size).fill('grass'),
    placed: TOWN.placed.map((item) => ({ ...item, x: item.x + 2, y: item.y + 2 })),
  });
  walkers.update(model, 10);
  for (const [i, p] of walkers.people.entries()) assert.ok(far(p, { x: before[i].x + 2, y: before[i].y + 2 }) < 1e-9, `person ${i}`);
  walk(walkers, 20, (last, after) => {
    expectOnRoads(walkers, model);
    for (const [i, p] of after.entries()) assert.ok(far(last[i], p) <= JUMP, `person ${i} jumped`);
  });
});

test('step gives nothing back and makes no new people: the same array, the same objects, also after an update', () => {
  const walkers = createWalkers({ model: TOWN, count: 6, seed: 8 });
  const { people } = walkers;
  const each = [...people];
  for (const ms of [16, 0, 1000, 16]) assert.equal(walkers.step(ms), undefined);
  walkers.update(TOWN, 8);
  walkers.step(16);
  assert.equal(walkers.people, people);
  assert.equal(people.length, 8);
  for (const [i, p] of each.entries()) assert.equal(people[i], p, `person ${i}`);
});

test('a tab that slept: nobody runs across the island, and nobody leaves the road', () => {
  const walkers = createWalkers({ model: TOWN, count: 12, seed: 10 });
  const before = copy(walkers);
  walkers.step(60 * 60 * 1000);
  expectOnRoads(walkers, TOWN);
  for (const [i, p] of walkers.people.entries())
    assert.ok(p.at - before[i].at <= 5, `person ${i} walked ${p.at - before[i].at} cells at once`);
});

// ---------- populationOf ----------

test('populationOf: the met needs of all families, by the level of the town, at most 24', () => {
  assert.equal(populationOf(island('...', '.H.', '...'), 0), 0);
  // a road and water for one house, a bridge for the other
  const model = island('.......', '.H+....', '.W.....', '.......', '.......', '.......', '....=H.');
  assert.equal(populationOf(model, 0), 3);
  const clinic = deepFreeze({ ...model, placed: [...model.placed, { id: 'd', thing: 'doctor', x: 2, y: 2, turn: 0 }] });
  assert.equal(populationOf(clinic, 0), 3, 'nobody in a hamlet asks for a doctor');
  assert.equal(populationOf(clinic, 1), 4);
  const rows = (houses) => island(...Array.from({ length: 13 }, (_, y) => (y < houses ? '...........H+' : '.............')));
  assert.equal(populationOf(rows(13), 0), 13);
  // 13 roads and water for those within 4 cells of the tower: 9 → 22; with a second tower all 13 → 26
  const tower = (...ys) =>
    deepFreeze({
      ...rows(13),
      placed: [...rows(13).placed, ...ys.map((y) => ({ id: `w${y}`, thing: 'watertower', x: 11 - 1, y, turn: 0 }))],
    });
  assert.equal(populationOf(tower(6), 0), 20); // √(1 + 16) is too far: 7 houses
  assert.equal(populationOf(tower(3, 9), 0), 24); // 26 met needs
});
