// Where a new thing goes by itself, so that one press is enough: beside the family that wants it, a street that goes on, a house at the road.
// Pure: the same island gives the same place. The child may always choose another one.
// @ts-check

import { KINDS } from './kinds.js';
import { canPlace, cellsOf, gapTo, spanOf } from './model.js';
import { REACH } from './town.js';

/** Where the front of a building looks, by its turn. */
const FRONT = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

/** What a family's door may lead to: a road or a bridge. */
const isWay = (/** @type {IslandThing | undefined} */ thing) => !!thing && KINDS[thing].gives === 'road';

/** A building at a road looks at it (a big one: at a road along any part of that side). @returns {IslandPlaced['turn']} */
export const turnFor = (/** @type {IslandModel} */ model, /** @type {IslandThing} */ thing, /** @type {IslandCell} */ cell) => {
  if (KINDS[thing].group !== 'building') return 0;
  const cells = cellsOf(thing, cell);
  const side = FRONT.findIndex(([dx, dy]) =>
    model.placed.some((p) => isWay(p.thing) && cells.some((c) => p.x === c.x + dx && p.y === c.y + dy)),
  );
  return /** @type {IslandPlaced['turn']} */ (Math.max(0, side));
};

/**
 * @param {IslandModel} model without the thing itself
 * @param {IslandThing} thing
 * @param {{ families?: IslandPlaced[], house?: string | null, after?: IslandCell | null }} [hints]
 *   families: the houses that want such a thing; house: the one it is for; after: the road cell put just before
 * @returns {IslandCell | null} null = no free place
 */
export const goodCell = (model, thing, { families = [], house = null, after = null } = {}) => {
  const { group, gives } = KINDS[thing];
  // a big thing: its cell is the one with the smallest x and y, its middle is half a cell further
  const half = (spanOf(thing) - 1) / 2;
  const middle = (model.size - 1) / 2 - half;
  const at = new Map(model.placed.flatMap((p) => cellsOf(p.thing, p).map((c) => [`${c.x},${c.y}`, p.thing])));
  /** The cells that share a side with the thing on this cell (its own too, but those are free). */
  const around = (/** @type {IslandCell} */ cell, /** @type {IslandThing} */ what) =>
    cellsOf(what, cell).flatMap(({ x, y }) => FRONT.map(([dx, dy]) => ({ x: x + dx, y: y + dy, thing: at.get(`${x + dx},${y + dy}`) })));
  const roadsAt = (/** @type {IslandCell} */ cell, /** @type {IslandThing} */ what = 'road') =>
    around(cell, what).filter((c) => isWay(c.thing));
  const before = after && roadsAt(after)[0];

  const score = (/** @type {IslandCell} */ cell) => {
    const near = around(cell, thing);
    const roads = near.filter((c) => isWay(c.thing));
    const walls = near.filter((c) => c.thing && !isWay(c.thing) && KINDS[c.thing].group === 'building').length;
    let points = -0.12 * Math.hypot(cell.x - middle, cell.y - middle);
    const here = { id: '', thing, x: cell.x, y: cell.y, turn: /** @type {const} */ (0) };
    for (const home of families) {
      const [dx, dy] = [cell.x - home.x, cell.y - home.y];
      const far = gapTo(here, home);
      if (gives === 'road' ? far > 1 : far > REACH) continue;
      points += (home.id === house ? 60 : 20) - (gives === 'road' ? 0 : Math.abs(far - 2) * 1.5);
      // the way starts at the door
      if (gives === 'road' && dx === FRONT[home.turn][0] && dy === FRONT[home.turn][1]) points += 3;
    }
    if (gives === 'road') {
      if (roads.length === 1) points += roadsAt(roads[0]).length < 2 ? 8 : 5;
      if (roads.length > 1) points -= 2;
      if (after && Math.abs(cell.x - after.x) + Math.abs(cell.y - after.y) === 1) {
        points += 6;
        if (before && cell.x - after.x === after.x - before.x && cell.y - after.y === after.y - before.y) points += 3;
      }
      return points;
    }
    if (roads.length) points += group === 'building' ? 6 : 2;
    // air between the buildings, and nothing stands at the end of a street
    points -= walls * 2;
    if (roads.some((r) => roadsAt(r).length < 2)) points -= 1;
    return points;
  };

  /** @type {IslandCell | null} */
  let best = null;
  let most = Number.NEGATIVE_INFINITY;
  for (let y = 0; y < model.size; y++)
    for (let x = 0; x < model.size; x++) {
      if (!canPlace(model, thing, { x, y })) continue;
      const points = score({ x, y });
      if (points > most) {
        most = points;
        best = { x, y };
      }
    }
  return best;
};
