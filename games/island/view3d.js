// The 3D island. Three.js is loaded only here, on demand. Few draw calls: the land is one mesh, every kind of thing one InstancedMesh.
// The shadows are painted again only when a thing changed. Nothing is made anew per frame.
// `createView` is a promise: it fails with `error.reason` = 'webgl' (no WebGL 2) or 'bundle' (Three.js did not load).
// @ts-check

import { createBlock, pack } from './things/block.js';
import { lightOf, NIGHT_SEA } from './things/mood.js';
import { awake, FALL, flakes, LIGHTS } from './things/night.js';
import { FOLK, PARTS, person, STRIDE, wearOf, whoIs } from './things/people.js';
import { SHOW, SPARK_COLORS, showLength, sparkAt } from './things/show.js';
import {
  area,
  boat,
  bridgeForm,
  CAMERA,
  COLORS,
  clay,
  coast,
  formOf,
  grow,
  heart,
  isMade,
  isWay,
  joinsOf,
  laneHeight,
  LEVEL,
  LIGHT,
  lawn,
  middleOf,
  plant,
  rgb,
  roadShape,
  spanOf,
  rock,
  rocks,
  shapeOf,
  tilt,
  toWorld,
  variant,
  wild,
  wildAround,
} from './things3d.js';
import { BOUNCE, gestures, HEARTS, heartAt, hop } from './view2d.js';

/** @typedef {import('./things3d.js').Shape} Shape */
/** @typedef {IslandView & { script(): number, shadowCalls(): number }} IslandScreen3 script = ms of our work per frame, average */

const TAU = Math.PI * 2;
const QUARTER = Math.PI / 2;
const FOV = 24;
const SHORE = 5; // the water knows how far the land is, up to here
const PAD = 7; // water around the grid that knows it
const REST = 25_000; // ms without a touch: the sea calms down and nothing is drawn any more
const STREETS = 60_000; // the same while people walk about
const CROWDS = 16; // kinds with a mesh of their own; all the others share one
const LOAD_WAIT = 12_000; // ms for Three.js to arrive
const SUNSET = 1100; // ms from day to evening, from green to white
const NEAR = 48; // px a cell takes: under it the smallest parts of a big town are not drawn
const FEW = 60_000; // triangles: a small town is always drawn whole
const LOST = 4000; // ms a lost graphics card may take to come back
/** By quality: sharpness, size of the shadow picture (0 = only soft spots), moving sea. */
const LEVELS = [
  { ratio: 0.75, shadow: 0, sea: false },
  { ratio: 1, shadow: 0, sea: true },
  { ratio: 1.5, shadow: 1024, sea: true },
  { ratio: 2, shadow: 2048, sea: true },
];

const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
/** Lets the page breathe between two pieces of work. */
const breath = () => new Promise((go) => setTimeout(go));
const toLinear = (/** @type {number} */ v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const glsl = (/** @type {string} */ hex) => `vec3(${rgb(hex).map((v) => v.toFixed(4))})`;

// The colours go to the screen as they are (sRGB), so there is nothing to convert per point.
const SEA_POINTS = `varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SEA_COLOR = `
varying vec2 at; uniform sampler2D shore; uniform float time; uniform float extent; uniform float radius; uniform float evening;
void main() {
  float d = texture2D(shore, at / extent + 0.5).r * ${SHORE.toFixed(1)};
  float swell = sin(at.x * 1.3 + time * 0.7 + sin(at.y * 0.9 + time * 0.45) * 1.4) * sin(at.y * 1.5 - time * 0.55 + sin(at.x * 0.7) * 1.2);
  vec3 c = mix(${glsl(COLORS.shallow)}, ${glsl(COLORS.sea)}, smoothstep(0.1, 2.3, d + swell * 0.14));
  c = mix(c, ${glsl(COLORS.deep)}, smoothstep(radius + 3.0, radius + 22.0, length(at))) + swell * 0.018;
  float edge = d + swell * 0.05;
  float out1 = fract(time * 0.075);
  float ring = (1.0 - smoothstep(0.02, 0.055, abs(edge - 0.24 - out1 * 1.1))) * (1.0 - out1) * smoothstep(0.0, 0.15, out1);
  float foam = 1.0 - smoothstep(0.07, 0.13, edge);
  float glint = sin(at.x * 2.3 + swell + time * 0.5) * sin(at.y * 7.3 - time * 0.8 + at.x * 0.6) * sin(at.x * 0.61 + 1.7) * sin(at.y * 0.53 + time * 0.1);
  float far = smoothstep(1.2, 2.2, d);
  float white = max(max(foam, ring * 0.75), smoothstep(0.66, 0.74, glint) * 0.5 * far);
  if (evening > 0.0) {
    vec3 night = mix(${glsl(NIGHT_SEA.shallow)}, ${glsl(NIGHT_SEA.sea)}, smoothstep(0.0, 2.6, d + swell * 0.14));
    night = mix(night, ${glsl(NIGHT_SEA.deep)}, smoothstep(radius + 2.0, radius + 20.0, length(at))) + swell * 0.02;
    // the lights of the town on the water at the shore
    night += vec3(0.2, 0.12, 0.03) * (1.0 - smoothstep(0.0, 1.7, d)) * (0.8 + 0.3 * swell);
    night = mix(night, ${glsl(NIGHT_SEA.foam)}, white * 0.8);
    // the moon stands far over the sea: a path of light that breaks on the waves
    vec3 ray = normalize(cameraPosition - vec3(at.x, 0.0, at.y));
    vec3 wave = vec3(0.026 * sin(at.y * 5.0 + time * 1.1 + swell * 2.0) + 0.012 * swell, 1.0, 0.028 * sin(at.x * 3.1 - time * 0.9 + at.y * 4.3));
    float moon = max(0.0, dot(normalize(ray + vec3(-0.62, 0.52, -0.59)), normalize(wave)));
    float path = smoothstep(0.9978, 0.99995, moon);
    night += ${glsl(NIGHT_SEA.moon)} * (path * 0.42 + smoothstep(0.982, 1.0, moon) * 0.09);
    // stars in the water
    vec2 grid = at * 1.15; vec2 cell = floor(grid);
    float luck = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5);
    vec2 star = fract(grid) - 0.3 - 0.4 * vec2(fract(luck * 17.0), fract(luck * 31.0));
    night += vec3(0.75, 0.82, 1.0) * step(0.9, luck) * far * (1.0 - smoothstep(0.02, 0.075, length(star * vec2(1.0, 1.4)))) * (0.45 + 0.4 * sin(time * 1.7 + luck * 60.0));
    c = mix(mix(c, vec3(1.0), white), night, evening);
  } else c = mix(c, vec3(1.0), white);
  gl_FragColor = vec4(c, 1.0);
}`;

/** @typedef {import('./things/block.js').Packed & { index: ArrayLike<number> }} Piece */
/** One big shape out of many, each moved by its place. @param {{ shape: Piece, x?: number, y?: number, z?: number }[]} pieces */
const join = (pieces) => {
  const corners = pieces.reduce((n, { shape }) => n + shape.position.length / 3, 0);
  const count = pieces.reduce((n, { shape }) => n + shape.index.length, 0);
  const out = {
    position: new Float32Array(corners * 3),
    normal: new Int8Array(corners * 4),
    color: new Uint8Array(corners * 4),
    soft: new Int8Array(corners * 4),
    index: new Uint32Array(count),
  };
  let [at, from] = [0, 0];
  for (const { shape, x = 0, y = 0, z = 0 } of pieces) {
    out.position.set(shape.position, at * 3);
    out.normal.set(shape.normal, at * 4);
    out.color.set(shape.color, at * 4);
    out.soft.set(shape.soft, at * 4);
    if (x || y || z)
      for (let i = at * 3; i < at * 3 + shape.position.length; i += 3) {
        out.position[i] += x;
        out.position[i + 1] += y;
        out.position[i + 2] += z;
      }
    for (let i = 0; i < shape.index.length; i++) out.index[from + i] = shape.index[i] + at;
    at += shape.position.length / 3;
    from += shape.index.length;
  }
  return out;
};
/** A shape ready to be joined. @returns {Piece} */
const pieceOf = (/** @type {{ position: Float32Array, normal: Float32Array, color: Float32Array, index: ArrayLike<number> }} */ shape) => ({
  ...pack(shape),
  index: shape.index,
});

/** The land: outlines with a rounded edge, filled. @param {any} THREE @param {IslandModel} model */
const landShapes = (THREE, model) => {
  /** @type {number[]} */ const position = [];
  /** @type {number[]} */ const normal = [];
  /** @type {number[]} */ const color = [];
  /** @type {number[]} */ const snow = [];
  /** @type {number[]} */ const index = [];
  /** How much snow stays, by the colour of the ground: the lawn gets drifts, the wet beach nothing. */
  const cover = new Map(
    [
      [COLORS.grass, 1],
      [COLORS.grassLight, 1],
      [COLORS.grassSide, 0.55],
      [COLORS.sand, 0.4],
    ].map(([hex, much]) => [rgb(String(hex)), Number(much)]),
  );
  const point = (/** @type {number[]} */ p, /** @type {number[]} */ n, /** @type {readonly number[]} */ c) => {
    position.push(...p);
    normal.push(...n);
    color.push(...c);
    snow.push(cover.get(/** @type {any} */ (c)) ?? 0);
    return position.length / 3 - 1;
  };
  /** Rounder: every line is cut at a quarter and three quarters. */
  const round = (/** @type {number[][]} */ loop) =>
    loop.flatMap(([x, z], i) => {
      const [u, v] = loop[(i + 1) % loop.length];
      return [
        [x * 0.75 + u * 0.25, z * 0.75 + v * 0.25],
        [x * 0.25 + u * 0.75, z * 0.25 + v * 0.75],
      ];
    });

  /** @param {boolean} grass @param {[number, number, string][]} edge steps [outwards, height, colour] from the bottom up @param {string} top */
  const layer = (grass, edge, top) => {
    const loops = coast(model, grass).map(round);
    if (!loops.length) return;
    // the outer lines go one way round, the holes the other way
    const big = loops.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a));
    const way = Math.sign(area(big));
    const caps = [];
    for (const loop of loops) {
      const rings = edge.map(([by, y, hex]) => ({ line: grow(loop, by * way), y, c: rgb(hex) }));
      const outwards = grow(loop, way).map(([x, z], i) => [x - loop[i][0], z - loop[i][1]]);
      const slope = edge.map((_, i) => {
        const [a, b] = [edge[Math.max(0, i - 1)], edge[Math.min(edge.length - 1, i + 1)]];
        const [dr, dy] = [b[0] - a[0], b[1] - a[1]];
        const l = Math.hypot(dr, dy) || 1;
        return [dy / l, -dr / l];
      });
      const start = rings.map(({ line, y, c }, k) =>
        line.reduce((id, [x, z], i) => {
          const at = point([x, y, z], [outwards[i][0] * slope[k][0], slope[k][1], outwards[i][1] * slope[k][0]], c);
          return i ? id : at;
        }, 0),
      );
      for (let k = 0; k < rings.length - 1; k++)
        for (let i = 0; i < loop.length; i++) {
          const j = (i + 1) % loop.length;
          const [a, b, c, d] = [start[k] + i, start[k] + j, start[k + 1] + j, start[k + 1] + i];
          index.push(...(way > 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
        }
      caps.push({ line: rings[rings.length - 1].line, y: rings[rings.length - 1].y, hole: Math.sign(area(loop)) !== way });
    }
    const flat = (/** @type {number[][]} */ line) => line.map(([x, z]) => new THREE.Vector2(x, z));
    const holes = caps.filter((c) => c.hole);
    for (const cap of caps) {
      if (cap.hole) continue;
      const contour = flat(cap.line);
      const inside = holes.filter(({ line: [[x, z]] }) => within(cap.line, x, z)).map(({ line }) => flat(line));
      const ids = [...contour, ...inside.flat()].map((v) => point([v.x, cap.y, v.y], [0, 1, 0], rgb(top)));
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, inside)) {
        const [p, q, r] = [ids[a], ids[b], ids[c]].map((i) => [position[i * 3], position[i * 3 + 2]]);
        const up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
        index.push(ids[a], ids[up ? b : c], ids[up ? c : b]);
      }
    }
  };
  layer(
    false,
    [
      [0.75, -0.5, COLORS.sandWet],
      [0.2, LEVEL.sea, COLORS.sandWet],
      [0.03, -0.045, COLORS.sandWet],
      [-0.14, -0.008, COLORS.sandWet],
      [-0.42, LEVEL.sand, COLORS.sand],
    ],
    COLORS.sand,
  );
  layer(
    true,
    [
      [0.02, LEVEL.sand - 0.01, COLORS.soil],
      [0.02, 0.06, COLORS.soil],
      [0.03, 0.07, COLORS.grassSide],
      [0.03, 0.12, COLORS.grassSide],
      [0, 0.155, COLORS.grass],
      [-0.06, LEVEL.grass, COLORS.grass],
    ],
    COLORS.grass,
  );
  // the mown pattern: squares with round corners
  const [half, r] = [0.49, 0.16];
  for (const [x, z] of lawn(model)) {
    const middle = point([x, LEVEL.grass + 0.003, z], [0, 1, 0], rgb(COLORS.grassLight));
    const ids = [];
    for (let k = 0; k < 4; k++)
      for (let i = 0; i <= 3; i++) {
        const a = k * QUARTER + (i / 3) * QUARTER;
        const [sx, sz] = [k === 0 || k === 3 ? 1 : -1, k < 2 ? 1 : -1];
        ids.push(
          point(
            [x + sx * (half - r) + Math.cos(a) * r, LEVEL.grass + 0.003, z + sz * (half - r) + Math.sin(a) * r],
            [0, 1, 0],
            rgb(COLORS.grassLight),
          ),
        );
      }
    ids.forEach((id, i) => {
      index.push(middle, ids[(i + 1) % ids.length], id);
    });
  }
  return /** @type {any} */ ({
    position: Float32Array.from(position),
    normal: Float32Array.from(normal),
    color: Float32Array.from(color),
    sway: new Float32Array(snow.length),
    dye: new Float32Array(snow.length).fill(1), // the snow lies in drifts
    snow: Float32Array.from(snow),
    lamp: new Float32Array(snow.length),
    index,
  });
};
const within = (/** @type {number[][]} */ line, /** @type {number} */ x, /** @type {number} */ z) => {
  let odd = false;
  line.forEach(([ax, az], i) => {
    const [bx, bz] = line[(i + 1) % line.length];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd;
  });
  return odd;
};

/** How far the land is, for every point of the water near it: 0 … 255 = 0 … SHORE. */
const shoreMap = (/** @type {IslandModel} */ model, /** @type {number} */ radius) => {
  const extent = model.size + PAD * 2;
  const n = 128;
  const data = new Uint8Array(n * n * 4);
  // millions of steps: flat numbers, no small arrays inside
  const edges = Float64Array.from(
    coast(model, false).flatMap((line) => line.flatMap(([x, z], i) => [x, z, ...line[(i + 1) % line.length]])),
  );
  const stones = rocks(radius);
  const reach = radius + SHORE + 1;
  const { size, land } = model;
  /** Land all around: far from every shore. */
  const inner = (/** @type {number} */ x, /** @type {number} */ z) => {
    const [cx, cy] = [Math.round(x + (size - 1) / 2), Math.round(z + (size - 1) / 2)];
    if (cx < 1 || cy < 1 || cx > size - 2 || cy > size - 2) return false;
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) if (land[(cy + v) * size + cx + u] === 'sea') return false;
    return true;
  };
  for (let j = 0; j < n; j++) {
    const z = ((j + 0.5) / n - 0.5) * extent;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * extent;
      let best = SHORE * SHORE;
      let odd = false;
      const deep = inner(x, z);
      if (!deep && x * x + z * z < reach * reach)
        for (let k = 0; k < edges.length; k += 4) {
          const ax = edges[k];
          const az = edges[k + 1];
          const ux = edges[k + 2] - ax;
          const uz = edges[k + 3] - az;
          if (az > z !== az + uz > z && x < (ux * (z - az)) / uz + ax) odd = !odd;
          const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
          const dx = ax + ux * t - x;
          const dz = az + uz * t - z;
          const d = dx * dx + dz * dz;
          if (d < best) best = d;
        }
      // the beach goes on a little under the water
      let far = odd || deep ? 0 : Math.max(0, Math.sqrt(best) - 0.2);
      for (const [rx, rz, s] of stones) far = Math.min(far, Math.max(0, Math.hypot(x - rx, z - rz) - s - 0.2));
      const o = (j * n + i) * 4;
      data[o] = Math.round((far / SHORE) * 255);
      data[o + 3] = 255;
    }
  }
  return { data, n, extent };
};

/** @param {string} reason @param {unknown} [cause] */
const failure = (reason, cause) => Object.assign(new Error(`3D island: ${reason}`, { cause }), { reason });

/**
 * @param {HTMLElement} root @param {IslandViewOptions} options onBundle: Three.js is here
 * @returns {Promise<IslandScreen3>}
 */
export const createView = async (root, options) => {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'isl-canvas' });
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: false });
  if (!context) throw failure('webgl');
  const giveBack = () => context.getExtension('WEBGL_lose_context')?.loseContext();
  let THREE;
  try {
    // a bad connection can also hang without an error: then the drawn island comes
    THREE = await Promise.race([
      import('../../shared/vendor/three.js'),
      new Promise((_, reject) => setTimeout(() => reject(new Error('three.js: too slow')), LOAD_WAIT)),
    ]);
  } catch (e) {
    giveBack();
    throw failure('bundle', e);
  }
  options.onBundle?.();
  try {
    return await build(THREE, root, canvas, context, options);
  } catch (e) {
    canvas.remove();
    giveBack();
    throw failure('webgl', e);
  }
};

/**
 * @param {any} THREE @param {HTMLElement} root @param {HTMLCanvasElement} canvas @param {WebGL2RenderingContext} context
 * @param {IslandViewOptions} options @returns {Promise<IslandScreen3>}
 */
const build = async (
  THREE,
  root,
  canvas,
  context,
  { model: first, onPick, onHover, onFail, onFrame, onCamera, me = null, mood: firstMood = null },
) => {
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 4, 400);
  const sky = new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.skyPower);
  scene.add(sky);
  const sun = new THREE.DirectionalLight(LIGHT.sunColor, LIGHT.sunPower);
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.0006;
  sun.shadow.radius = 1.6;
  scene.add(sun, sun.target);

  let model = first;
  let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** @type {IslandQuality} */
  let quality = 2;

  // ---- What it is made of ----
  /** Everything with dispose() that lives as long as the view. @type {{ dispose(): void }[]} */
  const owned = [];
  const own = (/** @type {any} */ x) => {
    owned.push(x);
    return x;
  };
  /** Packed corners on the card. @param {Piece | Shape} shape */
  const geometryOf = (shape) => {
    const { position, normal, color, soft } = 'soft' in shape ? shape : pack(shape);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(color, 4, true));
    g.setAttribute('soft', new THREE.BufferAttribute(soft, 4, true));
    g.setIndex(new THREE.BufferAttribute(shape.index, 1));
    return g;
  };
  const linear = (/** @type {Float32Array} */ color) => Float32Array.from(color, toLinear);
  const time = { value: 0 };
  /** 0 = day … 1 = evening; 0 = green … 1 = white. */
  const [dusk, frost] = [{ value: 0 }, { value: 0 }];
  const weather = { time, evening: dusk, snow: frost };
  const lambert = (/** @type {any} */ more, /** @type {Parameters<typeof awake>[2]} */ what) =>
    awake(own(new THREE.MeshLambertMaterial({ vertexColors: true, ...more })), weather, what);
  const landMaterial = lambert({}, { land: true });
  // trees and the flag move in the wind, roofs and leaves have the colour of the one thing: a few sums per corner, none per point
  const thingMaterial = lambert({}, { dyed: true, windy: true });
  // people: `soft.y` = which part of the clothes, the colours of everybody are uniforms; the instance colour says who it is, how far the
  // step has come and how wide it is
  const wear = { value: new Float32Array(FOLK * PARTS * 3) };
  const peopleMaterial = lambert({}, { clear: 0.3, people: { wear, folk: FOLK, parts: PARTS } });
  const sparkMaterial = own(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
  const glassMaterial = own(new THREE.MeshBasicMaterial({ color: '#dff9ff', transparent: true, opacity: 0.3, depthWrite: false }));
  const spotMaterial = own(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  const ghostMaterial = lambert({ transparent: true, opacity: 0.86 }, { dyed: true, windy: true, clear: 0.55 });
  const heartMaterial = lambert({ emissive: '#5c0f26' }, { clear: 0.8 });
  const reachMaterial = own(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  const plateMaterial = own(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.92, depthWrite: false }));
  const seaMaterial = own(
    new THREE.ShaderMaterial({
      vertexShader: SEA_POINTS,
      fragmentShader: SEA_COLOR,
      uniforms: { time, evening: dusk, shore: { value: null }, extent: { value: 1 }, radius: { value: 1 } },
    }),
  );

  const seaGeometry = own(new THREE.BufferGeometry());
  seaGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1].map((v) => v * 260)), 3),
  );
  seaGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  const sea = new THREE.Mesh(seaGeometry, seaMaterial);
  sea.position.y = LEVEL.sea;
  sea.renderOrder = 1; // after the land: what the land covers is not painted twice
  scene.add(sea);

  const land = new THREE.Mesh(new THREE.BufferGeometry(), landMaterial);
  land.receiveShadow = true;
  land.castShadow = true;
  scene.add(land);

  const boatClay = clay();
  boat(boatClay);
  const ship = new THREE.Mesh(own(geometryOf(boatClay.done())), landMaterial);
  scene.add(ship);

  /** A soft round spot, dark in the middle. */
  const spotGeometry = own(new THREE.BufferGeometry());
  {
    const n = 14;
    const [p, c, index] = [[0, 0, 0], [0.1, 0.12, 0.2, 0.6], /** @type {number[]} */ ([])];
    for (let i = 0; i < n; i++) {
      const [x, z] = [Math.sin((i / n) * TAU), Math.cos((i / n) * TAU)];
      p.push(x * 0.7, 0, z * 0.7, x * 1.12, 0, z * 1.12);
      c.push(0.1, 0.12, 0.2, 0.5, 0.1, 0.12, 0.2, 0);
      const [a, b] = [1 + i * 2, 1 + ((i + 1) % n) * 2];
      index.push(0, a, b, a, a + 1, b, b, a + 1, b + 1);
    }
    spotGeometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p), 3));
    spotGeometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(c), 4));
    spotGeometry.setIndex(index);
  }

  /** A frame on the ground, and the same with a cross. */
  const plateGeometry = (/** @type {boolean} */ cross, span = 1) => {
    const c = clay();
    c.at({ rx: -QUARTER }, () => {
      const [h, r] = [0.49 + (span - 1) / 2, 0.17];
      const line = [];
      for (let k = 0; k < 4; k++)
        for (let i = 0; i <= 4; i++) {
          const a = (k + i / 4) * QUARTER;
          line.push([(k === 0 || k === 3 ? 1 : -1) * (h - r) + Math.cos(a) * r, (k < 2 ? 1 : -1) * (h - r) + Math.sin(a) * r]);
        }
      c.line([...line, line[0]], 0.1, '#ffffff');
      if (cross)
        for (const s of [-1, 1])
          c.line(
            [
              [-0.24 * span, -0.24 * s * span],
              [0.24 * span, 0.24 * s * span],
            ],
            0.12 * span,
            '#ffffff',
          );
    });
    return own(geometryOf(c.done()));
  };
  /** By size: 1 or 2 cells. */
  const plates = [1, 2].map((span) => ({ good: plateGeometry(false, span), bad: plateGeometry(true, span) }));
  const plate = new THREE.Mesh(plates[0].good, plateMaterial);
  plate.visible = false;
  plate.renderOrder = 3;
  scene.add(plate);

  /** By kind and look, or the shape itself for a road; made when it is first needed. @type {Map<string | Shape, any>} */
  const geometries = new Map();
  const geometryFor = (/** @type {string | Shape} */ key, /** @type {() => Shape} */ shape) => {
    let g = geometries.get(key);
    if (!g) {
      g = own(geometryOf(shape()));
      geometries.set(key, g);
    }
    return g;
  };
  const white = new THREE.Color(1, 1, 1);
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  const dyeOf = (/** @type {number[]} */ [r, g, b]) => tint.setRGB(toLinear(r), toLinear(g), toLinear(b));
  // one instance: so it has the same program and its own colour, like the things
  const ghost = own(
    new THREE.InstancedMesh(
      geometryFor('tree0', () => shapeOf('tree').solid),
      ghostMaterial,
      1,
    ),
  );
  ghost.setMatrixAt(0, matrix);
  ghost.setColorAt(0, white);
  ghost.frustumCulled = false;
  ghost.visible = false;
  ghost.renderOrder = 4;
  scene.add(ghost);

  /** How far a building helps: a soft circle with a clear edge, radius 1. */
  const reachGeometry = own(new THREE.BufferGeometry());
  {
    const n = 72;
    const [p, c, index] = [[0, 0, 0], [1, 1, 1, 0.16], /** @type {number[]} */ ([])];
    const rings = [
      [0.93, 0.2],
      [0.955, 0.8],
      [0.985, 0.8],
      [1, 0],
    ];
    for (let i = 0; i < n; i++)
      for (const [r, a] of rings) {
        p.push(Math.sin((i / n) * TAU) * r, 0, Math.cos((i / n) * TAU) * r);
        c.push(1, 1, 1, a);
      }
    for (let i = 0; i < n; i++) {
      const [a, b] = [1 + i * 4, 1 + ((i + 1) % n) * 4];
      index.push(0, a, b);
      for (let k = 0; k < 3; k++) index.push(a + k, a + k + 1, b + k, b + k, a + k + 1, b + k + 1);
    }
    reachGeometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p), 3));
    reachGeometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(c), 4));
    reachGeometry.setIndex(index);
  }
  const circle = new THREE.Mesh(reachGeometry, reachMaterial);
  circle.visible = false;
  circle.renderOrder = 3;
  scene.add(circle);

  const hearts = own(new THREE.InstancedMesh(own(geometryOf(heart())), heartMaterial, HEARTS * 4));
  hearts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < HEARTS * 4; i++) hearts.setColorAt(i, white);
  hearts.frustumCulled = false;
  hearts.count = 0;
  hearts.visible = false;
  scene.add(hearts);

  const folk = own(new THREE.InstancedMesh(own(geometryOf(person())), peopleMaterial, FOLK));
  folk.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < FOLK; i++) {
    folk.setColorAt(i, white);
    wearOf(i, me).forEach((hex, part) => {
      wear.value.set(linear(Float32Array.from(rgb(hex))), (i * PARTS + part) * 3);
    });
  }
  folk.instanceColor.setUsage(THREE.DynamicDrawUsage);
  folk.castShadow = false;
  folk.receiveShadow = true;
  folk.frustumCulled = false;
  folk.count = 0;
  folk.visible = false;
  scene.add(folk);

  /** A spark is a star with four points. */
  const sparkGeometry = own(new THREE.BufferGeometry());
  {
    const points = [0, 0, 0];
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 0.16 : 0.5;
      points.push(Math.sin((i / 8) * TAU) * r, Math.cos((i / 8) * TAU) * r, 0);
    }
    sparkGeometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(points), 3));
    sparkGeometry.setIndex(Array.from({ length: 8 }, (_, i) => [0, 1 + ((i + 1) % 8), 1 + i]).flat());
  }
  const sparks = own(new THREE.InstancedMesh(sparkGeometry, sparkMaterial, SHOW));
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < SHOW; i++) sparks.setColorAt(i, white);
  sparks.instanceColor.setUsage(THREE.DynamicDrawUsage);
  sparks.frustumCulled = false;
  sparks.count = 0;
  sparks.visible = false;
  sparks.renderOrder = 6;
  scene.add(sparks);

  /** All the kinds that stand once or twice, in one mesh. One instance, so it has the same program as the crowds. */
  const block = createBlock();
  const blockMesh = own(new THREE.InstancedMesh(new THREE.BufferGeometry(), thingMaterial, 1));
  blockMesh.setMatrixAt(0, matrix);
  blockMesh.setColorAt(0, white);
  blockMesh.castShadow = blockMesh.receiveShadow = true;
  blockMesh.frustumCulled = false;
  blockMesh.visible = false;
  scene.add(blockMesh);
  /** The smallest parts of the same things: the same corners, another index; not drawn from far away, and they throw no shadow. */
  const trimMesh = own(new THREE.InstancedMesh(new THREE.BufferGeometry(), thingMaterial, 1));
  trimMesh.setMatrixAt(0, matrix);
  trimMesh.setColorAt(0, white);
  trimMesh.receiveShadow = true;
  trimMesh.frustumCulled = false;
  trimMesh.visible = false;
  scene.add(trimMesh);
  /** Tells the card what changed in the block: only those stretches. */
  const sendBlock = () => {
    const news = block.taken();
    const pair = [blockMesh, trimMesh];
    if (news.fresh) {
      const { position, normal, color, soft, index } = block.arrays;
      const shared = /** @type {const} */ ([
        ['position', position, 3],
        ['normal', normal, 4],
        ['color', color, 4],
        ['soft', soft, 4],
      ]).map(([name, array, wide]) => ({
        name,
        attribute: new THREE.BufferAttribute(array, wide, wide === 4).setUsage(THREE.DynamicDrawUsage),
      }));
      pair.forEach((mesh, k) => {
        mesh.geometry.dispose();
        mesh.geometry = new THREE.BufferGeometry();
        for (const { name, attribute } of shared) mesh.geometry.setAttribute(name, attribute);
        mesh.geometry.setIndex(new THREE.BufferAttribute(index[k], 1).setUsage(THREE.DynamicDrawUsage));
      });
    } else {
      for (const name of news.looks ? ['position', 'normal', 'color', 'soft'] : ['position']) {
        const attribute = blockMesh.geometry.attributes[name];
        for (const [from, count] of news.corners) attribute.addUpdateRange(from * attribute.itemSize, count * attribute.itemSize);
        if (news.corners.length) attribute.needsUpdate = true;
      }
      pair.forEach((mesh, k) => {
        const { index } = mesh.geometry;
        for (const [from, count] of news.indices[k]) index.addUpdateRange(from, count);
        if (news.indices[k].length) index.needsUpdate = true;
      });
    }
    pair.forEach((mesh, k) => {
      mesh.geometry.setDrawRange(0, block.used[k]);
    });
    blockMesh.visible = block.used[0] > 0;
    trimMesh.visible = whole && block.used[1] > 0;
  };
  /** The smallest parts are drawn too. */
  let whole = true;
  /** Meshes of one kind that have small parts: how many indices come before them. @type {Map<any, number>} */
  const trims = new Map();
  const trim = (/** @type {boolean} */ all) => {
    if (whole === all) return;
    whole = all;
    trimMesh.visible = whole && block.used[1] > 0;
    for (const [geometry, fine] of trims) geometry.setDrawRange(0, whole ? Number.POSITIVE_INFINITY : fine);
  };

  // ---- Soft lights and flakes ----
  const quad = own(new THREE.BufferGeometry());
  quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const glowMaterial = own(
    new THREE.ShaderMaterial({
      vertexShader: LIGHTS.points,
      fragmentShader: LIGHTS.color,
      uniforms: { time, evening: dusk },
      transparent: true,
      depthWrite: false,
      blending: 2, // added to what is there
      side: 2, // those on the ground are seen from their other side
    }),
  );
  /** @type {any} */
  let glows = null;
  const kindle = () => {
    let n = 0;
    for (const { form } of places.values()) n += form.shape.solid.glows.length;
    if (!glows || glows.instanceMatrix.count < n) {
      if (glows) {
        scene.remove(glows);
        glows.dispose();
      }
      glows = new THREE.InstancedMesh(quad, glowMaterial, Math.ceil(n * 1.4) + 24);
      glows.setColorAt(0, white);
      glows.frustumCulled = false;
      glows.renderOrder = 7;
      scene.add(glows);
    }
    const [at, tones] = [glows.instanceMatrix.array, glows.instanceColor.array];
    let i = 0;
    for (const { form, x, y, z } of places.values()) {
      const [sin, cos] = [Math.sin(form.angle), Math.cos(form.angle)];
      for (const one of form.shape.solid.glows) {
        const o = i * 16;
        at.fill(0, o, o + 16);
        at[o] = one.size;
        at[o + 5] = one.beam ? 2 : one.flat ? 0 : 1;
        at[o + 12] = x + one.x * cos + one.z * sin;
        at[o + 13] = y + one.y;
        at[o + 14] = z + one.z * cos - one.x * sin;
        at[o + 15] = 1;
        tones.set(one.color, i * 3);
        i++;
      }
    }
    glows.count = i;
    glows.instanceMatrix.needsUpdate = glows.instanceColor.needsUpdate = true;
  };
  /** x = height / width, y = a px, z = how far the camera has turned: near flakes go by faster. */
  const frame4 = { value: new THREE.Vector3() };
  const fall = (() => {
    const { position, seed, index } = flakes();
    const g = own(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    const material = own(
      new THREE.ShaderMaterial({
        vertexShader: FALL.points,
        fragmentShader: FALL.color,
        uniforms: { time, evening: dusk, snow: frost, frame: frame4 },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 9;
    scene.add(mesh);
    return mesh;
  })();

  /** One InstancedMesh per kind of thing; it is made bigger when it is full. @type {Map<string, any>} */
  const crowds = new Map();
  const crowd = (/** @type {string} */ name, /** @type {any} */ geometry, /** @type {any} */ material, /** @type {number} */ count) => {
    let mesh = crowds.get(name);
    if (!mesh || mesh.instanceMatrix.count < count) {
      const room = Math.ceil(count * 1.5) + 6;
      if (mesh) {
        scene.remove(mesh);
        mesh.dispose();
      }
      mesh = new THREE.InstancedMesh(geometry, material, room);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      if (material === thingMaterial) {
        mesh.castShadow = mesh.receiveShadow = true;
        // all kinds have it, so that one program is enough
        for (let i = 0; i < room; i++) mesh.setColorAt(i, white);
      } else mesh.renderOrder = material === spotMaterial ? 2 : 5;
      crowds.set(name, mesh);
      scene.add(mesh);
    }
    mesh.count = count;
    mesh.visible = count > 0;
    return mesh;
  };

  // ---- Places ----
  let radius = 5;
  /** The thing on a cell, by any of its cells. */
  const standsOn = (/** @type {IslandCell} */ { x, y }) =>
    model.placed.find((item) => {
      const span = spanOf(item.thing);
      return x >= item.x && y >= item.y && x < item.x + span && y < item.y + span;
    });
  const heightOf = (/** @type {IslandCell} */ { x, y }) => LEVEL[landOf(x, y) ?? 'sea'];
  const landOf = (/** @type {number} */ x, /** @type {number} */ y) =>
    x < 0 || y < 0 || x >= model.size || y >= model.size ? null : model.land[y * model.size + x];

  /** The land without roads, its colours ready for the card. @type {Piece} */
  let ground;
  /** Flowers and stones that nobody put there. @type {ReturnType<typeof wild>} */
  let grown = [];
  /** They as a shape; `key` = the large things they make room for. @type {{ key: string, shape: Piece | null } | null} */
  let meadow = null;
  let paved = '?'; // the roads that are in the mesh of the land now
  /** @type {WeakMap<Shape, Piece>} */
  const slabs = new WeakMap();
  /** Every cell people walk on, by its number. @type {Map<number, import('./things/bridge.js').Lane>} */
  let lanes = new Map();
  let joined = (/** @type {number} */ x, /** @type {number} */ y) => false;
  const armsOf = (/** @type {IslandCell} */ cell) => joinsOf(joined, landOf, cell).arms;
  /** The roads are a part of the land: no draw calls of their own. */
  const pave = () => {
    const ways = model.placed.filter((item) => isWay(item.thing));
    const large = model.placed.filter((item) => spanOf(item.thing) > 1).map((item) => middleOf(model.size, item));
    const now = `${large.join(' ')}|${ways.map(({ thing, x, y, turn }) => (thing === 'road' ? `${x},${y}` : `${x},${y},${turn}`)).join(' ')}`;
    if (now === paved) return;
    paved = now;
    const cells = new Set(ways.map(({ x, y }) => `${x},${y}`));
    joined = (x, y) => cells.has(`${x},${y}`);
    lanes = new Map();
    const pieces = [];
    for (const item of ways) {
      const { arms, climbs } = joinsOf(joined, landOf, item);
      const bridge = item.thing === 'bridge' ? bridgeForm(arms, item.turn) : null;
      lanes.set(item.y * model.size + item.x, { climbs, bridge });
      if (bridge) continue; // it stands with the buildings
      const shape = roadShape(arms, climbs);
      let slab = slabs.get(shape);
      if (!slab) {
        slab = pieceOf(shape);
        slabs.set(shape, slab);
      }
      pieces.push({ shape: slab, x: toWorld(model.size, item.x), y: heightOf(item), z: toWorld(model.size, item.y) });
    }
    land.geometry.dispose();
    if (meadow?.key !== `${large}`) {
      const c = clay();
      for (const w of wildAround(
        grown,
        large.map(([x, z]) => ({ x, z })),
      ))
        plant(c, w);
      const shape = c.done();
      meadow = { key: `${large}`, shape: shape && pieceOf(shape) };
    }
    if (meadow.shape) pieces.push({ shape: meadow.shape });
    land.geometry = geometryOf(join([{ shape: ground }, ...pieces]));
  };

  /** The land and the sea, in a few pieces of work. */
  const surveying = function* () {
    radius = Math.max(
      2,
      ...coast(model, false)
        .flat()
        .map(([x, z]) => Math.hypot(x, z)),
    );
    yield;
    const base = landShapes(THREE, model);
    yield;
    const c = clay();
    rocks(radius).forEach(([x, z, size], i) => c.at({ x, y: LEVEL.sea, z }, () => rock(c, size, i)));
    grown = wild(model);
    meadow = null;
    ground = join([{ shape: pieceOf(base) }, { shape: pieceOf(c.done()) }]);
    paved = '?';
    yield;

    const { data, n, extent } = shoreMap(model, radius);
    seaMaterial.uniforms.shore.value?.dispose();
    const texture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    seaMaterial.uniforms.shore.value = texture;
    seaMaterial.uniforms.extent.value = extent;
    seaMaterial.uniforms.radius.value = radius;

    const [x, y, z] = LIGHT.sun;
    const far = 30 / Math.hypot(x, y, z);
    sun.position.set(x * far, y * far, z * far);
    const cam = sun.shadow.camera;
    cam.left = cam.bottom = -radius - 0.7;
    cam.right = cam.top = radius + 0.7;
    cam.near = 30 - radius - 3;
    cam.far = 30 + radius + 3;
    cam.updateProjectionMatrix();
  };
  const survey = () => {
    for (const _ of surveying());
  };

  // ---- The things ----
  /** Things that arrive: id → ms since then. @type {Map<string, number>} */
  const bounce = new Map();
  /**
   * Where a thing is drawn: number `i` in the mesh of its kind, or (no mesh) in the block.
   * @typedef {{ mesh: any, glass: any, i: number, form: import('./things3d.js').Form, x: number, y: number, z: number }} Place
   * @type {Map<string, Place>}
   */
  const places = new Map();
  /** What stands in the block and how: the same = nothing to do. @type {Map<string, string>} */
  const settled = new Map();
  /** Kinds that have a mesh of their own now. @type {Set<string>} */
  let crowded = new Set();
  /** Parts that go round. @type {{ mesh: any, i: number, place: Place, mover: import('./things3d.js').Mover }[]} */
  let wheels = [];
  const spot = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);

  /** @type {{ x: number, y: number, z: number, turn: number, wide: number, tall: number }} */
  const where = { x: 0, y: 0, z: 0, turn: 0, wide: 1, tall: 1 };
  /** Puts a thing to its place, a little higher or squeezed while it arrives. */
  const stand = (/** @type {string} */ id, /** @type {Place} */ { mesh, glass, i, form, x, y, z }, lift = 0, wide = 1, tall = 1) => {
    if (!mesh) {
      Object.assign(where, { x, y: y + lift, z, turn: form.angle, wide: wide * form.size, tall: tall * form.size });
      block.move(id, where);
      return;
    }
    spot.set(x, y + lift, z);
    turned.setFromAxisAngle(UP, form.angle);
    scale.set(wide * form.size, tall * form.size, wide * form.size);
    matrix.compose(spot, turned, scale);
    mesh.setMatrixAt(i, matrix);
    mesh.instanceMatrix.needsUpdate = true;
    if (!glass) return;
    glass.setMatrixAt(i, matrix);
    glass.instanceMatrix.needsUpdate = true;
  };
  /** Shows everything whose shape is made; the others come with the next call. */
  const populate = () => {
    pave();
    places.clear();
    /** New ones for the block. @type {Shape[]} */
    const fresh = [];
    /** @type {Map<string, { item: IslandPlaced, form: import('./things3d.js').Form }[]>} */
    const kinds = new Map();
    const standing = [];
    for (const item of model.placed) {
      if (item.thing === 'road' || !isMade(item)) continue;
      const one = { item, form: formOf(item, item.thing === 'bridge' ? armsOf(item) : 0) };
      const { key } = one.form;
      if (kinds.has(key)) kinds.get(key).push(one);
      else kinds.set(key, [one]);
      standing.push(one);
    }
    // the most numerous kinds have a mesh each; a kind that has one keeps it when it is a draw
    const many = [...kinds]
      .filter(([, items]) => items.length > 2)
      .sort(([a, p], [b, q]) => q.length - p.length || Number(crowded.has(b)) - Number(crowded.has(a)) || (a < b ? -1 : 1));
    crowded = new Set(many.slice(0, CROWDS).map(([key]) => key));

    /** @type {Map<string, { place: Place, mover: import('./things3d.js').Mover }[]>} */
    const going = new Map();
    /** Things with glass panes, by kind. @type {Map<string, Place[]>} */
    const glazed = new Map();
    const stays = new Set();
    for (const [key, items] of kinds)
      if (!crowded.has(key)) for (const { item, form } of items) if (!settled.has(item.id)) fresh.push(form.shape.solid);
    block.reserve(fresh);
    for (const [key, items] of kinds) {
      const { shape } = items[0].form;
      const mesh = crowded.has(key)
        ? crowd(
            key,
            geometryFor(key, () => shape.solid),
            thingMaterial,
            items.length,
          )
        : null;
      if (mesh && !trims.has(mesh.geometry)) {
        trims.set(mesh.geometry, shape.solid.fine);
        if (!whole) mesh.geometry.setDrawRange(0, shape.solid.fine);
      }
      items.forEach(({ item, form }, i) => {
        const [x, z] = middleOf(model.size, item);
        const place = { mesh, glass: null, i, form, x, y: heightOf(item), z };
        places.set(item.id, place);
        if (mesh) {
          stand(item.id, place);
          mesh.setColorAt(i, dyeOf(form.tint));
        } else {
          stays.add(item.id);
          const now = `${key} ${form.dye} ${x} ${place.y} ${z} ${form.angle}`;
          if (settled.get(item.id) !== now) {
            settled.set(item.id, now);
            dyeOf(form.tint);
            const at = { x, y: place.y, z, turn: form.angle, wide: form.size, tall: form.size };
            block.put(item.id, shape.solid, [tint.r, tint.g, tint.b], at);
          }
        }
        if (shape.glass) {
          if (glazed.has(key)) glazed.get(key).push(place);
          else glazed.set(key, [place]);
        }
        shape.movers.forEach((mover, k) => {
          const name = `mover ${key} ${k}`;
          if (going.has(name)) going.get(name).push({ place, mover });
          else going.set(name, [{ place, mover }]);
        });
      });
      if (mesh) mesh.instanceColor.needsUpdate = true;
    }
    for (const id of settled.keys())
      if (!stays.has(id)) {
        settled.delete(id);
        block.drop(id);
      }
    sendBlock();
    for (const [name, mesh] of crowds) {
      const [kind, key] = name.startsWith('glass ') ? ['glass', name.slice(6)] : ['', name];
      if (name !== 'spots' && !(kind ? glazed.has(key) : crowded.has(key) || going.has(key))) mesh.visible = false;
    }
    for (const [key, all] of glazed) {
      const pane = all[0].form.shape.glass;
      const mesh = crowd(
        `glass ${key}`,
        geometryFor(`glass ${key}`, () => pane),
        glassMaterial,
        all.length,
      );
      all.forEach((place, i) => {
        spot.set(place.x, place.y, place.z);
        turned.setFromAxisAngle(UP, place.form.angle);
        mesh.setMatrixAt(i, matrix.compose(spot, turned, scale.setScalar(1)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    wheels = [];
    for (const [name, all] of going) {
      const { shape } = all[0].mover;
      const mesh = crowd(
        name,
        geometryFor(name, () => shape),
        thingMaterial,
        all.length,
      );
      all.forEach((one, i) => {
        wheels.push({ mesh, i, ...one });
      });
    }
    roll();
    kindle();
    mass = 0;
    for (const { form } of standing) mass += form.shape.solid.index.length / 3;

    const spots = crowd('spots', spotGeometry, spotMaterial, standing.length);
    standing.forEach(({ item, form }, i) => {
      const r = form.shape.spot * form.size;
      const [x, z] = middleOf(model.size, item);
      matrix.makeScale(r, 1, r);
      matrix.setPosition(x, heightOf(item) + 0.006, z);
      spots.setMatrixAt(i, matrix);
    });
    spots.instanceMatrix.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  };
  let mass = 0; // triangles of all that stands
  let baking = false; // shapes are still being made
  /** The kinds of the town whose shapes are not made yet, the most numerous first. */
  const unmade = () => {
    /** @type {Map<string, { item: IslandPlaced, n: number }>} */
    const kinds = new Map();
    for (const item of model.placed) {
      if (isMade(item)) continue;
      const key = `${item.thing}${variant(item).look}`;
      const one = kinds.get(key) ?? { item, n: 0 };
      one.n++;
      kinds.set(key, one);
    }
    return [...kinds.values()].sort((a, b) => b.n - a.n).map(({ item }) => item);
  };
  /** Makes shapes for so many ms. */
  const bakeFor = (/** @type {number} */ ms) => {
    const until = performance.now() + ms;
    for (const item of unmade()) {
      if (performance.now() > until) return;
      shapeOf(item.thing, variant(item).look);
    }
  };
  /** The rest of a big town: a little work, a picture, a little work; the houses come in groups. */
  const bake = async () => {
    if (baking || !unmade().length) return;
    baking = true;
    let shown = performance.now();
    while (!stopped) {
      await breath();
      if (stopped) return;
      bakeFor(9);
      const done = !unmade().length;
      if (!done && performance.now() - shown < 130) continue;
      await breath();
      if (stopped) return;
      populate();
      if (!resting && !lost && !waiting) run();
      shown = performance.now();
      if (done) break;
    }
    baking = false;
    last = 0;
    wake();
  };
  const FRONT = new THREE.Vector3(0, 0, 1);
  const ACROSS = new THREE.Vector3(1, 0, 0);
  const swung = new THREE.Quaternion();
  /** Turns the wings and the wheels to where they are now. */
  const roll = () => {
    for (const { mesh, i, place, mover } of wheels) {
      const { angle } = place.form;
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
      spot.set(place.x + mover.x * cos + mover.z * sin, place.y + mover.y, place.z + mover.z * cos - mover.x * sin);
      turned.setFromAxisAngle(UP, angle + mover.ry);
      if (mover.rx) turned.multiply(swung.setFromAxisAngle(ACROSS, mover.rx));
      swung.setFromAxisAngle(FRONT, time.value * mover.speed * TAU + i);
      matrix.compose(spot, turned.multiply(swung), scale.setScalar(1));
      mesh.setMatrixAt(i, matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  // ---- People ----
  /** @type {IslandWalkers | null} */
  let walkers = null;
  /** Of everybody: the way walked when last seen, and how wide the steps are now (0 = stands). */
  const gait = new Float32Array(FOLK * 2);
  /** Everybody to their place; `step` = ms since the last time, 0 = they stand. */
  const stroll = (/** @type {number} */ step) => {
    if (step) walkers.step(step);
    const { people } = walkers;
    const n = Math.min(FOLK, people.length);
    const who = folk.instanceColor.array;
    for (let i = 0; i < n; i++) {
      const { x, y, angle, look, at } = people[i];
      const k = i * 2;
      gait[k + 1] += (Number(at > gait[k] && step > 0) - gait[k + 1]) * Math.min(1, step / 120);
      gait[k] = at;
      const [cx, cy] = [Math.round(x), Math.round(y)];
      const lane = lanes.get(cy * model.size + cx);
      const high = lane ? laneHeight(lane, x - cx, y - cy) : 0;
      const bob = Math.abs(Math.sin(at * STRIDE)) * 0.02 * gait[k + 1];
      spot.set(toWorld(model.size, x), LEVEL[landOf(cx, cy) ?? 'sea'] + high + bob, toWorld(model.size, y));
      folk.setMatrixAt(i, matrix.compose(spot, turned.setFromAxisAngle(UP, angle), scale.setScalar(1)));
      who[i * 3] = whoIs(look, i);
      who[i * 3 + 1] = at * STRIDE;
      who[i * 3 + 2] = gait[k + 1];
    }
    folk.count = n;
    folk.visible = n > 0;
    folk.instanceMatrix.needsUpdate = true;
    folk.instanceColor.needsUpdate = true;
  };

  // ---- Fireworks ----
  let show = -1; // ms since it began; -1 = none
  const spark = { x: 0, y: 0, z: 0, size: 0, color: 0 };
  const SPARKLE = SPARK_COLORS.map((hex) => linear(Float32Array.from(rgb(hex))));
  const flare = (/** @type {number} */ step) => {
    show += step;
    let n = 0;
    if (show > showLength(calm)) show = -1;
    else {
      turned.copy(camera.quaternion);
      const paint = sparks.instanceColor.array;
      for (let i = 0; i < SHOW; i++) {
        sparkAt(i, show, radius, calm, spark);
        if (spark.size <= 0) continue;
        sparks.setMatrixAt(n, matrix.compose(spot.set(spark.x, spark.y, spark.z), turned, scale.setScalar(spark.size)));
        paint.set(SPARKLE[spark.color], n * 3);
        n++;
      }
      sparks.instanceMatrix.needsUpdate = true;
      sparks.instanceColor.needsUpdate = true;
    }
    sparks.count = n;
    sparks.visible = n > 0;
  };

  // ---- Hearts ----
  /** @type {{ x: number, y: number, z: number, i: number, t: number }[]} */
  const love = [];
  const beat = (/** @type {number} */ step) => {
    let n = 0;
    for (let k = love.length - 1; k >= 0; k--) {
      love[k].t += step;
      if (!heartAt(love[k].i, love[k].t, calm)) love.splice(k, 1);
    }
    turned.copy(camera.quaternion);
    for (const { x, y, z, i, t } of love) {
      const at = heartAt(i, t, calm);
      if (!at.size || n >= HEARTS * 4) continue;
      spot.set(x + R[0] * at.aside, y + at.up, z + R[2] * at.aside);
      scale.setScalar(at.size);
      matrix.compose(spot, turned, scale);
      hearts.setMatrixAt(n++, matrix);
    }
    hearts.count = n;
    hearts.visible = n > 0;
    hearts.instanceMatrix.needsUpdate = true;
  };

  // ---- Camera ----
  let [width, height] = [1, 1];
  let [middleX, middleY] = [0, 0]; // the middle of the free place, CSS px
  let homeFar = 40;
  const eye = { a: CAMERA.around, up: CAMERA.above, far: 40, x: 0, z: 0 };
  const goal = { ...eye };
  let homeUp = CAMERA.above;
  /** The directions of the camera: to the right, up, to the camera. */
  const [R, U, D] = [new Float64Array(3), new Float64Array(3), new Float64Array(3)];
  const aim = () => {
    const [sa, ca, su, cu] = [Math.sin(eye.a), Math.cos(eye.a), Math.sin(eye.up), Math.cos(eye.up)];
    R[0] = ca;
    R[2] = -sa;
    U[0] = -sa * su;
    U[1] = cu;
    U[2] = -ca * su;
    D[0] = sa * cu;
    D[1] = su;
    D[2] = ca * cu;
  };
  const focal = () => height / 2 / Math.tan((FOV * Math.PI) / 360);
  /** World → CSS px in the canvas. */
  const project = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    aim();
    const [u, v, w] = [x - eye.x, y, z - eye.z];
    const k = focal() / (eye.far - (u * D[0] + v * D[1] + w * D[2]));
    return [middleX + (u * R[0] + w * R[2]) * k, middleY - (u * U[0] + v * U[1] + w * U[2]) * k];
  };
  /** The ray through a CSS px of the canvas: from the camera, direction. */
  const ray = (/** @type {number} */ px, /** @type {number} */ py) => {
    aim();
    const [sx, sy] = [(px - middleX) / focal(), (middleY - py) / focal()];
    return {
      from: [eye.x + D[0] * eye.far, D[1] * eye.far, eye.z + D[2] * eye.far],
      to: [0, 1, 2].map((i) => R[i] * sx + U[i] * sy - D[i]),
    };
  };
  const onGround = (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ y) => {
    const { from, to } = ray(px, py);
    const t = (y - from[1]) / Math.min(-0.02, to[1]);
    return [from[0] + to[0] * t, from[2] + to[2] * t];
  };
  /** false = the page hides the island now: it keeps its size. */
  const measure = () => {
    if (!root.clientWidth || !root.clientHeight) return false;
    const css = getComputedStyle(root);
    const [l, r, t, b] = [css.paddingLeft, css.paddingRight, css.paddingTop, css.paddingBottom].map(Number.parseFloat);
    const old = homeFar;
    width = root.clientWidth;
    height = root.clientHeight;
    const [w, h] = [Math.max(80, width - l - r), Math.max(80, height - t - b)];
    // as near as the whole island fits: its shore and the tops of the things at the far side
    goal.up += tilt(w, h) - homeUp;
    eye.up += tilt(w, h) - homeUp;
    homeUp = tilt(w, h);
    const [su, cu, f] = [Math.sin(homeUp), Math.cos(homeUp), focal()];
    let top = 0;
    let low = 0;
    let far = 8;
    for (; far < 300; far += 0.5) {
      const [near, back, side] = [far - radius * cu, far + radius * cu - 1.2 * su, far - radius * 0.25 * cu];
      top = ((radius * su + 1.25 * cu) / back) * f;
      low = ((radius * su + 0.25) / near) * f;
      if (top + low <= h && ((radius + 0.35) / side) * f * 2 <= w) break;
    }
    homeFar = far;
    [middleX, middleY] = [l + w / 2, t + h / 2 + (top - low) / 2];
    goal.far *= homeFar / old;
    eye.far *= homeFar / old;
    camera.aspect = width / height;
    camera.setViewOffset(width, height, width / 2 - middleX, height / 2 - middleY, width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LEVELS[quality].ratio));
    renderer.setSize(width, height, false);
    return true;
  };
  /** The camera may not lose the island. */
  const hold = () => {
    goal.far = clamp(goal.far, Math.min(9, homeFar), homeFar * 1.35);
    goal.up = clamp(goal.up, 0.36, 1.25);
    const reach = radius * clamp((1 - goal.far / homeFar) * 1.6, 0, 0.9);
    const out = Math.hypot(goal.x, goal.z);
    if (out > reach) {
      goal.x *= reach / out;
      goal.z *= reach / out;
    }
  };

  // ---- Time ----
  let [frameId, last, stopped, lost, waiting, resting, ready] = [0, 0, false, false, false, false, false];
  /** What the camera saw in the last picture: the page moves its bubbles when it changes. */
  const shown = new Float64Array(9);
  let [spinning, coast1, sail, ease] = [false, 0, -0.73, 1];
  let touched = performance.now();
  let [script, shadowCalls] = [0, 0];
  const seen = { calls: 0, triangles: 0 };
  let ghostY = 0;
  let floats = true;

  const wake = () => {
    touched = performance.now();
    run();
  };
  const run = () => {
    if (!frameId && !stopped && !lost && !waiting && !resting && !document.hidden) frameId = requestAnimationFrame(frame);
  };
  const near = (/** @type {'a' | 'up' | 'far' | 'x' | 'z'} */ key, /** @type {number} */ k, /** @type {number} */ enough) => {
    const gap = goal[key] - eye[key];
    if (Math.abs(gap) < enough) {
      eye[key] = goal[key];
      return gap !== 0;
    }
    eye[key] += gap * k;
    return true;
  };
  let moved = false;
  const look = (/** @type {number} */ i, /** @type {number} */ v) => {
    if (shown[i] !== v) moved = true;
    shown[i] = v;
  };
  const render = () => {
    aim();
    camera.position.set(eye.x + D[0] * eye.far, D[1] * eye.far, eye.z + D[2] * eye.far);
    camera.lookAt(eye.x, 0, eye.z);
    ship.position.set(
      Math.sin(sail) * (radius + 3.1),
      LEVEL.sea + 0.03 + Math.sin(time.value * 1.3) * 0.02,
      Math.cos(sail) * (radius + 3.1),
    );
    ship.rotation.set(Math.sin(time.value * 1.1) * 0.05, sail + Math.PI, Math.sin(time.value * 0.9) * 0.03);
    frame4.value.set(height / width, 1.3 / height, eye.a * 1.2 + eye.x * 0.03);
    fall.visible = frost.value > 0 && !calm && quality > 1;
    if (glows) glows.visible = dusk.value > 0 && quality > 0;
    const px = focal() / eye.far;
    trim(mass < FEW || px > (whole ? NEAR * 0.92 : NEAR));
    const shadows = renderer.shadowMap.needsUpdate && sun.castShadow;
    renderer.render(scene, camera);
    const { calls, triangles } = renderer.info.render;
    if (shadows) shadowCalls = calls;
    else {
      seen.calls = calls;
      seen.triangles = triangles;
    }
    moved = false;
    look(0, eye.a);
    look(1, eye.up);
    look(2, eye.far);
    look(3, eye.x);
    look(4, eye.z);
    look(5, width);
    look(6, height);
    look(7, middleX);
    look(8, middleY + model.size * 1e4);
    if (moved && ready) onCamera?.();
  };
  const frame = (/** @type {number} */ now) => {
    frameId = 0;
    const began = performance.now();
    const ms = last ? now - last : 0;
    const step = Math.min(50, ms || 16);
    const k = calm ? 1 : 1 - Math.exp(-step / 80);
    let busy = spinning || dragging;
    if (spinning) goal.a = eye.a += step * 0.00042;
    if (coast1) {
      goal.a = eye.a += coast1 * step;
      coast1 *= Math.exp(-step / 260);
      if (Math.abs(coast1) < 0.00004) coast1 = 0;
      busy = true;
    }
    // all five have to run
    if (near('a', k, 0.0008)) busy = true;
    if (near('up', k, 0.0008)) busy = true;
    if (near('far', k, 0.004)) busy = true;
    if (near('x', k, 0.002)) busy = true;
    if (near('z', k, 0.002)) busy = true;
    if (bounce.size) {
      for (const [id, t] of bounce) {
        const place = places.get(id);
        const next = t + step;
        if (next >= BOUNCE || !place) {
          bounce.delete(id);
          if (place) stand(id, place);
        } else {
          bounce.set(id, next);
          const [lift, wide, tall] = hop(next / BOUNCE);
          stand(id, place, lift, wide, tall);
        }
      }
      sendBlock();
      renderer.shadowMap.needsUpdate = true;
      busy = true;
    }
    // the sea and the people live while somebody is here; at the lowest quality only the people
    const { sea: moves } = LEVELS[quality];
    if ((moves || walkers) && !calm) {
      const rest = !spinning && now - touched > (walkers ? STREETS : REST);
      ease = clamp(ease + (rest ? -step : step) / 1500, 0, 1);
      if (ease > 0) {
        busy = true;
        if (moves) {
          time.value += (step / 1000) * ease;
          sail -= (step / 1000) * 0.035 * ease;
          if (wheels.length) roll();
        }
        if (walkers) stroll(step * ease);
      }
    }
    if (dusk.value !== wish.dusk || frost.value !== wish.frost) {
      weatherOn(calm ? SUNSET : step);
      busy = true;
    }
    if (ghost.visible) ghost.position.y = ghostY + (floats ? Math.sin(time.value * 3) * 0.02 : 0);
    if (love.length) {
      beat(step);
      busy = true;
    }
    if (show >= 0) {
      flare(step);
      busy = true;
    }
    render();
    script += (performance.now() - began - script) * 0.05;
    if (ms && !baking) onFrame?.(ms);
    // the time of a frame counts only when the one before it was drawn too
    last = busy ? now : 0;
    if (busy) run();
  };

  /** New programs are made in the background; until they are ready the old picture stays. */
  const prepare = async () => {
    waiting = true;
    cancelAnimationFrame(frameId);
    frameId = 0;
    await renderer.compileAsync(scene, camera);
    waiting = false;
  };
  /** @type {IslandQuality | null} */
  let wanted = null;
  const applyQuality = async () => {
    while (wanted !== null && wanted !== quality && !stopped) {
      quality = wanted;
      const { shadow } = LEVELS[quality];
      const cast = shadow > 0;
      if (cast && sun.shadow.mapSize.x !== shadow) {
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
        sun.shadow.mapSize.set(shadow, shadow);
      }
      spotMaterial.opacity = cast ? 0.4 : 1;
      renderer.shadowMap.needsUpdate = cast;
      if (cast !== sun.castShadow) {
        sun.castShadow = cast;
        await prepare();
        if (stopped || lost) return;
      }
      if (resting) break; // it is drawn when the island is back
      // a new size empties the canvas: the next picture must come in the same moment
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LEVELS[quality].ratio));
      render();
      last = 0;
    }
    wanted = null;
    wake();
  };

  // ---- Fingers ----
  let holding = false;
  let aside = 0; // a large thing in hand: the finger is near its middle, not on its first cell
  let dragging = false;
  let hoverKey = '';
  const point = (/** @type {IslandCell | null} */ cell) => {
    const key = cell ? `${cell.x},${cell.y}` : '';
    if (key === hoverKey) return;
    hoverKey = key;
    onHover(cell);
  };
  /** @returns {IslandCell | null} */
  const cellAt = (/** @type {number} */ clientX, /** @type {number} */ clientY) => {
    const box = canvas.getBoundingClientRect();
    let cell = { x: -1, y: -1 };
    for (const l of /** @type {const} */ (['grass', 'sand'])) {
      const [x, z] = onGround(clientX - box.left, clientY - box.top, LEVEL[l]);
      cell = { x: Math.round(x - toWorld(model.size, 0) - aside), y: Math.round(z - toWorld(model.size, 0) - aside) };
      if (landOf(cell.x, cell.y) === l) return cell;
    }
    return landOf(cell.x, cell.y) ? cell : null;
  };
  /** A tap on a tall thing means the thing, not the ground behind it; with something in hand it means the ground. */
  const pickAt = (/** @type {number} */ clientX, /** @type {number} */ clientY) => {
    if (!holding) {
      const box = canvas.getBoundingClientRect();
      const { from, to } = ray(clientX - box.left, clientY - box.top);
      let nearest = Number.POSITIVE_INFINITY;
      let best = null;
      for (const item of model.placed) {
        if (!isMade(item)) continue;
        const { solid, spot: s } = shapeOf(item.thing, variant(item).look);
        const half = isWay(item.thing) ? 0.41 : Math.max(0.24, s * 0.82);
        const [x, z] = middleOf(model.size, item);
        const low = [x - half, heightOf(item), z - half];
        const high = [low[0] + half * 2, low[1] + solid.height, low[2] + half * 2];
        let [enter, leave] = [0, Number.POSITIVE_INFINITY];
        for (let i = 0; i < 3; i++) {
          const [a, b] = [(low[i] - from[i]) / to[i], (high[i] - from[i]) / to[i]];
          enter = Math.max(enter, Math.min(a, b));
          leave = Math.min(leave, Math.max(a, b));
        }
        if (enter < leave && enter < nearest) {
          nearest = enter;
          best = item;
        }
      }
      if (best) return { x: best.x, y: best.y };
    }
    return cellAt(clientX, clientY);
  };
  /** Goes on from where the camera is now. */
  const seize = () => {
    Object.assign(goal, eye);
    coast1 = 0;
  };
  const letGo = gestures(canvas, {
    grab() {
      seize();
      wake();
    },
    drag(dx, dy) {
      dragging = true;
      // the near shore goes with the finger
      const perPx = eye.far / focal() / (radius * 0.75);
      goal.a = eye.a -= dx * Math.max(perPx, 0.0022);
      goal.up += dy * 0.004;
      hold();
      eye.up = goal.up;
      wake();
    },
    drop(vx) {
      dragging = false;
      if (!calm) coast1 = clamp(-vx * Math.max(eye.far / focal() / (radius * 0.75), 0.0022), -0.006, 0.006);
      wake();
    },
    pinch(k, x, y, dx, dy) {
      dragging = false;
      seize();
      const box = canvas.getBoundingClientRect();
      const before = onGround(x - box.left - dx, y - box.top - dy, 0);
      goal.far = eye.far / k;
      hold();
      eye.far = goal.far;
      const after = onGround(x - box.left, y - box.top, 0);
      goal.x += before[0] - after[0];
      goal.z += before[1] - after[1];
      hold();
      eye.x = goal.x;
      eye.z = goal.z;
      wake();
    },
    tap(x, y) {
      dragging = false;
      const cell = pickAt(x, y);
      if (cell) onPick(cell);
    },
    hover(x, y) {
      point(pickAt(x, y));
      wake();
    },
    leave: () => point(null),
  });

  // ---- The page around ----
  let lostTimer = 0;
  const onLost = (/** @type {Event} */ e) => {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(frameId);
    frameId = last = 0;
    lostTimer = window.setTimeout(() => onFail('lost'), LOST);
  };
  const onRestored = async () => {
    window.clearTimeout(lostTimer);
    lost = false;
    await prepare();
    renderer.shadowMap.needsUpdate = sun.castShadow;
    wake();
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  const onHidden = () => {
    last = 0;
    if (document.hidden) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    } else wake();
  };
  document.addEventListener('visibilitychange', onHidden);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const onMotion = () => {
    calm = motion.matches;
    wake();
  };
  motion.addEventListener?.('change', onMotion);
  const watcher = new ResizeObserver(() => {
    if (resting || !measure()) return;
    if (waiting || lost || stopped) return;
    render();
    wake();
  });

  // ---- Evening and snow ----
  const wish = { dusk: 0, frost: 0 };
  /** Goes on towards the wish for so many ms. Only numbers change: nothing is built anew. */
  const weatherOn = (/** @type {number} */ ms) => {
    const go = (/** @type {{ value: number }} */ now, /** @type {number} */ to) => {
      const far = to - now.value;
      now.value = Math.abs(far) <= ms / SUNSET ? to : now.value + (Math.sign(far) * ms) / SUNSET;
    };
    go(dusk, wish.dusk);
    go(frost, wish.frost);
    const light = lightOf(dusk.value);
    const colour = (/** @type {any} */ to, /** @type {number[]} */ [r, g, b]) => to.setRGB(toLinear(r), toLinear(g), toLinear(b));
    colour(sun.color, light.sun);
    sun.intensity = light.sunPower;
    colour(sky.color, light.sky);
    colour(sky.groundColor, light.ground);
    sky.intensity = light.skyPower;
    glassMaterial.color.setRGB(0.74 - 0.55 * dusk.value, 0.95 - 0.55 * dusk.value, 1 - 0.35 * dusk.value);
  };
  const mood = (/** @type {IslandMood} */ { evening, snow }) => {
    wish.dusk = evening ? 1 : 0;
    wish.frost = snow ? 1 : 0;
  };
  if (firstMood) mood(firstMood);
  weatherOn(SUNSET);

  // ---- The first picture ----
  root.append(canvas);
  for (const _ of surveying()) await breath();
  bakeFor(45); // a small town is complete in the first picture
  await breath();
  sendBlock(); // so that its shader is the right one, whatever stands there
  pave();
  await breath();
  populate();
  await breath();
  measure();
  await breath();
  goal.far = eye.far = homeFar;
  sun.castShadow = true;
  sun.shadow.mapSize.set(LEVELS[quality].shadow, LEVELS[quality].shadow);
  spotMaterial.opacity = 0.4;
  if (!calm) {
    // it glides in: a little farther and turned at first
    eye.far = homeFar * 1.3;
    eye.a -= 0.5;
    eye.up += 0.12;
  }
  // hidden meshes count too: their programs are ready before they are needed
  await prepare();
  renderer.shadowMap.needsUpdate = true;
  // the ghost is drawn once under the island: the first thing in hand must not wait for the graphics card
  const later = [ghost, plate, circle, hearts, folk, sparks];
  for (const mesh of later) {
    mesh.visible = true;
    mesh.position.y = -3;
  }
  hearts.count = folk.count = sparks.count = 1;
  render();
  for (const mesh of later) mesh.visible = false;
  hearts.position.y = folk.position.y = sparks.position.y = 0;
  folk.count = sparks.count = 0;
  ready = true;
  watcher.observe(root);
  wake();
  bake();

  return {
    kind: '3d',
    update(next) {
      const old = model;
      model = next;
      const grown = old.size !== next.size || (old.land !== next.land && old.land.join() !== next.land.join());
      if (grown) {
        // the middle stays the middle: the camera goes back until the whole new island is seen
        const { far } = eye;
        survey();
        measure();
        Object.assign(goal, { far: homeFar, x: 0, z: 0 });
        eye.far = far;
        if (calm) Object.assign(eye, { far: homeFar, x: 0, z: 0 });
      }
      if (!calm) {
        const before = new Map(old.placed.map((item) => [item.id, item]));
        const same = (/** @type {number} */ a, /** @type {number} */ b) => toWorld(old.size, a) === toWorld(next.size, b);
        for (const item of next.placed) {
          const was = before.get(item.id);
          if (!isWay(item.thing) && !(was && same(was.x, item.x) && same(was.y, item.y) && was.turn === item.turn)) bounce.set(item.id, 0);
        }
      }
      // one new building is made at once, a whole town in pieces
      if (!baking && unmade().length < 3) bakeFor(1000);
      populate();
      wake();
      bake();
    },
    /** `id` = which of these things it is: a house in hand has the look it will have on the island. */
    ghost(cell, thing, turn = 0, ok = false, reach = 0, id = '') {
      holding = !!thing;
      const span = thing ? spanOf(thing) : 1;
      aside = (span - 1) * 0.3;
      plate.visible = !!cell;
      ghost.visible = !!cell && !!thing;
      circle.visible = !!cell && reach > 0;
      if (cell) {
        const [x, z] = middleOf(model.size, { thing, ...cell });
        const y = heightOf(cell);
        plate.geometry = plates[span - 1][thing && !ok ? 'bad' : 'good'];
        plate.position.set(x, y + (thing && isWay(thing) ? 0.052 : 0.014), z);
        plateMaterial.color.set(!thing ? '#ffffff' : ok ? COLORS.good : COLORS.bad);
        if (reach > 0) {
          // a little wider: a house exactly so far away stands inside
          const wide = reach + 0.45 + (span - 1) / 2;
          circle.scale.set(wide, 1, wide);
          circle.position.set(x, LEVEL.grass + 0.06, z);
        }
        if (thing) {
          const flat = thing === 'road';
          const { arms, climbs } = joinsOf(joined, landOf, cell);
          const form = formOf({ thing, id, turn }, arms);
          // over the things that stand there, not inside them
          let base = 0;
          for (const item of model.placed) {
            const [dx, dy] = [item.x - cell.x, item.y - cell.y];
            const wide = spanOf(item.thing);
            if (dx > -wide && dx < span && dy > -wide && dy < span)
              base = Math.max(base, 0.12, shapeOf(item.thing, variant(item).look).solid.height);
          }
          floats = !flat;
          ghostY = y + (flat ? 0.012 : thing === 'bridge' ? 0.04 : 0.12) + base;
          ghost.rotation.y = flat ? 0 : form.angle;
          const shape = flat ? roadShape(arms, climbs, 0.17) : form.shape.whole;
          ghost.geometry = geometryFor(shape, () => shape);
          ghost.position.set(x, ghostY, z);
          ghost.setColorAt(0, dyeOf(form.tint));
          ghost.instanceColor.needsUpdate = true;
          ghostMaterial.color.set(!ok ? '#ff9a90' : floats ? '#d9ffe0' : '#f4fff6');
          ghostMaterial.emissive.set(!ok ? '#8a1512' : floats ? '#0c5a2a' : '#0a2c16');
        }
      }
      wake();
    },
    turn(direction) {
      coast1 = 0;
      goal.a += direction * QUARTER;
      wake();
    },
    zoom(direction) {
      coast1 = 0;
      goal.far /= direction > 0 ? 1.3 : 1 / 1.3;
      hold();
      wake();
    },
    home() {
      coast1 = 0;
      const rounds = Math.round((goal.a - CAMERA.around) / TAU);
      Object.assign(goal, { a: CAMERA.around + rounds * TAU, up: homeUp, far: homeFar, x: 0, z: 0 });
      wake();
    },
    setQuality(q) {
      const working = wanted !== null;
      wanted = q;
      if (!working) applyQuality();
    },
    spin(on) {
      spinning = on;
      seize();
      wake();
    },
    info() {
      const debug = context.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(context.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : context.RENDERER) ?? '');
      return { gpu, dpr: renderer.getPixelRatio(), ...seen };
    },
    destroy() {
      stopped = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(lostTimer);
      letGo();
      watcher.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      document.removeEventListener('visibilitychange', onHidden);
      motion.removeEventListener?.('change', onMotion);
      for (const mesh of crowds.values()) mesh.dispose();
      blockMesh.geometry.dispose();
      trimMesh.geometry.dispose();
      glows?.dispose();
      land.geometry.dispose();
      seaMaterial.uniforms.shore.value?.dispose();
      sun.dispose();
      for (const x of owned) x.dispose();
      renderer.dispose();
      context.getExtension('WEBGL_lose_context')?.loseContext(); // the browser allows only a few at a time
      canvas.width = canvas.height = 1;
      canvas.remove();
    },
    cellAt,
    screenOf(cell, up = 0) {
      const box = canvas.getBoundingClientRect();
      const [u, v] = middleOf(model.size, standsOn(cell) ?? cell);
      const [x, y] = project(u, heightOf(cell) + up, v);
      return { x: box.left + x, y: box.top + y };
    },
    facing: () => /** @type {0 | 1 | 2 | 3} */ (((Math.round(eye.a / QUARTER) % 4) + 4) % 4),
    still: () =>
      !dragging &&
      !coast1 &&
      !bounce.size &&
      !waiting &&
      !baking &&
      dusk.value === wish.dusk &&
      frost.value === wish.frost &&
      Object.keys(eye).every((k) => eye[k] === goal[k]),
    rest(on) {
      if (resting === on) return;
      resting = on;
      last = 0;
      cancelAnimationFrame(frameId);
      frameId = 0;
      if (on || lost || stopped) return;
      measure();
      if (!waiting) render();
      wake();
    },
    cheer(cell) {
      const item = standsOn(cell);
      const high = item ? shapeOf(item.thing, variant(item).look).solid.height : 0.2;
      const [x, z] = middleOf(model.size, item ?? cell);
      const y = heightOf(cell) + high;
      for (let i = 0; i < (calm ? 1 : HEARTS); i++) love.push({ x, y, z, i, t: 0 });
      // the thing is glad too: it is squeezed and stands again
      if (item && !isWay(item.thing) && !calm) bounce.set(item.id, BOUNCE * 0.38);
      wake();
    },
    people(next) {
      walkers = next;
      gait.fill(0);
      if (walkers) stroll(0);
      else {
        folk.count = 0;
        folk.visible = false;
      }
      wake();
    },
    mood(next) {
      mood(next);
      wake();
    },
    fireworks() {
      show = 0;
      wake();
    },
    script: () => script,
    shadowCalls: () => shadowCalls,
  };
};
