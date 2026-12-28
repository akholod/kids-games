// The island: a square grid of land and the things standing on it. A thing takes one cell, or 2 × 2 (kinds.js `span`):
// then its x, y is the cell with the smallest x and y. Pure: no DOM, no clock, no Math.random.
// A model is never changed in place:
// every change gives a new one, a change that is not allowed gives the same one back.
// What a thing may stand on comes from kinds.js. Types: types/island.d.ts

import { KINDS, kindOf, kindsOf } from './kinds.js';

/** The buildings of the small example island of the speed test. @type {IslandThing[]} */
const BUILDINGS = ['observatory', 'cafe', 'library', 'greenhouse', 'lighthouse'];

/** Round island in the middle of the grid: grass, a ring of sand more than a cell wide (so grass never touches the sea), sea. */
export const roundLand = (/** @type {number} */ size) => {
  const middle = (size - 1) / 2;
  return Array.from({ length: size * size }, (_, i) => {
    const far = Math.hypot((i % size) - middle, Math.floor(i / size) - middle);
    return far <= size / 2 - 1.8 ? 'grass' : far <= size / 2 - 0.6 ? 'sand' : 'sea';
  });
};

/** A fixed scramble of a cell: looks random, is the same on every device. */
const scramble = (/** @type {IslandCell} */ { x, y }) => (Math.imul(x * 31 + y * 977 + 1, 0x9e3779b1) >>> 0) / 2 ** 32;

/** @returns {IslandPlaced} */
const placed = (
  /** @type {string} */ id,
  /** @type {IslandThing} */ thing,
  /** @type {IslandCell} */ { x, y },
  /** @type {IslandPlaced['turn']} */ turn,
) => ({ id, thing, x, y, turn });

/** @returns {IslandModel} */
export const exampleIsland = () => {
  const spots = [
    { x: 6, y: 3 },
    { x: 3, y: 5 },
    { x: 10, y: 5 },
    { x: 4, y: 9 },
    { x: 11, y: 10 }, // the lighthouse: on the sand
  ];
  const all = BUILDINGS.map((thing, i) => placed(`t${i + 1}`, thing, spots[i], 0));
  return { size: 14, next: all.length + 1, land: roundLand(14), placed: all };
};

/** A city as big as the game may get, for the speed test: streets with 3 bridges, 60 buildings of every kind, 40 trees,
 * 20 small things. @returns {IslandModel} */
export const fullIsland = () => {
  const size = 27;
  const land = roundLand(size);
  const cells = land
    .map((ground, i) => ({ x: i % size, y: Math.floor(i / size), ground }))
    .filter((cell) => cell.ground !== 'sea')
    .sort((a, b) => scramble(a) - scramble(b));
  const isStreet = (/** @type {IslandCell} */ { x, y }) => x === 13 || (y % 4 === 1 && y > 1 && y < 25);
  const free = cells.filter((cell) => !isStreet(cell));
  /** @type {Set<string>} */
  const taken = new Set();
  /** @type {{ cell: IslandCell, thing: IslandThing }[]} */
  const all = [];
  const put = (/** @type {IslandThing} */ thing, /** @type {IslandCell} */ cell) => {
    for (const c of cellsOf(thing, cell)) taken.add(`${c.x},${c.y}`);
    all.push({ cell, thing });
  };
  const spare = (/** @type {'grass' | 'sand' | null} */ ground = null) =>
    free.filter((cell) => !taken.has(`${cell.x},${cell.y}`) && (!ground || cell.ground === ground));

  const streets = cells.filter(isStreet);
  const bridges = streets.filter((cell) => cell.ground === 'grass' && cell.x !== 13).slice(0, 3);
  for (const cell of streets) put(bridges.includes(cell) ? 'bridge' : 'road', cell);
  put('stadium', { x: 7, y: 6 });
  put('airport', { x: 17, y: 18 });
  const rest = kindsOf('building').filter((name) => name !== 'bridge' && !KINDS[name].span);
  for (const thing of rest.filter((name) => KINDS[name].ground === 'sand')) put(thing, spare('sand')[0]);
  // every kind once, then those that may stand more than once: along the streets, like in a real town
  const onGrass = rest.filter((name) => !KINDS[name].ground);
  const more = onGrass.filter((name) => !KINDS[name].one);
  const count = 60 - all.filter(({ thing }) => kindOf(thing).group === 'building').length;
  spare('grass')
    .filter((cell) => cell.y % 4 !== 3)
    .slice(0, count)
    .forEach((cell, i) => {
      put(i < onGrass.length ? onGrass[i] : more[(i - onGrass.length) % more.length], cell);
    });
  for (const cell of spare('grass').slice(0, 40)) put('tree', cell);
  const small = kindsOf('decor').filter((name) => name !== 'tree');
  spare()
    .slice(0, 20)
    .forEach((cell, i) => {
      put(small[i % small.length], cell);
    });

  return {
    size,
    next: all.length + 1,
    land,
    placed: all.map(({ cell, thing }, i) => placed(`t${i + 1}`, thing, cell, /** @type {IslandPlaced['turn']} */ (i % 4))),
  };
};

/** Outside the grid = sea. */
export const landAt = (/** @type {IslandModel} */ model, /** @type {IslandCell} */ { x, y }) =>
  x >= 0 && y >= 0 && x < model.size && y < model.size ? model.land[y * model.size + x] : 'sea';

/** How many cells a side the thing takes: 1 or 2. */
export const spanOf = (/** @type {IslandThing} */ thing) => kindOf(thing)?.span ?? 1;

/** The cells a thing takes when its x, y is this cell. @returns {IslandCell[]} */
export const cellsOf = (/** @type {IslandThing} */ thing, /** @type {IslandCell} */ { x, y }) =>
  spanOf(thing) === 1
    ? [{ x, y }]
    : [
        { x, y },
        { x: x + 1, y },
        { x, y: y + 1 },
        { x: x + 1, y: y + 1 },
      ];

/** How far a cell is from the nearest cell of a thing (straight line); 0 = the thing is on it. */
export const gapTo = (/** @type {IslandPlaced} */ item, /** @type {IslandCell} */ { x, y }) => {
  const far = spanOf(item.thing) - 1;
  return Math.hypot(Math.max(item.x - x, 0, x - item.x - far), Math.max(item.y - y, 0, y - item.y - far));
};

/** The thing that takes this cell (a big one by any of its cells). @returns {IslandPlaced | null} */
export const thingAt = (/** @type {IslandModel} */ model, /** @type {IslandCell} */ { x, y }) =>
  model.placed.find((item) => {
    const dx = x - item.x;
    const dy = y - item.y;
    // the usual case first: this is asked for every cell of the island
    return (!dx && !dy) || ((dx === 0 || dx === 1) && (dy === 0 || dy === 1) && spanOf(item.thing) === 2);
  }) ?? null;

/** Buildings need grass (the ark and the lighthouse: sand); roads and decor go on both. Every cell of the thing must do. */
export const canPlace = (/** @type {IslandModel} */ model, /** @type {IslandThing} */ thing, /** @type {IslandCell} */ cell) => {
  const kind = kindOf(thing);
  if (!kind || !Number.isInteger(cell.x) || !Number.isInteger(cell.y)) return false;
  return cellsOf(thing, cell).every((c) => {
    const ground = landAt(model, c);
    const fits = kind.ground ? ground === kind.ground : ground === 'grass' || (ground === 'sand' && kind.group !== 'building');
    return fits && !thingAt(model, c);
  });
};

/** Without an `id` the thing gets the next `t…` one. A taken id is not allowed. @returns {IslandModel} */
export const place = (
  /** @type {IslandModel} */ model,
  /** @type {IslandThing} */ thing,
  /** @type {IslandCell} */ cell,
  /** @type {IslandPlaced['turn']} */ turn = 0,
  /** @type {string | undefined} */ id = undefined,
) => {
  if (!canPlace(model, thing, cell) || model.placed.some((item) => item.id === id)) return model;
  return {
    ...model,
    next: id ? model.next : model.next + 1,
    placed: [...model.placed, placed(id || `t${model.next}`, thing, cell, turn)],
  };
};

/** @returns {IslandModel} */
export const remove = (/** @type {IslandModel} */ model, /** @type {string} */ id) =>
  model.placed.some((item) => item.id === id) ? { ...model, placed: model.placed.filter((item) => item.id !== id) } : model;

/** Keeps the id. With `turn` the thing is also turned, on its own cell too. @returns {IslandModel} */
export const move = (
  /** @type {IslandModel} */ model,
  /** @type {string} */ id,
  /** @type {IslandCell} */ cell,
  /** @type {IslandPlaced['turn'] | undefined} */ turn = undefined,
) => {
  const item = model.placed.find((other) => other.id === id);
  // Its own cell is free for itself.
  if (!item || !canPlace(remove(model, id), item.thing, cell)) return model;
  const next = { ...item, x: cell.x, y: cell.y, turn: turn ?? item.turn };
  if (next.x === item.x && next.y === item.y && next.turn === item.turn) return model;
  return { ...model, placed: model.placed.map((other) => (other === item ? next : other)) };
};

/** The keyboard cursor: one move that stays on the grid. @returns {IslandCell} */
export const step = (
  /** @type {IslandModel} */ model,
  /** @type {IslandCell} */ cell,
  /** @type {number} */ dx,
  /** @type {number} */ dy,
) => ({
  x: Math.max(0, Math.min(model.size - 1, cell.x + dx)),
  y: Math.max(0, Math.min(model.size - 1, cell.y + dy)),
});
