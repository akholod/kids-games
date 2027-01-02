// Shapes made in code. The axis of the torch is X, the nose looks to +X. Every corner is a real rounded edge with exact normals.
// A shape = plain arrays { position, normal, uv, color, aux, index }; `toGeometry` gives it to Three.js.
// aux = [edge, dark] per point: edge 1 = a sharp outer edge (it wears off first), dark 0 … 1 = how little light gets there.
// @ts-check

/** @typedef {{ position: number[], normal: number[], uv: number[], color: number[], aux: number[], index: number[] }} Shape */
const TAU = Math.PI * 2;
/** One picture of a surface (metal, dirt) covers so many cm. */
export const TILE = 2.5;

let detail = 1;
/** 1 = all points, less = fewer around and no guard rings at the edges: for the plain level. @param {number} k */
export const setDetail = (k) => {
  detail = k;
};
const less = (/** @type {number} */ n) => (detail < 1 ? Math.max(12, Math.round((n * detail) / 4) * 4) : n);

/** @returns {Shape} */
export const emptyShape = () => ({ position: [], normal: [], uv: [], color: [], aux: [], index: [] });

/** A line of corners [x, r, round] → points with normals; a corner with `round` becomes an arc. Outside goes towards +X, inside goes back.
 * @param {number[][]} corners @param {boolean} closed @param {boolean} worn */
const outline = (corners, closed, worn) => {
  const n = corners.length;
  /** @type {number[][]} x, r, nx, nr, length so far, edge */
  const out = [];
  let length = 0;
  const push = (/** @type {number} */ x, /** @type {number} */ r, /** @type {number} */ nx, /** @type {number} */ nr, edge = 0) => {
    const last = out[out.length - 1];
    if (last) length += Math.hypot(x - last[0], r - last[1]);
    out.push([x, r, nx, nr, length, edge]);
  };
  const way = (/** @type {number[]} */ a, /** @type {number[]} */ b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l];
  };
  for (let i = 0; i < (closed ? n + 1 : n); i++) {
    const p = corners[i % n];
    const before = closed || i > 0 ? corners[(i - 1 + n) % n] : null;
    const after = closed || i < n - 1 ? corners[(i + 1) % n] : null;
    const a = before && way(before, p);
    const b = after && way(p, after);
    if (!a && b) push(p[0], p[1], -b[1], b[0]);
    else if (a && !b) push(p[0], p[1], -a[1], a[0]);
    else if (a && b) {
      const turn = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1])));
      const outer = a[0] * b[1] - a[1] * b[0] < 0;
      const cut = p[2] ? Math.min(p[2] * Math.tan(turn / 2), a[2] * 0.49, b[2] * 0.49) : 0;
      if (cut < 1e-5 || turn < 1e-3) {
        push(p[0], p[1], -a[1], a[0]);
        push(p[0], p[1], -b[1], b[0]);
      } else {
        const steps = Math.max(2, Math.min(4, Math.ceil(turn / (detail === 1 ? 0.5 : 0.9))));
        const strong = (outer ? 1 : -1) * Math.min(1, turn / 0.7) * (p[2] < 0.2 ? 1 : 0.35);
        const [x0, r0] = [p[0] - a[0] * cut, p[1] - a[1] * cut];
        const [x1, r1] = [p[0] + b[0] * cut, p[1] + b[1] * cut];
        const guard = worn && detail === 1;
        const free = (/** @type {number} */ l) => Math.min(0.055, (l - cut) * 0.4);
        const [f, g] = [free(a[2]), free(b[2])];
        if (guard && f > 0.012) push(x0 - a[0] * f, r0 - a[1] * f, -a[1], a[0]);
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const s = 1 - t;
          const [dx, dr] = [a[0] * s + b[0] * t, a[1] * s + b[1] * t];
          const l = Math.hypot(dx, dr) || 1;
          push(
            s * s * x0 + 2 * s * t * p[0] + t * t * x1,
            s * s * r0 + 2 * s * t * p[1] + t * t * r1,
            -dr / l,
            dx / l,
            worn ? strong * (k === 0 || k === steps ? (guard ? 0.7 : 0) : 1) : 0,
          );
        }
        if (guard && g > 0.012) push(x1 + b[0] * g, r1 + b[1] * g, -b[1], b[0]);
      }
    }
  }
  return out;
};

/** Turned on a lathe. @param {number[][]} corners [x, r, round][]
 * @param {{ seg?: number, closed?: boolean, uv?: [number, number], from?: number, to?: number, worn?: boolean, dark?: (x: number, r: number) => number }} [how]
 * uv = how often the picture repeats [along, around], without it by its real size; dark = where little light gets @returns {Shape} */
export const lathe = (corners, { seg = 64, closed = false, uv, from = 0, to = TAU, worn = false, dark } = {}) => {
  const line = outline(corners, closed, worn);
  seg = less(seg);
  const s = emptyShape();
  const total = line[line.length - 1][4] || 1;
  const around = uv ? uv[1] : Math.max(1, Math.round((Math.max(...line.map((p) => p[1])) * (to - from)) / TILE));
  for (const [x, r, nx, nr, l, edge] of line) {
    const shade = Math.min(1, Math.max(0, (dark ? dark(x, r) : 0) + Math.max(0, -edge) * 0.55));
    for (let j = 0; j <= seg; j++) {
      const a = from + ((to - from) * j) / seg;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      s.position.push(x, r * c, r * d);
      s.normal.push(nx, nr * c, nr * d);
      s.uv.push(uv ? (l / total) * uv[0] : l / TILE, (1 - j / seg) * around);
      s.aux.push(Math.max(0, edge), shade);
    }
  }
  for (let i = 0; i < line.length - 1; i++) {
    if (line[i + 1][4] - line[i][4] < 1e-6) continue;
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      const b = a + seg + 1;
      if (line[i][1] > 1e-6) s.index.push(a, a + 1, b);
      if (line[i + 1][1] > 1e-6) s.index.push(b, a + 1, b + 1);
    }
  }
  return s;
};

/** Any surface: `at(u, v, out)` writes a point; normals are measured. u goes along X, v around.
 * @param {(u: number, v: number, out: number[]) => void} at @param {number} nu @param {number} nv @param {[number, number]} [uv] @returns {Shape} */
export const surface = (at, nu, nv, uv = [1, 1]) => {
  nv = less(nv);
  const s = emptyShape();
  const [p, q, r] = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const e = 1e-3;
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const [u, v] = [i / nu, j / nv];
      at(u, v, p);
      s.position.push(p[0], p[1], p[2]);
      const [du, dv] = [u + e > 1 ? -e : e, e];
      at(u + du, v, q);
      at(u, v + dv, r);
      const [ax, ay, az] = [(q[0] - p[0]) / du, (q[1] - p[1]) / du, (q[2] - p[2]) / du];
      const [bx, by, bz] = [(r[0] - p[0]) / dv, (r[1] - p[1]) / dv, (r[2] - p[2]) / dv];
      const [nx, ny, nz] = [by * az - bz * ay, bz * ax - bx * az, bx * ay - by * ax];
      const l = Math.hypot(nx, ny, nz) || 1;
      s.normal.push(nx / l, ny / l, nz / l);
      s.uv.push(u * uv[0], (1 - v) * uv[1]);
      s.aux.push(0, 0);
    }
  sheet(s, nu, nv);
  return s;
};
const sheet = (/** @type {Shape} */ s, /** @type {number} */ nu, /** @type {number} */ nv) => {
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const b = a + nv + 1;
      s.index.push(a, a + 1, b, b, a + 1, b + 1);
    }
};

/** A real screw thread between x0 and x1, darker in its valleys. @param {number} x0 @param {number} x1 @param {number} r @param {number} depth @param {number} pitch */
export const thread = (x0, x1, r, depth, pitch) => {
  const ridge = (/** @type {number} */ x, /** @type {number} */ v) => {
    const f = (((x / pitch - v) % 1) + 1) % 1;
    return Math.min(1, Math.max(0, 2.7 - Math.abs(f * 2 - 1) * 4.4)); // steep sides, flat top and bottom: a square thread
  };
  const s = surface(
    (u, v, out) => {
      const x = x0 + (x1 - x0) * u;
      const ends = Math.min(1, u * 7, (1 - u) * 7);
      const R = r - depth + depth * ridge(x, v) * ends;
      out[0] = x;
      out[1] = R * Math.cos(v * TAU);
      out[2] = R * Math.sin(v * TAU);
    },
    Math.round((Math.abs(x1 - x0) / pitch) * 9),
    56,
    [Math.abs(x1 - x0) / TILE, Math.max(1, Math.round((r * TAU) / TILE))],
  );
  for (let i = 0; i < s.position.length / 3; i++) {
    const deep = 1 - (Math.hypot(s.position[i * 3 + 1], s.position[i * 3 + 2]) - (r - depth)) / depth;
    s.aux[i * 2 + 1] = deep * 0.62;
  }
  return s;
};

/** Milled flats around a turned shape: the torch does not roll off the table. @param {Shape} s @param {number} far of a flat from the axis @param {number} count */
export const flats = (s, far, count) => {
  const step = TAU / count;
  for (let i = 0; i < s.position.length / 3; i++) {
    const [y, z] = [s.position[i * 3 + 1], s.position[i * 3 + 2]];
    const a = (Math.round(Math.atan2(z, y) / step - 0.5) + 0.5) * step;
    const [c, d] = [Math.cos(a), Math.sin(a)];
    const over = y * c + z * d - far;
    if (over < 0) continue;
    s.position[i * 3 + 1] -= c * over;
    s.position[i * 3 + 2] -= d * over;
    s.normal[i * 3] = 0;
    s.normal[i * 3 + 1] = c;
    s.normal[i * 3 + 2] = d;
    // only the border of a flat is a sharp edge
    s.aux[i * 2] = over < 0.012 ? 0.95 : 0;
    s.aux[i * 2 + 1] = 0;
  }
  return s;
};

/** The size of one diamond of the grip, cm. */
const DIAMOND = 0.21;
/** A band with diamonds cut into it: the outline is really bumpy, the fine form comes from the picture of slopes. @param {number} x0 @param {number} x1 @param {number} r */
export const grip = (x0, x1, r) => {
  const s = emptyShape();
  const [rows, count] = [Math.max(1, Math.round((x1 - x0) / DIAMOND)), Math.round((TAU * r) / DIAMOND)];
  const [nu, nv] = [rows * 2, count * 2];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const a = (j / nv) * TAU;
      const R = i === 0 || i === nu ? r - 0.05 : r - ((i + j) % 2 ? 0.055 : 0);
      s.position.push(x0 + ((x1 - x0) * i) / nu, R * Math.cos(a), R * Math.sin(a));
      s.normal.push(0, Math.cos(a), Math.sin(a));
      s.uv.push(i / 2, (nv - j) / 2);
      s.aux.push(0, 0);
    }
  sheet(s, nu, nv);
  return s;
};

/** A wire that follows a line. @param {(t: number, out: number[]) => void} at @param {number} radius @param {number} steps @param {number} sides */
export const wire = (at, radius, steps, sides = 8) => {
  const s = emptyShape();
  const [p, q] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    at(t, p);
    at(t + 1e-3, q);
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const l = Math.hypot(d[0], d[1], d[2]) || 1;
    // a helper that is not parallel to the wire
    const h = Math.abs(d[0] / l) > 0.9 ? [0, 0, 1] : [1, 0, 0];
    const n = [h[1] * d[2] - h[2] * d[1], h[2] * d[0] - h[0] * d[2], h[0] * d[1] - h[1] * d[0]];
    const m = Math.hypot(n[0], n[1], n[2]) || 1;
    const N = [n[0] / m, n[1] / m, n[2] / m];
    const B = [(d[1] * N[2] - d[2] * N[1]) / l, (d[2] * N[0] - d[0] * N[2]) / l, (d[0] * N[1] - d[1] * N[0]) / l];
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU;
      const [c, e] = [Math.cos(a), Math.sin(a)];
      const v = [N[0] * c + B[0] * e, N[1] * c + B[1] * e, N[2] * c + B[2] * e];
      s.position.push(p[0] + v[0] * radius, p[1] + v[1] * radius, p[2] + v[2] * radius);
      s.normal.push(v[0], v[1], v[2]);
      s.uv.push(t * 6, j / sides);
      s.aux.push(0, 0);
    }
  }
  sheet(s, steps, sides);
  return s;
};

/** A small box with cut edges: chips and other parts of a circuit board. Middle, then sizes. x = away from the board.
 * @param {number} x @param {number} y @param {number} z @param {number} w along x @param {number} h along y @param {number} d along z @param {number} [cut] */
export const brick = (x, y, z, w, h, d, cut = 0.02) => {
  const s = emptyShape();
  const half = [w / 2, h / 2, d / 2];
  const face = (/** @type {number[][]} */ points, /** @type {number[]} */ n) => {
    const at = s.position.length / 3;
    const l = Math.hypot(n[0], n[1], n[2]);
    for (const p of points) {
      s.position.push(x + p[0], y + p[1], z + p[2]);
      s.normal.push(n[0] / l, n[1] / l, n[2] / l);
      s.uv.push((p[1] + p[2]) / TILE, (p[0] + p[2]) / TILE);
      s.aux.push(0, 0);
    }
    const [a, b, c] = points;
    const [u, v] = [b.map((k, i) => k - a[i]), c.map((k, i) => k - a[i])];
    const out = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0;
    for (let i = 1; i < points.length - 1; i++) s.index.push(at, at + (out ? i : i + 1), at + (out ? i + 1 : i));
  };
  const point = (/** @type {number} */ axis, /** @type {number} */ side, /** @type {number} */ b, /** @type {number} */ c) => {
    const p = [0, 0, 0];
    p[axis] = half[axis] * side;
    p[(axis + 1) % 3] = (half[(axis + 1) % 3] - cut) * b;
    p[(axis + 2) % 3] = (half[(axis + 2) % 3] - cut) * c;
    return p;
  };
  for (let axis = 0; axis < 3; axis++)
    for (const side of [-1, 1]) {
      const n = [0, 0, 0];
      n[axis] = side;
      face([point(axis, side, -1, -1), point(axis, side, 1, -1), point(axis, side, 1, 1), point(axis, side, -1, 1)], n);
      // the cut edge to the next axis
      for (const other of [-1, 1]) {
        const m = [0, 0, 0];
        m[axis] = side;
        m[(axis + 1) % 3] = other;
        face(
          [
            point(axis, side, other, -1),
            point(axis, side, other, 1),
            point((axis + 1) % 3, other, 1, side),
            point((axis + 1) % 3, other, -1, side),
          ],
          m,
        );
      }
    }
  return s;
};

/** A box with round vertical edges and a small round upper edge, lying on y = 0. Upper side: uv 0 … 1.
 * @param {number} w @param {number} d @param {number} h @param {number} r @param {number} bevel */
export const slab = (w, d, h, r, bevel) => {
  const s = emptyShape();
  const rim = (/** @type {number} */ inset) => {
    const line = [];
    for (let k = 0; k < 4; k++)
      for (let i = 0; i <= 8; i++) {
        const a = (k + i / 8) * (Math.PI / 2);
        const [cx, cz] = [(w / 2 - r) * (k === 0 || k === 3 ? 1 : -1), (d / 2 - r) * (k < 2 ? 1 : -1)];
        line.push([cx + Math.cos(a) * (r - inset), cz + Math.sin(a) * (r - inset), Math.cos(a), Math.sin(a)]);
      }
    return line;
  };
  const steps = [[0, 0, 0]];
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    steps.push([bevel * (1 - Math.cos(a)), h - bevel + bevel * Math.sin(a), Math.sin(a)]);
  }
  const n = 36;
  for (const [inset, y, up] of steps)
    for (const [x, z, nx, nz] of rim(inset)) {
      const out = Math.sqrt(1 - up * up);
      s.position.push(x, y, z);
      s.normal.push(nx * out, up, nz * out);
      s.uv.push(x / w + 0.5, 0.5 - z / d);
      s.aux.push(0, 0);
    }
  for (let i = 0; i < steps.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const [a, b] = [i * n + j, i * n + ((j + 1) % n)];
      s.index.push(a, a + n, b, b, a + n, b + n);
    }
  const middle = s.position.length / 3;
  s.position.push(0, h, 0);
  s.normal.push(0, 1, 0);
  s.uv.push(0.5, 0.5);
  s.aux.push(0, 0);
  const top = (steps.length - 1) * n;
  for (let j = 0; j < n; j++) s.index.push(middle, top + ((j + 1) % n), top + j);
  return s;
};

/** A flat plate cut from a drawing (y, z), its face looks to +X. uv = the drawing in cm / `size` around the middle.
 * @param {any} THREE @param {any} shape @param {number} x0 @param {number} deep @param {number} bevel @param {number} [size] */
export const cutPlate = (THREE, shape, x0, deep, bevel, size = TILE) => {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: deep - bevel * 2,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: 10,
  });
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
  const s = emptyShape();
  for (let i = 0; i < p.count; i++) {
    // drawing x → y, drawing y → z, depth → x
    s.position.push(x0 + bevel + p.getZ(i), p.getX(i), p.getY(i));
    s.normal.push(n.getZ(i), n.getX(i), n.getY(i));
    s.uv.push(0.5 + p.getY(i) / size, 0.5 + p.getX(i) / size);
    s.aux.push(Math.abs(n.getZ(i)) > 0.2 && Math.abs(n.getZ(i)) < 0.95 ? 0.8 : 0, 0);
    s.index.push(i);
  }
  g.dispose();
  return s;
};

/** Paints a whole shape. @param {Shape} s @param {number[]} rgb */
export const tint = (s, rgb) => {
  s.color = [];
  for (let i = 0; i < s.position.length; i += 3) s.color.push(rgb[0], rgb[1], rgb[2]);
  return s;
};
export const move = (/** @type {Shape} */ s, x = 0, y = 0, z = 0) => {
  for (let i = 0; i < s.position.length; i += 3) {
    s.position[i] += x;
    s.position[i + 1] += y;
    s.position[i + 2] += z;
  }
  return s;
};
/** @param {...Shape} shapes */
export const join = (...shapes) => {
  const out = emptyShape();
  const coloured = shapes.some((s) => s.color.length);
  for (const s of shapes) {
    const at = out.position.length / 3;
    for (const v of s.position) out.position.push(v);
    for (const v of s.normal) out.normal.push(v);
    for (const v of s.uv) out.uv.push(v);
    for (const v of s.aux) out.aux.push(v);
    if (coloured) for (const v of s.color.length ? s.color : s.position.map(() => 1)) out.color.push(v);
    for (const i of s.index) out.index.push(i + at);
  }
  return out;
};
/** @param {any} THREE @param {Shape} s */
export const toGeometry = (THREE, s) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(s.position), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(s.normal), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(s.uv), 2));
  g.setAttribute('aux', new THREE.BufferAttribute(new Float32Array(s.aux), 2));
  if (s.color.length) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(s.color), 3));
  const big = s.position.length / 3 > 65535;
  g.setIndex(new THREE.BufferAttribute(big ? new Uint32Array(s.index) : new Uint16Array(s.index), 1));
  return g;
};
