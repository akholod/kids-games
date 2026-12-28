// The clay of the island: light, colours and the tools every shape is made with. Pure: plain arrays, no Three.js, no DOM.
// One cell = 1, y is up, the front of a thing looks along +z. Colours are sRGB 0 … 1 (over 1 = it glows).
// @ts-check

/** @typedef {[number, number, number]} P3 */
/** @typedef {{ x?: number, y?: number, z?: number, rx?: number, ry?: number, rz?: number, s?: number }} Move */
/**
 * dye > 0 where the colour of one thing (its roof, its leaves) is mixed in; people: which part of the clothes.
 * snow = how white it gets in winter. lamp = its light in the evening: up to 0.5 a warm window (twice the value = how bright), over 0.5 it
 * shines in its own colour, 1 = by day too.
 * index: first the parts that are always seen, from `fine` on the smallest ones: far away nobody misses them.
 * @typedef {{ position: Float32Array, normal: Float32Array, color: Float32Array, sway: Float32Array, dye: Float32Array, snow: Float32Array,
 *   lamp: Float32Array, part: Uint16Array, index: Uint16Array, fine: number, glows: Glow[], height: number }} Shape
 */
/** A soft light in the evening: `flat` = a pool on the ground, else a halo; `beam` = goes round far over the sea.
 * @typedef {{ x: number, y: number, z: number, size: number, color: P3, flat: boolean, beam?: boolean }} Glow */

export const TAU = Math.PI * 2;
export const mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;
export const smooth = (/** @type {number} */ t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** The light and the usual place of the camera, the same for both views. The sun stands left in front of the houses. */
export const LIGHT = {
  sun: /** @type {P3} */ ([-0.5, 0.66, 0.56]),
  sunColor: '#fff0d2',
  sunPower: 2.75,
  sky: '#dcefff',
  ground: '#e6cda6',
  skyPower: 1.85,
};
export const CAMERA = { around: 0.52, above: 0.66 };
/** An upright screen looks more from above: the island fills it better. */
export const tilt = (/** @type {number} */ width, /** @type {number} */ height) => (height > width * 1.15 ? 0.94 : CAMERA.above);
/** Heights: the sea, the beach, the lawn. */
export const LEVEL = { sea: -0.13, sand: 0, grass: 0.17 };
export const COLORS = {
  grass: '#8fd163',
  grassLight: '#9cda6e',
  grassSide: '#6fb04e',
  soil: '#c79a63',
  sand: '#fce8b8',
  sandWet: '#e3c489',
  shallow: '#7fe0dc',
  sea: '#38b3d8',
  deep: '#2b9fce',
  foam: '#ffffff',
  good: '#36c26b',
  bad: '#f0524d',
};

/** @type {Map<string, P3>} */
const known = new Map();
/** @returns {P3} */
export const rgb = (/** @type {string} */ hex) => {
  let c = known.get(hex);
  if (!c) {
    const n = Number.parseInt(hex.slice(1), 16);
    c = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    known.set(hex, c);
  }
  return c;
};
/** A steady scramble 0 … 1 of whole numbers. */
export const chance = (/** @type {number} */ a, /** @type {number} */ b = 0, /** @type {number} */ c = 0) => {
  let n = Math.imul(a + 11, 0x9e3779b1) ^ Math.imul(b + 57, 0x85ebca6b) ^ Math.imul(c + 101, 0xc2b2ae35);
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  return ((n ^ (n >>> 13)) >>> 0) / 2 ** 32;
};

// ---------- Modelling ----------

/** Twenty faces of an icosahedron, split `detail` times. @returns {P3[][]} */
const ico = (/** @type {number} */ detail) => {
  const t = (1 + Math.sqrt(5)) / 2;
  const unit = (/** @type {number[]} */ [x, y, z]) => {
    const l = Math.hypot(x, y, z);
    return /** @type {P3} */ ([x / l, y / l, z / l]);
  };
  const v = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ].map(unit);
  const f =
    '0 11 5 0 5 1 0 1 7 0 7 10 0 10 11 1 5 9 5 11 4 11 10 2 10 7 6 7 1 8 3 9 4 3 4 2 3 2 6 3 6 8 3 8 9 4 9 5 2 4 11 6 2 10 8 6 7 9 8 1';
  const flat = f.split(' ').map((i) => v[Number(i)]);
  let faces = Array.from({ length: 20 }, (_, i) => flat.slice(i * 3, i * 3 + 3));
  for (let d = 0; d < detail; d++)
    faces = faces.flatMap(([a, b, c]) => {
      const half = (/** @type {P3} */ p, /** @type {P3} */ q) => unit([p[0] + q[0], p[1] + q[1], p[2] + q[2]]);
      const [ab, bc, ca] = [half(a, b), half(b, c), half(c, a)];
      return [
        [a, ab, ca],
        [b, bc, ab],
        [c, ca, bc],
        [ab, bc, ca],
      ];
    });
  return faces;
};

/** No snow under a roof: a map from above of what is highest, then every corner that has something over it loses its snow. */
const shelter = (/** @type {number[]} */ position, /** @type {number[]} */ snow) => {
  const [n, half] = [54, 1.08];
  const map = new Float32Array(n * n).fill(-1);
  const cell = (/** @type {number} */ v) => Math.max(0, Math.min(n - 1, Math.floor(((v + half) / (half * 2)) * n)));
  const mark = (/** @type {number} */ i, /** @type {number} */ j, /** @type {number} */ y) => {
    if (y > map[j * n + i]) map[j * n + i] = y;
  };
  for (let t = 0; t < position.length; t += 9) {
    const [ax, ay, az] = [position[t], position[t + 1], position[t + 2]];
    const [bx, by, bz] = [position[t + 3], position[t + 4], position[t + 5]];
    const [cx, cy, cz] = [position[t + 6], position[t + 7], position[t + 8]];
    mark(cell((ax + bx + cx) / 3), cell((az + bz + cz) / 3), (ay + by + cy) / 3);
    const flat = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    if (Math.abs(flat) < 0.0006) continue; // upright or tiny
    const [i0, i1] = [cell(Math.min(ax, bx, cx)), cell(Math.max(ax, bx, cx))];
    const [j0, j1] = [cell(Math.min(az, bz, cz)), cell(Math.max(az, bz, cz))];
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const [x, z] = [((i + 0.5) / n) * half * 2 - half, ((j + 0.5) / n) * half * 2 - half];
        const v = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / flat;
        const w = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / flat;
        if (v >= 0 && w >= 0 && v + w <= 1) mark(i, j, ay + (by - ay) * v + (cy - ay) * w);
      }
  }
  for (let t = 0; t < position.length; t += 9) {
    const [mx, mz] = [(position[t] + position[t + 3] + position[t + 6]) / 3, (position[t + 2] + position[t + 5] + position[t + 8]) / 3];
    for (let k = 0; k < 3; k++) {
      const at = t / 3 + k;
      if (!snow[at]) continue;
      // a little inside the side: at its edge a wall may stand
      const [x, z] = [mix(position[t + k * 3], mx, 0.25), mix(position[t + k * 3 + 2], mz, 0.25)];
      if (map[cell(z) * n + cell(x)] > position[t + k * 3 + 1] + 0.085) snow[at] = 0;
    }
  }
};
/** Light falls out of the windows: a pool on the ground before every wall that has some. @returns {Glow[]} */
const pools = (/** @type {number[]} */ position, /** @type {number[]} */ normal, /** @type {number[]} */ lamp) => {
  const sums = [0, 1, 2, 3].map(() => ({ light: 0, along: 0, out: 0 }));
  for (let t = 0; t < position.length; t += 9) {
    const light = lamp[t / 3];
    if (!light || light > 0.5 || Math.abs(normal[t + 1]) > 0.4) continue;
    const [nx, nz] = [normal[t], normal[t + 2]];
    const side = Math.abs(nz) > Math.abs(nx) ? (nz > 0 ? 0 : 2) : nx > 0 ? 1 : 3;
    const u = [position[t + 3] - position[t], position[t + 4] - position[t + 1], position[t + 5] - position[t + 2]];
    const w = [position[t + 6] - position[t], position[t + 7] - position[t + 1], position[t + 8] - position[t + 2]];
    const space = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
    // windows high above the street give it less
    const part = space * light * Math.max(0.15, 1 - position[t + 1]);
    const sum = sums[side];
    sum.light += part;
    sum.along += part * (side % 2 ? position[t + 2] : position[t]);
    sum.out += part * Math.abs(side % 2 ? position[t] : position[t + 2]);
  }
  return sums.flatMap(({ light, along, out }, side) => {
    if (light < 0.0012) return [];
    const [a, o] = [along / light, out / light + 0.17];
    const power = Math.min(0.62, 0.2 + light * 26);
    const [x, z] = [
      [a, o],
      [o, a],
      [a, -o],
      [-o, a],
    ][side];
    const size = 0.62 + Math.min(0.7, light * 18);
    return [{ x, y: 0.055, z, size, color: /** @type {P3} */ ([1 * power, 0.66 * power, 0.24 * power]), flat: true }];
  });
};
/** Parts smaller than this (cells) are seen only from near. */
const SMALL = 0.1;
/** The corners of all triangles, those of the smallest parts last. @returns {[Uint16Array, number]} the index and where the small ones begin */
const bySize = (/** @type {number[]} */ position, /** @type {number[]} */ part, /** @type {Uint16Array} */ corner) => {
  const parts = part[part.length - 1] + 1;
  const box = new Float32Array(parts * 6);
  for (let i = 0; i < parts; i++) box.set([9, 9, 9, -9, -9, -9], i * 6);
  for (let i = 0; i < corner.length; i++)
    for (let k = 0; k < 3; k++) {
      const [at, v] = [part[i] * 6 + k, position[i * 3 + k]];
      if (v < box[at]) box[at] = v;
      if (v > box[at + 3]) box[at + 3] = v;
    }
  const tiny = Array.from({ length: parts }, (_, i) => {
    const o = i * 6;
    return Math.hypot(box[o + 3] - box[o], box[o + 4] - box[o + 1], box[o + 5] - box[o + 2]) < SMALL;
  });
  const index = new Uint16Array(corner.length);
  let at = 0;
  for (let i = 0; i < corner.length; i++) if (!tiny[part[i]]) index[at++] = corner[i];
  const fine = at;
  for (let i = 0; i < corner.length; i++) if (tiny[part[i]]) index[at++] = corner[i];
  return [index, fine];
};

/** Colours of glass: lit in the evening. */
const WINDOWS = new Set(['#a9e3f5', '#8fd3ec', '#ffe59a', '#d8f3fb']);
/** Water: the snow melts on it. */
const WET = new Set(
  ['#4fbfe6', '#45bdea', '#5cc4e6', '#86dcf2', '#c9f1fb', '#a5e6fa', '#e8fbff', '#7fdcf5', '#7fd3f5', '#c9f4ff', '#bfe6fb'].map((hex) =>
    rgb(hex),
  ),
);

/** A lump of clay: call the tools, then `done()`. */
export const clay = () => {
  /** @type {number[]} */ const position = [];
  /** @type {number[]} */ const normal = [];
  /** @type {number[]} */ const color = [];
  /** @type {number[]} */ const sway = [];
  /** @type {number[]} */ const dye = [];
  /** @type {number[]} */ const part = [];
  /** @type {number[]} */ const lamp = [];
  /** @type {number[]} */ const snow = [];
  /** @type {Glow[]} */ const glows = [];
  let [lit, own, bare] = [0, 0, false]; // the light asked for; that of the colour in use; no snow here
  let m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  let piece = 0;
  /** @type {((y: number, x: number) => number) | null} */
  let bend = null;
  let dyeing = 0;

  /** @returns {P3} */
  const put = (/** @type {number[]} */ [x, y, z]) => [
    m[0] * x + m[1] * y + m[2] * z + m[3],
    m[4] * x + m[5] * y + m[6] * z + m[7],
    m[8] * x + m[9] * y + m[10] * z + m[11],
  ];
  /** @returns {P3} */
  const aim = (/** @type {number[]} */ [x, y, z]) => {
    const n = [m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  };

  /** The colour of a side; windows and lamps are known by it. @returns {P3} */
  const take = (/** @type {string | P3} */ hex) => {
    own = hex === GLOW ? 1 : typeof hex === 'string' && WINDOWS.has(hex) ? 0.45 : 0;
    return typeof hex === 'string' ? rgb(hex) : hex;
  };
  const put3 = (/** @type {number[]} */ to, /** @type {P3} */ v) => to.push(v[0], v[1], v[2]);

  /** A triangle in the outer space; its winding follows the normals. */
  const tri = (/** @type {P3[]} */ p, /** @type {P3[]} */ n, /** @type {P3} */ c) => {
    const [a, b, d] = p;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const cross = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (Math.hypot(cross[0], cross[1], cross[2]) < 1e-9) return;
    const sum = [n[0][0] + n[1][0] + n[2][0], n[0][1] + n[1][1] + n[2][1], n[0][2] + n[1][2] + n[2][2]];
    const back = cross[0] * sum[0] + cross[1] * sum[1] + cross[2] * sum[2] < 0;
    const light = lit || own;
    // snow lies on what looks up, and on the upper half of thin edges: so it seems to be thick
    const top = Math.max(a[1], b[1], d[1]);
    const thin = top - Math.min(a[1], b[1], d[1]) < 0.075;
    const none = bare || light > 0 || !c || WET.has(c);
    for (let k = 0; k < 3; k++) {
      const i = back && k ? 3 - k : k;
      const y = n[i][1];
      put3(position, p[i]);
      put3(normal, n[i]);
      put3(color, c);
      sway.push(bend ? bend(p[i][1], p[i][0]) : 0);
      dye.push(dyeing);
      part.push(piece);
      lamp.push(light);
      snow.push(none ? 0 : y > 0.5 ? smooth((y - 0.35) / 0.4) : thin && y > -0.2 && p[i][1] > top - 0.004 ? 0.85 : 0);
    }
  };

  const tool = {
    /** Everything made inside `make` is moved, turned and scaled. */
    at(/** @type {Move} */ { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 }, /** @type {() => void} */ make) {
      const before = m;
      const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
      // turn around z, then x, then y
      const r = [
        cy * cz + sy * sx * sz,
        sy * sx * cz - cy * sz,
        sy * cx,
        cx * sz,
        cx * cz,
        -sx,
        cy * sx * sz - sy * cz,
        sy * sz + cy * sx * cz,
        cy * cx,
      ].map((v) => v * s);
      const t = [r[0], r[1], r[2], x, r[3], r[4], r[5], y, r[6], r[7], r[8], z];
      m = [0, 1, 2].flatMap((i) =>
        [0, 1, 2, 3].map((j) => {
          const row = i * 4;
          return before[row] * t[j] + before[row + 1] * t[4 + j] + before[row + 2] * t[8 + j] + (j === 3 ? before[row + 3] : 0);
        }),
      );
      make();
      m = before;
    },
    /** What is made inside moves in the wind; `amount` by height and x. */
    windy(/** @type {(y: number, x: number) => number} */ amount, /** @type {() => void} */ make) {
      bend = amount;
      make();
      bend = null;
    },
    /** What is made inside takes the colour of the one thing: give it a light colour, best white. */
    dyed(/** @type {() => void} */ make, part = 1) {
      dyeing = part;
      make();
      dyeing = 0;
    },
    /** What is made inside shines in the evening in its own colour, `power` 0 … 1. */
    shining(/** @type {number} */ power, /** @type {() => void} */ make) {
      const before = lit;
      lit = 0.51 + power * 0.47;
      make();
      lit = before;
    },
    /** A window: warm light in the evening, `power` 0 … 1; not all of them are lit. */
    window(/** @type {() => void} */ make, power = 0) {
      const before = lit;
      const [x, y, z] = put([0, 0, 0]);
      const luck = chance(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90));
      lit = power * 0.5 || (luck < 0.24 ? 0.03 : 0.36 + luck * 0.14);
      make();
      lit = before;
    },
    /** No snow on what is made inside. */
    bare(/** @type {() => void} */ make) {
      const before = bare;
      bare = true;
      make();
      bare = before;
    },
    /** A soft light around a point in the evening. */
    glow(
      /** @type {number} */ x,
      /** @type {number} */ y,
      /** @type {number} */ z,
      /** @type {number} */ size,
      { hex = '#ffb84d', power = 0.5, flat = false, beam = false } = {},
    ) {
      const at = put([x, y, z]);
      const [r, g, b] = rgb(hex);
      glows.push({ x: at[0], y: at[1], z: at[2], size, color: [r * power, g * power, b * power], flat, beam });
    },
    /** What follows is a new part: the drawn island puts a line around every part. */
    piece() {
      piece++;
    },
    /** A flat convex face; `inside` = a point behind it. */
    face(/** @type {number[][]} */ points, /** @type {string | P3} */ hex, /** @type {number[]} */ inside = [0, 0, 0]) {
      const p = points.map(put);
      const [a, b, c] = p;
      let n = [
        (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
        (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
        (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
      ];
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      const q = put(inside);
      const side = n[0] * (a[0] - q[0]) + n[1] * (a[1] - q[1]) + n[2] * (a[2] - q[2]) < 0 ? -1 : 1;
      n = n.map((v) => (v / l) * side);
      const c3 = take(hex);
      const same = /** @type {P3} */ (n);
      for (let i = 1; i < p.length - 1; i++) tri([p[0], p[i], p[i + 1]], [same, same, same], c3);
    },
    /** An outline [x, z] raised from y0 to y1; `top` = its size at the top. */
    prism(
      /** @type {number[][]} */ outline,
      /** @type {number} */ y0,
      /** @type {number} */ y1,
      /** @type {string} */ hex,
      { top = 1, cap = hex, under = false } = {},
    ) {
      piece++;
      const middle = [0, (y0 + y1) / 2, 0];
      const up = outline.map(([x, z]) => [x * top, y1, z * top]);
      const low = outline.map(([x, z]) => [x, y0, z]);
      for (let i = 0; i < outline.length; i++) {
        const j = (i + 1) % outline.length;
        tool.face([low[i], low[j], up[j], up[i]], hex, middle);
      }
      if (top > 0.01) tool.face(up, cap, middle);
      if (under) tool.face(low, hex, middle);
    },
    /** A box standing on y = 0; `cut` = its upright edges are cut off. */
    slab(
      /** @type {number} */ w,
      /** @type {number} */ h,
      /** @type {number} */ d,
      /** @type {string} */ hex,
      { cut = 0, top = 1, cap = hex, under = false } = {},
    ) {
      const [x, z] = [w / 2, d / 2];
      const outline = cut
        ? [
            [-x + cut, z],
            [x - cut, z],
            [x, z - cut],
            [x, -z + cut],
            [x - cut, -z],
            [-x + cut, -z],
            [-x, -z + cut],
            [-x, z - cut],
          ]
        : [
            [-x, z],
            [x, z],
            [x, -z],
            [-x, -z],
          ];
      tool.prism(outline, 0, h, hex, { top, cap, under });
    },
    /** A roof shape with the ridge along x. */
    gable(/** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ d, /** @type {string} */ hex) {
      piece++;
      const [x, z] = [w / 2, d / 2];
      const inside = [0, h / 3, 0];
      for (const s of [-1, 1]) {
        tool.face(
          [
            [-x, 0, s * z],
            [x, 0, s * z],
            [x, h, 0],
            [-x, h, 0],
          ],
          hex,
          inside,
        );
        tool.face(
          [
            [s * x, 0, -z],
            [s * x, 0, z],
            [s * x, h, 0],
          ],
          hex,
          inside,
        );
      }
    },
    /** A profile [radius, y] from the bottom up, turned around y in `n` steps. `hex` may be one colour per ring. */
    lathe(
      /** @type {number[][]} */ profile,
      /** @type {number} */ n,
      /** @type {string | string[]} */ hex,
      { soft = false, under = false, cap = '' } = {},
    ) {
      piece++;
      const slope = profile.slice(1).map(([r, y], i) => {
        const [dr, dy] = [r - profile[i][0], y - profile[i][1]];
        const l = Math.hypot(dr, dy) || 1;
        return [dy / l, -dr / l];
      });
      const normalAt = (/** @type {number} */ ring, /** @type {number} */ k) => {
        if (!soft) return slope[ring];
        const [a, b] = [slope[Math.max(0, k - 1)], slope[Math.min(slope.length - 1, k)]];
        return [a[0] + b[0], a[1] + b[1]];
      };
      const angle = (/** @type {number} */ i) => ((i % n) / n) * TAU;
      const round = (/** @type {number} */ r, /** @type {number} */ y, /** @type {number} */ i) => [
        r * Math.sin(angle(i)),
        y,
        r * Math.cos(angle(i)),
      ];
      for (let ring = 0; ring < slope.length; ring++) {
        const c = take(typeof hex === 'string' ? hex : hex[ring % hex.length]);
        const [[r0, y0], [r1, y1]] = [profile[ring], profile[ring + 1]];
        const [n0, n1] = [normalAt(ring, ring), normalAt(ring, ring + 1)];
        for (let i = 0; i < n; i++) {
          const p = [round(r0, y0, i), round(r0, y0, i + 1), round(r1, y1, i + 1), round(r1, y1, i)].map(put);
          const q = [round(n0[0], n0[1], i), round(n0[0], n0[1], i + 1), round(n1[0], n1[1], i + 1), round(n1[0], n1[1], i)].map(aim);
          tri([p[0], p[1], p[2]], [q[0], q[1], q[2]], c);
          tri([p[0], p[2], p[3]], [q[0], q[2], q[3]], c);
        }
      }
      const colour = (/** @type {number} */ i) => cap || (typeof hex === 'string' ? hex : hex[(i + hex.length) % hex.length]);
      const [r, y] = profile[profile.length - 1];
      const ring = (/** @type {number} */ radius, /** @type {number} */ height) =>
        Array.from({ length: n }, (_, i) => round(radius, height, i));
      if (r > 0.001) tool.face(ring(r, y), colour(slope.length - 1), [0, y - 1, 0]);
      if (under && profile[0][0] > 0.001) tool.face(ring(profile[0][0], profile[0][1]), colour(0), [0, profile[0][1] + 1, 0]);
    },
    /** A lump with flat sides around the origin. `paint` colours a side by its direction. */
    blob(
      /** @type {number} */ r,
      /** @type {number} */ detail,
      /** @type {string | ((x: number, y: number, z: number) => string)} */ hex,
      { seed = 0, rough = 0, squash = 1 } = {},
    ) {
      piece++;
      for (const f of ico(detail)) {
        const p = f.map(([x, y, z]) => {
          const k = r * (1 - rough * chance(Math.round(x * 50), Math.round(y * 50) + seed, Math.round(z * 50)));
          return [x * k, y * k * squash, z * k];
        });
        const [x, y, z] = [0, 1, 2].map((i) => (f[0][i] + f[1][i] + f[2][i]) / 3);
        tool.face(p, typeof hex === 'string' ? hex : hex(x, y, z));
      }
    },
    /** A thick line through points [x, y] of the plane z = 0, its front at `depth`; without depth only the front is made. */
    line(/** @type {number[][]} */ points, /** @type {number} */ width, /** @type {string} */ hex, depth = 0) {
      piece++;
      for (let i = 0; i < points.length - 1; i++) {
        const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
        const l = Math.hypot(x1 - x0, y1 - y0) || 1;
        const [ux, uy] = [((x1 - x0) / l) * (width / 2), ((y1 - y0) / l) * (width / 2)];
        // half a width longer at the ends; the corners of a flat line get a round spot instead
        const [k0, k1] = [depth || !i ? 1 : 0, depth || i === points.length - 2 ? 1 : 0];
        const c = [
          [x0 - ux * k0 + uy, y0 - uy * k0 - ux],
          [x1 + ux * k1 + uy, y1 + uy * k1 - ux],
          [x1 + ux * k1 - uy, y1 + uy * k1 + ux],
          [x0 - ux * k0 - uy, y0 - uy * k0 + ux],
        ];
        if (!k1)
          tool.face(
            Array.from({ length: 8 }, (_, k) => [
              x1 + (Math.cos((k * TAU) / 8) * width) / 2,
              y1 + (Math.sin((k * TAU) / 8) * width) / 2,
              0,
            ]),
            hex,
            [x1, y1, -1],
          );
        const middle = [(x0 + x1) / 2, (y0 + y1) / 2, depth ? 0 : -1];
        tool.face(
          c.map(([x, y]) => [x, y, depth / 2]),
          hex,
          middle,
        );
        if (!depth) continue;
        tool.face(
          c.map(([x, y]) => [x, y, -depth / 2]),
          hex,
          middle,
        );
        for (let k = 0; k < 4; k++) {
          const [a, b] = [c[k], c[(k + 1) % 4]];
          tool.face(
            [
              [a[0], a[1], -depth / 2],
              [b[0], b[1], -depth / 2],
              [b[0], b[1], depth / 2],
              [a[0], a[1], depth / 2],
            ],
            hex,
            middle,
          );
        }
      }
    },
    /** One digit, letter or sign `size` high, its middle at the origin, looking along +z. */
    sign(/** @type {string} */ char, /** @type {number} */ size, /** @type {string} */ hex, bold = 0.2) {
      for (const stroke of SIGNS[char])
        tool.line(
          stroke.map(([x, y]) => [(x - 0.5) * size * 0.72, (y - 0.5) * size]),
          size * bold,
          hex,
        );
    },
    /** @returns {Shape | null} equal corners are joined; `shade` = darker near the ground */
    done(shade = 0) {
      const count = position.length / 3;
      if (!count) return null;
      shelter(position, snow);
      const streets = pools(position, normal, lamp);
      // every corner as whole numbers; equal ones meet in a table
      const N = 13;
      const cells = new Int32Array(count * N);
      for (let i = 0, o = 0; i < count; i++, o += N) {
        cells[o] = part[i];
        cells[o + 1] = dye[i];
        for (let k = 0; k < 3; k++) {
          cells[o + 2 + k] = Math.round(position[i * 3 + k] * 2048);
          cells[o + 5 + k] = Math.round(normal[i * 3 + k] * 512);
          cells[o + 8 + k] = Math.round(color[i * 3 + k] * 512);
        }
        cells[o + 11] = Math.round(lamp[i] * 256);
        cells[o + 12] = Math.round(snow[i] * 16);
      }
      let size = 64;
      while (size < count * 2) size *= 2;
      const table = new Int32Array(size).fill(-1);
      const corner = new Uint16Array(count);
      const keep = new Int32Array(count);
      let kept = 0;
      for (let i = 0; i < count; i++) {
        const o = i * N;
        let h = 17;
        for (let k = 0; k < N; k++) h = Math.imul(h ^ cells[o + k], 0x9e3779b1) ^ (h >>> 15);
        let slot = (h ^ (h >>> 13)) & (size - 1);
        for (;;) {
          const at = table[slot];
          if (at < 0) {
            table[slot] = kept;
            corner[i] = kept;
            keep[kept++] = i;
            break;
          }
          const q = keep[at] * N;
          let same = true;
          for (let k = 0; k < N && same; k++) same = cells[q + k] === cells[o + k];
          if (same) {
            corner[i] = at;
            break;
          }
          slot = (slot + 1) & (size - 1);
        }
      }
      const pick = (/** @type {number[]} */ from, /** @type {number} */ wide) => {
        const out = new Float32Array(kept * wide);
        for (let i = 0; i < kept; i++) for (let k = 0; k < wide; k++) out[i * wide + k] = from[keep[i] * wide + k];
        return out;
      };
      const [index, fine] = bySize(position, part, corner);
      const shape = {
        position: pick(position, 3),
        normal: pick(normal, 3),
        color: pick(color, 3),
        sway: pick(sway, 1),
        dye: pick(dye, 1),
        snow: pick(snow, 1),
        lamp: pick(lamp, 1),
        part: Uint16Array.from(pick(part, 1)),
        index,
        fine,
        glows: [...streets, ...glows],
        height: 0,
      };
      for (let i = 1; i < kept * 3; i += 3) shape.height = Math.max(shape.height, shape.position[i]);
      if (shade)
        for (let i = 0; i < kept; i++) {
          // floors and gardens keep their light, walls get darker towards the ground
          const less = shape.normal[i * 3 + 1] > 0.9 ? shade * 0.3 : shade;
          const k = mix(1 - less, 1, smooth(shape.position[i * 3 + 1] / 0.5));
          shape.color[i * 3] *= k;
          shape.color[i * 3 + 1] *= mix(k, 1, 0.12);
          shape.color[i * 3 + 2] *= mix(k, 1, 0.25);
        }
      return shape;
    },
  };
  return tool;
};
/** @typedef {ReturnType<typeof clay>} Clay */

/** Strokes in a box 1 × 1. @type {Record<string, number[][][]>} */
const SIGNS = {
  1: [
    [
      [0.2, 0.74],
      [0.55, 1],
      [0.55, 0],
    ],
  ],
  2: [
    [
      [0.08, 0.82],
      [0.3, 1],
      [0.72, 1],
      [0.92, 0.8],
      [0.85, 0.55],
      [0.08, 0],
      [0.95, 0],
    ],
  ],
  3: [
    [
      [0.1, 1],
      [0.9, 1],
      [0.45, 0.6],
      [0.75, 0.58],
      [0.92, 0.38],
      [0.88, 0.14],
      [0.62, 0],
      [0.28, 0],
      [0.06, 0.12],
    ],
  ],
  A: [
    [
      [0.04, 0],
      [0.5, 1],
      [0.96, 0],
    ],
    [
      [0.24, 0.34],
      [0.76, 0.34],
    ],
  ],
  B: [
    [
      [0.12, 0],
      [0.12, 1],
      [0.66, 1],
      [0.84, 0.86],
      [0.84, 0.66],
      [0.66, 0.53],
      [0.12, 0.53],
    ],
    [
      [0.66, 0.53],
      [0.9, 0.36],
      [0.9, 0.16],
      [0.7, 0],
      [0.12, 0],
    ],
  ],
  C: [
    [
      [0.92, 0.8],
      [0.72, 0.98],
      [0.36, 0.98],
      [0.1, 0.74],
      [0.1, 0.26],
      [0.36, 0.02],
      [0.72, 0.02],
      [0.92, 0.2],
    ],
  ],
  H: [
    [
      [0.1, 0],
      [0.1, 1],
    ],
    [
      [0.9, 0],
      [0.9, 1],
    ],
    [
      [0.1, 0.5],
      [0.9, 0.5],
    ],
  ],
  '€': [
    [
      [0.92, 0.84],
      [0.7, 0.98],
      [0.46, 0.96],
      [0.28, 0.76],
      [0.24, 0.5],
      [0.28, 0.24],
      [0.46, 0.04],
      [0.7, 0.02],
      [0.92, 0.16],
    ],
    [
      [0.06, 0.6],
      [0.68, 0.6],
    ],
    [
      [0.06, 0.4],
      [0.64, 0.4],
    ],
  ],
  '+': [
    [
      [0.5, 0.12],
      [0.5, 0.88],
    ],
    [
      [-0.03, 0.5],
      [1.03, 0.5],
    ],
  ],
  '×': [
    [
      [0.1, 0.2],
      [0.9, 0.8],
    ],
    [
      [0.1, 0.8],
      [0.9, 0.2],
    ],
  ],
  Ñ: [
    [
      [0.08, 0],
      [0.08, 0.66],
      [0.92, 0],
      [0.92, 0.66],
    ],
    [
      [0.16, 0.96],
      [0.4, 1.06],
      [0.62, 0.96],
      [0.86, 1.06],
    ],
  ],
};

/** Points of a part of an ellipse, angles from +x. */
export const arc = (
  /** @type {number} */ rx,
  /** @type {number} */ ry,
  /** @type {number} */ from,
  /** @type {number} */ to,
  /** @type {number} */ n,
) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = mix(from, to, i / n);
    return [Math.cos(a) * rx, Math.sin(a) * ry];
  });

// ---------- Parts of buildings ----------

export const CREAM = '#fff1d8';
export const STONE = '#e6d6bd';
export const WOOD = '#a9693f';
export const DARK = '#5b4a63';
export const GOLD = '#ffc23d';
export const GLOW = /** @type {P3} */ ([1, 0.93, 0.6]);
export const PANE = '#a9e3f5';

/** A window with a cross, its middle at the origin, looking along +z. */
export const pane = (/** @type {Clay} */ c, /** @type {number} */ w, /** @type {number} */ h, frame = '#ffffff', glass = PANE) => {
  c.line(
    [
      [0, -h / 2 + w / 2],
      [0, h / 2 - w / 2],
    ],
    w,
    frame,
  );
  c.at({ z: 0.006 }, () => {
    const [x, y] = [w * 0.21, h * 0.22];
    for (const sx of [-1, 1])
      for (const sy of [-1, 1])
        c.window(() =>
          c.at({ x: sx * x, y: sy * y }, () =>
            c.face(
              [
                [-w * 0.16, -h * 0.17, 0],
                [w * 0.16, -h * 0.17, 0],
                [w * 0.16, h * 0.17, 0],
                [-w * 0.16, h * 0.17, 0],
              ],
              glass,
              [0, 0, -1],
            ),
          ),
        );
  });
};
/** A door with a round top, standing on y = 0, looking along +z. */
export const door = (
  /** @type {Clay} */ c,
  /** @type {number} */ w,
  /** @type {number} */ h,
  /** @type {string} */ hex,
  frame = '#ffffff',
) => {
  const leaf = (/** @type {number} */ k, /** @type {number} */ z, /** @type {string} */ colour) =>
    c.at({ z }, () => {
      c.piece();
      const r = (w / 2) * k;
      const top = arc(r, r, 0, Math.PI, 6).map(([x, y]) => [x, y + h - w / 2, 0]);
      c.face([[-r, 0, 0], [r, 0, 0], ...top], colour, [0, h / 2, -1]);
    });
  leaf(1.36, 0, frame);
  leaf(1, 0.012, hex);
  c.at({ x: w * 0.28, y: h * 0.42, z: 0.02 }, () => c.blob(0.014, 0, GOLD));
};

/** Two thick leaves with the ridge along x, standing on the top of a wall w × d; `h` = height of the ridge, `over` = how far it sticks out. */
export const roof = (
  /** @type {Clay} */ c,
  /** @type {number} */ w,
  /** @type {number} */ h,
  /** @type {number} */ d,
  /** @type {string} */ hex,
  { over = 0.06, thick = 0.045, tiles = '' } = {},
) => {
  const lean = Math.atan2(h, d / 2);
  const long = Math.hypot(h, d / 2) + over;
  for (const side of [0, Math.PI])
    c.at({ ry: side }, () =>
      c.at({ y: h + thick * 0.4, rx: lean }, () =>
        c.at({ z: long / 2 }, () => {
          c.slab(w + over * 2, thick, long, hex, { under: true });
          // a second, lower row of tiles
          // in winter this row stays free: everybody knows their roof by its colour
          if (tiles)
            c.bare(() =>
              c.at({ y: 0.01, z: long * 0.26 + 0.008 }, () => c.slab(w + over * 2 + 0.02, thick, long * 0.48, tiles, { under: true })),
            );
        }),
      ),
    );
};
/** Four slopes that meet in one point or, with `ridge`, in a line along x. */
export const hipped = (
  /** @type {Clay} */ c,
  /** @type {number} */ w,
  /** @type {number} */ h,
  /** @type {number} */ d,
  /** @type {string} */ hex,
  { ridge = 0, edge = 0.03, edgeHex = hex } = {},
) => {
  c.slab(w, edge, d, edgeHex, { under: true });
  c.piece();
  const [x, z, r] = [w / 2, d / 2, ridge / 2];
  const top = edge + h;
  const inside = [0, edge, 0];
  // two rows on every slope: in winter the lower one stays free
  const u = 0.36;
  const [mx, mz, my] = [mix(x, r, u), mix(z, 0, u), mix(edge, top, u)];
  for (const s of [-1, 1]) {
    c.bare(() => {
      c.face(
        [
          [-x, edge, s * z],
          [x, edge, s * z],
          [mx, my, s * mz],
          [-mx, my, s * mz],
        ],
        hex,
        inside,
      );
      c.face(
        [
          [s * x, edge, -z],
          [s * x, edge, z],
          [s * mx, my, mz],
          [s * mx, my, -mz],
        ],
        hex,
        inside,
      );
    });
    c.face([[-mx, my, s * mz], [mx, my, s * mz], [r, top, 0], ...(r ? [[-r, top, 0]] : [])], hex, inside);
    c.face(
      [
        [s * mx, my, -mz],
        [s * mx, my, mz],
        [s * r, top, 0],
      ],
      hex,
      inside,
    );
  }
};
/** A row of white pickets along x, its middle at the origin. */
export const fence = (/** @type {Clay} */ c, /** @type {number} */ length, hex = '#ffffff') => {
  const n = Math.max(2, Math.round(length / 0.075));
  c.at({ y: 0.055 }, () => c.slab(length, 0.018, 0.014, hex));
  for (let i = 0; i < n; i++)
    c.at({ x: -length / 2 + ((i + 0.5) * length) / n }, () => {
      c.slab(0.032, 0.085, 0.02, hex);
      c.at({ y: 0.085 }, () => c.slab(0.032, 0.022, 0.02, hex, { top: 0.1 }));
    });
};
/** A green lump with small dots: flowers or fruit. */
export const bush = (/** @type {Clay} */ c, /** @type {number} */ r, /** @type {string} */ dots = '', seed = 0, hex = '#5fae4c') => {
  c.at({ y: r * 0.75 }, () => {
    c.blob(r, 1, hex, { seed, rough: 0.2 });
    if (dots)
      for (let k = 0; k < 4; k++) {
        const a = k * 1.6 + seed + 0.4;
        c.at({ x: Math.sin(a) * r * 0.7, y: r * 0.55, z: Math.cos(a) * r * 0.7 }, () => c.blob(r * 0.24, 0, dots));
      }
  });
};
/** A lying round stripe or ring, its middle at the origin, looking along +z: wheels, clocks, plates. */
export const disc = (/** @type {Clay} */ c, /** @type {number} */ r, /** @type {string} */ hex, n = 14) => {
  c.piece();
  c.face(
    Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r, 0]),
    hex,
    [0, 0, -1],
  );
};

/** A thin bar between two points, `w` thick. */
export const bar = (
  /** @type {Clay} */ c,
  /** @type {number[]} */ a,
  /** @type {number[]} */ b,
  /** @type {number} */ w,
  /** @type {string} */ hex,
) => {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const flat = Math.hypot(dx, dz);
  c.at({ x: a[0], y: a[1], z: a[2], ry: Math.atan2(dx, dz), rx: Math.atan2(flat, dy) }, () =>
    c.slab(w, Math.hypot(flat, dy), w, hex, { under: true }),
  );
};
/** A row of flat things on a wall: `make` for every x. */
export const row = (/** @type {number[]} */ xs, /** @type {(x: number, i: number) => void} */ make) => xs.forEach(make);
/** A flat board on a wall, its middle at the origin, looking along +z. */
export const board = (/** @type {Clay} */ c, /** @type {number} */ w, /** @type {number} */ h, /** @type {string | P3} */ hex, z = 0) => {
  c.piece();
  const [x, y] = [w / 2, h / 2];
  c.face(
    [
      [-x, -y, z],
      [x, -y, z],
      [x, y, z],
      [-x, y, z],
    ],
    hex,
    [0, 0, z - 1],
  );
};
/** A star with five points, flat, looking along +z. */
export const star = (/** @type {Clay} */ c, /** @type {number} */ r, /** @type {string} */ hex) => {
  c.piece();
  const p = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * TAU;
    return [Math.sin(a) * (i % 2 ? r * 0.45 : r), Math.cos(a) * (i % 2 ? r * 0.45 : r), 0];
  });
  p.forEach((a, i) => {
    c.face([[0, 0, 0], a, p[(i + 1) % 10]], hex, [0, 0, -1]);
  });
};
/** A football: white with dark five-corners. */
export const football = (/** @type {Clay} */ c, /** @type {number} */ r, light = '#ffffff', dark = '#3a3648', detail = 2) => {
  const t = 0.8506508;
  const u = 0.5257311;
  const spots = [-1, 1].flatMap((a) =>
    [-1, 1].flatMap((b) => [
      [0, a * u, b * t],
      [a * u, b * t, 0],
      [b * t, 0, a * u],
    ]),
  );
  c.blob(r, detail, (x, y, z) => {
    const l = Math.hypot(x, y, z);
    return spots.some(([a, b, d]) => (a * x + b * y + d * z) / l > 0.915) ? dark : light;
  });
};
/** A tiny person made of three lumps, for a crowd, a team, a stage. Feet at y = 0, `h` high. */
export const pin = (
  /** @type {Clay} */ c,
  /** @type {number} */ h,
  /** @type {string} */ shirt,
  legs = '#3f5a86',
  skin = '#f7cfa8',
  hair = '#5b3a24',
) => {
  c.at({ s: h }, () => {
    c.slab(0.26, 0.36, 0.17, legs, { top: 0.9 });
    c.at({ y: 0.34 }, () => c.slab(0.36, 0.36, 0.22, shirt, { top: 0.72 }));
    c.at({ y: 0.83 }, () => c.blob(0.17, 0, skin));
    c.at({ y: 0.88, z: -0.02 }, () => c.slab(0.27, 0.13, 0.25, hair, { top: 0.6 }));
  });
};
/** A wheel looking along +z. */
export const wheel = (/** @type {Clay} */ c, /** @type {number} */ r, /** @type {number} */ w, hex = '#3a3648', hub = '#d7dce2') => {
  c.at({ rx: Math.PI / 2 }, () =>
    c.lathe(
      [
        [r, 0],
        [r, w],
      ],
      9,
      hex,
      { under: true, cap: hex },
    ),
  );
  c.at({ z: w + 0.002 }, () => disc(c, r * 0.5, hub, 7));
};
