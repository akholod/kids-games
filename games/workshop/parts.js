// The torch, its stand and the football as meshes. A real 2×AA torch, sizes in cm: 17 long, the tube 2.1 and the head 3.4 across.
// Positions are written on the axis of the whole torch: battery 1 starts at 0.15; `SHIFT` puts the clamp of the stand into the middle.
// @ts-check

import { BALL_R } from './light.js';
import { brick, cutPlate, flats, grip, join, lathe, move, surface, thread, tint, toGeometry, wire } from './shapes.js';

/** @typedef {import('./torch.js').PartId} PartId */
/** @typedef {{ id: PartId, group: any, meshes: any[], x: number, half: number, r: number }} Part
 * x = its middle on the axis (the clamp = 0), half = half of its length, r = its radius */
/** @typedef {import('./shapes.js').Shape} Shape */

const GOLD = [1, 0.7, 0.33];
const TINNED = [0.86, 0.87, 0.88];
const STEEL = [0.78, 0.79, 0.8];
const BLACK = [0.012, 0.012, 0.014];

/** Height of the axis over the bench. */
export const AXIS_Y = 3.2;
/** The joint of the stand: here the torch leans back to shine up. */
export const JOINT_Y = 1.45;
const SHIFT = 0.65;
/** Where the light is born, where it leaves, where the bare ends of the tube are. */
export const LED_X = 6.93 - SHIFT;
export const NOSE_X = 8.9 - SHIFT;
/** The way of the current: [x, r], r up = plus r. Through the spring, the batteries, the board, a wire, the LED, a wire back, the heat sink,
 * the wall of the body, the thread of the cap, its wall, the ring of the switch, the switch. */
export const CURRENT = [
  [-4.95, 0],
  [5.24, 0],
  [5.36, -0.06],
  [5.44, -0.3],
  [5.62, -0.5],
  [6.5, -0.52],
  [6.76, -0.46],
  [6.82, -0.16],
  [6.86, 0],
  [6.82, 0.16],
  [6.76, 0.46],
  [6.5, 0.52],
  [5.62, 0.5],
  [5.46, 0.62],
  [5.4, 0.8],
  [5.46, 0.98],
  [5.62, 1.12],
  [5.52, 1.2],
  [5.2, 1.16],
  [4.7, 0.96],
  [-4.5, 0.93],
  [-4.8, 0.98],
  [-5.1, 1.06],
  [-5.9, 1.05],
  [-6.02, 0.98],
  [-6.05, 0.8],
  [-6.3, 0.35],
  [-6.24, 0.1],
  [-6.0, 0],
  [-4.95, 0],
].map(([x, r]) => [x - SHIFT, r]);

/** @param {any} THREE @param {any} m the materials (materials.js) @returns {Record<PartId, Part>} */
export const makeParts = (THREE, m) => {
  /** @param {PartId} id @param {number} from @param {number} to @param {number} r @param {[string, Shape, { shadow?: boolean }?][]} pieces */
  const part = (id, from, to, r, pieces) => {
    const x = (from + to) / 2;
    const group = new THREE.Group();
    const meshes = pieces.map(([material, shape, { shadow = true } = {}]) => {
      const mesh = new THREE.Mesh(toGeometry(THREE, move(shape, -x)), m[material]);
      mesh.castShadow = shadow;
      mesh.receiveShadow = material !== 'mirror' && material !== 'glass';
      mesh.userData = { id, material };
      group.add(mesh);
      return mesh;
    });
    return { id, group, meshes, x: x - SHIFT, half: (to - from) / 2, r };
  };
  const OFF = { shadow: false };

  const ring = part('ring', 8.16, 9.54, 1.69, [
    [
      'steel',
      join(
        lathe(
          [
            [9.2, 1.58],
            [9.26, 1.68, 0.05],
            [9.36, 1.68, 0.06],
            [9.54, 1.54, 0.06],
            [9.54, 1.42, 0.045],
            [9.2, 1.27, 0.04],
            [9.13, 1.3],
            [9.13, 1.5],
          ],
          { worn: true, seg: 96, dark: (x, r) => (r < 1.35 && x < 9.25 ? 0.4 : 0) },
        ),
        lathe(
          [
            [8.16, 1.5],
            [8.16, 1.6, 0.05],
            [8.24, 1.68, 0.05],
            [8.34, 1.68, 0.04],
            [8.4, 1.6],
          ],
          { worn: true, seg: 96 },
        ),
        lathe(
          [
            [9.13, 1.53],
            [8.16, 1.53],
          ],
          { dark: (x) => 0.35 + 0.45 * Math.max(0, (x - 8.16) / 0.97) },
        ),
      ),
    ],
    ['steelCut', grip(8.37, 9.23, 1.67), OFF],
  ]);

  const glass = part('glass', 8.94, 9.1, 1.46, [
    [
      'glass',
      join(
        lathe([
          [9.1, 1.4],
          [9.1, 0],
        ]),
        lathe([
          [8.94, 0],
          [8.94, 1.4],
        ]),
      ),
      OFF,
    ],
    [
      'glassEdge',
      lathe(
        [
          [8.94, 1.34],
          [8.94, 1.46, 0.045],
          [9.1, 1.46, 0.045],
          [9.1, 1.34],
        ],
        { seg: 80 },
      ),
    ],
  ]);

  const oring = part('oring', 8.79, 8.93, 1.5, [
    [
      'seal',
      surface(
        (u, v, out) => {
          const [a, b] = [-u * Math.PI * 2, v * Math.PI * 2];
          const r = 1.42 + 0.075 * Math.cos(a);
          out[0] = 8.86 + 0.07 * Math.sin(a);
          out[1] = r * Math.cos(b);
          out[2] = r * Math.sin(b);
        },
        14,
        90,
        [0.2, 4],
      ),
    ],
  ]);

  // a paraboloid: the light is born in its focus
  const depth = (/** @type {number} */ r) => 6.7555 + 1.139 * r * r;
  const mirror = surface(
    (u, v, out) => {
      const r = 1.32 - (1.32 - 0.37) * u;
      out[0] = depth(r);
      out[1] = r * Math.cos(v * Math.PI * 2);
      out[2] = r * Math.sin(v * Math.PI * 2);
    },
    26,
    96,
    [1, 1],
  );
  // facets: 34 around; the rows get shorter towards the middle, so that they stay square
  {
    const line = [0];
    const round = mirror.position.length / 3 / 27 - 1;
    for (let i = 1; i <= 26; i++) {
      const [a, b] = [1.32 - (0.95 * (i - 1)) / 26, 1.32 - (0.95 * i) / 26];
      line.push(line[i - 1] + Math.hypot(b - a, depth(a) - depth(b)) / ((Math.PI * 2 * (a + b)) / 2 / 34));
    }
    for (let i = 0; i <= 26; i++)
      for (let j = 0; j <= round; j++) {
        const at = (i * (round + 1) + j) * 2;
        mirror.uv[at] = line[i] / 2;
        mirror.uv[at + 1] = (1 - j / round) * 34;
      }
  }
  const reflector = part('reflector', 6.9, 8.78, 1.41, [
    ['mirror', mirror, OFF],
    [
      'steel',
      join(
        lathe(
          [
            [6.9, 0.37],
            [6.9, 0.46, 0.03],
            [6.98, 0.52],
          ],
          { worn: true },
        ),
        surface(
          (u, v, out) => {
            const r = 0.38 + 0.92 * u;
            out[0] = depth(r) + 0.02;
            out[1] = (r + 0.075) * Math.cos(v * Math.PI * 2);
            out[2] = (r + 0.075) * Math.sin(v * Math.PI * 2);
          },
          16,
          72,
          [0.9, 3],
        ),
        lathe(
          [
            [8.62, 1.3],
            [8.64, 1.4, 0.025],
            [8.78, 1.4, 0.03],
            [8.78, 1.32, 0.015],
            [8.72, 1.31],
          ],
          { worn: true, seg: 96 },
        ),
      ),
    ],
  ]);

  const insulator = part('insulator', 6.73, 6.9, 1.02, [
    [
      'nylon',
      join(
        lathe(
          [
            [6.73, 0.36],
            [6.73, 1.02, 0.03],
            [6.83, 1.02, 0.03],
            [6.83, 0.58, 0.02],
            [6.9, 0.54, 0.02],
            [6.9, 0.36, 0.02],
            [6.73, 0.36],
          ],
          { seg: 72, dark: (_, r) => (r < 0.4 ? 0.35 : 0) },
        ),
      ),
    ],
  ]);

  // the star board: six notches for screws and wires
  const star = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const [cx, cy] = [Math.cos(a) * 0.98, Math.sin(a) * 0.98];
    const w = 0.16;
    for (let k = 0; k <= 6; k++) {
      const b = a - Math.PI / 2 - (k / 6) * Math.PI;
      const [x, y] = [cx + Math.cos(b) * w, cy + Math.sin(b) * w];
      if (i || k) star.lineTo(x, y);
      else star.moveTo(x, y);
    }
    const next = a + Math.PI / 6;
    star.lineTo(Math.cos(next - 0.24) * 0.99, Math.sin(next - 0.24) * 0.99);
    star.lineTo(Math.cos(next + 0.24) * 0.99, Math.sin(next + 0.24) * 0.99);
  }
  const lead = (/** @type {number} */ k, /** @type {number[]} */ rgb) =>
    tint(
      wire(
        (t, out) => {
          // from the solder over the edge of the star down to the driver
          const a = Math.min(1, t * 1.6);
          out[0] = 6.75 + 0.09 * Math.sin(a * Math.PI) - Math.max(0, t - 0.55) * 0.75;
          out[1] = k * (0.52 + 0.31 * Math.min(1, t * 1.8));
          out[2] = 0;
        },
        0.045,
        14,
        8,
      ),
      rgb,
    );
  const led = part('led', 6.57, 7.0, 0.99, [
    ['board', cutPlate(THREE, star, 6.57, 0.14, 0.015, 2)],
    [
      'plastic',
      join(tint(brick(6.76, 0, 0, 0.1, 0.44, 0.44, 0.025), [0.86, 0.85, 0.81]), lead(1, BLACK), lead(-1, [0.6, 0.02, 0.02])),
      OFF,
    ],
    [
      'gold',
      join(
        ...[-1, 1].map((k) =>
          tint(
            move(
              surface(
                (u, v, out) => {
                  const a = (u * 0.99 * Math.PI) / 2;
                  out[0] = 6.71 + Math.sin(a) * 0.075;
                  out[1] = Math.cos(a) * 0.12 * Math.cos(v * Math.PI * 2);
                  out[2] = Math.cos(a) * 0.12 * Math.sin(v * Math.PI * 2);
                },
                6,
                20,
              ),
              0,
              k * 0.52,
              0,
            ),
            TINNED,
          ),
        ),
        tint(brick(6.725, 0.25, 0, 0.03, 0.1, 0.34, 0.008), TINNED),
        tint(brick(6.725, -0.25, 0, 0.03, 0.1, 0.34, 0.008), TINNED),
      ),
      OFF,
    ],
    ['phosphor', brick(6.812, 0, 0, 0.02, 0.24, 0.24, 0.006), OFF],
    [
      'glass',
      surface(
        (u, v, out) => {
          const a = (u * 0.995 * Math.PI) / 2;
          out[0] = 6.8 + Math.sin(a) * 0.2;
          out[1] = Math.cos(a) * 0.2 * Math.cos(v * Math.PI * 2);
          out[2] = Math.cos(a) * 0.2 * Math.sin(v * Math.PI * 2);
        },
        12,
        32,
      ),
      OFF,
    ],
  ]);

  const heatsink = part('heatsink', 5.2, 6.57, 1.13, [
    [
      'brass',
      join(
        lathe(
          [
            [5.2, 0.85],
            [5.2, 1.0, 0.04],
            [5.28, 1.05, 0.03],
            [5.36, 1.05],
          ],
          { worn: true, seg: 80 },
        ),
        thread(5.32, 6.08, 1.12, 0.08, 0.17),
        lathe(
          [
            [6.04, 1.03],
            [6.08, 1.03, 0.02],
            [6.12, 1.12, 0.03],
            [6.5, 1.12, 0.05],
            [6.57, 1.05, 0.03],
            [6.57, 0],
          ],
          { worn: true, seg: 80, dark: (x, r) => (x > 6.56 && r < 0.95 ? 0.15 : 0) },
        ),
        lathe(
          [
            [6.02, 0],
            [6.02, 0.85, 0.04],
            [5.2, 0.85],
          ],
          { seg: 64, dark: (x) => 0.25 + 0.55 * ((x - 5.2) / 0.82) },
        ),
        // the holes for the two wires
        ...[-1, 1].map((k) => {
          const s = move(
            lathe(
              [
                [6.572, 0.13],
                [6.572, 0],
              ],
              { seg: 20 },
            ),
            0,
            k * 0.83,
            0,
          );
          for (let i = 1; i < s.aux.length; i += 2) s.aux[i] = 1;
          return s;
        }),
      ),
    ],
  ]);

  // the driver: chip, coil, small parts; behind the round contact for the battery
  const chips = [];
  const pins = [];
  chips.push(tint(brick(5.53, 0.1, -0.24, 0.16, 0.46, 0.36, 0.02), BLACK));
  for (let i = 0; i < 4; i++)
    for (const k of [-1, 1]) pins.push(tint(brick(5.47, 0.1 + (i - 1.5) * 0.115, -0.24 + k * 0.23, 0.04, 0.05, 0.11, 0.008), TINNED));
  chips.push(tint(brick(5.58, -0.06, 0.32, 0.26, 0.42, 0.4, 0.045), [0.045, 0.045, 0.05]));
  for (const k of [-1, 1]) pins.push(tint(brick(5.5, -0.06 + k * 0.2, 0.32, 0.1, 0.04, 0.24, 0.008), TINNED));
  /** @type {[number, number, number, number, number[]][]} */
  const small = [
    [0.52, -0.1, 0, 1, [0.36, 0.22, 0.12]],
    [0.5, 0.14, 0, 1, [0.36, 0.22, 0.12]],
    [-0.44, -0.18, 1, 1.15, [0.4, 0.26, 0.15]],
    [-0.52, 0.12, 0, 0.9, BLACK],
    [-0.36, 0.03, 0, 0.75, BLACK],
    [0.3, 0.5, 1, 0.8, BLACK],
    [-0.3, -0.5, 1, 0.9, [0.36, 0.22, 0.12]],
  ];
  for (const [y, z, turned, k, rgb] of small) {
    const [l, w] = [0.17 * k, 0.1 * k];
    chips.push(tint(brick(5.48, y, z, 0.075 * k, turned ? w : l * 0.62, turned ? l * 0.62 : w, 0.008), rgb));
    for (const e of [-1, 1])
      pins.push(
        tint(
          brick(
            5.48,
            y + (turned ? 0 : e * l * 0.4),
            z + (turned ? e * l * 0.4 : 0),
            0.08 * k,
            turned ? w : l * 0.24,
            turned ? l * 0.24 : w,
            0.008,
          ),
          TINNED,
        ),
      );
  }
  const pads = [-1, 1].map((k) =>
    move(
      tint(
        lathe(
          [
            [5.44, 0.1],
            [5.49, 0.075, 0.03],
            [5.51, 0],
          ],
          { seg: 18 },
        ),
        TINNED,
      ),
      0,
      k * 0.68,
      0,
    ),
  );
  const driver = part('driver', 5.24, 5.72, 0.8, [
    ['driverBoard', driverFaces()],
    ['plastic', join(...chips), OFF],
    [
      'gold',
      join(
        ...pins,
        ...pads,
        tint(
          lathe(
            [
              [5.24, 0],
              [5.24, 0.2, 0.03],
              [5.29, 0.26, 0.02],
              [5.33, 0.27],
            ],
            { seg: 32 },
          ),
          GOLD,
        ),
        tint(
          lathe(
            [
              [5.325, 0.66],
              [5.325, 0.8, 0.01],
              [5.445, 0.8, 0.01],
              [5.445, 0.72],
            ],
            { seg: 64 },
          ),
          GOLD,
        ),
      ),
      OFF,
    ],
  ]);
  /** Both faces of the small round board share one picture: the left half is the front. */
  function driverFaces() {
    const [front, rear] = [
      lathe(
        [
          [5.44, 0.79],
          [5.44, 0],
        ],
        { seg: 48 },
      ),
      lathe(
        [
          [5.33, 0],
          [5.33, 0.79],
        ],
        { seg: 48 },
      ),
    ];
    for (const [s, at] of /** @type {[Shape, number][]} */ ([
      [front, 0.25],
      [rear, 0.75],
    ])) {
      s.uv = [];
      for (let i = 0; i < s.position.length; i += 3) s.uv.push(at + s.position[i + 2] / 3.2, 0.5 + s.position[i + 1] / 1.6);
    }
    return join(front, rear);
  }

  // ---- The body: hard black coating outside, bare metal where it must touch ----
  const fins = [];
  for (let i = 0; i < 4; i++) {
    const x = 5.42 + i * 0.27;
    fins.push([x, 1.35, 0.035], [x + 0.03, 1.17, 0.03], [x + 0.13, 1.17, 0.03], [x + 0.16, 1.35, 0.035]);
  }
  const inHead = (/** @type {number} */ x) => Math.min(0.86, Math.max(0, (8.78 - x) / 2.9));
  const inTube = (/** @type {number} */ x) => Math.min(0.94, 0.2 + Math.max(0, (x + 5.3) / 2.6));
  const body = part('body', -5.3, 8.78, 1.76, [
    [
      'coat',
      join(
        lathe(
          [
            [-4.42, 0.96],
            [-4.4, 1.03, 0.03],
            [-4.34, 1.08, 0.03],
            [-4.18, 1.08, 0.04],
            [-4.13, 1.0],
          ],
          { worn: true, seg: 80 },
        ),
        lathe(
          [
            [-0.3, 1.0],
            [-0.25, 1.08, 0.04],
            [1.55, 1.08, 0.04],
            [1.6, 1.0],
          ],
          { worn: true, seg: 80 },
        ),
        lathe([[4.18, 1.0], [4.23, 1.08, 0.04], [4.62, 1.08, 0.4], [5.12, 1.35, 0.25], ...fins, [6.5, 1.35, 0.2], [6.86, 1.55]], {
          worn: true,
          seg: 96,
        }),
        flats(
          lathe(
            [
              [6.86, 1.55],
              [7.06, 1.76, 0.12],
              [7.96, 1.76, 0.06],
              [8.06, 1.64, 0.03],
              [8.06, 1.42],
            ],
            { worn: true, seg: 180 },
          ),
          1.635,
          6,
        ),
      ),
    ],
    ['coatCut', join(grip(-4.15, -0.28, 1.07), grip(1.58, 4.2, 1.07)), OFF],
    [
      'steel',
      join(
        thread(-5.26, -4.4, 0.97, 0.075, 0.16),
        lathe(
          [
            [-5.3, 0.79],
            [-5.3, 0.9, 0.03],
            [-5.24, 0.91],
          ],
          { worn: true },
        ),
        thread(8.06, 8.74, 1.5, 0.08, 0.16),
        lathe(
          [
            [8.7, 1.42],
            [8.78, 1.45, 0.02],
            [8.78, 1.41, 0.015],
          ],
          { worn: true, seg: 80 },
        ),
      ),
      OFF,
    ],
    [
      'bore',
      join(
        lathe(
          [
            [8.78, 1.415],
            [6.62, 1.415, 0.06],
            [6.62, 1.13, 0.03],
            [5.25, 1.13, 0.05],
            [5.25, 0.79, 0.03],
          ],
          { seg: 80, dark: inHead },
        ),
        lathe(
          [
            [5.25, 0.79],
            [2, 0.79],
            [-1, 0.79],
            [-3, 0.79],
            [-4.4, 0.79],
            [-5.3, 0.79],
          ],
          { seg: 64, dark: inTube },
        ),
      ),
      OFF,
    ],
  ]);

  const cell = () =>
    /** @type {[string, Shape, { shadow?: boolean }?][]} */ ([
      [
        'label',
        lathe(
          [
            [0.1, 0.68],
            [0.11, 0.725, 0.04],
            [4.86, 0.725, 0.04],
            [4.88, 0.68],
          ],
          { seg: 72, uv: [1, 1] },
        ),
      ],
      [
        'gold',
        join(
          tint(
            lathe(
              [
                [4.86, 0.7],
                [4.89, 0.67, 0.02],
                [4.89, 0.36, 0.03],
                [4.92, 0.29, 0.02],
                [5.03, 0.27, 0.035],
                [5.05, 0],
              ],
              { seg: 48 },
            ),
            STEEL,
          ),
          tint(
            lathe(
              [
                [0, 0],
                [0, 0.42, 0.02],
                [0.03, 0.5, 0.03],
                [0.04, 0.68, 0.035],
                [0.12, 0.705],
              ],
              { seg: 48 },
            ),
            STEEL,
          ),
        ),
        OFF,
      ],
    ]);
  const battery = (/** @type {'battery1' | 'battery2'} */ id, /** @type {number} */ at) =>
    part(
      id,
      at,
      at + 5.05,
      0.725,
      cell().map(([k, s, o]) => [k, move(s, at), o]),
    );

  const spring = part('spring', -5.96, -4.9, 0.66, [
    [
      'gold',
      tint(
        wire(
          (t, out) => {
            // the last turn at each end lies flat
            const lift = Math.min(1, Math.max(0, (t - 0.1) / 0.8));
            const r = 0.6 - 0.3 * lift;
            const a = t * 6.2 * Math.PI * 2;
            out[0] = -5.91 + lift * 0.96;
            out[1] = Math.cos(a) * r;
            out[2] = Math.sin(a) * r;
          },
          0.047,
          210,
          7,
        ),
        GOLD,
      ),
    ],
  ]);

  const button = part('switch', -7.02, -5.92, 0.9, [
    [
      'plastic',
      join(
        // the round board, the black box with its two halves, the white stem
        tint(
          lathe(
            [
              [-6.14, 0],
              [-6.14, 0.9, 0.01],
              [-6.06, 0.9, 0.01],
              [-6.06, 0],
            ],
            { seg: 64 },
          ),
          [0.012, 0.045, 0.028],
        ),
        tint(brick(-6.34, 0, 0, 0.4, 1.12, 1.12, 0.04), BLACK),
        tint(brick(-6.6, 0, 0, 0.14, 1.04, 1.04, 0.03), [0.03, 0.03, 0.034]),
        tint(
          lathe(
            [
              [-7.02, 0],
              [-7.02, 0.2, 0.03],
              [-6.86, 0.22, 0.02],
              [-6.86, 0.3, 0.02],
              [-6.66, 0.3],
            ],
            { seg: 32 },
          ),
          [0.82, 0.8, 0.74],
        ),
      ),
    ],
    [
      'gold',
      join(
        tint(
          lathe(
            [
              [-6.07, 0.74],
              [-6.05, 0.76],
              [-6.05, 0.91, 0.01],
              [-6.15, 0.91, 0.01],
              [-6.15, 0.74],
            ]
              .reverse()
              .map(([x, r, q]) => [x, r, q ?? 0]),
            { seg: 64 },
          ),
          GOLD,
        ),
        tint(
          lathe(
            [
              [-6.05, 0.56],
              [-6.0, 0.52, 0.02],
              [-6.0, 0.12, 0.02],
              [-5.96, 0.1, 0.02],
              [-5.95, 0],
            ],
            { seg: 40 },
          ),
          GOLD,
        ),
        ...[-1, 1].map((k) => tint(brick(-6.3, 0, k * 0.6, 0.34, 0.26, 0.05, 0.012), TINNED)),
      ),
      OFF,
    ],
  ]);

  const boot = part('boot', -7.2, -6.78, 0.9, [
    [
      'rubber',
      join(
        lathe(
          [
            [-7.13, 0],
            [-7.15, 0.2, 0.05],
            [-7.2, 0.27, 0.05],
            [-7.2, 0.38, 0.06],
            [-7.1, 0.5, 0.08],
            [-6.9, 0.53, 0.05],
            [-6.88, 0.9, 0.03],
            [-6.78, 0.9, 0.03],
            [-6.78, 0.47, 0.02],
          ],
          { seg: 64, worn: true },
        ),
        lathe(
          [
            [-6.78, 0.47],
            [-7.02, 0.42, 0.06],
            [-7.08, 0.3, 0.04],
            [-7.08, 0],
          ],
          { seg: 48, dark: () => 0.5 },
        ),
      ),
    ],
  ]);

  const cap = part('cap', -7.32, -4.46, 1.19, [
    [
      'coat',
      join(
        lathe(
          [
            [-7.18, 0.555],
            [-7.32, 0.68, 0.05],
            [-7.32, 1.02, 0.08],
            [-7.2, 1.18, 0.06],
            [-7.02, 1.18, 0.04],
            [-6.97, 1.09],
          ],
          { worn: true, seg: 96 },
        ),
        lathe(
          [
            [-5.42, 1.09],
            [-5.37, 1.18, 0.04],
            [-5.2, 1.18, 0.04],
            [-5.17, 1.11, 0.02],
            [-5.09, 1.11, 0.02],
            [-5.06, 1.18, 0.04],
            [-4.56, 1.18, 0.04],
            [-4.46, 1.1, 0.03],
            [-4.46, 0.99, 0.02],
          ],
          { worn: true, seg: 96 },
        ),
      ),
    ],
    ['coatCut', grip(-6.99, -5.4, 1.17), OFF],
    [
      'bore',
      join(
        lathe(
          [
            [-4.46, 0.99],
            [-5.5, 0.99, 0.04],
            [-5.56, 0.925],
            [-6.88, 0.925, 0.03],
            [-6.88, 0.555, 0.03],
            [-7.18, 0.555],
          ],
          { seg: 72, dark: (x) => Math.min(0.8, 0.15 + (-4.46 - x) / 3.2) },
        ),
      ),
      OFF,
    ],
  ]);

  return {
    ring,
    glass,
    oring,
    reflector,
    insulator,
    led,
    heatsink,
    driver,
    body,
    battery1: battery('battery1', 0.15),
    battery2: battery('battery2', -4.9),
    spring,
    switch: button,
    boot,
    cap,
  };
};

/** The wooden foot, the joint and the clamp. The clamp leans with the torch, the foot only turns. @param {any} THREE @param {any} m */
export const makeStand = (THREE, m) => {
  const up = (/** @type {Shape} */ s) => {
    for (const list of [s.position, s.normal]) for (let i = 0; i < list.length; i += 3) [list[i], list[i + 1]] = [-list[i + 1], list[i]];
    return s;
  };
  const make = (/** @type {any} */ shape, /** @type {any} */ material) => {
    const mesh = new THREE.Mesh(toGeometry(THREE, shape), material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const foot = new THREE.Group();
  const disc = up(
    lathe(
      [
        [0.02, 2.0],
        [0.02, 2.1, 0.05],
        [0.3, 2.1, 0.12],
        [0.42, 1.92, 0.12],
        [0.5, 1.15, 0.3],
        [0.62, 0.78, 0.1],
        [0.62, 0],
      ],
      { seg: 96, dark: (x, r) => (x < 0.06 ? 0.5 : x > 0.6 && r > 0.4 ? 0.3 : 0) },
    ),
  );
  disc.uv = [];
  for (let i = 0; i < disc.position.length; i += 3)
    disc.uv.push(0.3 + disc.position[i] / 13, 0.62 + disc.position[i + 2] / 24 + disc.position[i + 1] / 40);
  foot.add(
    make(disc, m.wood),
    make(
      up(
        join(
          lathe(
            [
              [0.58, 0.7],
              [0.7, 0.68, 0.05],
              [0.78, 0.48, 0.06],
              [0.84, 0.29, 0.06],
              [1.09, 0.26, 0.06],
              [1.15, 0.35, 0.04],
              [1.23, 0.35, 0.04],
              [1.25, 0.2],
            ],
            { seg: 48, worn: true },
          ),
          lathe(
            [
              [0.1, 2.09],
              [0.13, 2.135, 0.02],
              [0.2, 2.135, 0.02],
              [0.23, 2.09],
            ],
            { seg: 96, worn: true },
          ),
        ),
      ),
      m.brass,
    ),
  );
  const clamp = new THREE.Group();
  const [from, to] = [Math.PI - 1.2, Math.PI + 1.2];
  const saddle = lathe(
    [
      [-0.6, 1.09],
      [-0.6, 1.3, 0.06],
      [0.6, 1.3, 0.06],
      [0.6, 1.09],
      [-0.6, 1.09],
    ],
    { seg: 40, from, to },
  );
  for (const [a, k] of [
    [from, -1],
    [to, 1],
  ]) {
    const at = saddle.position.length / 3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (const [x, r] of [
      [-0.6, 1.09],
      [0.6, 1.09],
      [0.6, 1.29],
      [-0.6, 1.29],
    ]) {
      saddle.position.push(x, r * c, r * s);
      saddle.normal.push(0, -s * k, c * k);
      saddle.uv.push(0, 0);
      saddle.aux.push(0, 0);
    }
    saddle.index.push(...(k > 0 ? [at, at + 1, at + 2, at, at + 2, at + 3] : [at, at + 2, at + 1, at, at + 3, at + 2]));
  }
  const joint = up(
    lathe(
      [
        [-0.3, 0],
        [-0.27, 0.16, 0.05],
        [-0.16, 0.27, 0.05],
        [0, 0.32, 0.1],
        [0.16, 0.27, 0.05],
        [0.26, 0.2, 0.03],
        [0.6, 0.2],
      ],
      { seg: 32 },
    ),
  );
  clamp.add(make(move(saddle, 0, AXIS_Y - JOINT_Y, 0), m.seal2), make(joint, m.brass));
  return { foot, clamp };
};

/** @param {any} THREE @param {any} m */
export const makeBall = (THREE, m) => {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 56, 36), m.leather);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.rotation.set(0.5, 0.7, 0.3);
  return mesh;
};
