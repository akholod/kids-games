// The bridge: a road cell with water under it. Between two roads on one line it is a stone arch over a stream, at a crossing a flat one
// over a pond. Pure.
// @ts-check

import { clay } from './clay.js';
import { climbAt, HALF, HIGH, KERB, LOW, pave, ROAD, roadPlan } from './road.js';

/** @typedef {import('./clay.js').Clay} Clay */
/** @typedef {import('./clay.js').Shape} Shape */

const ARCH = 0.2; // how high the bridge goes in its middle
/** Height of the arch, `u` = -0.5 … 0.5 along it. */
const archAt = (/** @type {number} */ u) => (ARCH / 2) * (1 + Math.cos(Math.PI * 2 * Math.max(-0.5, Math.min(0.5, u))));

/** How a bridge lies; without neighbours its turn decides. @param {number} arms @param {number} turn */
export const bridgeForm = (arms, turn) => {
  const [alongX, alongZ] = [arms & 0b0101, arms & 0b1010];
  if (alongX && alongZ) return { arch: false, side: 0, arms, key: `bridge flat ${arms}` };
  const side = alongX ? 0 : alongZ ? 1 : turn % 2;
  return { arch: true, side, arms: side ? 0b1010 : 0b0101, key: `bridge arch ${side}` };
};
/** @typedef {ReturnType<typeof bridgeForm>} BridgeForm */

const [LIGHT, STONE, DARK] = ['#efe3cb', '#d9c8a9', '#b7a27f'];
const [WATER, SHINE, FOAM] = ['#4fbfe6', '#86dcf2', '#e8fbff'];
const UP = [0, -9, 0]; // a point under a face that looks up

/** Water in a stone edge. */
export const water = (/** @type {Clay} */ c, /** @type {number} */ w, /** @type {number} */ d, /** @type {number} */ cut) => {
  c.slab(w, 0.03, d, STONE, { cut });
  c.at({ y: 0.004 }, () => c.slab(w - 0.09, 0.03, d - 0.09, WATER, { cut: cut * 0.85 }));
};
export const ripple = (
  /** @type {Clay} */ c,
  /** @type {number} */ x,
  /** @type {number} */ z,
  /** @type {number} */ long,
  { hex = SHINE, y = 0.0365 } = {},
) =>
  c.at({ x, y, z, rx: -Math.PI / 2 }, () =>
    c.line(
      [
        [-long / 2, 0],
        [-long / 6, 0.018],
        [long / 6, -0.01],
        [long / 2, 0.006],
      ],
      0.018,
      hex,
    ),
  );
export const reed = (/** @type {Clay} */ c, /** @type {number} */ x, /** @type {number} */ z, seed = 0) =>
  c.at({ x, z, ry: seed * 1.7 }, () => {
    for (let k = 0; k < 3; k++)
      c.at({ x: (k - 1) * 0.025, rz: (k - 1) * -0.2 }, () => {
        c.slab(0.012, 0.13 + k * 0.03, 0.012, '#5aa844', { top: 0.4 });
        if (k !== 1) c.at({ y: 0.12 + k * 0.03 }, () => c.slab(0.024, 0.05, 0.024, '#8a5a34'));
      });
  });

const arched = (/** @type {Clay} */ c) => {
  water(c, 0.56, 0.97, 0.13);
  ripple(c, -0.03, 0.42, 0.18);
  ripple(c, 0.05, -0.42, 0.18);
  ripple(c, 0.05, 0.37, 0.1, { hex: FOAM });
  const n = 14;
  const out = HALF + 0.055; // the outer side of the walls
  const [r, flat] = [0.235, 0.82]; // the opening over the stream
  const hole = (/** @type {number} */ x) => (Math.abs(x) < r ? Math.sqrt(r * r - x * x) * flat : 0);
  const wall = (/** @type {number} */ x) => archAt(x) + 0.075 + 0.05 * Math.max(0, 1 - Math.abs(x) * 2.2);
  /** A row of faces along the bridge: between the lines (y, z) and (y, z), heights by x. */
  const along = (
    /** @type {(x: number) => number} */ y0,
    /** @type {number} */ z0,
    /** @type {(x: number) => number} */ y1,
    /** @type {number} */ z1,
    /** @type {string | string[]} */ hex,
    /** @type {number[]} */ inside,
  ) => {
    c.piece();
    for (let i = 0; i < n; i++) {
      const [a, b] = [-0.505 + (i / n) * 1.01, -0.505 + ((i + 1) / n) * 1.01];
      const face = [
        [a, y0(a), z0],
        [b, y0(b), z0],
        [b, y1(b), z1],
        [a, y1(a), z1],
      ];
      c.face(face, typeof hex === 'string' ? hex : hex[i % hex.length], inside);
    }
  };
  const on = (/** @type {number} */ lift) => (/** @type {number} */ x) => archAt(x) + lift;
  const edge = HALF - KERB;
  c.bare(() => along(on(LOW), -edge, on(LOW), edge, ROAD.top, UP));
  for (const s of [-1, 1]) {
    along(on(HIGH), s * edge, on(HIGH), s * HALF, ROAD.kerb, UP);
    along(on(LOW), s * edge, on(HIGH), s * edge, ROAD.kerb, [0, 0, s * 9]);
    along(archAt, s * HALF, wall, s * HALF, LIGHT, [0, 0, s * 9]);
    along(wall, s * HALF, wall, s * out, LIGHT, UP);
    along(hole, s * out, wall, s * out, [STONE, '#dfcfb2'], [0, 0.1, 0]);
    // the stones around the opening
    c.piece();
    for (let i = 0; i < 9; i++) {
      const [p, q] = [(i / 9) * Math.PI, ((i + 0.86) / 9) * Math.PI];
      const at = (/** @type {number} */ far, /** @type {number} */ t) => [Math.cos(t) * far, Math.sin(t) * far * flat, s * (out + 0.006)];
      c.face([at(r, p), at(r, q), at(r + 0.057, q), at(r + 0.057, p)], i === 4 ? LIGHT : DARK, [0, 0.1, 0]);
    }
    for (const x of [-0.46, 0.46])
      c.at({ x, z: s * (HALF + 0.03) }, () => {
        c.slab(0.085, 0.17, 0.085, LIGHT);
        c.at({ y: 0.17 }, () => c.slab(0.1, 0.025, 0.1, DARK, { under: true }));
        c.at({ y: 0.195 }, () => c.slab(0.07, 0.03, 0.07, LIGHT, { top: 0.3 }));
      });
  }
  // under the arch
  c.piece();
  for (let i = 0; i < 8; i++) {
    const at = (/** @type {number} */ k, /** @type {number} */ z) => [
      Math.cos((k / 8) * Math.PI) * r,
      Math.sin((k / 8) * Math.PI) * r * flat,
      z,
    ];
    c.face([at(i, -out), at(i + 1, -out), at(i + 1, out), at(i, out)], '#8f7d60', [0, 9, 0]);
  }
  // the white stripes go over it, in step with the road beside
  c.piece();
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const [a, b] = [s * (0.15 + i * 0.05), s * (0.2 + i * 0.05)];
      const y = on(LOW + 0.008);
      const face = [
        [a, y(a), -0.025],
        [b, y(b), -0.025],
        [b, y(b), 0.025],
        [a, y(a), 0.025],
      ];
      c.face(face, ROAD.mark, UP);
    }
  reed(c, -0.2, 0.445, 1);
  reed(c, 0.21, -0.44, 2);
};

const FLAT = 0.012; // the flat one lies on the edge of the pond
const crossing = (/** @type {Clay} */ c, /** @type {number} */ arms) => {
  water(c, 0.97, 0.97, 0.16);
  for (const [x, z] of [
    [-0.41, 0.41],
    [0.41, -0.41],
    [0.42, 0.4],
  ])
    ripple(c, x, z, 0.09);
  c.at({ y: FLAT }, () => pave(c, arms, 0, 0.01, 0.04));
  // low walls beside the road
  c.piece();
  for (const line of roadPlan(arms, 0).edges)
    for (let i = 0; i < line.length - 1; i++) {
      const [[x0, , z0], [x1, , z1]] = [line[i], line[i + 1]];
      const l = Math.hypot(x1 - x0, z1 - z0) || 1;
      const [ox, oz] = [((z1 - z0) / l) * 0.045, ((x0 - x1) / l) * 0.045];
      const near = Math.hypot(x0 + ox, z0 + oz) < Math.hypot(x0, z0) ? -1 : 1; // away from the road
      const [low, high] = [0.02, 0.135];
      const [a, b] = [
        [x0, z0],
        [x1, z1],
      ];
      const [d, e] = [
        [x1 + ox * near, z1 + oz * near],
        [x0 + ox * near, z0 + oz * near],
      ];
      const inside = [(a[0] + d[0]) / 2, 0.07, (a[1] + d[1]) / 2];
      const upright = (/** @type {number[]} */ p, /** @type {number[]} */ q, /** @type {string} */ hex) =>
        c.face(
          [
            [p[0], low, p[1]],
            [q[0], low, q[1]],
            [q[0], high, q[1]],
            [p[0], high, p[1]],
          ],
          hex,
          inside,
        );
      upright(a, b, LIGHT);
      upright(d, e, STONE);
      c.face(
        [a, b, d, e].map(([x, z]) => [x, high, z]),
        LIGHT,
        inside,
      );
    }
  reed(c, -0.43, -0.42, 1);
};

/** @type {Map<string, Shape>} */
const shapes = new Map();
/** The bridge as it lies in the world: it is not turned any more. */
export const bridgeShape = (/** @type {BridgeForm} */ { arch, side, arms, key }) => {
  let shape = shapes.get(key);
  if (!shape) {
    const c = clay();
    if (arch) c.at({ ry: side ? Math.PI / 2 : 0 }, () => arched(c));
    else crossing(c, arms);
    shape = c.done(0.18);
    shapes.set(key, shape);
  }
  return shape;
};

/** One cell people walk on. @typedef {{ climbs: number, bridge: BridgeForm | null }} Lane */
/** How high the way is above the ground of its cell, [dx, dz] from its middle. */
export const laneHeight = (/** @type {Lane} */ { climbs, bridge }, /** @type {number} */ dx, /** @type {number} */ dz) =>
  LOW + (bridge ? (bridge.arch ? archAt(bridge.side ? dz : dx) : FLAT) : climbAt(climbs, dx, dz));
