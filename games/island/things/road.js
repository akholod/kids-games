// The road: one cell, and it joins the road cells beside it by itself. `roadPlan` = its lines and faces, the drawn island paints them,
// the 3D island gets a shape made from them. On a beach cell the arm to a lawn cell climbs up to it.
// @ts-check

import { clay, LEVEL } from './clay.js';

/** @typedef {import('./clay.js').P3} P3 */
/** @typedef {import('./clay.js').Clay} Clay */
/** @typedef {import('./clay.js').Shape} Shape */
/**
 * Points are [x, y, z] from the middle of the cell on its ground.
 * @typedef {{ kerb: P3[], top: P3[], edges: P3[][], inner: P3[][], marks: P3[][], climbs: boolean, closed: boolean }} RoadPlan
 *   kerb, top = closed outlines; edges, inner = the open lines where the road ends at the ground, outside and inside of the kerb;
 *   closed = no neighbours: the line goes all around; marks = the white stripes, each a row of pairs left, right
 */

export const ROAD = { top: '#a29eac', kerb: '#f6ecdb', side: '#c4b8a5', mark: '#ffffff' };
export const HALF = 0.36; // half the width with the kerb
export const KERB = 0.065;
const ROUND = 0.1; // radius of the inner corners
export const [HIGH, LOW] = [0.045, 0.028]; // of the kerb and of the road between
const STEP = LEVEL.grass - LEVEL.sand;

/** The four sides: +x, +y, -x, -y of the grid. Bit k of a mask = side k. */
export const SIDES = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

/**
 * Which neighbours of a cell are road, and to which of them the road climbs.
 * @param {(x: number, y: number) => boolean} isRoad @param {(x: number, y: number) => string | null} landOf @param {IslandCell} cell
 */
export const joinsOf = (isRoad, landOf, { x, y }) => {
  let [arms, climbs] = [0, 0];
  SIDES.forEach(([dx, dy], k) => {
    if (!isRoad(x + dx, y + dy)) return;
    arms |= 1 << k;
    if (landOf(x, y) === 'sand' && landOf(x + dx, y + dy) === 'grass') climbs |= 1 << k;
  });
  return { arms, climbs };
};

const ease = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The climb at [x, z]: 0 in the middle, a whole step at the side that climbs, nothing at the sides beside it. */
export const climbAt = (/** @type {number} */ climbs, /** @type {number} */ x, /** @type {number} */ z) => {
  let y = 0;
  if (climbs)
    SIDES.forEach(([dx, dz], k) => {
      if (!(climbs & (1 << k))) return;
      const [along, aside] = [x * dx + z * dz, Math.abs(x * dz) + Math.abs(z * dx)];
      y = Math.max(y, STEP * ease(0.02, 0.32, along) * (1 - ease(HALF, 0.5, aside)));
    });
  return y;
};

/** @type {Map<string, RoadPlan>} */
const plans = new Map();
/** @param {number} arms @param {number} climbs @param {number} [more] arms longer by this: the ghost lies over the round ends beside it */
export const roadPlan = (arms, climbs, more = 0.01) => {
  const key = `${arms},${climbs},${more}`;
  const known = plans.get(key);
  if (known) return known;
  const has = (/** @type {number} */ k) => !!(arms & (1 << (k & 3)));
  const count = [0, 1, 2, 3].filter(has).length;
  const bend = count === 2 && !(has(0) && has(2)) && !(has(1) && has(3));
  const end = 0.5 + more;

  /** The lines beside the road, `w` from its middle, all in one direction. The same number of points for every w. */
  const lines = (/** @type {number} */ w) => {
    const [inside, outside] = [ROUND + HALF - w, (bend ? 2 * HALF + ROUND : HALF) - (HALF - w)];
    const at = (/** @type {number} */ k, /** @type {number} */ u, /** @type {number} */ v) => {
      const [a, b] = [SIDES[k & 3], SIDES[(k + 1) & 3]];
      return [a[0] * u + b[0] * v, a[1] * u + b[1] * v];
    };
    /** The corner after side k. */
    const corner = (/** @type {number} */ k) => {
      if (has(k) !== has(k + 1)) return [];
      const open = has(k);
      const [c, r, from, to] = open ? [w + inside, inside, -Math.PI / 2, -Math.PI] : [w - outside, outside, 0, Math.PI / 2];
      const n = open ? 3 : bend ? 8 : 5;
      return Array.from({ length: n + 1 }, (_, i) => {
        const angle = from + ((to - from) * i) / n;
        return at(k, c + Math.cos(angle) * r, c + Math.sin(angle) * r);
      });
    };
    /** @type {number[][][]} */
    const found = [];
    if (!count) found.push([0, 1, 2, 3].flatMap((k) => corner(k).slice(1)));
    for (let k = 0; k < 4; k++) {
      if (!has(k)) continue;
      const line = [at(k, end, w)];
      let j = k;
      do {
        line.push(...corner(j));
        j++;
      } while (!has(j));
      line.push(at(j - 1, w, end));
      found.push(line);
    }
    return found;
  };
  const outer = lines(HALF);
  /** Where the road climbs, the long parts are cut into short ones, at the same places outside and inside. */
  const raise = (/** @type {number[][][]} */ all) =>
    all.map((line, n) =>
      line
        .flatMap((p, i) => {
          const q = line[i + 1];
          if (!climbs || !q) return [p];
          const [a, b] = [outer[n][i], outer[n][i + 1]];
          const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.07));
          return Array.from({ length: steps }, (_, t) => [p[0] + ((q[0] - p[0]) * t) / steps, p[1] + ((q[1] - p[1]) * t) / steps]);
        })
        .map(([x, z]) => /** @type {P3} */ ([x, climbAt(climbs, x, z) + HIGH, z])),
    );
  const [edges, inner] = [raise(outer), raise(lines(HALF - KERB))];

  /** @type {P3[][]} */
  const marks = [];
  const mark = (/** @type {number[][]} */ line, /** @type {number} */ wide) => {
    marks.push(
      line.flatMap(([x, z], i) => {
        const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const [sx, sz] = [(-(q[1] - p[1]) / l) * (wide / 2), ((q[0] - p[0]) / l) * (wide / 2)];
        const y = climbAt(climbs, x, z) + LOW + 0.007;
        return /** @type {P3[]} */ ([
          [x - sx, y, z - sz],
          [x + sx, y, z + sz],
        ]);
      }),
    );
  };
  if (bend) {
    const k = [0, 1, 2, 3].find((i) => has(i) && has(i + 1));
    const [a, b] = [SIDES[k], SIDES[(k + 1) & 3]];
    const c = HALF + ROUND;
    mark(
      [0, 1, 2, 3, 4].map((i) => {
        const angle = -Math.PI * 0.75 + (i / 4 - 0.5) * 0.5;
        const [u, v] = [c + Math.cos(angle) * c, c + Math.sin(angle) * c];
        return [a[0] * u + b[0] * v, a[1] * u + b[1] * v];
      }),
      0.05,
    );
  } else
    for (let k = 0; k < 4; k++) {
      if (!has(k)) continue;
      const [dx, dz] = SIDES[k];
      if (count < 3)
        mark(
          [0.15, 0.2, 0.25, 0.3, 0.35].filter((_, i) => climbs || i % 4 === 0).map((r) => [dx * r, dz * r]),
          0.05,
        );
      // a crossing for walkers at every arm
      else
        for (const side of [-0.21, -0.07, 0.07, 0.21])
          mark(
            [0.375, 0.48].map((r) => [dx * r - dz * side, dz * r + dx * side]),
            0.07,
          );
    }

  const plan = {
    kerb: edges.flat(),
    top: inner.flat().map(([x, y, z]) => /** @type {P3} */ ([x, y - HIGH + LOW, z])),
    edges,
    inner,
    marks,
    climbs: !!climbs,
    closed: !arms,
  };
  plans.set(key, plan);
  return plan;
};

/** @type {Map<string, Shape>} */
const shapes = new Map();
/** The faces of a road. @param {Clay} c @param {number} arms @param {number} climbs @param {number} more @param {number} deep */
export const pave = (c, arms, climbs, more, deep) => {
  const { top, edges, inner, marks } = roadPlan(arms, climbs, more);
  const under = [0, -9, 0];
  const down = (/** @type {P3} */ [x, y, z], /** @type {number} */ by) => [x, y - by, z];
  // the road between the kerbs: a fan, in rings where it climbs; it is swept, only the kerbs are white in winter
  c.bare(() => {
    c.piece();
    const rings = climbs ? [0, 0.2, 0.4, 0.6, 0.8, 1] : [0, 1];
    const on = (/** @type {P3} */ [x, , z], /** @type {number} */ t) => [x * t, climbAt(climbs, x * t, z * t) + LOW, z * t];
    top.forEach((p, i) => {
      const q = top[(i + 1) % top.length];
      for (let r = 1; r < rings.length; r++) {
        const [a, b] = [on(p, rings[r]), on(q, rings[r])];
        c.face([on(p, rings[r - 1]), a, b], ROAD.top, under);
        if (r > 1) c.face([on(p, rings[r - 1]), b, on(q, rings[r - 1])], ROAD.top, under);
      }
    });
  });
  c.piece();
  edges.forEach((line, n) => {
    for (let i = 0; i < line.length - (arms ? 1 : 0); i++) {
      const j = (i + 1) % line.length;
      const [a, b, d, e] = [line[i], line[j], inner[n][j], inner[n][i]];
      c.face([a, b, d], ROAD.kerb, under);
      c.face([a, d, e], ROAD.kerb, under);
      // outside the kerb goes down into the ground, inside down to the road
      c.face([a, b, down(b, deep), down(a, deep)], ROAD.side, d);
      c.face([d, e, down(e, HIGH - LOW), down(d, HIGH - LOW)], ROAD.kerb, a);
    }
  });
  c.bare(() => {
    c.piece();
    for (const row of marks)
      for (let i = 0; i + 3 < row.length; i += 2) {
        c.face([row[i], row[i + 1], row[i + 3]], ROAD.mark, under);
        c.face([row[i], row[i + 3], row[i + 2]], ROAD.mark, under);
      }
  });
};

/**
 * The road as a shape. `deep` = how far its sides go down: into the ground, or only to it for a picture.
 * @param {number} arms @param {number} climbs @param {number} [more] @param {number} [deep]
 */
export const roadShape = (arms, climbs, more = 0.01, deep = 0.22) => {
  const key = `${arms},${climbs},${more},${deep}`;
  let shape = shapes.get(key);
  if (shape) return shape;
  const c = clay();
  pave(c, arms, climbs, more, deep);
  shape = c.done();
  shapes.set(key, shape);
  return shape;
};
