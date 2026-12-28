// Everything that stands on the island, by its name. The shapes themselves are in things/*.js. Pure: no Three.js, no DOM —
// view3d.js gives them to the graphics card, view2d.js draws its pictures from the very same shapes, so both islands match.
// @ts-check

import { kindOf } from './kinds.js';
import { bridgeForm, bridgeShape } from './things/bridge.js';
import { clay, TAU } from './things/clay.js';
import { bench, flag, flowers, fountain, lantern, pitch, statue, tree, xmastree } from './things/decor.js';
import { cinema, market, pool, stage, theatre } from './things/fun.js';
import { cafe, cottage, flats, gabled, hotel, school, shop, tallhouse, terrace } from './things/homes.js';
import { ark, farm, mill, vet, windmill } from './things/nature.js';
import { roadShape } from './things/road.js';
import { bank, clocktower, doctor, firestation, newspaper, post, townhall } from './things/services.js';
import { stadium } from './things/stadium.js';
import { greenhouse, library, lighthouse, observatory } from './things/subjects.js';
import { airport, station } from './things/travel.js';
import { church, horreo, park, solar, watertower } from './things/village.js';

export { bridgeForm, bridgeShape, laneHeight } from './things/bridge.js';
export { CAMERA, chance, clay, COLORS, LEVEL, LIGHT, rgb, tilt } from './things/clay.js';
export * from './things/land.js';
export { joinsOf, ROAD, roadPlan, roadShape } from './things/road.js';

/** @typedef {import('./things/clay.js').P3} P3 */
/** @typedef {import('./things/clay.js').Clay} Clay */
/** @typedef {import('./things/clay.js').Shape} Shape */
/** A part that goes round by itself (the wings of the windmill): its middle in the thing, how it is turned (its axis is its own z), turns per second.
 * @typedef {{ shape: Shape, x: number, y: number, z: number, rx: number, ry: number, speed: number }} Mover */
/** `whole` = with the parts that go round, standing still: for pictures, ghosts and shadows.
 * @typedef {{ solid: Shape, whole: Shape, glass: Shape | null, spot: number, movers: Mover[] }} Thing3 */
/** @typedef {(at: { x?: number, y?: number, z?: number, rx?: number, ry?: number, speed: number }, make: (c: Clay) => void) => void} Turning */

/** Who makes it: one maker, or several looks of one kind. The road and the bridge are not here: their shape depends on their neighbours.
 * @type {Record<Exclude<IslandThing, 'road' | 'bridge'>, ((solid: Clay, glass: Clay, turning: Turning) => void)[]>} */
const MAKERS = {
  house: [cottage, tallhouse, gabled],
  school: [school],
  shop: [shop],
  watertower: [watertower],
  park: [park],
  solar: [solar],
  library: [library],
  cafe: [cafe],
  horreo: [horreo],
  church: [church],
  tree: [tree],
  bench: [bench],
  lantern: [lantern],
  flag: [flag],
  flowers: [flowers],
  observatory: [observatory],
  greenhouse: [greenhouse],
  lighthouse: [lighthouse],
  terrace: [terrace],
  doctor: [doctor],
  bank: [bank],
  farm: [farm],
  windmill: [windmill],
  townhall: [townhall],
  firestation: [firestation],
  post: [post],
  cinema: [cinema],
  mill: [mill],
  ark: [ark],
  flats: [flats],
  pool: [pool],
  market: [market],
  vet: [vet],
  station: [station],
  theatre: [theatre],
  hotel: [hotel],
  stage: [stage],
  stadium: [stadium],
  clocktower: [clocktower],
  newspaper: [newspaper],
  airport: [airport],
  fountain: [fountain],
  statue: [statue],
  pitch: [pitch],
  xmastree: [xmastree],
};
/** The nine things of the prototype page (test.html), in the order of its shelf: keys 1 – 9. */
export const THINGS = /** @type {IslandThing[]} */ ([
  'observatory',
  'cafe',
  'library',
  'greenhouse',
  'lighthouse',
  'tree',
  'bench',
  'lantern',
  'flag',
]);
/** Everything that can be drawn. */
export const ALL = /** @type {IslandThing[]} */ (['road', 'bridge', ...Object.keys(MAKERS)]);
/** How many looks a kind has. */
export const looksOf = (/** @type {IslandThing} */ thing) => (thing === 'road' || thing === 'bridge' ? 1 : MAKERS[thing].length);
/** People walk on it and roads join it. */
export const isWay = (/** @type {IslandThing} */ thing) => thing === 'road' || thing === 'bridge';
/** Cells on a side: 1, or 2 for the largest. */
export const spanOf = (/** @type {IslandThing} */ thing) => kindOf(thing)?.span ?? 1;
/** The middle of a thing in the world, [x, z]: its cell is the one with the smallest x and y. */
export const middleOf = (/** @type {number} */ size, /** @type {{ thing?: IslandThing, x: number, y: number }} */ { thing, x, y }) => {
  const more = thing ? (spanOf(thing) - 1) / 2 : 0;
  return [x + more - (size - 1) / 2, y + more - (size - 1) / 2];
};

/** Radius of the soft dark spot below a small thing; buildings: 0.52. @type {Partial<Record<IslandThing, number>>} */
const SPOT = {
  road: 0,
  bridge: 0,
  tree: 0.36,
  bench: 0.36,
  lantern: 0.18,
  flag: 0.2,
  flowers: 0.34,
  statue: 0.34,
  fountain: 0.46,
  xmastree: 0.4,
  pitch: 0.5,
};

/** @type {Map<string, Thing3>} */
const made = new Map();
const still = (/** @type {Shape} */ solid) => ({ solid, whole: solid, glass: null, spot: 0, movers: [] });
/** Its shape has been made already: a big town is made in small pieces of work. */
export const isMade = (/** @type {{ thing: IslandThing, id?: string }} */ item) =>
  isWay(item.thing) || made.has(`${item.thing}${variant(item).look}`);
/** The shape of a thing in one of its looks; made once. The road alone is a straight piece, the bridge an arch. @returns {Thing3} */
export const shapeOf = (/** @type {IslandThing} */ thing, look = 0) => {
  const key = `${thing}${look}`;
  let got = made.get(key);
  if (got) return got;
  if (thing === 'road') got = still(roadShape(0b1010, 0, 0, 0.05));
  else if (thing === 'bridge') got = still(bridgeShape(bridgeForm(0, 0)));
  else {
    const [solid, glass] = [clay(), clay()];
    /** @type {{ at: { x: number, y: number, z: number, rx: number, ry: number, speed: number }, make: (c: Clay) => void }[]} */
    const turning = [];
    const maker = MAKERS[thing][look];
    maker(solid, glass, ({ x = 0, y = 0, z = 0, rx = 0, ry = 0, speed }, make) => turning.push({ at: { x, y, z, rx, ry, speed }, make }));
    const shape = solid.done(0.26);
    let whole = shape;
    if (turning.length) {
      const all = clay();
      maker(all, clay(), (at, make) => all.at(at, () => make(all)));
      whole = all.done(0.26);
    }
    const movers = turning.map(({ at, make }) => {
      const c = clay();
      make(c);
      return { ...at, shape: c.done() };
    });
    got = { solid: shape, whole, glass: glass.done(), spot: SPOT[thing] ?? 0.52 * spanOf(thing), movers };
  }
  made.set(key, got);
  return got;
};

/** The colours one thing may have where its shape is `dyed`: roofs, leaves, petals. Over 1 = lighter than the clay. @type {Partial<Record<IslandThing, P3[]>>} */
const DYES = {
  house: [
    [0.93, 0.4, 0.3],
    [0.32, 0.56, 0.84],
    [0.36, 0.66, 0.42],
    [0.96, 0.7, 0.24],
    [0.62, 0.46, 0.82],
  ],
  terrace: [
    [0.93, 0.44, 0.34],
    [0.36, 0.58, 0.8],
    [0.42, 0.66, 0.46],
    [0.72, 0.5, 0.74],
  ],
  flats: [
    [1, 0.62, 0.42],
    [0.42, 0.74, 0.86],
    [0.98, 0.8, 0.36],
    [0.6, 0.82, 0.52],
  ],
  tree: [
    [1, 1, 1],
    [1.24, 1.02, 0.72],
    [0.78, 0.94, 1.02],
  ],
  flowers: [
    [1, 0.42, 0.5],
    [1, 0.76, 0.2],
    [0.74, 0.55, 1],
  ],
};
/** @type {P3[]} */
const PLAIN = [[1, 1, 1]];

/** A number from a text, the same on every device. */
const hash = (/** @type {string} */ text) => {
  let n = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 0x01000193);
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return (n ^ (n >>> 16)) >>> 0;
};
/** How one thing looks, by its id: it keeps its look wherever it stands. `dye` = the number of its colour, `tint` = the colour. */
export const variant = (/** @type {{ thing: IslandThing, id?: string }} */ { thing, id = '' }) => {
  const n = hash(id);
  const dyes = DYES[thing] ?? PLAIN;
  const dye = (n >>> 8) % dyes.length;
  const wild = thing === 'tree';
  return {
    look: n % looksOf(thing),
    dye,
    tint: dyes[dye],
    size: wild ? 0.86 + ((n >>> 14) % 64) / 188 : 1,
    turn: wild ? (((n >>> 20) % 64) / 64) * TAU : 0,
  };
};

/**
 * Everything a view needs to draw one thing: a name for its shape, the shape, how it is turned. `arms` = its road neighbours: a bridge lies
 * between them, so it is not turned by itself.
 */
export const formOf = (/** @type {{ thing: IslandThing, id?: string, turn?: number }} */ item, arms = 0) => {
  const own = variant(item);
  if (item.thing === 'bridge') {
    const form = bridgeForm(arms, item.turn ?? 0);
    return { ...own, key: form.key, shape: still(bridgeShape(form)), quarters: 0, angle: 0 };
  }
  const quarters = own.turn ? Math.floor((own.turn / TAU) * 4) : (item.turn ?? 0);
  return {
    ...own,
    key: `${item.thing}${own.look}`,
    /** Made when it is first asked for. */
    get shape() {
      return shapeOf(item.thing, own.look);
    },
    quarters,
    angle: ((item.turn ?? 0) * TAU) / 4 + own.turn,
  };
};
/** @typedef {ReturnType<typeof formOf>} Form */
