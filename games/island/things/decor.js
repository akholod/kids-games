// Small things: tree, bench, lantern, flag, flowers.
// @ts-check

import { bar, board, DARK, disc, football, GLOW, GOLD, STONE, star, TAU, WOOD } from './clay.js';
import { field, goal } from './stadium.js';

/** @typedef {import('./clay.js').Clay} Clay */

export const tree = (/** @type {Clay} */ c) => {
  c.lathe(
    [
      [0.085, 0],
      [0.05, 0.08],
      [0.045, 0.4],
    ],
    7,
    WOOD,
  );
  c.windy(
    (y) => Math.max(0, y - 0.25) * 0.045,
    () =>
      c.dyed(() => {
        c.at({ y: 0.52 }, () => c.blob(0.29, 1, '#57ad4b', { seed: 3, rough: 0.16, squash: 0.9 }));
        c.at({ x: 0.1, y: 0.75, z: 0.05 }, () => c.blob(0.215, 1, '#6cc152', { seed: 9, rough: 0.16 }));
        c.at({ x: -0.1, y: 0.8, z: -0.04 }, () => c.blob(0.18, 1, '#86d160', { seed: 14, rough: 0.16 }));
      }),
  );
};

export const bench = (/** @type {Clay} */ c) => {
  for (const x of [-0.24, 0.24])
    c.at({ x }, () => {
      c.at({ z: 0.1 }, () => c.slab(0.045, 0.2, 0.045, DARK));
      c.at({ z: -0.12 }, () => c.slab(0.045, 0.2, 0.045, DARK));
      c.at({ z: -0.13, y: 0.18, rx: -0.2 }, () => c.slab(0.045, 0.26, 0.035, DARK));
      c.at({ y: 0.17 }, () => c.slab(0.045, 0.03, 0.27, DARK));
    });
  for (const [i, z] of [-0.09, 0, 0.09].entries()) c.at({ y: 0.2, z }, () => c.slab(0.64, 0.035, 0.075, i % 2 ? '#e39a4f' : '#d98a43'));
  for (const [i, y] of [0.07, 0.165].entries())
    c.at({ z: -0.13, y: 0.18, rx: -0.2 }, () =>
      c.at({ y, z: 0.03 }, () => c.slab(0.64, 0.075, 0.03, i ? '#e39a4f' : '#d98a43', { under: true })),
    );
};

export const lantern = (/** @type {Clay} */ c) => {
  const iron = '#3d5a5e';
  c.lathe(
    [
      [0.13, 0],
      [0.13, 0.04],
      [0.07, 0.06],
      [0.05, 0.14],
      [0.028, 0.17],
      [0.024, 0.68],
      [0.06, 0.7],
      [0.06, 0.73],
    ],
    8,
    iron,
  );
  c.at({ y: 0.73 }, () => {
    c.at({ ry: Math.PI / 4 }, () => {
      const lamp = [0, 1, 2, 3].map((i) => [Math.sin((i * TAU) / 4), Math.cos((i * TAU) / 4)]);
      for (let i = 0; i < 4; i++) {
        const [[x0, z0], [x1, z1]] = [lamp[i], lamp[(i + 1) % 4]];
        c.face(
          [
            [x0 * 0.09, 0, z0 * 0.09],
            [x1 * 0.09, 0, z1 * 0.09],
            [x1 * 0.15, 0.2, z1 * 0.15],
            [x0 * 0.15, 0.2, z0 * 0.15],
          ],
          GLOW,
          [0, 0.1, 0],
        );
        c.at({ x: x0 * 0.12, z: z0 * 0.12, rz: x0 * -0.29, rx: z0 * 0.29 }, () => c.slab(0.022, 0.2, 0.022, iron));
      }
    });
    c.at({ y: 0.2 }, () => {
      c.slab(0.26, 0.025, 0.26, iron, { under: true });
      c.at({ y: 0.025 }, () => c.slab(0.24, 0.1, 0.24, iron, { top: 0.25 }));
      c.at({ y: 0.14 }, () => c.blob(0.032, 0, GOLD));
    });
  });
  c.glow(0, 0.83, 0, 0.85, { power: 0.75 });
  c.glow(0, 0.05, 0, 1.75, { power: 0.75, flat: true });
};

export const flag = (/** @type {Clay} */ c) => {
  c.lathe(
    [
      [0.16, 0],
      [0.14, 0.06],
    ],
    10,
    STONE,
  );
  c.lathe(
    [
      [0.026, 0.06],
      [0.02, 1.12],
    ],
    8,
    '#ffffff',
  );
  c.at({ y: 1.14 }, () => c.blob(0.05, 1, GOLD));
  // a long pennant, both sides, with a wave in it: not the flag of any country
  c.piece();
  const wave = (/** @type {number} */ x) => Math.sin(x * 9) * 0.035 * Math.min(1, x * 3);
  const steps = 7;
  const long = 0.62;
  /** Height of the edge: from -1 (below) to 1 (above). */
  const edge = (/** @type {number} */ x, /** @type {number} */ k) => 0.9 + k * 0.19 * (1 - (x / long) * 0.92) - x * 0.05;
  c.windy(
    (_, x) => Math.max(0, x - 0.02) * 0.16,
    () => {
      for (let i = 0; i < steps; i++) {
        const [x0, x1] = [0.02 + (i / steps) * long, 0.02 + ((i + 1) / steps) * long];
        const bands = /** @type {[number, number, string][]} */ (
          i
            ? [
                [-1, -0.34, '#8a5fd0'],
                [-0.34, 0.34, '#ffd23f'],
                [0.34, 1, '#8a5fd0'],
              ]
            : [[-1, 1, '#ff6f61']]
        );
        for (const [low, high, hex] of bands)
          for (const side of [-1, 1])
            c.face(
              [
                [x0, edge(x0, low), wave(x0)],
                [x1, edge(x1, low), wave(x1)],
                [x1, edge(x1, high), wave(x1)],
                [x0, edge(x0, high), wave(x0)],
              ],
              hex,
              [0.3, 0.9, side * 2],
            );
      }
    },
  );
};

/** A flower bed: big tulips and daisies around a middle one, in the colour of this bed. */
export const flowers = (/** @type {Clay} */ c) => {
  c.bare(() => {
    c.lathe(
      [
        [0.36, 0],
        [0.36, 0.06],
        [0.31, 0.075],
      ],
      12,
      '#e9dcc3',
      { cap: '#7a5238' },
    );
    const green = '#57a848';
    for (let i = 0; i < 5; i++)
      c.at({ x: Math.sin(i * 1.2566 - 0.3) * 0.19, y: 0.09, z: Math.cos(i * 1.2566 - 0.3) * 0.19 }, () =>
        c.blob(0.115, 0, i % 2 ? '#5fae4c' : '#74c257', { seed: i, rough: 0.15, squash: 0.75 }),
      );
    c.windy(
      (y) => Math.max(0, y - 0.1) * 0.06,
      () => {
        /** @type {[number, number, number, number][]} */
        const places = [
          [0, 0, 0.36, 1.4],
          ...Array.from(
            { length: 5 },
            (_, i) => /** @type {[number, number, number, number]} */ ([1.2566 * i + 0.3, 0.215, 0.22 + (i % 2) * 0.06, 1.2]),
          ),
        ];
        places.forEach(([a, r, high, big], i) => {
          c.at({ x: Math.sin(a) * r, y: 0.07, z: Math.cos(a) * r }, () => {
            c.lathe(
              [
                [0.014, 0],
                [0.012, high],
              ],
              5,
              green,
            );
            for (const s of [0, 2.4])
              c.at({ y: 0.02, ry: s + i }, () =>
                c.face(
                  [
                    [0, 0, 0],
                    [0.032, 0.07, 0.05],
                    [0, 0.12, 0.085],
                    [-0.032, 0.07, 0.05],
                  ],
                  '#6cc152',
                  [0, -1, 0.4],
                ),
              );
            c.at({ y: high, s: big }, () => {
              if (i % 2) {
                // a tulip
                c.dyed(() =>
                  c.lathe(
                    [
                      [0.02, -0.01],
                      [0.062, 0.03],
                      [0.058, 0.075],
                      [0.03, 0.115],
                    ],
                    7,
                    '#ffffff',
                    { cap: '#e8e8e8' },
                  ),
                );
                return;
              }
              // a daisy that looks up and to the front
              c.at({ rx: 0.55 }, () => {
                for (let k = 0; k < 7; k++)
                  c.at({ ry: (k * TAU) / 7 }, () => {
                    const petal = [
                      [-0.02, 0, 0.03],
                      [0.02, 0, 0.03],
                      [0.034, 0.012, 0.085],
                      [0, 0.008, 0.115],
                      [-0.034, 0.012, 0.085],
                    ];
                    c.dyed(() => c.face(petal, i ? '#ffffff' : '#f4f4f4', [0, -1, 0]));
                    c.face(petal, '#e7dfe6', [0, 1, 0]);
                  });
                c.lathe(
                  [
                    [0.046, 0],
                    [0.036, 0.026],
                  ],
                  8,
                  GOLD,
                );
              });
            });
          });
        });
      },
    );
  });
};

/** Fountain: a round basin, two bowls, water that falls in arcs. */
export const fountain = (/** @type {Clay} */ c) => {
  const [stone, light, water, foam] = ['#d9cdb8', '#f1e8d8', '#4fbfe6', '#c9f1fb'];
  c.lathe(
    [
      [0.45, 0],
      [0.45, 0.035],
      [0.4, 0.035],
      [0.4, 0.12],
      [0.42, 0.13],
      [0.42, 0.15],
      [0.35, 0.15],
      [0.35, 0.1],
    ],
    16,
    [stone, light, stone, light, light, light, stone],
    { cap: water },
  );
  c.lathe(
    [
      [0.09, 0.1],
      [0.05, 0.16],
      [0.05, 0.27],
      [0.2, 0.32],
      [0.21, 0.345],
      [0.17, 0.345],
      [0.17, 0.33],
    ],
    14,
    [light, light, stone, light, light, stone],
    { cap: water },
  );
  c.lathe(
    [
      [0.035, 0.33],
      [0.03, 0.44],
      [0.1, 0.475],
      [0.105, 0.49],
      [0.08, 0.49],
    ],
    12,
    [light, stone, light, light],
    { cap: foam },
  );
  c.at({ y: 0.49 }, () => {
    c.lathe(
      [
        [0.028, 0],
        [0.018, 0.08],
        [0.03, 0.12],
        [0, 0.15],
      ],
      7,
      foam,
      { soft: true },
    );
  });
  // arcs of water from the edges of the bowls
  c.windy(
    (y) => Math.max(0, 0.5 - y) * 0.02,
    () => {
      for (const [n, r0, y0, r1, y1] of [
        [6, 0.1, 0.485, 0.165, 0.335],
        [8, 0.205, 0.34, 0.31, 0.105],
      ])
        for (let i = 0; i < n; i++)
          c.at({ ry: ((i + 0.5) * TAU) / n }, () => {
            c.piece();
            for (let k = 0; k < 3; k++) {
              const at = (/** @type {number} */ u) => [r0 + (r1 - r0) * u ** 0.75, y0 + (y1 - y0) * u ** 1.8];
              const [a, b] = [at(k / 3), at((k + 1) / 3)];
              for (const s of [-1, 1])
                c.face(
                  [
                    [-0.016, a[1], a[0]],
                    [0.016, a[1], a[0]],
                    [0.02, b[1], b[0]],
                    [-0.02, b[1], b[0]],
                  ],
                  k % 2 ? '#ffffff' : foam,
                  [0, (a[1] + b[1]) / 2, a[0] + s],
                );
            }
          });
    },
  );
  c.glow(0, 0.2, 0, 1.0, { hex: '#7fdcff', power: 0.32 });
  c.glow(0, 0.05, 0, 1.3, { hex: '#5fc2ff', power: 0.32, flat: true });
};

/** Statue: a goalkeeper in bronze flies to a golden ball. */
export const statue = (/** @type {Clay} */ c) => {
  const [bronze, bright] = ['#a8784a', '#c4935e'];
  c.slab(0.62, 0.05, 0.62, '#d9cdb8', { cut: 0.06 });
  c.at({ y: 0.05 }, () => c.slab(0.5, 0.05, 0.5, '#f1e8d8', { cut: 0.05 }));
  c.at({ y: 0.1 }, () => {
    c.slab(0.4, 0.22, 0.34, '#e4d8c4', { top: 0.9 });
    c.at({ y: 0.22 }, () => c.slab(0.42, 0.035, 0.36, '#f6efe2', { under: true }));
    c.at({ y: 0.115, z: 0.166, rx: -0.07 }, () => {
      board(c, 0.2, 0.11, GOLD);
      c.at({ z: 0.003, x: -0.03 }, () => c.sign('1', 0.075, '#7a4b1c', 0.24));
      c.at({ x: 0.04, z: 0.003 }, () => disc(c, 0.028, '#7a4b1c', 9));
    });
  });
  // the keeper: one foot still on the stone, the body stretched to the upper corner
  c.at({ y: 0.355, x: -0.1, s: 1.3 }, () => {
    bar(c, [0, 0, 0], [0.03, 0.12, 0], 0.05, bronze);
    bar(c, [0.03, 0.12, 0], [0.075, 0.21, 0], 0.058, bronze);
    bar(c, [0.075, 0.21, -0.03], [-0.045, 0.24, -0.05], 0.052, bronze);
    bar(c, [-0.045, 0.24, -0.05], [-0.13, 0.17, -0.05], 0.044, bronze);
    c.at({ x: -0.145, y: 0.15, z: -0.04 }, () => c.slab(0.035, 0.03, 0.08, '#7a4b1c', { under: true }));
    c.at({ z: 0.015 }, () => c.slab(0.055, 0.026, 0.09, '#7a4b1c'));
    c.at({ x: 0.07, y: 0.2, rz: -0.62 }, () => {
      c.slab(0.125, 0.16, 0.085, bright, { under: true, cut: 0.02 });
      c.at({ y: 0.16 }, () => c.slab(0.12, 0.02, 0.08, bronze));
      c.at({ y: 0.08, z: 0.044 }, () => c.sign('1', 0.075, '#7a4b1c', 0.24));
      c.at({ y: 0.225 }, () => c.blob(0.054, 1, bright));
      c.at({ y: 0.245, z: -0.01 }, () => c.slab(0.09, 0.045, 0.09, '#7a4b1c', { top: 0.7 }));
    });
    // both arms and the big gloves around the ball
    for (const z of [-0.05, 0.05]) {
      bar(c, [0.16, 0.32, z * 0.9], [0.27, 0.43, z * 1.1], 0.04, bright);
      c.at({ x: 0.28, y: 0.425, z: z * 1.2, rz: -0.7 }, () => c.slab(0.055, 0.065, 0.032, '#f6efe2', { under: true }));
    }
    c.shining(0.35, () => {
      c.at({ x: 0.31, y: 0.475 }, () => football(c, 0.075, '#ffd23f', '#c98a1c'));
    });
  });
  for (const x of [-0.24, 0.24])
    for (const z of [-0.24, 0.24]) c.at({ x, y: 0.05, z }, () => c.blob(0.05, 0, x * z > 0 ? '#5fae4c' : '#ff7fa5', { seed: 3 }));
  c.glow(0, 0.06, 0.3, 0.9, { power: 0.4, flat: true });
};

/** A tiny football pitch: stripes, white lines, two goals with nets, a ball. */
export const pitch = (/** @type {Clay} */ c) => {
  c.slab(0.96, 0.03, 0.96, '#f1e7d6', { cut: 0.03 });
  c.at({ y: 0.004 }, () => c.slab(0.93, 0.03, 0.93, '#5cb450', { cut: 0.02 }));
  field(c, 0.84, 0.62, 0.035);
  for (const s of [-1, 1]) c.at({ x: s * 0.42, y: 0.035, ry: (-s * Math.PI) / 2 }, () => goal(c, 0.24, 0.13, 0.085));
  c.at({ x: 0.1, y: 0.066, z: 0.09 }, () => football(c, 0.034, '#ffffff', '#3a3648', 1));
  // corner flags
  for (const x of [-0.42, 0.42])
    for (const z of [-0.31, 0.31])
      c.at({ x, y: 0.034, z }, () => {
        c.slab(0.009, 0.09, 0.009, '#ffffff');
        c.piece();
        for (const s of [-1, 1])
          c.face(
            [
              [0, 0.09, 0],
              [0.04, 0.076, 0],
              [0, 0.062, 0],
            ],
            '#ff6f61',
            [0, 0.07, s],
          );
      });
  c.glow(0, 0.045, 0, 1.25, { hex: '#d9ffd0', power: 0.2, flat: true });
};

/** Christmas tree: green layers in snow, balls, a chain of lamps, a golden star, presents. */
export const xmastree = (/** @type {Clay} */ c) => {
  c.lathe(
    [
      [0.4, 0],
      [0.37, 0.03],
      [0.2, 0.045],
    ],
    14,
    '#ffffff',
    { cap: '#eef6fb' },
  );
  c.lathe(
    [
      [0.055, 0.03],
      [0.05, 0.16],
    ],
    8,
    WOOD,
  );
  const layers = [
    [0.34, 0.14, 0.36],
    [0.275, 0.36, 0.34],
    [0.205, 0.57, 0.3],
    [0.135, 0.76, 0.27],
  ];
  layers.forEach(([r, y, h], k) => {
    c.at({ y, ry: k * 0.4 }, () => {
      c.lathe(
        [
          [r * 0.35, 0.03],
          [r, 0],
          [r * 0.5, h * 0.52],
          [r * 0.16, h],
        ],
        10,
        ['#256b40', '#2f8a4e', '#3a9d5c'],
      );
      // snow on the edge
      c.lathe(
        [
          [r * 1.015, 0.004],
          [r * 0.86, h * 0.17],
        ],
        10,
        '#ffffff',
      );
    });
    const balls = 6 - k;
    for (let i = 0; i < balls; i++) {
      const a = (i / balls) * TAU + k * 0.7;
      const q = r * 0.86;
      c.at({ x: Math.sin(a) * q, y: y + h * 0.13, z: Math.cos(a) * q }, () =>
        c.blob(0.034, 0, ['#e8483f', '#ffd23f', '#3b83d6', '#ff7fa5'][(i + k) % 4]),
      );
      const b = a + TAU / balls / 2;
      c.at({ x: Math.sin(b) * r * 0.7, y: y + h * 0.36, z: Math.cos(b) * r * 0.7 }, () => {
        for (const ry of [b, b + 1.6]) c.at({ ry }, () => board(c, 0.022, 0.022, GLOW, 0.012));
      });
    }
  });
  c.shining(0.95, () => {
    c.at({ y: 1.09 }, () => {
      for (const ry of [0, Math.PI]) c.at({ ry }, () => c.at({ z: 0.008 }, () => star(c, 0.095, GOLD)));
      for (const ry of [Math.PI / 2, -Math.PI / 2]) c.at({ ry }, () => c.at({ z: 0.008 }, () => star(c, 0.095, '#ffe08a')));
    });
  });
  for (const [x, z, s, hex, ribbon, ry] of /** @type {[number, number, number, string, string, number][]} */ ([
    [0.22, 0.24, 0.12, '#e8483f', '#ffffff', 0.4],
    [-0.2, 0.27, 0.1, '#3b83d6', '#ffd23f', -0.3],
    [0.02, 0.33, 0.085, '#ffd23f', '#e8483f', 0.1],
  ]))
    c.at({ x, y: 0.03, z, ry }, () => {
      c.slab(s, s * 0.8, s, hex);
      c.slab(s * 0.2, s * 0.81, s * 1.015, ribbon);
      c.slab(s * 1.015, s * 0.81, s * 0.2, ribbon);
      c.at({ y: s * 0.8 }, () => c.blob(s * 0.17, 0, ribbon));
    });
  c.glow(0, 1.1, 0, 0.75, { hex: '#ffe08a', power: 0.7 });
  c.glow(0, 0.55, 0, 1.1, { hex: '#ffcf8a', power: 0.22 });
  c.glow(0, 0.05, 0, 1.6, { hex: '#ffb870', power: 0.55, flat: true });
};
