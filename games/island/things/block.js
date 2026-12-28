// How shapes are packed for the graphics card, and one mesh for many different things: every thing has its own stretch of corners in the same
// long arrays, already moved to its place. So a town with forty kinds of buildings is one draw call. A thing that comes, goes or bounces
// changes only its own stretch. The smallest parts have an index of their own: far away they are not drawn at all. Pure.
// @ts-check

/** @typedef {import('./clay.js').Shape} Shape */
/** @typedef {{ x: number, y: number, z: number, turn: number, wide?: number, tall?: number }} Spot turn = angle around y */
/** @typedef {{ from: number, count: number, at: number[], length: number[], shape: Shape | null }} Stretch corners from …; at, length: in
 * the index of the large parts and in that of the small ones */
/** 24 bytes for a corner: position; normal; colour (its root, the shader squares it); sway, dye, snow, lamp.
 * @typedef {{ position: Float32Array, normal: Int8Array, color: Uint8Array, soft: Int8Array }} Packed */

const toLinear = (/** @type {number} */ v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Light of a colour as the card gets it: a root, so that dark colours keep their steps. */
const ROOT = new Uint8Array(1025);
for (let i = 0; i <= 1024; i++) ROOT[i] = Math.round(Math.sqrt(toLinear(i / 1024)) * 255);
const byte = (/** @type {number} */ v) => Math.max(-127, Math.min(127, Math.round(v * 127)));

/** @type {WeakMap<object, Packed>} */
const packs = new WeakMap();
/**
 * @param {{ position: Float32Array, normal: Float32Array, color: Float32Array, sway?: Float32Array, dye?: Float32Array, snow?: Float32Array,
 *   lamp?: Float32Array }} shape @returns {Packed} made once
 */
export const pack = (shape) => {
  const known = packs.get(shape);
  if (known) return known;
  const n = shape.position.length / 3;
  const out = { position: shape.position, normal: new Int8Array(n * 4), color: new Uint8Array(n * 4), soft: new Int8Array(n * 4) };
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      out.normal[i * 4 + k] = byte(shape.normal[i * 3 + k]);
      out.color[i * 4 + k] = ROOT[Math.max(0, Math.min(1024, Math.round(shape.color[i * 3 + k] * 1024)))];
    }
    out.color[i * 4 + 3] = 255;
    if (!shape.sway) continue;
    out.soft[i * 4] = byte(shape.sway[i] * 4);
    out.soft[i * 4 + 1] = byte(shape.dye[i] / 8);
    out.soft[i * 4 + 2] = byte(shape.snow[i]);
    out.soft[i * 4 + 3] = byte(shape.lamp[i]);
  }
  packs.set(shape, out);
  return out;
};

const FIRST = 24_000; // corners there is room for at first

export const createBlock = () => {
  /** @type {Map<string, Stretch>} */
  const things = new Map();
  /** Stretches of things that are gone. @type {Stretch[]} */
  let free = [];
  let corners = 0; // used so far
  const used = [0, 0]; // of the two indices
  /** @type {Packed & { index: Uint32Array[] }} index: large parts, small parts */
  const arrays = {
    position: new Float32Array(FIRST * 3),
    normal: new Int8Array(FIRST * 4),
    color: new Uint8Array(FIRST * 4),
    soft: new Int8Array(FIRST * 4),
    index: [new Uint32Array(FIRST * 2), new Uint32Array(FIRST)],
  };
  let fresh = true; // the arrays are other ones: the card needs them all
  /** What changed since `taken()`: [from, count] in corners and in each index. */
  const changed = {
    corners: /** @type {[number, number][]} */ ([]),
    indices: /** @type {[number, number][][]} */ ([[], []]),
    looks: false,
  };

  /** @template {Float32Array | Uint32Array | Int8Array | Uint8Array} A @param {A} old @param {number} size @returns {A} */
  const larger = (old, size) => {
    const next = /** @type {any} */ (new /** @type {any} */ (old.constructor)(size));
    next.set(old);
    return next;
  };
  /** Room for so many corners and indices, all at once: a whole city does not grow step by step. */
  const reserve = (/** @type {number} */ needCorners, /** @type {number[]} */ need) => {
    if (arrays.position.length < (corners + needCorners) * 3) {
      const room = Math.ceil((corners + needCorners) * 1.25);
      arrays.position = larger(arrays.position, room * 3);
      arrays.normal = larger(arrays.normal, room * 4);
      arrays.color = larger(arrays.color, room * 4);
      arrays.soft = larger(arrays.soft, room * 4);
      fresh = true;
    }
    need.forEach((more, k) => {
      if (arrays.index[k].length >= used[k] + more) return;
      arrays.index[k] = larger(arrays.index[k], Math.ceil((used[k] + more) * 1.25));
      fresh = true;
    });
  };

  /** Writes the corners of a thing at its place. */
  const lay = (/** @type {Stretch} */ { from, shape }, /** @type {Spot} */ { x, y, z, turn, wide = 1, tall = 1 }, normals = true) => {
    const { position, normal } = pack(shape);
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const [to, face] = [arrays.position, arrays.normal];
    const count = position.length / 3;
    for (let i = 0, a = 0, o = from * 3; i < count; i++, a += 3, o += 3) {
      const [u, w] = [position[a], position[a + 2]];
      to[o] = x + (u * cos + w * sin) * wide;
      to[o + 1] = y + position[a + 1] * tall;
      to[o + 2] = z + (w * cos - u * sin) * wide;
    }
    if (normals)
      for (let i = 0, a = 0, o = from * 4; i < count; i++, a += 4, o += 4) {
        const [u, w] = [normal[a], normal[a + 2]];
        face[o] = Math.round(u * cos + w * sin);
        face[o + 1] = normal[a + 1];
        face[o + 2] = Math.round(w * cos - u * sin);
      }
    changed.corners.push([from, count]);
  };

  return {
    arrays,
    has: (/** @type {string} */ id) => things.has(id),
    /** Indices in use: of the large parts, of the small ones. */
    used,
    reserve(/** @type {Shape[]} */ shapes) {
      let [n, large, small] = [0, 0, 0];
      for (const { position, index, fine } of shapes) {
        n += position.length / 3;
        large += fine;
        small += index.length - fine;
      }
      reserve(n, [large, small]);
    },
    /** @param {string} id @param {Shape} shape @param {readonly number[]} tint colour of its `dyed` parts, light 0 … 1 @param {Spot} spot */
    put(id, shape, tint, spot) {
      this.drop(id);
      const count = shape.position.length / 3;
      const lengths = [shape.fine, shape.index.length - shape.fine];
      const old = free.findIndex((one) => one.count >= count && one.count < count * 1.6 && one.length.every((l, k) => l >= lengths[k]));
      /** @type {Stretch} */
      let stretch;
      if (old >= 0) [stretch] = free.splice(old, 1);
      else {
        reserve(count, lengths);
        stretch = { from: corners, count, at: [...used], length: lengths, shape };
        corners += count;
        lengths.forEach((l, k) => {
          used[k] += l;
        });
      }
      stretch.shape = shape;
      things.set(id, stretch);
      lay(stretch, spot);
      const { from } = stretch;
      const { color, soft } = pack(shape);
      arrays.color.set(color, from * 4);
      arrays.soft.set(soft, from * 4);
      const root = tint.map(Math.sqrt);
      for (let i = 0; i < count; i++) {
        const o = (from + i) * 4;
        if (soft[i * 4 + 1] > 0) for (let k = 0; k < 3; k++) arrays.color[o + k] = Math.min(255, Math.round(color[i * 4 + k] * root[k]));
        arrays.soft[o + 1] = 0;
      }
      // what is left of a longer old stretch are empty triangles
      stretch.at.forEach((at, k) => {
        const [first, to] = [k ? shape.fine : 0, arrays.index[k]];
        for (let i = 0; i < stretch.length[k]; i++) to[at + i] = i < lengths[k] ? from + shape.index[first + i] : from;
        changed.indices[k].push([at, stretch.length[k]]);
      });
      changed.looks = true;
    },
    /** The same thing a little higher or squeezed. */
    move(/** @type {string} */ id, /** @type {Spot} */ spot) {
      const stretch = things.get(id);
      if (stretch) lay(stretch, spot, false);
    },
    drop(/** @type {string} */ id) {
      const stretch = things.get(id);
      if (!stretch) return;
      things.delete(id);
      stretch.at.forEach((at, k) => {
        arrays.index[k].fill(stretch.from, at, at + stretch.length[k]);
        changed.indices[k].push([at, stretch.length[k]]);
      });
      if (things.size) free.push(stretch);
      else {
        free = [];
        corners = used[0] = used[1] = 0;
      }
    },
    /** What the card has to be told; after this it is told. `fresh` = everything. */
    taken() {
      const news = {
        fresh,
        corners: changed.corners.splice(0),
        indices: changed.indices.map((one) => one.splice(0)),
        looks: changed.looks,
      };
      fresh = changed.looks = false;
      return news;
    },
  };
};
