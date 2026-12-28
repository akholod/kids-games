// The grid of the island prototype: the pure module games/island/model.js.
// Expected values: .pi/plan-island-proto.md «model.js» (KG-8), .pi/plan-island-2.md «Kinds», «Pure modules» (KG-9), not the module's output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// ISLAND_ROOT = a directory with a scratch (broken) copy of games/island/
const root = process.env.ISLAND_ROOT ? pathToFileURL(`${process.env.ISLAND_ROOT}/`) : new URL('../../', import.meta.url);
const { canPlace, cellsOf, exampleIsland, fullIsland, landAt, move, place, remove, step, thingAt } = await import(
  new URL('games/island/model.js', root).href
);

const BUILDINGS = ['observatory', 'cafe', 'library', 'greenhouse', 'lighthouse'];
const SMALL = ['tree', 'bench', 'lantern', 'flag'];
const SHORE = ['ark', 'lighthouse'];
const BIG = ['stadium', 'airport'];
const ONE = ['townhall', 'ark', 'stadium', 'observatory', 'lighthouse', 'airport'];
const DECOR = ['tree', 'bench', 'lantern', 'flag', 'flowers', 'fountain', 'statue', 'pitch', 'xmastree'];
/** The 37 buildings of the plan. */
const ALL = `house school shop watertower park solar library cafe horreo church
  terrace doctor bank bridge farm windmill townhall firestation post cinema mill ark
  flats pool market vet greenhouse station theatre hotel stage
  stadium clocktower observatory lighthouse newspaper airport`.split(/\s+/);

const deepFreeze = (value) => {
  if (value && typeof value === 'object') Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
};

const LETTERS = { '~': 'sea', '.': 'sand', '#': 'grass' };
// Not symmetric on purpose: (3,2) is grass, (2,3) is sand. Frozen: a function that writes into its input throws.
const LAND = ['~~~~', '.##.', '.###', '~..~'];
const small = (placed = [{ id: 't1', thing: 'observatory', x: 1, y: 1, turn: 2 }], next = placed.length + 1) =>
  deepFreeze({ size: 4, next, land: [...LAND.join('')].map((letter) => LETTERS[letter]), placed });

const count = (model, things) => model.placed.filter((item) => things.includes(item.thing)).length;

/** What is wrong with an example island, in words; [] = nothing. Reads the land directly, not through the module. */
const problems = ({ size, next, land, placed }) => {
  const at = (x, y) => (x < 0 || y < 0 || x >= size || y >= size ? 'sea' : land[y * size + x]);
  const found = [];
  const cells = new Set();
  const ids = new Set();
  for (const { id, thing, x, y, turn } of placed) {
    const name = `${id} ${thing} (${x},${y})`;
    const allowed = ['road', ...DECOR].includes(thing) ? ['grass', 'sand'] : SHORE.includes(thing) ? ['sand'] : ['grass'];
    const far = BIG.includes(thing) ? [0, 1] : [0];
    for (const [cx, cy] of far.flatMap((dy) => far.map((dx) => [x + dx, y + dy]))) {
      if (!Number.isInteger(cx) || !Number.isInteger(cy) || !allowed.includes(at(cx, cy))) found.push(`${name} on ${at(cx, cy)}`);
      if (cells.has(`${cx},${cy}`)) found.push(`${name} overlaps`);
      cells.add(`${cx},${cy}`);
    }
    if (ids.has(id) || !/^t[1-9]\d*$/.test(id)) found.push(`${name} bad id`);
    if (!(Number(id.slice(1)) < next)) found.push(`${name}: the next number ${next} is not above it`);
    if (![0, 1, 2, 3].includes(turn)) found.push(`${name} turn ${turn}`);
    ids.add(id);
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const around = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)];
      if (at(x, y) === 'grass' && around.includes('sea')) found.push(`grass (${x},${y}) touches the sea: no sand between`);
    }
  return found;
};

const looksRound = ({ size, land }) => {
  const last = size - 1;
  const middle = Math.floor(size / 2);
  return {
    corners: [land[0], land[last], land[last * size], land[last * size + last]],
    middle: land[middle * size + middle],
    kinds: [...new Set(land)].sort(),
  };
};
const ROUND = { corners: ['sea', 'sea', 'sea', 'sea'], middle: 'grass', kinds: ['grass', 'sand', 'sea'] };

test('the example island: 14 × 14, round, the five buildings once each, nothing wrong with it', () => {
  const island = exampleIsland();
  assert.equal(island.size, 14);
  assert.equal(island.land.length, 196);
  assert.deepEqual(looksRound(island), ROUND);
  assert.deepEqual(
    island.placed
      .map((item) => item.thing)
      .filter((thing) => BUILDINGS.includes(thing))
      .sort(),
    ['cafe', 'greenhouse', 'library', 'lighthouse', 'observatory'],
  );
  assert.deepEqual(problems(island), []);
});

test('the full island: 27 × 27, streets, 60 buildings of all 37 kinds, 40 trees, 20 small things, nothing wrong with it', () => {
  const island = fullIsland();
  assert.equal(new Set(ALL).size, 37);
  assert.equal(island.size, 27);
  assert.equal(island.land.length, 729);
  assert.deepEqual(looksRound(island), ROUND);
  assert.equal(count(island, ALL), 60);
  for (const kind of ALL) assert.ok(count(island, [kind]) >= 1, kind);
  for (const kind of ONE) assert.equal(count(island, [kind]), 1, kind);
  assert.equal(count(island, ['tree']), 40);
  assert.equal(count(island, DECOR) - count(island, ['tree']), 20);
  const roads = count(island, ['road']);
  assert.ok(roads >= 120 && roads <= 140, `${roads} roads`);
  assert.equal(island.placed.length, 120 + roads);
  assert.deepEqual(problems(island), []);
});

test('both islands are the same every time, whatever Math.random says', (t) => {
  const first = structuredClone([exampleIsland(), fullIsland()]);
  t.mock.method(Math, 'random', () => 0.123);
  assert.deepEqual([exampleIsland(), fullIsland()], first);
});

test('canPlace: only whole cells', () => {
  assert.equal(canPlace(small(), 'cafe', { x: 2.5, y: 1 }), false);
  assert.equal(canPlace(small(), 'cafe', { x: 2, y: 1.5 }), false);
});

test('canPlace: buildings only on free grass, the ark and the lighthouse only on free sand, small things on both, nothing in the sea', () => {
  const model = small();
  for (const thing of BUILDINGS.filter((name) => !SHORE.includes(name))) {
    assert.equal(canPlace(model, thing, { x: 2, y: 1 }), true, `${thing} on grass`);
    assert.equal(canPlace(model, thing, { x: 2, y: 3 }), false, `${thing} on sand`);
    assert.equal(canPlace(model, thing, { x: 0, y: 0 }), false, `${thing} in the sea`);
    assert.equal(canPlace(model, thing, { x: 1, y: 1 }), false, `${thing} on a taken cell`);
  }
  for (const thing of SHORE) {
    assert.equal(canPlace(model, thing, { x: 2, y: 1 }), false, `${thing} on grass`);
    assert.equal(canPlace(model, thing, { x: 2, y: 3 }), true, `${thing} on sand`);
    assert.equal(canPlace(model, thing, { x: 0, y: 0 }), false, `${thing} in the sea`);
    assert.equal(canPlace(place(model, 'tree', { x: 2, y: 3 }), thing, { x: 2, y: 3 }), false, `${thing} on a taken cell`);
  }
  for (const thing of SMALL) {
    assert.equal(canPlace(model, thing, { x: 2, y: 1 }), true, `${thing} on grass`);
    assert.equal(canPlace(model, thing, { x: 2, y: 3 }), true, `${thing} on sand`);
    assert.equal(canPlace(model, thing, { x: 0, y: 0 }), false, `${thing} in the sea`);
    assert.equal(canPlace(model, thing, { x: 1, y: 1 }), false, `${thing} on a taken cell`);
  }
});

test('canPlace at the edge of the grid: the last column is allowed, one cell further is not', () => {
  const model = small();
  assert.equal(canPlace(model, 'observatory', { x: 3, y: 2 }), true);
  assert.equal(canPlace(model, 'tree', { x: 0, y: 2 }), true);
  // (4,1) and (-1,2) would be sand of the neighbour row if only the index were checked
  for (const [x, y] of [
    [4, 1],
    [-1, 2],
    [4, 2],
    [1, -1],
    [1, 4],
  ])
    assert.equal(canPlace(model, 'tree', { x, y }), false, `(${x},${y})`);
});

test('place: a new model with the thing in it, the old one unchanged', () => {
  const model = small();
  const next = place(model, 'tree', { x: 2, y: 3 }, 3);
  assert.notEqual(next, model);
  assert.deepEqual(next.placed, [
    { id: 't1', thing: 'observatory', x: 1, y: 1, turn: 2 },
    { id: 't2', thing: 'tree', x: 2, y: 3, turn: 3 },
  ]);
  assert.equal(next.size, 4);
  assert.equal(next.next, 3);
  assert.deepEqual(next.land, model.land);
  assert.deepEqual(model, small());
});

test('move: only the cell changes, in a new model', () => {
  const model = small();
  const next = move(model, 't1', { x: 3, y: 2 });
  assert.notEqual(next, model);
  assert.deepEqual(next.placed, [{ id: 't1', thing: 'observatory', x: 3, y: 2, turn: 2 }]);
  assert.equal(next.next, 2);
  assert.deepEqual(model, small());
});

// `turn?` and «its own cell counts as free»: agreed with the owner of the plan on 2026-12-28, after the text of the plan.
test('move with a turn: on its own cell and to another one, also back to turn 0', () => {
  const model = small(); // t1 has turn 2
  const turned = move(model, 't1', { x: 1, y: 1 }, 3);
  assert.notEqual(turned, model);
  assert.deepEqual(turned.placed, [{ id: 't1', thing: 'observatory', x: 1, y: 1, turn: 3 }]);
  assert.deepEqual(move(model, 't1', { x: 1, y: 1 }, 0).placed, [{ id: 't1', thing: 'observatory', x: 1, y: 1, turn: 0 }]);
  assert.deepEqual(move(model, 't1', { x: 3, y: 2 }, 1).placed, [{ id: 't1', thing: 'observatory', x: 3, y: 2, turn: 1 }]);
  assert.deepEqual(model, small());
});

test('move with a turn to a place that is not allowed: the same model, not turned', () => {
  const model = small();
  assert.equal(move(model, 't1', { x: 2, y: 3 }, 1), model);
});

test('remove: the thing is gone and its cell is free, in a new model', () => {
  const two = [
    { id: 't1', thing: 'observatory', x: 1, y: 1, turn: 0 },
    { id: 't2', thing: 'flag', x: 2, y: 2, turn: 1 },
  ];
  const model = small(two);
  const next = remove(model, 't1');
  assert.notEqual(next, model);
  assert.deepEqual(next.placed, [{ id: 't2', thing: 'flag', x: 2, y: 2, turn: 1 }]);
  assert.equal(next.next, 3);
  assert.equal(canPlace(next, 'cafe', { x: 1, y: 1 }), true);
  assert.deepEqual(model, small(two));
});

test('not allowed → the very same model back', () => {
  const model = small([
    { id: 't1', thing: 'observatory', x: 1, y: 1, turn: 0 },
    { id: 't2', thing: 'tree', x: 2, y: 1, turn: 0 },
  ]);
  assert.equal(place(model, 'cafe', { x: 2, y: 3 }, 0), model, 'a building on sand');
  assert.equal(place(model, 'tree', { x: 1, y: 1 }, 0), model, 'on a taken cell');
  assert.equal(place(model, 'tree', { x: 4, y: 1 }, 0), model, 'outside');
  assert.equal(move(model, 't1', { x: 0, y: 1 }), model, 'a building to sand');
  assert.equal(move(model, 't1', { x: 2, y: 1 }), model, 'to a taken cell');
  assert.equal(move(model, 't2', { x: 0, y: 0 }), model, 'to the sea');
  assert.equal(move(model, 't2', { x: 2, y: -1 }), model, 'outside');
  assert.equal(move(model, 't9', { x: 2, y: 2 }), model, 'move: no such thing');
  assert.equal(remove(model, 't9'), model, 'remove: no such thing');
});

test('ids: t + the next number of the model, not a count of the things', () => {
  const next = place(small(undefined, 12), 'flag', { x: 2, y: 2 }, 0);
  assert.equal(next.placed[1].id, 't12');
  assert.equal(next.next, 13);
});

test('ids: the id of a removed older thing is not given again', () => {
  const two = place(small(), 'tree', { x: 2, y: 1 }, 0);
  const next = place(remove(two, 't1'), 'flag', { x: 2, y: 2 }, 0);
  assert.deepEqual(
    next.placed.map((item) => item.id),
    ['t2', 't3'],
  );
});

test('ids: the id of the removed newest thing is not given again', () => {
  const two = place(small(), 'tree', { x: 2, y: 1 }, 0);
  const next = place(remove(two, 't2'), 'flag', { x: 2, y: 2 }, 0);
  assert.deepEqual(
    next.placed.map((item) => item.id),
    ['t1', 't3'],
  );
});

test('thingAt: the thing on the cell; nothing on a free cell or outside', () => {
  const model = small();
  assert.deepEqual(thingAt(model, { x: 1, y: 1 }), { id: 't1', thing: 'observatory', x: 1, y: 1, turn: 2 });
  assert.equal(thingAt(model, { x: 1, y: 2 }) ?? null, null);
  assert.equal(thingAt(model, { x: 5, y: 0 }) ?? null, null);
  assert.equal(thingAt(model, { x: -1, y: -1 }) ?? null, null);
});

test('landAt: row by row, and outside the grid is sea', () => {
  const model = small();
  assert.equal(landAt(model, { x: 3, y: 2 }), 'grass');
  assert.equal(landAt(model, { x: 2, y: 3 }), 'sand');
  assert.equal(landAt(model, { x: 3, y: 0 }), 'sea');
  // the neighbour row has sand or grass at these indexes
  assert.equal(landAt(model, { x: 4, y: 1 }), 'sea');
  assert.equal(landAt(model, { x: -1, y: 2 }), 'sea');
  assert.equal(landAt(model, { x: 1, y: -1 }), 'sea');
  assert.equal(landAt(model, { x: 1, y: 4 }), 'sea');
});

test('step: one cell in each direction, also onto a taken cell and the sea', () => {
  const model = small();
  assert.deepEqual(step(model, { x: 2, y: 1 }, 1, 0), { x: 3, y: 1 });
  assert.deepEqual(step(model, { x: 2, y: 1 }, -1, 0), { x: 1, y: 1 });
  assert.deepEqual(step(model, { x: 2, y: 1 }, 0, 1), { x: 2, y: 2 });
  assert.deepEqual(step(model, { x: 2, y: 1 }, 0, -1), { x: 2, y: 0 });
});

test('step: stays on the grid at each of the four edges', () => {
  const model = small();
  assert.deepEqual(step(model, { x: 3, y: 2 }, 1, 0), { x: 3, y: 2 });
  assert.deepEqual(step(model, { x: 0, y: 2 }, -1, 0), { x: 0, y: 2 });
  assert.deepEqual(step(model, { x: 2, y: 3 }, 0, 1), { x: 2, y: 3 });
  assert.deepEqual(step(model, { x: 2, y: 0 }, 0, -1), { x: 2, y: 0 });
});

// ---------- 2 × 2 things (.pi/plan-island-2.md «Pure modules»): x, y = the cell with the smallest x and y ----------

/** A square field; `~`, `.`, `#` as above. */
const field = (rows, placed = []) =>
  deepFreeze({ size: rows.length, next: 9, land: [...rows.join('')].map((letter) => LETTERS[letter]), placed });
const MEADOW = ['######', '######', '######', '######', '######', '######'];
const stadium = (x, y, turn = 0) => ({ id: 's', thing: 'stadium', x, y, turn });

test('cellsOf: one cell; the stadium and the airport take 2 × 2 to the right and down', () => {
  const cells = (thing) =>
    cellsOf(thing, { x: 3, y: 5 })
      .map(({ x, y }) => `${x},${y}`)
      .sort();
  assert.deepEqual(cells('house'), ['3,5']);
  assert.deepEqual(cells('lighthouse'), ['3,5']);
  for (const thing of BIG) assert.deepEqual(cells(thing), ['3,5', '3,6', '4,5', '4,6'], thing);
});

test('canPlace 2 × 2: up to the last two columns and rows, never over the edge of the grid', () => {
  const model = field(MEADOW);
  for (const [x, y] of [
    [0, 0],
    [4, 0],
    [0, 4],
    [4, 4],
  ])
    assert.equal(canPlace(model, 'stadium', { x, y }), true, `(${x},${y})`);
  for (const [x, y] of [
    [5, 2],
    [2, 5],
    [5, 5],
    [-1, 2],
    [2, -1],
  ])
    assert.equal(canPlace(model, 'stadium', { x, y }), false, `(${x},${y})`);
  assert.equal(canPlace(model, 'stadium', { x: 1.5, y: 1 }), false, 'half a cell');
});

test('canPlace 2 × 2: each of the four cells must be free grass', () => {
  for (const [x, y] of [
    [2, 2],
    [3, 2],
    [2, 3],
    [3, 3],
  ]) {
    const taken = field(MEADOW, [{ id: 'a', thing: 'flowers', x, y, turn: 0 }]);
    assert.equal(canPlace(taken, 'airport', { x: 2, y: 2 }), false, `(${x},${y}) is taken`);
    const rows = MEADOW.map((row, i) => (i === y ? `${row.slice(0, x)}.${row.slice(x + 1)}` : row));
    assert.equal(canPlace(field(rows), 'airport', { x: 2, y: 2 }), false, `(${x},${y}) is sand`);
  }
  // the cells round it do not matter
  const around = field(MEADOW, [
    { id: 'a', thing: 'tree', x: 1, y: 2, turn: 0 },
    { id: 'b', thing: 'tree', x: 4, y: 3, turn: 0 },
    { id: 'c', thing: 'tree', x: 2, y: 1, turn: 0 },
    { id: 'd', thing: 'tree', x: 3, y: 4, turn: 0 },
  ]);
  assert.equal(canPlace(around, 'airport', { x: 2, y: 2 }), true);
});

test('thingAt: a 2 × 2 thing by any of its four cells and by no other; all four are taken', () => {
  const model = field(MEADOW, [{ id: 'a', thing: 'tree', x: 4, y: 3, turn: 0 }, stadium(2, 2, 1)]);
  const seen = [];
  for (let y = 0; y < 6; y++)
    for (let x = 0; x < 6; x++) if (thingAt(model, { x, y })) seen.push(`${x},${y} ${thingAt(model, { x, y }).id}`);
  assert.deepEqual(seen, ['2,2 s', '3,2 s', '2,3 s', '3,3 s', '4,3 a']);
  assert.deepEqual(thingAt(model, { x: 3, y: 3 }), { id: 's', thing: 'stadium', x: 2, y: 2, turn: 1 });
  assert.equal(canPlace(model, 'house', { x: 3, y: 3 }), false);
  assert.equal(canPlace(remove(model, 's'), 'house', { x: 3, y: 3 }), true);
});

test('move 2 × 2: onto a place that is partly its own; not onto another thing', () => {
  const model = field(MEADOW, [stadium(2, 2, 1), { id: 'a', thing: 'house', x: 1, y: 1, turn: 0 }]);
  const place2 = (x, y, turn) => move(model, 's', { x, y }, turn).placed.find((item) => item.id === 's');
  assert.deepEqual(place2(3, 2), stadium(3, 2, 1));
  assert.deepEqual(place2(2, 3), stadium(2, 3, 1));
  assert.deepEqual(place2(3, 3, 2), stadium(3, 3, 2));
  assert.deepEqual(place2(2, 2, 3), stadium(2, 2, 3), 'turned where it stands');
  assert.equal(move(model, 's', { x: 1, y: 1 }), model, 'the house is there');
  assert.equal(move(model, 's', { x: 0, y: 1 }), model, 'the house is under its right column');
  assert.equal(move(model, 's', { x: 5, y: 2 }), model, 'over the edge');
  assert.equal(move(model, 'a', { x: 3, y: 3 }), model, 'the house onto the stadium');
});
