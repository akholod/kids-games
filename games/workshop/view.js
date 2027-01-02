// The 3D scene: bench, wall, torch, camera, fingers. It knows how things look and move, not what is allowed (torch.js, game.js).
// It draws only when something changes. Nothing is made anew per frame.
// @ts-check

import { makeBakery, SUN } from './bake.js';
import { airBeam, BALL_R, dust, glow, lightNumbers, lit, studio, WALL_Z } from './light.js';
import { makeMaterials } from './materials.js';
import { createPace, LEVELS, lower, PLAIN, saveLevel, savedLevel, TOP } from './pace.js';
import { mat as matPicture, places as placesPicture } from './paint.js';
import { AXIS_Y, CURRENT, JOINT_Y, LED_X, makeBall, makeParts, makeStand, NOSE_X } from './parts.js';
import { makePost } from './post.js';
import { setDetail, slab, toGeometry } from './shapes.js';
import { HOST, isBattery, PARTS, STACKS } from './torch.js';

/** @typedef {import('./torch.js').PartId} PartId */
/** @typedef {'look' | 'spread' | 'current' | 'off' | 'build'} Mode */
/** @typedef {{ x: number, y: number, size: number, seen: boolean, across?: boolean }} Spot a place on the screen, px of the page part with the scene */

const TAU = Math.PI * 2;
const FOV = 26;
const MAT = 0.12; // its height
const EXPOSURE = 0.92;
const ENOUGH = 17; // ms for the heaviest picture, the card waited for: more is too slow
const FAST_CARD = 40; // ms for the first middle-sized picture: a card that needs more gets the small ones and the plain set at once
const LEAN = 0.15; // the torch looks up a little when it shines
const DUST_REST = 14_000; // ms without a touch: the dust stands still and nothing is drawn any more
/** Parts that leave through the nose. */
const FRONT = new Set(['ring', 'glass', 'oring', 'reflector', 'insulator', 'heatsink', 'led']);
/** Which way a part leaves what holds it, along the axis of its holder. @type {Record<string, 1 | -1>} */
const WAY = {
  ring: 1,
  glass: 1,
  oring: 1,
  reflector: 1,
  insulator: 1,
  heatsink: 1,
  led: 1,
  driver: -1,
  battery1: -1,
  battery2: -1,
  cap: -1,
  spring: 1,
  switch: 1,
  boot: 1,
};
const SCREWS = new Set(['ring', 'cap']);
/** Without a shadow of their own on the plain level: the dark spot under them is enough. */
const SMALL = new Set(['glass', 'oring', 'insulator', 'led', 'driver', 'spring', 'switch']);
/** Holders first: a part follows what it sits in. @type {PartId[]} */
const ORDER = ['body', 'heatsink', 'cap', ...PARTS.filter((id) => !['body', 'heatsink', 'cap'].includes(id))];
/** How far a part goes along the axis before it is free. @type {Record<string, number>} */
const CLEAR = {
  ring: 1.9,
  glass: 1.1,
  oring: 1.2,
  reflector: 2.5,
  insulator: 2.5,
  heatsink: 4,
  led: 0.9,
  driver: 1,
  cap: 1.9,
  battery2: 6,
  battery1: 11,
  spring: 1.9,
  switch: 2.9,
  boot: 3,
};
/** Gap between the parts when they are pulled apart, cm. */
const GAP = 0.46;
/** How dark the bench is under a part that lies on it, 0.8 when not said. @type {Record<string, number>} */
const HEAVINESS = { glass: 0.12, ring: 0.42, spring: 0.42, oring: 0.3, insulator: 0.5 };
/** Size of the place on the mat: [width, depth, round]. @type {Record<string, [number, number, boolean]>} */
const PLACE = {
  ring: [3.8, 3.8, true],
  glass: [3.35, 3.35, true],
  oring: [3.35, 3.35, true],
  reflector: [3.25, 3.25, true],
  insulator: [2.45, 2.45, true],
  led: [2.4, 2.4, true],
  heatsink: [2.7, 2.7, true],
  driver: [2.05, 2.05, true],
  battery1: [5.5, 1.95, false],
  battery2: [5.5, 1.95, false],
  spring: [1.75, 1.75, true],
  switch: [2.25, 2.25, true],
  boot: [2.25, 2.25, true],
  cap: [2.85, 2.85, true],
};
/** Rows of loose parts, from the torch to the child; `sides` = batteries stand left and right of them.
 * @type {Record<string, { rows: PartId[][], z: number, sides?: boolean, tight?: boolean }>} */
const TABLES = {
  wide: {
    rows: [
      ['cap', 'reflector', 'oring', 'glass', 'ring'],
      ['boot', 'switch', 'spring', 'insulator', 'driver', 'heatsink', 'led'],
      ['battery2', 'battery1'],
    ],
    z: 2.7,
  },
  tall: {
    rows: [
      ['oring', 'glass', 'ring'],
      ['cap', 'reflector', 'heatsink', 'led'],
      ['boot', 'switch', 'spring', 'insulator', 'driver'],
      ['battery2', 'battery1'],
    ],
    z: 2.7,
  },
  // phones standing: every millimetre counts; `low` = there is less height than width
  phone: {
    rows: [
      ['oring', 'glass', 'ring'],
      ['cap', 'reflector', 'heatsink', 'led'],
      ['boot', 'switch', 'spring', 'insulator', 'driver'],
      ['battery2', 'battery1'],
    ],
    z: 2.7,
    tight: true,
  },
  low: {
    rows: [
      ['oring', 'glass', 'ring', 'reflector'],
      ['cap', 'heatsink', 'insulator', 'led', 'boot', 'switch'],
      ['battery2', 'spring', 'driver', 'battery1'],
    ],
    z: 2.7,
    tight: true,
  },
  flat: {
    rows: [
      ['cap', 'reflector', 'oring', 'glass', 'ring'],
      ['boot', 'switch', 'spring', 'insulator', 'driver', 'heatsink', 'led'],
    ],
    z: 2.7,
    sides: true,
  },
};
/** Where the eye stands: [turn of the torch, height of the eye]. @type {Record<string, Record<string, [number, number]>>} */
const VIEWS = {
  wide: { look: [-0.92, 0.27], spread: [-0.3, 0.34], current: [-0.12, 0.25], off: [-0.2, 0.7], build: [-0.2, 0.7], lit: [0.62, 0.17] },
  tall: { look: [-1.0, 0.36], spread: [-1.1, 0.8], current: [-0.62, 0.46], off: [-0.5, 0.86], build: [-0.5, 0.86], lit: [1.12, 0.22] },
  phone: { look: [-1.0, 0.36], spread: [-1.1, 0.8], current: [-0.62, 0.46], off: [-0.4, 0.7], build: [-0.4, 0.7], lit: [1.12, 0.22] },
  low: { look: [-0.95, 0.34], spread: [-0.95, 0.72], current: [-0.5, 0.42], off: [-0.35, 0.68], build: [-0.35, 0.68], lit: [1.0, 0.2] },
  flat: { look: [-0.7, 0.26], spread: [-0.14, 0.32], current: [-0.06, 0.24], off: [-0.12, 0.74], build: [-0.12, 0.74], lit: [0.42, 0.13] },
};

const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ k) => a + (b - a) * k;
const ease = (/** @type {number} */ k) => (k < 0.5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2);
const easeOut = (/** @type {number} */ k) => 1 - (1 - k) ** 3;

/** The way of the current in the torch, evenly spaced points: x, y, z. */
const currentPath = () => {
  // round corners: every line is cut twice
  let P = CURRENT.slice(0, -1);
  for (let k = 0; k < 2; k++)
    P = P.flatMap(([x, y], i) => {
      const [u, v] = P[(i + 1) % P.length];
      const cut = Math.min(0.25, 0.3 / (Math.hypot(u - x, v - y) || 1));
      return [
        [x + (u - x) * cut, y + (v - y) * cut],
        [u - (u - x) * cut, v - (v - y) * cut],
      ];
    });
  P.push(P[0]);
  const far = [0];
  for (let i = 1; i < P.length; i++) far.push(far[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const total = far[far.length - 1];
  const n = 1200;
  const out = new Float32Array(n * 3);
  for (let i = 0, j = 0; i < n; i++) {
    const at = (i / n) * total;
    while (far[j + 1] < at) j++;
    const k = (at - far[j]) / (far[j + 1] - far[j] || 1);
    for (let c = 0; c < 2; c++) out[i * 3 + c] = mix(P[j][c], P[j + 1][c], k);
  }
  return { out, n, total };
};

/** @param {any} THREE @param {HTMLElement} root @param {HTMLCanvasElement} canvas @param {WebGL2RenderingContext} context
 * @param {'high' | 'low' | null} forced a level chosen by hand (?quality=)
 * @param {{ onTap(id: PartId | null): void, onDrop(id: PartId): void, onTurn(): void, onFrame(): void, onLost(lost: boolean): void }} on */
export const createView = async (THREE, root, canvas, context, forced, on) => {
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  // to ask for the errors of a shader stops everything until it is compiled: only when somebody reads them (?stats)
  renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('stats');
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  /** Waits until the card has done all its work. Without it the page would look ready while the card is busy for seconds more. */
  const settle = async () => {
    const fence = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
    context.flush();
    for (let i = 0; fence && i < 5000; i++) {
      await new Promise((go) => setTimeout(go, i ? 4 : 0));
      if (context.clientWaitSync(fence, 0, 0) !== context.TIMEOUT_EXPIRED) break;
    }
    context.deleteSync(fence);
  };
  const dpr = window.devicePixelRatio || 1;
  // the level: by hand, as this device settled last time, or measured
  const known = forced ? (forced === 'low' ? PLAIN : TOP) : savedLevel();
  let level = known ?? TOP;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 3, 220);
  const numbers = lightNumbers(THREE);
  const twins = new Map(); // shapes that use the points of a part: its golden line and its amber copy
  const maps = makeBakery(THREE, renderer, sharp, settle);
  const card = known === null ? await maps.weigh() : 0; // ms
  if (known === null && card > FAST_CARD) level = PLAIN;
  let high = LEVELS[level].high;
  if (!high) maps.shrink();
  const most = high ? 2048 : 1024; // px of the painted mat
  await maps.run();
  Object.assign(numbers.wkGrime, { value: maps.grime });
  numbers.wkWallSlope.value = maps.wallSlope;
  numbers.wkWallShade.value = maps.wallShade;
  const mirrorSize = high ? 512 : 256;
  let sky = studio(THREE, renderer, maps, mirrorSize);
  scene.environment = sky.texture;
  const sun = new THREE.DirectionalLight('#fff0d8', 2.6);
  sun.position.set(...SUN);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(LEVELS[level].shadow);
  Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 17, bottom: -17, near: 5, far: 65 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 3.4;
  scene.add(sun, sun.target);
  await settle();

  // ---- Things ----
  const texture = (/** @type {HTMLCanvasElement} */ c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = sharp;
    return t;
  };
  const m = makeMaterials(THREE, numbers, sharp, maps);
  for (const x of [m.glass, m.glassEdge]) x.envMap = sky.texture;
  m.setLevel(high);
  const POINTS = 0.6; // of the plain set
  if (!high) setDetail(POINTS);
  const parts = makeParts(THREE, m);
  setDetail(1);
  await settle();
  const stand = makeStand(THREE, m);
  const football = makeBall(THREE, m);
  scene.add(football);
  const turner = new THREE.Group(); // turns with the finger
  const leaner = new THREE.Group(); // leans on the joint
  leaner.position.y = JOINT_Y;
  leaner.add(stand.clamp);
  turner.add(stand.foot, leaner);
  scene.add(turner);
  for (const id of PARTS) scene.add(parts[id].group);

  await settle();
  const bench = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    lit(
      new THREE.MeshStandardMaterial({ map: maps.wood, normalMap: maps.woodSlope, roughness: 0.52, metalness: 0, dithering: true }),
      numbers,
      { kind: 'bench' },
    ),
  );
  {
    const [w, z0, z1] = [160, WALL_Z, 45];
    const s = [-w / 2, 0, z0, w / 2, 0, z0, -w / 2, 0, z1, w / 2, 0, z1];
    bench.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(s), 3));
    bench.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    const k = 24;
    bench.geometry.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array([0, -z0 / k, w / k, -z0 / k, 0, -z1 / k, w / k, -z1 / k]), 2),
    );
  }
  bench.receiveShadow = true;
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    lit(new THREE.MeshStandardMaterial({ map: maps.wall, dithering: true }), numbers, { kind: 'wall' }),
  );
  {
    const [w, h] = [75, 60];
    back.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([-w, h, WALL_Z, w, h, WALL_Z, -w, 0, WALL_Z, w, 0, WALL_Z]), 3),
    );
    back.geometry.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array([0.5 - w / 90, h / 45, 0.5 + w / 90, h / 45, 0.5 - w / 90, 0, 0.5 + w / 90, 0]), 2),
    );
  }
  back.receiveShadow = true;
  scene.add(bench, back);
  await settle();
  const cloth = new THREE.Mesh(
    new THREE.BufferGeometry(),
    lit(
      new THREE.MeshStandardMaterial({
        roughness: 0.66,
        metalness: 0,
        normalMap: maps.woodSlope,
        normalScale: new THREE.Vector2(0.12, 0.12),
        dithering: true,
      }),
      numbers,
      { kind: 'bench' },
    ),
  );
  cloth.receiveShadow = true;
  cloth.castShadow = true;
  scene.add(cloth);
  // the printed places are seen only when parts can lie there
  const printed = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
  printed.geometry.rotateX(-Math.PI / 2);
  scene.add(printed);

  // soft dark spots under things that touch the bench
  const SPOTS = PARTS.length + 4;
  const spotShape = new THREE.PlaneGeometry(2, 2);
  spotShape.rotateX(-Math.PI / 2);
  const spotLook = new THREE.InstancedBufferAttribute(new Float32Array(SPOTS * 4), 4);
  spotLook.setUsage(THREE.DynamicDrawUsage);
  spotShape.setAttribute('look', spotLook);
  const spots = new THREE.InstancedMesh(
    spotShape,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 look; varying vec2 at; varying vec4 v; void main() { v = look; at = position.xz * (look.xy + look.z); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(at.x, 0.0, at.y, 1.0); }`,
      fragmentShader: `varying vec2 at; varying vec4 v; void main() { float r = min(v.x, v.y); vec2 d = abs(at) - (v.xy - r); float far = length(max(d, 0.0)) - r; float k = 1.0 - smoothstep(-v.z * 0.9, v.z, far); gl_FragColor = vec4(0.004, 0.005, 0.008, k * k * v.w); }`,
    }),
    SPOTS,
  );
  spots.frustumCulled = false;
  spots.renderOrder = 1;
  scene.add(spots);

  const beam = airBeam(THREE, numbers);
  const shine = glow(THREE);
  const motes = dust(THREE, numbers);
  scene.add(beam.outside, beam.inside, shine, motes);

  // lights of the current
  const path = currentPath();
  const BEADS = 46;
  const LINE = 420; // small still points under them: the way itself
  const beadShape = new THREE.BufferGeometry();
  const beadAt = new THREE.BufferAttribute(new Float32Array((LINE + BEADS) * 3), 3);
  beadAt.setUsage(THREE.DynamicDrawUsage);
  beadShape.setAttribute('position', beadAt);
  const beadBig = new Float32Array(LINE + BEADS).fill(1, LINE);
  beadShape.setAttribute('big', new THREE.BufferAttribute(beadBig, 1));
  for (let i = 0; i < LINE; i++) {
    const j = Math.floor((i / LINE) * path.n) * 3;
    beadAt.setXYZ(i, path.out[j], path.out[j + 1], path.out[j + 2]);
  }
  const beads = new THREE.Points(
    beadShape,
    new THREE.ShaderMaterial({
      uniforms: { size: { value: 1 }, power: { value: 0 } },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      vertexShader: `attribute float big; varying float kind; uniform float size; void main() { kind = big; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = clamp(size * mix(0.16, 0.62, big) / -p.z, mix(2.0, 9.0, big), 80.0); }`,
      fragmentShader: `varying float kind; uniform float power; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (kind < 0.5) { gl_FragColor = vec4(1.3, 0.55, 0.03, (1.0 - smoothstep(0.5, 1.0, r)) * 0.55 * power);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        return; } float core = 1.0 - smoothstep(0.3, 0.42, r); float halo = pow(max(0.0, 1.0 - r), 2.0);
        gl_FragColor = vec4(mix(vec3(1.0, 0.5, 0.03), vec3(2.6, 2.3, 1.3), core), max(core, halo * 0.8) * power);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  beads.frustumCulled = false;
  beads.renderOrder = 25;
  beads.visible = false;
  beads.position.y = AXIS_Y - JOINT_Y;
  leaner.add(beads);

  // a golden line around the chosen part, an amber shape where one is missing
  const edge = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { px: { value: new THREE.Vector2() } },
    vertexShader: `uniform vec2 px; void main() { vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vec2 n = (projectionMatrix * modelViewMatrix * vec4(normal, 0.0)).xy; p.xy += normalize(n + 1e-5) * px * p.w; p.z += 0.0004 * p.w; gl_Position = p; }`,
    fragmentShader: `void main() { gl_FragColor = vec4(1.6, 0.8, 0.09, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const ghostLook = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false, // it is seen through the body
    uniforms: { power: { value: 0 } },
    vertexShader: `varying vec3 n; varying vec3 e; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 n; varying vec3 e; uniform float power; void main() { float rim = 1.0 - abs(dot(normalize(n), normalize(e))); gl_FragColor = vec4(1.6, 0.7, 0.05, (0.25 + 0.7 * rim * rim) * power);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  /** @type {Record<string, { edge: any, ghost: any }>} */
  const marks = {};
  for (const id of PARTS) {
    const [e, g] = [new THREE.Group(), new THREE.Group()];
    for (const mesh of parts[id].meshes) {
      if (!mesh.castShadow) continue;
      const line = new THREE.Mesh(mesh.geometry, edge);
      e.add(line);
      const ghost = new THREE.Mesh(mesh.geometry, ghostLook);
      ghost.renderOrder = 15;
      twins.set(mesh, [line, ghost]);
      g.add(ghost);
    }
    e.visible = g.visible = false;
    parts[id].group.add(e);
    g.position.set(parts[id].x, AXIS_Y - JOINT_Y, 0);
    leaner.add(g);
    marks[id] = { edge: e, ghost: g };
  }
  // ---- State of the picture ----
  let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** @type {Mode} */
  let mode = 'look';
  let shape = 'wide';
  let [width, height] = [1, 1];
  /** Free space from every side: now and wanted. */
  const frame = { left: 0, top: 0, right: 0, bottom: 0 };
  const frameTo = { left: 0, top: 0, right: 0, bottom: 0 };
  let framed = false;
  /** What moves softly: [now, wanted, speed, small enough]. */
  const soft = /** @type {Record<string, [number, number, number, number]>} */ ({
    turn: [-0.62, -0.62, 9, 1e-4],
    rise: [0.3, 0.3, 9, 1e-4],
    zoom: [1, 1, 10, 1e-4],
    spread: [0, 0, 11, 1e-4],
    lean: [0, 0, 6, 1e-4],
    dark: [0, 0, 5, 1e-3],
    power: [0, 0, 13, 1e-3],
    wide: [0, 0, 20, 1e-3],
    xray: [0, 0, 7, 1e-3],
    beads: [0, 0, 8, 1e-3],
    ghost: [0, 0, 9, 1e-3],
    twist: [0, 0, 6, 1e-3], // the cap a little back
    press: [0, 0, 26, 1e-3],
    out: [0, 0, 5, 1e-3], // 1 = the bench with the loose parts is in view
    show: [0, 0, 4, 1e-3], // 1 = the view of the light on the wall
    focus: [0, 0, 7, 1e-3], // the chosen part comes to the middle when the eye is near
  });
  const S = (/** @type {string} */ k) => soft[k][0];
  const want = (/** @type {string} */ k, /** @type {number} */ v) => {
    soft[k][1] = v;
    if (calm) soft[k][0] = v;
    wake();
  };
  /** Where every part is: s = 0 in its place, 1 free at `far`; `rest` = its place on the mat. */
  const state = Object.fromEntries(
    PARTS.map((id) => [
      id,
      {
        s: 0,
        spin: 0,
        flipped: 0,
        far: { p: new THREE.Vector3(), q: new THREE.Quaternion() },
        rest: { p: new THREE.Vector3(), q: new THREE.Quaternion() },
        from: { p: new THREE.Vector3(), q: new THREE.Quaternion() },
        busy: false,
        across: false,
        held: false,
        free: 0, // when the way for the next part is clear, ms of `clock`
      },
    ]),
  );
  /** @type {PartId | null} */
  let chosen = null;
  let running = false; // the current
  let beadTime = 0;
  let dustLeft = 0;
  let shadowOld = true;

  // ---- Movements ----
  /** @type {{ t: number, ms: number, step: (k: number) => void, end?: () => void }[]} */
  const moves = [];
  const play = (
    /** @type {number} */ ms,
    /** @type {(k: number) => void} */ step,
    /** @type {(() => void) | undefined} */ end = undefined,
  ) => {
    if (calm) ms = 1;
    moves.push({ t: 0, ms, step, end });
    wake();
  };

  const X = new THREE.Vector3(1, 0, 0);
  const Y = new THREE.Vector3(0, 1, 0);
  const Z = new THREE.Vector3(0, 0, 1);
  const [v1, v2, v3] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [q1, q2, q3] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  const axisTurn = new THREE.Quaternion();
  const m4 = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);

  /** A point of the torch's axis in the room. @param {number} x @param {any} out */
  const onAxis = (x, out) =>
    out
      .set(x, AXIS_Y - JOINT_Y, 0)
      .applyQuaternion(axisTurn)
      .setY(out.y + JOINT_Y);
  /** What holds the part: its middle and turn. */
  const place = (/** @type {PartId} */ id) => {
    const part = parts[id];
    const st = state[id];
    const way = WAY[id] ?? 1;
    const first = SCREWS.has(id) ? 0.56 : 0.42;
    const k = Math.min(1, st.s / first);
    let along = (CLEAR[id] ?? 0) * ease(k);
    let spin = 0;
    if (SCREWS.has(id)) {
      // the thread first: some turns for a centimetre, then it goes away freely
      const u = Math.min(1, k / 0.72);
      const w = Math.max(0, (k - 0.72) / 0.28);
      const free = 0.9;
      along = free * (u * u * (3 - 2 * u)) + (CLEAR[id] - free) * w * w;
      spin = -way * u * u * (3 - 2 * u) * TAU * 3;
      if (!st.s) spin = -way * S('spread') * TAU * 1.5;
      if (id === 'cap' && !st.s) {
        along += S('twist') * 0.16;
        spin += S('twist') * TAU * 0.7;
      }
    }
    const host = HOST[id];
    const spread = S('spread');
    if (!host || host === 'body') {
      onAxis(part.x + way * along + SPREAD[id] * spread, part.group.position);
      v3.copy(part.group.position);
      q2.copy(axisTurn);
    } else {
      const holder = parts[host];
      const from = part.x - holder.x + way * along + (SPREAD[id] - SPREAD[host]) * spread + (id === 'boot' ? S('press') * 0.05 : 0);
      q2.copy(holder.group.quaternion);
      part.group.position.set(from, 0, 0).applyQuaternion(q2).add(holder.group.position);
    }
    q1.setFromAxisAngle(X, spin);
    if (st.flipped) q1.premultiply(q3.setFromAxisAngle(Y, st.flipped * Math.PI));
    part.group.quaternion.copy(q2).multiply(q1);
    if (st.s > first) {
      const w = ease((st.s - first) / (1 - first));
      const lift = Math.sin(Math.PI * Math.min(1, w * 1.02)) * 1.6;
      part.group.position.lerp(st.far.p, w).setY(part.group.position.y + (st.held ? 0 : lift));
      part.group.quaternion.slerp(st.far.q, w);
    }
  };
  /** Distance from its own place when all is pulled apart, on the axis of the torch. @type {Record<string, number>} */
  const SPREAD = { body: 0 };
  {
    const { x, half } = parts.body;
    let at = x + half + GAP;
    for (const id of /** @type {PartId[]} */ (['driver', 'heatsink', 'led', 'insulator', 'reflector', 'oring', 'glass', 'ring'])) {
      SPREAD[id] = at - (parts[id].x - parts[id].half);
      at += parts[id].half * 2 + GAP;
    }
    at = x - half - GAP;
    for (const id of /** @type {PartId[]} */ (['battery1', 'battery2', 'spring', 'switch', 'boot', 'cap'])) {
      SPREAD[id] = at - (parts[id].x + parts[id].half);
      at -= parts[id].half * 2 + GAP;
    }
  }

  // ---- The table ----
  const matMiddle = new THREE.Vector3();
  const matSize = [1, 1];
  const setTable = () => {
    const { rows, z: z0, sides, tight } = TABLES[shape];
    /** @type {{ x: number, z: number, w: number, d: number, round: boolean }[]} */
    const list = [];
    const put = (
      /** @type {PartId} */ id,
      /** @type {number} */ x,
      /** @type {number} */ z,
      /** @type {number} */ w,
      /** @type {number} */ d,
    ) => {
      const st = state[id];
      st.rest.p.set(x, MAT + restHeight(id) + 0.01, z);
      st.across = !!sides && isBattery(id);
      restTurn(id);
      list.push({ x, z, w, d, round: PLACE[id][2] });
      if (st.s === 1 && !st.busy) {
        st.far.p.copy(st.rest.p);
        st.far.q.copy(st.rest.q);
      }
    };
    let z = z0;
    let widest = 0;
    for (const row of rows) {
      const gap = tight ? 0.2 : 0.3;
      const deep = Math.max(...row.map((id) => PLACE[id][1]));
      const full = row.reduce((sum, id) => sum + PLACE[id][0], gap * (row.length - 1));
      widest = Math.max(widest, full);
      let x = -full / 2;
      for (const id of row) {
        const [w, d] = PLACE[id];
        put(id, x + w / 2, z + deep / 2, w, d);
        x += w + gap;
      }
      z += deep + (tight ? 0.15 : 0.25);
    }
    if (sides) {
      const [d, w] = PLACE.battery1;
      put('battery2', -widest / 2 - w / 2 - 0.5, (z0 + z) / 2, w, d);
      put('battery1', widest / 2 + w / 2 + 0.5, (z0 + z) / 2, w, d);
      widest += w * 2 + 1;
    }
    const cx = 0;
    const [least, edge1] = tight ? [7.6, 0.9] : [9.5, 1.5];
    const [l, r] = [Math.min(-least, cx - widest / 2 - edge1), Math.max(least, cx + widest / 2 + edge1)];
    const [t, b] = [Math.min(-4.6, z0 - 1.5), Math.max(4.6, z + 1.1)];
    matMiddle.set((l + r) / 2, 0, (t + b) / 2);
    [matSize[0], matSize[1]] = [r - l, b - t];
    for (const s of list) {
      s.x -= matMiddle.x;
      s.z -= matMiddle.z;
    }
    cloth.geometry.dispose();
    cloth.geometry = toGeometry(THREE, slab(r - l, b - t, MAT, 0.9, 0.06));
    cloth.position.copy(matMiddle);
    cloth.material.map?.dispose();
    const first = !cloth.material.map;
    cloth.material.map = texture(matPicture(r - l, b - t, most));
    printed.material.map?.dispose();
    printed.material.map = texture(placesPicture(r - l, b - t, list, most));
    printed.scale.set(r - l, 1, b - t);
    printed.position.set(matMiddle.x, MAT + 0.008, matMiddle.z);
    if (first) cloth.material.needsUpdate = printed.material.needsUpdate = true;
    const standing = shape !== 'wide' && shape !== 'flat';
    football.position.set(standing ? 7.6 : 15.2, BALL_R, standing ? -11.4 : -9.6);
    numbers.wkBall.value.copy(football.position);
    shadowOld = true;
  };
  /** How a part lies on the mat: rings and discs face up, the tail parts stand on their open end, batteries lie. */
  const restTurn = (/** @type {PartId} */ id) => {
    const { rest, flipped, across } = state[id];
    if (isBattery(id)) rest.q.setFromAxisAngle(Y, flipped * Math.PI + (across ? Math.PI / 2 : 0.03));
    // the block lies on its side and shows its LED: its parts leave to the left and to the right
    else if (id === 'heatsink') rest.q.setFromAxisAngle(Y, -0.55).multiply(q3.setFromAxisAngle(X, 0.3));
    else rest.q.setFromAxisAngle(Z, id === 'switch' || id === 'boot' ? -Math.PI / 2 : Math.PI / 2);
  };
  /** The middle of a lying part over the mat. */
  const restHeight = (/** @type {PartId} */ id) => (isBattery(id) || id === 'heatsink' ? parts[id].r : parts[id].half);

  // ---- The eye ----
  const corners = new Float32Array(3 * 200);
  let count = 0;
  const corner = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    corners[count++] = x;
    corners[count++] = y;
    corners[count++] = z;
  };
  const box = { l: 0, r: 0, t: 0, b: 0, focal: 1 };
  /** The box of the corners on the screen from the distance `far`; the eye looks at (0, 3, 0) from the front. */
  const measure = (/** @type {number} */ far, /** @type {number} */ sin, /** @type {number} */ cos) => {
    box.l = box.t = 1e9;
    box.r = box.b = -1e9;
    for (let i = 0; i < count; i += 3) {
      const y = corners[i + 1] - 3;
      const z = corners[i + 2];
      const k = box.focal / Math.max(1, far - (z * cos + y * sin));
      const sx = corners[i] * k;
      const sy = -(y * cos - z * sin) * k;
      if (sx < box.l) box.l = sx;
      if (sx > box.r) box.r = sx;
      if (sy < box.t) box.t = sy;
      if (sy > box.b) box.b = sy;
    }
  };
  /** Distance that shows all corners in the free part of the screen → { far, x, y } */
  const fits = [
    { far: 40, x: 0, y: 0 },
    { far: 40, x: 0, y: 0 },
    { far: 40, x: 0, y: 0 },
  ];
  const fit = (/** @type {{ far: number, x: number, y: number }} */ out, /** @type {number} */ rise, /** @type {number} */ zoom) => {
    const sin = Math.sin(rise);
    const cos = Math.cos(rise);
    const w = Math.max(80, width - frame.left - frame.right);
    const h = Math.max(60, height - frame.top - frame.bottom);
    let far = out.far;
    for (let i = 0; i < 9; i++) {
      measure(far, sin, cos);
      far = clamp(far * Math.max((box.r - box.l) / w, (box.b - box.t) / h), 12, 190);
    }
    far = clamp(far / zoom, 11, 200);
    measure(far, sin, cos);
    out.far = far;
    out.x = (box.l + box.r) / 2;
    out.y = (box.t + box.b) / 2;
  };
  /** Corners of the torch turned by `turn`. @param {number} turn @param {number} spread */
  const torchCorners = (turn, spread) => {
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    for (let i = 0; i < PARTS.length; i++) {
      const { x, half, r } = parts[PARTS[i]];
      const away = x + (SPREAD[PARTS[i]] ?? 0) * spread;
      for (let k = 0; k < 8; k++) {
        const lx = away + (k & 1 ? half : -half);
        const lz = (k & 2 ? 0.86 : -0.86) * r;
        corner(lx * c + lz * s, AXIS_Y + (k & 4 ? 0.86 : -0.86) * r, -lx * s + lz * c);
      }
    }
  };
  /** Where the eye stands now: a mix of the three views. */
  const eye = { far: 0, x: 0, y: 0 };
  const look = (/** @type {{ far: number, x: number, y: number }} */ f, /** @type {number} */ k) => {
    eye.far += f.far * k;
    eye.x += f.x * k;
    eye.y += f.y * k;
  };
  const eyeAt = () => {
    box.focal = height / 2 / Math.tan((FOV * Math.PI) / 360);
    const turn = S('turn');
    const rise = S('rise');
    const zoom = S('zoom');
    const bench1 = S('out');
    const show = S('show');
    eye.far = eye.x = eye.y = 0;
    if (bench1 < 1 && show < 1) {
      count = 0;
      torchCorners(turn, S('spread'));
      corner(0, 0.3, 1.5); // the foot of the stand belongs to it
      fit(fits[0], rise, zoom);
      look(fits[0], (1 - bench1) * (1 - show));
    }
    if (bench1 > 0) {
      count = 0;
      torchCorners(turn, 0);
      for (let i = 0; i < PARTS.length; i++) {
        const id = PARTS[i];
        if (id === 'body') continue;
        const { p } = state[id].rest;
        const w = PLACE[id][state[id].across ? 1 : 0] / 2;
        const deep = PLACE[id][state[id].across ? 0 : 1] / 2;
        corner(p.x - w, MAT, p.z + deep);
        corner(p.x + w, MAT, p.z + deep);
      }
      fit(fits[1], rise, zoom);
      look(fits[1], bench1 * (1 - show));
    }
    if (show > 0) {
      count = 0;
      const angle = VIEWS[shape].lit[0];
      torchCorners(angle, 0);
      // the light on the wall
      const t = Math.min(26, -WALL_Z / Math.sin(angle));
      const px = t * Math.cos(angle);
      const py = AXIS_Y + t * Math.tan(LEAN);
      corner(px - 4, py, WALL_Z);
      corner(px + (shape === 'wide' || shape === 'flat' ? 5 : 3), py + 3.6, WALL_Z);
      corner(1, 0, 2.2);
      for (let i = 0; i < PARTS.length; i++) {
        const id = PARTS[i];
        if (!state[id].s) continue;
        const { x, z } = state[id].rest.p;
        corner(x - parts[id].r, 0, z + parts[id].r);
        corner(x + parts[id].r, 0, z + parts[id].r);
      }
      fit(fits[2], rise, zoom);
      look(fits[2], show);
    }
    const sin = Math.sin(rise);
    const cos = Math.cos(rise);
    camera.position.set(0, 3 + sin * eye.far, cos * eye.far);
    camera.lookAt(0, 3, 0);
    if (chosen && S('focus') > 0 && zoom > 1) {
      const k = S('focus') * clamp((zoom - 1) * 1.6, 0, 1);
      v1.copy(parts[chosen].group.position);
      const near = box.focal / (eye.far - (v1.z * cos + (v1.y - 3) * sin));
      eye.x = mix(eye.x, v1.x * near, k);
      eye.y = mix(eye.y, -((v1.y - 3) * cos - v1.z * sin) * near, k);
    }
    camera.aspect = width / height;
    const mx = (frame.left + width - frame.right) / 2;
    const my = (frame.top + height - frame.bottom) / 2;
    camera.setViewOffset(width, height, width / 2 - mx + eye.x, height / 2 - my + eye.y, width, height);
    camera.updateMatrixWorld();
  };

  // ---- One picture ----
  const day = new THREE.Color(1, 1, 1);
  const night = new THREE.Color(0.55, 0.74, 1.1);
  /** @type {any} */
  let clearNow = null;
  const setClear = (/** @type {boolean} */ clear) => {
    if (clear === clearNow) return;
    clearNow = clear;
    /** @type {any} */
    const thin = m.xray;
    for (const id of /** @type {PartId[]} */ (['body', 'cap', 'ring', 'reflector', 'heatsink', 'insulator']))
      for (const mesh of parts[id].meshes) {
        const name = mesh.userData.material;
        if (name === 'bore') mesh.visible = !clear;
        else if (thin[name]) mesh.material = clear ? thin[name] : /** @type {any} */ (m)[name];
        mesh.renderOrder = clear ? (id === 'body' ? 12 : 11) : 0;
      }
  };
  /** What nobody can see is not drawn: the inside of the closed torch. */
  let shut = true;
  const inn = (/** @type {PartId} */ id) => shut && state[id].s === 0;
  const hideInside = () => {
    shut = S('xray') < 0.004 && S('spread') < 0.004;
    const block = inn('heatsink');
    const bowl = inn('reflector');
    const cells = block && inn('cap') && inn('battery2') && inn('battery1');
    parts.battery1.group.visible = parts.battery2.group.visible = !cells;
    parts.driver.group.visible = !(cells && inn('driver'));
    parts.insulator.group.visible = !(bowl && inn('insulator'));
    parts.heatsink.group.visible = !(block && bowl && inn('insulator') && inn('led'));
    parts.spring.group.visible = !(inn('cap') && inn('spring') && inn('battery2'));
    parts.switch.group.visible = !(inn('cap') && inn('switch') && inn('boot'));
  };
  const spot = (
    /** @type {number} */ i,
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {number} */ z,
    /** @type {number} */ turn,
    /** @type {number} */ a,
    /** @type {number} */ b,
    /** @type {number} */ softness,
    /** @type {number} */ power,
  ) => {
    m4.compose(v3.set(x, y, z), q3.setFromAxisAngle(Y, turn), one);
    spots.setMatrixAt(i, m4);
    spotLook.setXYZW(i, a, b, softness, power);
  };
  const paintSpots = () => {
    const night1 = 1 - S('dark') * 0.45;
    let i = 0;
    spot(i++, matMiddle.x, 0.008, matMiddle.z, 0, matSize[0] / 2 - 0.05, matSize[1] / 2 - 0.05, 0.42, 0.85 * night1); // the mat on the wood
    spot(i++, 0, MAT + 0.012, 0, 0, 2.0, 2.0, 0.7, 0.85 * night1);
    spot(i++, football.position.x, 0.012, football.position.z, 0, 0.5, 0.5, 1.1, 0.85 * night1);
    // the torch itself hangs over the bench: wide and weak
    onAxis(0.4 - 4 * S('spread'), v1);
    spot(i++, v1.x, MAT + 0.014, v1.z, S('turn'), 7 + 13 * S('spread'), 0.6, 2.4, 0.34 * night1);
    for (let n = 0; n < PARTS.length; n++) {
      const id = PARTS[n];
      const part = parts[id];
      const st = state[id];
      const p = part.group.position;
      const lies = isBattery(id) || id === 'heatsink';
      const up = Math.max(0, p.y - MAT - (lies ? part.r : part.half));
      const power = st.s > 0.5 && !(HOST[id] !== 'body' && st.s < 0.6) ? (HEAVINESS[id] ?? 0.8) * clamp(1 - up / 3, 0, 1) * night1 : 0;
      const wide1 = 0.35 + up * 0.5;
      v1.set(1, 0, 0).applyQuaternion(part.group.quaternion);
      spot(
        i++,
        p.x,
        MAT + 0.016,
        p.z,
        Math.atan2(-v1.z, v1.x),
        lies ? part.half - 0.1 : part.r * 0.88,
        lies ? part.r * 0.55 : part.r * 0.88,
        wide1,
        power,
      );
    }
    spots.instanceMatrix.needsUpdate = true;
    spotLook.needsUpdate = true;
  };

  const compose = () => {
    turner.rotation.y = S('turn');
    leaner.rotation.z = S('lean') * LEAN;
    axisTurn.setFromAxisAngle(Y, S('turn')).multiply(q1.setFromAxisAngle(Z, S('lean') * LEAN));
    for (let i = 0; i < ORDER.length; i++) place(ORDER[i]);
    hideInside();
    const dark = S('dark');
    const power = S('power');
    const xray = S('xray');
    setClear(xray > 0.004);
    numbers.wkXray.value = xray;
    numbers.wkDark.value = dark;
    scene.environmentIntensity = mix(0.92, 0.3, dark);
    m.glass.envMapIntensity = mix(1, 0.12, dark);
    m.glassEdge.envMapIntensity = mix(1, 0.12, dark);
    sun.intensity = mix(2.9, 0.1, dark);
    numbers.wkTint.value.lerpColors(day, night, dark);
    // the light
    const open = S('wide');
    onAxis(mix(NOSE_X, LED_X + 0.15, open), numbers.wkNose.value);
    numbers.wkDir.value.set(1, 0, 0).applyQuaternion(axisTurn);
    numbers.wkPower.value = power * mix(0.6, high ? 3.6 : 2.5, dark);
    numbers.wkAir.value = high ? 1 : 0.6;
    numbers.wkWide.value = open;
    m.phosphor.emissiveIntensity = power > 0.002 ? 1.5 + power * 10 : 0;
    // the LED stands in the focus of the mirror only when both are in their places
    onAxis(LED_X, numbers.wkLed.value);
    numbers.wkBowl.value.set(1, 0, 0).applyQuaternion(parts.reflector.group.quaternion);
    numbers.wkLedOn.value = clamp(1 - (state.reflector.s + state.heatsink.s + state.led.s + S('spread')) * 8, 0, 1);
    numbers.wkHot.value = power * 9;
    const dir = numbers.wkDir.value;
    const nose = numbers.wkNose.value;
    const toWall = dir.z < -0.05 ? Math.min(34, (WALL_Z + 1.2 - nose.z) / dir.z) : 34;
    numbers.wkBack.value.copy(nose).addScaledVector(dir, toWall);
    numbers.wkBack.value.y = Math.max(3, numbers.wkBack.value.y);
    numbers.wkBackPower.value = power * dark * clamp(-dir.z * 2, 0.12, 1) * mix(1, 0.3, open);
    eyeAt();
    const lit1 = power > 0.004;
    beam.outside.position.copy(nose);
    beam.outside.quaternion.copy(axisTurn);
    beam.inside.position.copy(nose);
    beam.inside.quaternion.copy(axisTurn);
    beam.look(camera.position, lit1 && open < 0.99);
    if (allAtOnce) beam.outside.visible = beam.inside.visible = true;
    motes.visible = lit1 && dark > 0.4 && open < 0.5;
    shine.visible = lit1;
    if (lit1) {
      onAxis(mix(LED_X + 0.9, LED_X + 0.1, open), shine.position);
      v1.copy(camera.position).sub(shine.position).normalize();
      const face = v1.dot(dir);
      const front = clamp((face - 0.1) / 0.9, 0, 1);
      shine.material.uniforms.facing.value = open > 0.5 ? clamp((face + 0.1) * 1.4, 0, 0.7) : front ** 1.6;
      shine.material.uniforms.power.value = power * mix(0.8, 1.1, dark) * mix(1, 2.4, open);
    }
    const flow = S('beads');
    beads.visible = flow > 0.004;
    if (beads.visible) {
      beads.material.uniforms.power.value = flow;
      const { out, n, total } = path;
      for (let i = 0; i < BEADS; i++) {
        const j = Math.floor((((beadTime * 2.6) / total + i / BEADS) % 1) * n) * 3;
        beadAt.setXYZ(LINE + i, out[j], out[j + 1], out[j + 2]);
      }
      beadAt.needsUpdate = true;
    }
    ghostLook.uniforms.power.value = S('ghost');
    if (!S('ghost') && !soft.ghost[1]) for (const id of PARTS) marks[id].ghost.visible = false;
    printed.visible = S('out') > 0.01;
    printed.material.opacity = S('out') * mix(1, 0.35, dark);
    paintSpots();
    if (shadowOld) renderer.shadowMap.needsUpdate = true;
    shadowOld = false;
  };
  let allAtOnce = false; // a rehearsal: the card sees what it will need

  // ---- Time ----
  const pace = createPace();
  const post = makePost(THREE, renderer);
  let first = level; // where it began: the best this device gets
  let [frameId, last, lost, stopped, ready, asleep, drawn, clock] = [0, 0, false, false, false, false, 0, 0];
  let probe = 0; // ms of one picture at the start
  const sizeUp = () => {
    const now = LEVELS[level];
    const ratio = Math.min(dpr, now.ratio);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    if (high) post.setSize(Math.round(width * ratio), Math.round(height * ratio));
    beam.steps.value = now.steps;
    if (sun.shadow.mapSize.x !== now.shadow) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.setScalar(now.shadow);
      shadowOld = true;
    }
    const pxPerUnit = (height * ratio) / 2 / Math.tan((FOV * Math.PI) / 360);
    beads.material.uniforms.size.value = pxPerUnit;
    motes.material.uniforms.size.value = pxPerUnit;
    edge.uniforms.px.value.set(6 / width, 6 / height);
  };
  let work = 0; // ms of our own work in a frame, average
  const paint = () => {
    compose();
    renderer.info.reset();
    if (high) post.render(scene, camera);
    else renderer.render(scene, camera);
  };
  const draw = () => {
    const from = performance.now();
    paint();
    drawn++;
    on.onFrame();
    work += (performance.now() - from - work) * 0.1;
  };
  // ---- The rehearsal ----
  // Some cards (all of Apple's) finish a material only when it is drawn for the first time, and a picture comes to the card when it is first
  // seen. So every state is drawn once behind the closed door: nothing is new later.
  /** @type {Record<string, number>[]} */
  const SCENES = [
    {},
    { spread: 1, out: 1, ghost: 1 },
    { power: 1, dark: 1, show: 1, lean: 1, turn: 0.62 },
    { power: 1, dark: 0.66, xray: 1, beads: 1, turn: -1.5 },
    { power: 1, dark: 0.7, wide: 1, out: 1 },
  ];
  /** @type {Record<string, number>} */
  const kept = {};
  const SOFT = Object.keys(soft);
  /** @param {Record<string, number> | null} values null = as it was */
  const pose = (values) => {
    for (const k of SOFT) soft[k][0] = values?.[k] ?? kept[k];
  };
  const rehearse = (/** @type {number} */ i) => {
    const marked = SCENES[i].ghost;
    pose(SCENES[i]);
    for (const id of PARTS) {
      if (marked) marks[id].edge.visible = marks[id].ghost.visible = true;
    }
    allAtOnce = shadowOld = true;
    paint();
    allAtOnce = false;
    if (marked) for (const id of PARTS) marks[id].edge.visible = marks[id].ghost.visible = false;
    if (marked && chosen) marks[chosen].edge.visible = true;
    pose(null);
    shadowOld = true;
  };
  /** Nobody may see it: behind the door or under a still picture. `few` = only so many things at a time, so that the page goes on working.
   * @param {number} [few] */
  const rehearsal = async (few = 0) => {
    for (const k of SOFT) kept[k] = soft[k][0];
    if (!few) {
      for (let i = 0; i < SCENES.length && !lost; i++) {
        rehearse(i);
        await settle();
      }
      return;
    }
    const LAYER = 1;
    /** @type {any[]} */
    const things = [];
    scene.traverse((/** @type {any} */ x) => {
      if (x.isMesh || x.isPoints) things.push(x);
    });
    sun.layers.enable(LAYER);
    camera.layers.set(LAYER);
    for (let i = 0; i < SCENES.length; i++)
      for (let from = 0; from < things.length && !lost; from += few) {
        const now = things.slice(from, from + few);
        // the programs in the background, then the first picture with them
        setClear(!!SCENES[i].xray);
        for (const x of now) await learn(x);
        for (const x of now) x.layers.enable(LAYER);
        rehearse(i);
        for (const x of now) x.layers.disable(LAYER);
        await settle();
      }
    camera.layers.set(0);
  };
  /** ms for the heaviest picture, the card waited for; the best of some: another program may be busy just now. */
  const weigh = () => {
    const pixel = new Uint8Array(4);
    for (const k of SOFT) kept[k] = soft[k][0];
    let best = 1e9;
    for (let i = 0; i < 6; i++) {
      pose(SCENES[2]);
      shadowOld = true;
      const from = performance.now();
      paint();
      context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel);
      if (i > 1) best = Math.min(best, performance.now() - from);
    }
    pose(null);
    shadowOld = true;
    return best;
  };
  /** Things that change the shadows when they move. */
  const SIDES = /** @type {const} */ (['left', 'top', 'right', 'bottom']);
  const HEAVY = new Set(['turn', 'lean', 'spread', 'press', 'twist']);
  /** A level that is wanted: one of the same set comes with the next frame, another set when nothing moves. */
  let wanted = -1;
  let doubt = false; // the last step did not help: measure before the next one
  const tick = (/** @type {number} */ now) => {
    frameId = 0;
    if (lost || stopped || !ready || asleep) return;
    const gap = last ? now - last : 16;
    const ms = Math.min(50, gap);
    clock += ms;
    let moving = false; // the torch, the eye, a part
    for (let i = 0; i < SOFT.length; i++) {
      const x = soft[SOFT[i]];
      if (x[0] === x[1]) continue;
      x[0] += (x[1] - x[0]) * (1 - Math.exp((-ms / 1000) * x[2]));
      if (Math.abs(x[1] - x[0]) < x[3]) x[0] = x[1];
      if (HEAVY.has(SOFT[i])) shadowOld = true;
      moving = true;
    }
    for (let i = 0; i < SIDES.length; i++) {
      const k = SIDES[i];
      const d = frameTo[k] - frame[k];
      if (!d) continue;
      frame[k] = Math.abs(d) < 0.5 || calm ? frameTo[k] : frame[k] + d * (1 - Math.exp((-ms / 1000) * 7));
      moving = true;
    }
    for (let i = moves.length - 1; i >= 0; i--) {
      const x = moves[i];
      x.t += ms;
      const k = Math.min(1, x.t / x.ms);
      x.step(k);
      shadowOld = moving = true;
      if (k < 1) continue;
      moves.splice(i, 1);
      x.end?.();
    }
    let flowing = false; // only lights and dust
    if (running && !calm) {
      beadTime += ms / 1000;
      flowing = true;
    }
    if (motes.visible && !calm && dustLeft > 0) {
      dustLeft -= ms;
      motes.material.uniforms.time.value += (ms / 1000) * Math.min(1, dustLeft / 2500);
      flowing = true;
    }
    if (wanted >= 0 && LEVELS[wanted].high === high && !doubt) {
      level = wanted;
      wanted = -1;
      sizeUp();
      keepLevel();
    }
    draw();
    if (last && !forced && wanted < 0) {
      const slow = pace.frame(gap);
      if (slow) {
        doubt = slow < 0;
        wanted = lower(level, dpr);
        if (slow > 1) wanted = lower(wanted, dpr);
        if (wanted === level) wanted = -1;
      }
    }
    last = now;
    if (wanted >= 0 && !moving && !moves.length && !fingers.size && (doubt || LEVELS[wanted].high !== high)) {
      change(wanted);
      return;
    }
    // something in this frame may have asked for the next one already
    if (moving || flowing || moves.length) wake();
    else if (!frameId) last = 0;
  };
  const keepLevel = () => {
    if (!forced) saveLevel(level);
  };
  /** In a quiet moment: is it really the card? Then the other set of materials; else back to where it began, for good. @param {number} next */
  const change = async (next) => {
    wanted = -1;
    doubt = false;
    cancelAnimationFrame(frameId);
    frameId = last = 0;
    const was = level;
    level = first;
    sizeUp();
    if (weigh() < ENOUGH) {
      pace.rest();
      keepLevel();
      draw();
      return wake();
    }
    level = was;
    await toLevel(next);
  };
  /** @param {number} next */
  async function toLevel(next) {
    level = next;
    if (LEVELS[next].high !== high) {
      draw();
      high = LEVELS[next].high;
      first = next;
      pace.forget();
      ready = false;
      m.setLevel(high);
      if (!high) {
        // the points stay as they are: to build them anew would take longer than they cost
        for (const id of SMALL) for (const mesh of parts[id].meshes) mesh.castShadow = false;
        post.free();
      }
      // a still copy of the picture covers the scene while the card learns: the buttons go on working
      const still = document.createElement('canvas');
      [still.width, still.height] = [canvas.width, canvas.height];
      still.className = 'wk-still';
      still.getContext('2d')?.drawImage(canvas, 0, 0);
      root.append(still);
      sizeUp();
      await rehearsal(4);
      if (!lost) {
        draw();
        await settle();
      }
      still.remove();
      if (lost || stopped) return;
      ready = true;
    } else sizeUp();
    keepLevel();
    shadowOld = true;
    last = 0;
    draw();
    wake();
  }
  /** Compiles for the picture that is really drawn: with the film light or straight to the screen. */
  async function learn(thing = scene) {
    renderer.setRenderTarget(high ? post.film : null);
    const done = renderer.compileAsync(thing, camera, scene);
    renderer.setRenderTarget(null);
    await done;
  }
  function wake() {
    if (!frameId && ready && !lost && !stopped && !asleep && !document.hidden) frameId = requestAnimationFrame(tick);
  }

  // ---- Modes and views ----
  const near = (/** @type {number} */ to) => {
    const d = (((to - soft.turn[1]) % TAU) + TAU * 1.5) % TAU;
    return soft.turn[1] + d - Math.PI;
  };
  let shining = false;
  const viewName = () => (mode === 'look' && shining ? 'lit' : mode);
  const goHome = () => {
    const [turn, rise] = VIEWS[shape][viewName()];
    want('turn', near(turn));
    want('rise', rise);
    want('zoom', 1);
  };
  const limits = () => (viewName() === 'lit' ? [0.03, 0.75] : [0.04, 1.38]);
  const orbit = (/** @type {number} */ turn, /** @type {number} */ rise) => {
    want('turn', soft.turn[1] + turn);
    want('rise', clamp(soft.rise[1] + rise, limits()[0], limits()[1]));
    dustLeft = DUST_REST;
  };
  const zoom = (/** @type {number} */ k) => want('zoom', clamp(soft.zoom[1] * k, 0.7, 2.8));

  // ---- Fingers ----
  const ray = new THREE.Raycaster();
  const point = new THREE.Vector2();
  const aim = (/** @type {number} */ x, /** @type {number} */ y) => {
    point.set((x / width) * 2 - 1, 1 - (y / height) * 2);
    ray.setFromCamera(point, camera);
  };
  const toScreen = (/** @type {any} */ v, /** @type {Spot} */ out) => {
    v2.copy(v).project(camera);
    out.x = ((v2.x + 1) / 2) * width;
    out.y = ((1 - v2.y) / 2) * height;
    return out;
  };
  /** @type {Spot} */
  const here = { x: 0, y: 0, size: 0, seen: true };
  /** The outermost part that is still in at one end: 0 = nose, 1 = tail. */
  const outermost = (/** @type {number} */ end) => [...STACKS[end]].reverse().find((id) => state[id].s === 0) ?? null;
  /** @returns {PartId | null} */
  const pick = (/** @type {number} */ x, /** @type {number} */ y) => {
    aim(x, y);
    const list = PARTS.flatMap((id) => parts[id].meshes);
    const found = ray.intersectObjects(list, false);
    const hits = found.map((/** @type {any} */ h) => /** @type {PartId} */ (h.object.userData.id));
    // the light goes through the body: a finger too
    const hit =
      (mode === 'current' ? hits.find((id) => !['body', 'cap', 'ring', 'reflector', 'heatsink'].includes(id)) : null) ?? hits[0] ?? null;
    // the cap on the table: a tap takes what sticks out of it, down to the empty cap
    if (mode === 'off' && hit && state.cap.s === 1 && (hit === 'cap' || (HOST[hit] === 'cap' && state[hit].s === 0)))
      return outermost(2) ?? 'cap';
    if (hit && hit !== 'body') return hit;
    // taking apart: what is deep in the body is hard to hit, so its open end means the next part there
    if (hit && mode === 'off') {
      const along = v1.copy(found[0].point).sub(onAxis(0, v2)).dot(numbers.wkDir.value);
      if (along > 4 || along < -2.6) return outermost(along > 0 ? 0 : 1) ?? hit;
    }
    // small things and thin rings: the nearest one, a finger is wide
    let [best, far] = [hit, 34];
    if (mode === 'off')
      for (const end of [0, 1]) {
        const id = outermost(end);
        if (!id) continue;
        toScreen(parts[id].group.position, here);
        const d = Math.hypot(here.x - x, here.y - y);
        if (d < Math.max(far, 48)) [best, far] = [id, d];
      }
    for (const id of PARTS) {
      if (
        id === 'body' ||
        (soft.spread[1] < 0.3 && state[id].s === 0 && (HOST[id] === 'body' || state[/** @type {PartId} */ (HOST[id])].s === 0))
      )
        continue;
      toScreen(parts[id].group.position, here);
      const d = Math.hypot(here.x - x, here.y - y);
      if (d < far) [best, far] = [id, d];
    }
    return best;
  };
  /** @type {Map<number, { x: number, y: number }>} */
  const fingers = new Map();
  let [startX, startY, moved, speed, pinch, tapTime, tapX, tapY] = [0, 0, false, 0, 0, 0, 0, 0];
  /** @type {PartId | null} */
  let grabbed = null;
  let holding = false;
  const spotOf = (/** @type {PointerEvent} */ e) => {
    const b = canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const span = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  /** The part follows the finger on a slanting sheet from the bench up to the torch. */
  const carry = (/** @type {number} */ x, /** @type {number} */ y) => {
    if (!grabbed) return;
    aim(x, y - (coarse ? 34 : 0));
    const st = state[grabbed];
    const [o, d] = [ray.ray.origin, ray.ray.direction];
    const [y0, z0, y1, z1] = [AXIS_Y, 0, 1.6, Math.max(4, st.rest.p.z)];
    const slope = (y1 - y0) / (z1 - z0);
    const t = shape === 'flat' ? (2.2 - o.y) / d.y : (y0 + slope * (o.z - z0) - o.y) / (d.y - slope * d.z);
    st.far.p.copy(o).addScaledVector(d, clamp(t, 5, 150));
    st.far.p.y = Math.max(1, st.far.p.y);
    shadowOld = true;
    wake();
  };
  const isNear = () => {
    if (!grabbed) return false;
    const host = HOST[grabbed];
    const holder = host && host !== 'body' ? parts[host].group.position : null;
    const a = holder ? holder.clone() : onAxis(8, v1).clone();
    const b = holder ? holder.clone().setY(holder.y + 0.1) : onAxis(-7.6, v1).clone();
    const [pa, pb, p] = [
      toScreen(a, { x: 0, y: 0, size: 0, seen: true }),
      toScreen(b, { x: 0, y: 0, size: 0, seen: true }),
      toScreen(state[grabbed].far.p, here),
    ];
    const l2 = (pb.x - pa.x) ** 2 + (pb.y - pa.y) ** 2 || 1;
    const t = clamp(((p.x - pa.x) * (pb.x - pa.x) + (p.y - pa.y) * (pb.y - pa.y)) / l2, -0.25, 1.25);
    return Math.hypot(p.x - pa.x - t * (pb.x - pa.x), p.y - pa.y - t * (pb.y - pa.y)) < Math.max(70, Math.sqrt(l2) * 0.26);
  };
  let coarse = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    canvas.setPointerCapture(e.pointerId);
    const p = spotOf(e);
    coarse = e.pointerType === 'touch';
    fingers.set(e.pointerId, p);
    if (fingers.size === 1) {
      [startX, startY, moved, speed] = [p.x, p.y, false, 0];
      const id = mode === 'build' ? pick(p.x, p.y) : null;
      grabbed = id && state[id].s === 1 && !state[id].busy ? id : null;
    } else if (fingers.size === 2) {
      if (holding && grabbed) goBack(grabbed);
      grabbed = null;
      holding = false;
      moved = true;
      pinch = span();
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const p = spotOf(e);
    const [dx, dy] = [p.x - f.x, p.y - f.y];
    [f.x, f.y] = [p.x, p.y];
    if (fingers.size === 2) {
      const now = span();
      if (pinch > 10) zoom(now / pinch);
      pinch = now;
      return;
    }
    if (fingers.size > 1) return;
    if (!moved && Math.hypot(p.x - startX, p.y - startY) < 7) return;
    if (!moved) {
      moved = true;
      if (grabbed) {
        holding = state[grabbed].held = state[grabbed].busy = true;
        choose(grabbed);
      }
      on.onTurn();
    }
    if (holding) return carry(p.x, p.y);
    const k = Math.min(0.012, 3.6 / Math.min(width, 900));
    speed = speed * 0.6 + dx * k * 0.4;
    orbit(dx * k, dy * 0.006);
  });
  const lift = (/** @type {PointerEvent} */ e) => {
    if (!fingers.delete(e.pointerId) || fingers.size) return;
    if (holding && grabbed) {
      const id = grabbed;
      const close = isNear() && e.type === 'pointerup';
      grabbed = null;
      holding = false;
      state[id].held = false;
      state[id].busy = false;
      if (close) on.onDrop(id);
      else goBack(id);
      return;
    }
    grabbed = null;
    if (e.type !== 'pointerup') return;
    if (moved) {
      if (!calm && Math.abs(speed) > 0.004) orbit(clamp(speed * 5, -0.5, 0.5), 0); // a little inertia
      return;
    }
    const twice = e.timeStamp - tapTime < 320 && Math.hypot(startX - tapX, startY - tapY) < 30;
    [tapTime, tapX, tapY] = [twice ? 0 : e.timeStamp, startX, startY];
    const id = pick(startX, startY);
    if (twice && (mode === 'look' || mode === 'spread' || mode === 'current' || !id)) return goHome();
    on.onTap(id);
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * 0.0016));
    },
    { passive: false },
  );
  for (const name of ['gesturestart', 'gesturechange', 'contextmenu']) canvas.addEventListener(name, (e) => e.preventDefault());

  // ---- Parts come and go ----
  /** Waits until the parts of the same end are out of the way. @param {PartId} id @param {number} ms @param {number} early @param {number} clear
   * @param {(k: number) => void} step @param {() => void} end */
  const inTurn = (id, ms, early, clear, step, end) => {
    const now = clock;
    let wait = 0;
    const mates = STACKS.find((x) => x.includes(id)) ?? [];
    for (const other of PARTS)
      if (other !== id && (mates.includes(other) || HOST[other] === id || HOST[id] === other))
        wait = Math.max(wait, state[other].free - now - early);
    const all = ms + wait;
    state[id].free = now + wait + clear;
    state[id].busy = true;
    play(
      all,
      (k) => step(clamp((k * all - wait) / ms, 0, 1)),
      () => {
        state[id].busy = false;
        end();
      },
    );
  };
  function choose(/** @type {PartId | null} */ id) {
    if (chosen) marks[chosen].edge.visible = false;
    if (id) marks[id].edge.visible = true;
    if (id && id !== chosen) soft.focus[0] = 0;
    if (id) want('focus', 1);
    chosen = id;
    wake();
  }
  /** The end where something happens turns to the child: the nose or the tail. */
  const faceEnd = (/** @type {PartId} */ id) => {
    if ((mode === 'off' || mode === 'build') && HOST[id] === 'body')
      want('turn', near((FRONT.has(id) ? -1 : 1) * (TABLES[shape].tight ? 0.42 : 0.61)));
  };
  /** From where it is now to its place on the mat. */
  function goBack(/** @type {PartId} */ id) {
    const st = state[id];
    st.from.p.copy(st.far.p);
    st.from.q.copy(st.far.q);
    st.busy = true;
    play(
      420,
      (k) => {
        const w = easeOut(k);
        st.far.p.lerpVectors(st.from.p, st.rest.p, w);
        st.far.q.slerpQuaternions(st.from.q, st.rest.q, w);
      },
      () => {
        st.busy = false;
      },
    );
  }

  // ---- The page around ----
  const onHidden = () => {
    last = 0;
    if (!document.hidden) return wake();
    cancelAnimationFrame(frameId);
    frameId = 0;
  };
  document.addEventListener('visibilitychange', onHidden);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(frameId);
    frameId = last = 0;
    on.onLost(true);
  });
  canvas.addEventListener('webglcontextrestored', async () => {
    await maps.run();
    sky = studio(THREE, renderer, maps, mirrorSize);
    scene.environment = m.glass.envMap = m.glassEdge.envMap = sky.texture;
    ready = lost = false;
    await learn();
    await rehearsal();
    ready = shadowOld = true;
    on.onLost(false);
    wake();
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', (e) => {
    calm = e.matches;
    wake();
  });

  const resize = () => {
    const [w, h] = [root.clientWidth, root.clientHeight];
    if (!w || !h) return;
    [width, height] = [w, h];
    const now = w / h > 2.6 && h < 420 ? 'flat' : w / h > 1.02 ? 'wide' : w >= 620 ? 'tall' : h > w * 1.5 ? 'phone' : 'low';
    if (now !== shape || !cloth.material.map) {
      shape = now;
      setTable();
      if (ready) goHome();
    }
    sizeUp();
    if (ready && !lost) draw();
    wake();
  };
  resize();
  {
    const [turn, rise] = VIEWS[shape].look;
    soft.turn[0] = soft.turn[1] = turn;
    soft.rise[0] = soft.rise[1] = rise;
  }
  if (!high) for (const id of SMALL) for (const mesh of parts[id].meshes) mesh.castShadow = false;
  compose();
  await learn();
  await rehearsal();
  // a new device: the best level at which the heaviest picture leaves some time in a frame
  if (known === null) {
    for (probe = weigh(); probe > ENOUGH; probe = weigh()) {
      const next = lower(level, dpr);
      if (next === level) break;
      level = next;
      if (LEVELS[next].high !== high) {
        high = false;
        m.setLevel(false);
        post.free();
        setDetail(POINTS);
        const plain = makeParts(THREE, m);
        setDetail(1);
        for (const id of PARTS)
          parts[id].meshes.forEach((mesh, i) => {
            mesh.geometry.dispose();
            mesh.geometry = plain[id].meshes[i].geometry;
            for (const twin of twins.get(mesh) ?? []) twin.geometry = mesh.geometry;
            if (SMALL.has(id)) mesh.castShadow = false;
          });
        sizeUp();
        await learn();
        await rehearsal();
      } else sizeUp();
    }
    first = level;
    keepLevel();
  }
  sizeUp();
  draw();
  await settle();
  ready = true;
  new ResizeObserver(resize).observe(root);

  return {
    /** @param {Mode} next */
    setMode(next) {
      mode = next;
      want('xray', next === 'current' ? 1 : 0);
      want('out', next === 'off' || next === 'build' ? 1 : 0);
      if (next !== 'spread') want('spread', 0);
    },
    goHome,
    /** The light and all that follows from it. @param {{ on: boolean, lit: boolean, strength: number, wide: boolean, flow: boolean }} how */
    light(how) {
      const changed = shining !== how.lit;
      shining = how.lit;
      dustLeft = DUST_REST;
      running = how.flow;
      want('power', how.strength);
      if (how.lit) want('wide', how.wide ? 1 : 0);
      want('press', how.on ? 1 : 0);
      want('beads', how.flow ? 1 : 0);
      want('dark', mode === 'current' ? 0.66 : how.lit ? (mode === 'look' ? 1 : 0.7) : 0);
      want('lean', how.lit && mode === 'look' ? 1 : 0);
      want('show', how.lit && mode === 'look' ? 1 : 0);
      return changed;
    },
    twist(/** @type {boolean} */ on1) {
      want('twist', on1 ? 1 : 0);
    },
    spread(/** @type {number} */ v) {
      want('spread', v);
    },
    choose,
    /** Amber shapes where parts are missing. @param {PartId[]} ids */
    ghosts(ids) {
      if (ids.length) for (const id of PARTS) marks[id].ghost.visible = ids.includes(id);
      want('ghost', ids.length ? 1 : 0);
    },
    /** @param {PartId} id @param {() => void} end */
    takeOff(id, end) {
      faceEnd(id);
      const st = state[id];
      restTurn(id);
      st.far.p.copy(st.rest.p);
      st.far.q.copy(st.rest.q);
      const ms = SCREWS.has(id) ? 1900 : 1250;
      inTurn(
        id,
        ms,
        0,
        ms * 0.6,
        (k) => {
          st.s = k;
        },
        end,
      );
    },
    /** @param {PartId} id @param {() => void} end */
    putIn(id, end) {
      faceEnd(id);
      const st = state[id];
      const ms = SCREWS.has(id) ? 1700 : 1050;
      inTurn(
        id,
        ms,
        ms * 0.5,
        ms,
        (k) => {
          st.s = 1 - k;
        },
        end,
      );
    },
    /** «Not now»: up a little, and back. @param {PartId} id */
    refuse(id) {
      const st = state[id];
      if (st.busy) return;
      if (st.far.p.distanceTo(st.rest.p) > 0.3) return goBack(id);
      st.busy = true;
      play(
        560,
        (k) => {
          st.far.p.copy(st.rest.p);
          st.far.p.y += Math.sin(k * Math.PI) * 1.1;
          st.far.p.z -= Math.sin(k * Math.PI) * 0.9;
        },
        () => {
          st.busy = false;
        },
      );
    },
    /** @param {PartId} id @param {boolean} flipped */
    flip(id, flipped) {
      const st = state[id];
      const from = st.flipped;
      const to = flipped ? 1 : 0;
      st.busy = true;
      play(
        520,
        (k) => {
          st.flipped = mix(from, to, ease(k));
          restTurn(id);
          st.far.q.copy(st.rest.q);
          st.far.p.copy(st.rest.p);
          st.far.p.y += Math.sin(k * Math.PI) * 1.2;
        },
        () => {
          st.flipped = to;
          st.busy = false;
        },
      );
    },
    /** Two equal batteries change their names: nobody sees it. */
    swap() {
      const [a, b] = [state.battery1, state.battery2];
      for (const key of /** @type {const} */ (['p', 'q'])) {
        const [x, y] = [a.far[key].clone(), b.far[key].clone()];
        a.far[key].copy(y);
        b.far[key].copy(x);
      }
      [a.flipped, b.flipped] = [b.flipped, a.flipped];
      const p = a.rest.p.clone();
      a.rest.p.copy(b.rest.p);
      b.rest.p.copy(p);
      restTurn('battery1');
      restTurn('battery2');
    },
    isBusy: (/** @type {PartId} */ id) => state[id].busy,
    isMoving: () => moves.length > 0,
    /** Something lies over the scene: no pictures until it is gone. @param {boolean} on1 */
    sleep(on1) {
      asleep = on1;
      last = 0;
      if (on1) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      } else wake();
    },
    /** For tests: as if this level were needed now. @param {number} n */
    toLevel: (n) => toLevel(n),
    orbit,
    zoom,
    /** Free space of the screen, px from every side. @param {typeof frame} next */
    setFrame(next) {
      if (SIDES.every((k) => next[k] === frameTo[k])) return;
      Object.assign(frameTo, next);
      if (!framed || calm) Object.assign(frame, next);
      framed = true;
      wake();
    },
    /** The place of a part in the torch on the screen, also when it is empty. @param {PartId} id @param {Spot} out */
    home(id, out) {
      const host = HOST[id];
      if (host && host !== 'body') {
        const holder = parts[host].group;
        v1.set(parts[id].x - parts[host].x, 0, 0)
          .applyQuaternion(holder.quaternion)
          .add(holder.position);
      } else onAxis(id === 'cap' ? -5.5 : parts[id].x, v1);
      toScreen(v1, out);
      out.size = 64;
      out.seen = true;
      return out;
    },
    /** Middle and size of a part on the screen. @param {PartId} id @param {Spot} out */
    where(id, out) {
      const part = parts[id];
      toScreen(part.group.position, out);
      v1.copy(part.group.position).sub(camera.position);
      out.size = Math.max(48, (box.focal / v1.length()) * Math.max(part.r * 2, isBattery(id) ? 3.4 : 0));
      out.across = state[id].across && state[id].s === 1;
      out.seen = out.x > 0 && out.x < width && out.y > 0 && out.y < height;
      return out;
    },
    stats: () => ({
      fps: Math.round(pace.fps),
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      ratio: renderer.getPixelRatio(),
      level,
      card: Math.round(card * 10) / 10,
      frames: drawn,
      work: Math.round(work * 10) / 10,
      high,
      probe: Math.round(probe * 10) / 10,
      moving: !!frameId,
      programs: renderer.info.programs.length,
    }),
    peek: () => ({ turn: soft.turn[1], rise: soft.rise[1], zoom: soft.zoom[1], dark: soft.dark[1], beads: beads.visible, shape }),
  };
};
