// The land and the sea: the coast, the lawn, the small life on the ground, rocks and the boat.
// @ts-check

import { chance, clay, LEVEL, mix, TAU, WOOD } from './clay.js';

/** @typedef {import('./clay.js').Clay} Clay */

// ---------- The coast ----------

/** Smooth bump of width ±2 with sum 1 over whole steps: makes a round coast out of square cells. */
const bump = (/** @type {number} */ d) => {
  const a = Math.abs(d);
  return a >= 2 ? 0 : a >= 1 ? (2 - a) ** 3 / 6 : (4 - 6 * a * a + 3 * a ** 3) / 6;
};
/** World place of a cell: the middle of the grid is the origin. */
export const toWorld = (/** @type {number} */ size, /** @type {number} */ cell) => cell - (size - 1) / 2;

/**
 * The outlines of the land (`grass` = only of the lawn) as closed lines [x, z] in the world, the land on the same side of all.
 * @param {IslandModel} model @param {boolean} grass @returns {number[][][]}
 */
export const coast = (model, grass) => {
  let both = coasts.get(model.land);
  if (!both) {
    both = [];
    coasts.set(model.land, both);
  }
  const k = grass ? 1 : 0;
  both[k] ??= trace(model, grass);
  return both[k];
};
/** Found once for every land. @type {WeakMap<IslandModel['land'], number[][][][]>} */
const coasts = new WeakMap();
/** @param {IslandModel} model @param {boolean} grass @returns {number[][][]} */
const trace = ({ size, land }, grass) => {
  const FINE = 3; // points per cell
  const EDGE = 0.36;
  const pad = 2;
  const n = (size - 1 + pad * 2) * FINE + 1;
  const solid = (/** @type {number} */ x, /** @type {number} */ y) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return 0;
    const l = land[y * size + x];
    return l === 'grass' || (l === 'sand' && !grass) ? 1 : 0;
  };
  const field = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [x, y] = [i / FINE - pad, j / FINE - pad];
      let sum = 0;
      for (let v = Math.ceil(y - 2); v <= y + 2; v++)
        for (let u = Math.ceil(x - 2); u <= x + 2; u++) if (solid(u, v)) sum += bump(x - u) * bump(y - v);
      field[j * n + i] = sum - EDGE;
    }
  // marching squares: every crossed edge of the fine grid knows the next one
  /** @type {Map<number, number>} */
  const next = new Map();
  /** @type {Map<number, number[]>} */
  const spot = new Map();
  const cross = (/** @type {number} */ i, /** @type {number} */ j, /** @type {boolean} */ down) => {
    const id = (j * n + i) * 2 + (down ? 1 : 0);
    if (!spot.has(id)) {
      const a = field[j * n + i];
      const b = field[down ? (j + 1) * n + i : j * n + i + 1];
      const t = a / (a - b);
      spot.set(id, [toWorld(size, (i + (down ? 0 : t)) / FINE - pad), toWorld(size, (j + (down ? t : 0)) / FINE - pad)]);
    }
    return id;
  };
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const inside = [field[j * n + i], field[j * n + i + 1], field[(j + 1) * n + i + 1], field[(j + 1) * n + i]].map((v) => v > 0);
      const sides = [() => cross(i, j, false), () => cross(i + 1, j, true), () => cross(i, j + 1, false), () => cross(i, j, true)];
      // a line leaves where the land ends and comes back where it begins, going round the square
      for (let k = 0; k < 4; k++)
        if (inside[k] && !inside[(k + 1) % 4]) {
          let e = (k + 1) % 4;
          while (inside[e] || !inside[(e + 1) % 4]) e = (e + 1) % 4;
          next.set(sides[k](), sides[e]());
        }
    }
  const loops = [];
  while (next.size) {
    const [start] = next.keys();
    const loop = [];
    for (let id = start; next.has(id); ) {
      loop.push(spot.get(id));
      const to = next.get(id);
      next.delete(id);
      id = to;
    }
    // the steps of the cells are ironed out
    for (let k = 0; k < 10; k++) {
      const old = loop.map(([x, z]) => [x, z]);
      loop.forEach((p, i) => {
        const [a, b] = [old[(i + old.length - 1) % old.length], old[(i + 1) % old.length]];
        p[0] = p[0] / 2 + (a[0] + b[0]) / 4;
        p[1] = p[1] / 2 + (a[1] + b[1]) / 4;
      });
    }
    // points very near each other make bad corners
    const line = loop.filter((p, i) => {
      const q = loop[(i + 1) % loop.length];
      return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.09;
    });
    if (line.length > 5) loops.push(line);
  }
  return loops;
};

/** The mown pattern: every other cell of the lawn, not at its edge. @returns {[number, number][]} middles [x, z] */
export const lawn = (/** @type {IslandModel} */ { size, land }) => {
  const grass = (/** @type {number} */ x, /** @type {number} */ y) =>
    x >= 0 && y >= 0 && x < size && y < size && land[y * size + x] === 'grass';
  /** @type {[number, number][]} */
  const list = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if ((x + y) % 2 || !grass(x, y)) continue;
      if (grass(x - 1, y) && grass(x + 1, y) && grass(x, y - 1) && grass(x, y + 1)) list.push([toWorld(size, x), toWorld(size, y)]);
    }
  return list;
};

/** Twice the area with a sign: outer lines and holes differ in it. */
export const area = (/** @type {number[][]} */ loop) =>
  loop.reduce((sum, [x, z], i) => {
    const [u, v] = loop[(i + 1) % loop.length];
    return sum + x * v - u * z;
  }, 0);

/** The line moved sideways by `by`, away from the land. The land is on the same side of every line of `coast`. */
export const grow = (/** @type {number[][]} */ loop, /** @type {number} */ by) =>
  loop.map(([x, z], i) => {
    const [a, b] = [loop[(i + loop.length - 1) % loop.length], loop[(i + 1) % loop.length]];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dz) || 1;
    return [x + (dz / l) * by, z - (dx / l) * by];
  });

/** The things nobody puts there: tufts, flowers, stones, shells. They stand on the corners of the cells, out of the way. */
export const wild = (/** @type {IslandModel} */ { size, land }) => {
  /** @type {{ kind: 'tuft' | 'flower' | 'stone' | 'shell', x: number, z: number, y: number, seed: number }[]} */
  const list = [];
  const at = (/** @type {number} */ x, /** @type {number} */ y) => (x >= 0 && y >= 0 && x < size && y < size ? land[y * size + x] : 'sea');
  for (let y = 0; y <= size; y++)
    for (let x = 0; x <= size; x++) {
      const around = [at(x - 1, y - 1), at(x, y - 1), at(x - 1, y), at(x, y)];
      const luck = chance(x, y, 7);
      const ground = around.every((l) => l === 'grass') ? 'grass' : around.every((l) => l === 'sand') ? 'sand' : null;
      if (!ground || luck > 0.5) continue;
      const kind = ground === 'grass' ? (luck < 0.2 ? 'flower' : luck < 0.44 ? 'tuft' : 'stone') : luck < 0.2 ? 'shell' : 'stone';
      const shift = (/** @type {number} */ k) => (chance(x, y, k) - 0.5) * 0.07;
      list.push({
        kind,
        x: toWorld(size, x - 0.5) + shift(4),
        z: toWorld(size, y - 0.5) + shift(5),
        y: ground === 'grass' ? LEVEL.grass : LEVEL.sand,
        seed: Math.floor(chance(x, y, 6) * 1000),
      });
    }
  return list;
};

/** Those that are not under or at the edge of a large thing of 2 × 2 cells. @param {ReturnType<typeof wild>} list @param {{ x: number, z: number }[]} large middles in the world */
export const wildAround = (list, large) =>
  large.length ? list.filter((w) => !large.some((m) => Math.max(Math.abs(w.x - m.x), Math.abs(w.z - m.z)) < 1.2)) : list;

/** Puts one of them into the clay. */
export const plant = (/** @type {Clay} */ c, /** @type {ReturnType<typeof wild>[number]} */ { kind, x, z, y, seed }) =>
  c.at({ x, y, z, ry: seed, s: 1.3 }, () => {
    if (kind === 'stone')
      c.at({ y: 0.015 }, () => c.blob(0.055 + (seed % 5) * 0.008, 0, seed % 2 ? '#d9d2c7' : '#c3bbb4', { seed, rough: 0.3, squash: 0.7 }));
    else if (kind === 'shell')
      c.at({ y: 0.012, rx: -Math.PI / 2 }, () => {
        const hex = ['#ff9d8a', '#fff6ee', '#ffb95e'][seed % 3];
        for (let k = 0; k < 5; k++)
          c.at({ rz: (k * TAU) / 5 }, () =>
            c.face(
              [
                [0, 0, 0.02],
                [0.028, 0.03, 0],
                [0, 0.095, 0],
                [-0.028, 0.03, 0],
              ],
              hex,
              [0, 0.03, -1],
            ),
          );
      });
    else {
      for (let k = 0; k < 5; k++)
        c.at({ ry: k * 1.26, rx: 0.42 - (k % 2) * 0.2 }, () =>
          c.face(
            [
              [-0.022, 0, 0],
              [0.022, 0, 0],
              [0, kind === 'tuft' ? 0.13 : 0.08, 0.02],
            ],
            k % 2 ? '#79c653' : '#5fae48',
            [0, 0, -1],
          ),
        );
      if (kind === 'flower')
        for (let k = 0; k < 2; k++)
          c.at({ x: k * 0.075 - 0.03, y: 0.085 + k * 0.03, z: k * 0.03, rx: 0.35 }, () => {
            const petals = Array.from({ length: 5 }, (_, i) => [Math.sin((i * TAU) / 5) * 0.045, 0, Math.cos((i * TAU) / 5) * 0.045]);
            c.face(petals, ['#ffffff', '#ff8fb3', '#ffd84d', '#c79bff'][(seed + k) % 4], [0, -1, 0]);
            c.at({ y: 0.004 }, () =>
              c.face(
                petals.map(([u, , v]) => [u * 0.4, 0, v * 0.4]),
                seed % 4 === 2 && !k ? '#ff9a3d' : '#ffc23d',
                [0, -1, 0],
              ),
            );
          });
    }
  });

/** Rocks in the water around an island of this radius: [x, z, size]. */
export const rocks = (/** @type {number} */ radius) =>
  [
    [0.35, 1.9, 0.5],
    [0.5, 1.5, 0.3],
    [2.75, 2.2, 0.55],
    [4.4, 1.7, 0.42],
    [4.52, 2.4, 0.28],
  ].map(([a, off, s]) => [Math.sin(a) * (radius + off), Math.cos(a) * (radius + off), s]);
/** One rock at the origin, the sea at y = 0. */
export const rock = (/** @type {Clay} */ c, /** @type {number} */ size, /** @type {number} */ seed) =>
  c.blob(size, 1, (_, y) => (y > 0.55 ? '#cfc6ba' : y > 0.2 ? '#b3a89f' : '#94908f'), { seed, rough: 0.35, squash: 0.72 });

/** A little sailing boat, the water at y = 0, sailing along +x. */
export const boat = (/** @type {Clay} */ c) => {
  const hull = [
    [-0.42, 0.12],
    [-0.1, 0.2],
    [0.25, 0.14],
    [0.52, 0],
    [0.25, -0.14],
    [-0.1, -0.2],
    [-0.42, -0.12],
  ];
  const deck = hull.map(([x, z]) => [x * 1.12, z * 1.25]);
  for (let i = 0; i < hull.length; i++) {
    const j = (i + 1) % hull.length;
    for (const [y0, y1, a, b, hex] of /** @type {[number, number, number, number, string][]} */ ([
      [-0.08, 0.13, 0, 0.75, '#e8574c'],
      [0.13, 0.2, 0.75, 1, '#ffffff'],
    ])) {
      const p = (/** @type {number} */ k, /** @type {number} */ t, /** @type {number} */ y) => [
        mix(hull[k][0], deck[k][0], t),
        y,
        mix(hull[k][1], deck[k][1], t),
      ];
      c.face([p(i, a, y0), p(j, a, y0), p(j, b, y1), p(i, b, y1)], hex);
    }
  }
  c.face(
    deck.map(([x, z]) => [x * 0.96, 0.17, z * 0.94]),
    '#d9a063',
    [0, -1, 0],
  );
  c.at({ x: 0.06, y: 0.1 }, () =>
    c.lathe(
      [
        [0.022, 0],
        [0.016, 1.05],
      ],
      6,
      WOOD,
    ),
  );
  for (const side of [-1, 1]) {
    c.face(
      [
        [0.03, 0.3, 0],
        [-0.38, 0.3, 0.32],
        [0.03, 1.1, 0],
      ],
      '#fff8ea',
      [-0.1, 0.4, side],
    );
    c.face(
      [
        [0.1, 0.3, 0],
        [0.46, 0.26, 0.12],
        [0.09, 0.95, 0],
      ],
      '#ffb347',
      [0.1, 0.4, side],
    );
  }
};

/** A round soft heart, 1 high, looking along +z. */
export const heart = () => {
  const c = clay();
  const n = 20;
  const line = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    return [Math.sin(a) ** 3 * 0.5, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 30 + 0.05];
  });
  for (const side of [-1, 1])
    line.forEach(([x, y], i) => {
      const [u, v] = line[(i + 1) % n];
      const back = [0, 0, -side * 9];
      const [k, deep, top] = [0.62, side * 0.13, side * 0.17];
      c.face(
        [
          [x, y, 0],
          [u, v, 0],
          [u * k, v * k, deep],
        ],
        '#ff5d86',
        back,
      );
      c.face(
        [
          [x, y, 0],
          [u * k, v * k, deep],
          [x * k, y * k, deep],
        ],
        '#ff5d86',
        back,
      );
      c.face(
        [
          [x * k, y * k, deep],
          [u * k, v * k, deep],
          [0, 0, top],
        ],
        '#ff7c9d',
        back,
      );
    });
  return c.done();
};
