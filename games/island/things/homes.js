// Buildings where people live, eat and meet.
// @ts-check

import { bar, bush, CREAM, DARK, disc, door, fence, GOLD, hipped, pane, roof, STONE, star, TAU } from './clay.js';

/** @typedef {import('./clay.js').Clay} Clay */

/** What a family house stands on: a garden with a path to the door at `door`. */
const garden = (/** @type {Clay} */ c, /** @type {number} */ door, /** @type {number} */ from) => {
  c.slab(0.94, 0.035, 0.92, '#a9d977', { cut: 0.08 });
  c.at({ x: door, y: 0.035, z: (from + 0.46) / 2 }, () => c.slab(0.15, 0.012, 0.46 - from, '#efe2c8'));
};
const chimney = (/** @type {Clay} */ c, /** @type {number} */ high) => {
  c.slab(0.1, high, 0.1, '#c9674f');
  c.at({ y: high }, () => c.slab(0.13, 0.035, 0.13, STONE));
  c.at({ y: high + 0.035 }, () =>
    c.lathe(
      [
        [0.032, 0],
        [0.026, 0.05],
      ],
      7,
      '#a8503d',
    ),
  );
};
/** A box of flowers under a window. */
const windowBox = (/** @type {Clay} */ c, /** @type {number} */ w, hex = '#ff7fa5') => {
  c.at({ z: 0.025 }, () => c.slab(w, 0.035, 0.05, '#b5744a', { under: true }));
  for (let i = 0; i < 3; i++) c.at({ x: (i - 1) * w * 0.32, y: 0.048, z: 0.03 }, () => c.blob(0.026, 0, i % 2 ? '#ffffff' : hex));
};
/** A mailbox: somebody lives here. */
const mailbox = (/** @type {Clay} */ c) => {
  c.slab(0.022, 0.12, 0.022, '#8a6a52');
  c.at({ y: 0.12, z: 0.01 }, () => c.slab(0.065, 0.055, 0.09, '#f0b13c', { under: true }));
};

/** House, look 1: one floor under a big roof, a round window, a fence. */
export const cottage = (/** @type {Clay} */ c) => {
  garden(c, 0.06, 0.16);
  const [w, h, d] = [0.64, 0.31, 0.5];
  c.at({ x: -0.03, y: 0.035, z: -0.08 }, () => {
    c.slab(w + 0.04, 0.04, d + 0.04, STONE);
    c.at({ y: 0.04 }, () => {
      c.slab(w, h, d, CREAM);
      const wall = d / 2 + 0.008;
      c.at({ x: 0.09, z: wall }, () => door(c, 0.13, 0.24, '#a9693f'));
      c.at({ x: -0.15, y: 0.17, z: wall }, () => {
        pane(c, 0.17, 0.15);
        c.at({ y: -0.115 }, () => windowBox(c, 0.19));
      });
      for (const side of [-1, 1]) c.at({ x: side * (w / 2 + 0.008), y: 0.17, ry: (side * Math.PI) / 2 }, () => pane(c, 0.14, 0.15));
      for (const x of [-0.16, 0.16]) c.at({ x, y: 0.17, z: -wall, ry: Math.PI }, () => pane(c, 0.14, 0.15));
      c.at({ y: h }, () => {
        c.gable(w, 0.3, d, CREAM);
        for (const side of [-1, 1])
          c.at({ x: side * (w / 2 + 0.008), y: 0.12, ry: (side * Math.PI) / 2 }, () => {
            disc(c, 0.06, '#ffffff', 10);
            c.at({ z: 0.006 }, () => disc(c, 0.042, '#ffe59a', 10));
          });
        c.dyed(() => roof(c, w, 0.3, d, '#ffffff', { over: 0.07, tiles: '#dcdcdc' }));
        // a window in the roof
        c.at({ x: 0.0, y: 0.085, z: 0.17 }, () => {
          c.slab(0.17, 0.13, 0.15, CREAM);
          c.at({ y: 0.07, z: 0.083 }, () => pane(c, 0.09, 0.09));
          c.at({ y: 0.13, ry: Math.PI / 2 }, () => {
            c.gable(0.15, 0.065, 0.17, CREAM);
            c.dyed(() => roof(c, 0.15, 0.065, 0.17, '#ffffff', { over: 0.025, thick: 0.025 }));
          });
        });
        c.at({ x: 0.2, y: 0.12, z: -0.1 }, () => chimney(c, 0.3));
      });
    });
  });
  c.at({ x: -0.23, y: 0.035, z: 0.41 }, () => fence(c, 0.4));
  c.at({ x: 0.3, y: 0.035, z: 0.41 }, () => fence(c, 0.24));
  c.at({ x: 0.39, y: 0.03, z: 0.12 }, () => bush(c, 0.085, '#ffffff', 2));
};

/** House, look 2: two floors, a tent roof, a balcony with flowers. */
export const tallhouse = (/** @type {Clay} */ c) => {
  garden(c, 0.1, 0.12);
  const [w, h, d] = [0.54, 0.6, 0.46];
  const wall = '#cfe6f2';
  c.at({ x: -0.03, y: 0.035, z: -0.09 }, () => {
    c.slab(w + 0.04, 0.04, d + 0.04, STONE);
    c.at({ y: 0.04 }, () => {
      c.slab(w, h, d, wall);
      // white corners and a belt between the floors
      for (const x of [-1, 1]) for (const z of [-1, 1]) c.at({ x: (x * w) / 2, z: (z * d) / 2 }, () => c.slab(0.045, h, 0.045, '#ffffff'));
      c.at({ y: 0.29 }, () => c.slab(w + 0.03, 0.035, d + 0.03, '#ffffff', { under: true }));
      const front = d / 2 + 0.008;
      c.at({ x: 0.13, z: front }, () => door(c, 0.12, 0.23, '#d9574a'));
      c.at({ x: -0.12, y: 0.15, z: front }, () => pane(c, 0.17, 0.15));
      for (const x of [-0.12, 0.13]) c.at({ x, y: 0.45, z: front }, () => pane(c, 0.12, 0.15));
      for (const side of [-1, 1])
        for (const y of [0.15, 0.45]) c.at({ x: side * (w / 2 + 0.008), y, ry: (side * Math.PI) / 2 }, () => pane(c, 0.14, 0.15));
      for (const x of [-0.13, 0.13]) for (const y of [0.15, 0.45]) c.at({ x, y, z: -front, ry: Math.PI }, () => pane(c, 0.12, 0.15));
      // the balcony
      c.at({ y: 0.31, z: d / 2 + 0.05 }, () => {
        c.slab(0.46, 0.025, 0.11, '#ffffff', { under: true });
        for (let i = 0; i < 9; i++) c.at({ x: -0.215 + i * 0.05375, y: 0.025, z: 0.045 }, () => c.slab(0.016, 0.08, 0.016, '#ffffff'));
        c.at({ y: 0.1, z: 0.045 }, () => c.slab(0.46, 0.02, 0.026, '#ffffff', { under: true }));
        for (let i = 0; i < 5; i++)
          c.at({ x: -0.18 + i * 0.09, y: 0.125, z: 0.05 }, () => c.blob(0.03, 0, i % 2 ? '#ffd23f' : '#ff6f8f', { seed: i }));
      });
      c.at({ y: h }, () => {
        c.dyed(() => hipped(c, w + 0.15, 0.27, d + 0.15, '#ffffff', { ridge: 0.14, edge: 0.04, edgeHex: '#d2d2d2' }));
        c.at({ x: -0.15, y: 0.1, z: -0.08 }, () => chimney(c, 0.18));
      });
    });
  });
  c.at({ x: 0.36, y: 0.03, z: 0.02 }, () => bush(c, 0.09, '#ff7fa5', 5));
  c.at({ x: 0.35, y: 0.03, z: 0.22 }, () => bush(c, 0.075, '', 7, '#77c04b'));
  c.at({ x: -0.3, y: 0.035, z: 0.36 }, () => mailbox(c));
};

/** House, look 3: the gable to the street, a lower wing with a porch, a tree in the garden. */
export const gabled = (/** @type {Clay} */ c) => {
  garden(c, 0.24, 0.1);
  const wall = '#ffcfae';
  // the high part
  c.at({ x: -0.15, y: 0.035, z: -0.06 }, () => {
    const [w, h, d] = [0.42, 0.44, 0.58];
    c.slab(w + 0.04, 0.04, d + 0.04, STONE);
    c.at({ y: 0.04 }, () => {
      c.slab(w, h, d, wall);
      const front = d / 2 + 0.008;
      c.at({ y: 0.16, z: front }, () => {
        pane(c, 0.22, 0.17);
        c.at({ y: -0.12 }, () => windowBox(c, 0.24, '#ffd23f'));
      });
      c.at({ y: 0.4, z: front }, () => pane(c, 0.13, 0.16));
      for (const z of [-0.15, 0.13]) c.at({ x: -w / 2 - 0.008, y: 0.2, z, ry: -Math.PI / 2 }, () => pane(c, 0.13, 0.16));
      c.at({ y: 0.2, z: -front, ry: Math.PI }, () => pane(c, 0.16, 0.16));
      c.at({ y: h, ry: Math.PI / 2 }, () => {
        c.gable(d, 0.27, w, wall);
        c.dyed(() => roof(c, d, 0.27, w, '#ffffff', { over: 0.065, tiles: '#dcdcdc' }));
      });
    });
  });
  // the wing
  c.at({ x: 0.2, y: 0.035, z: -0.12 }, () => {
    const [w, h, d] = [0.36, 0.28, 0.4];
    c.slab(w + 0.02, 0.04, d + 0.04, STONE);
    c.at({ y: 0.04 }, () => {
      c.slab(w, h, d, '#ffe6d2');
      c.at({ x: 0.04, z: d / 2 + 0.008 }, () => door(c, 0.13, 0.23, '#3f9c8f'));
      c.at({ x: w / 2 + 0.008, y: 0.15, ry: Math.PI / 2 }, () => pane(c, 0.15, 0.14));
      c.at({ x: 0.03, y: 0.15, z: -d / 2 - 0.008, ry: Math.PI }, () => pane(c, 0.14, 0.14));
      c.at({ y: h }, () => {
        c.gable(w, 0.17, d, '#ffe6d2');
        c.dyed(() => roof(c, w - 0.03, 0.17, d, '#ffffff', { over: 0.055, tiles: '#dcdcdc' }));
        c.at({ x: 0.08, y: 0.06, z: -0.1 }, () => chimney(c, 0.22));
      });
    });
  });
  // an apple tree
  c.at({ x: 0.36, y: 0.03, z: 0.32 }, () => {
    c.lathe(
      [
        [0.025, 0],
        [0.018, 0.14],
      ],
      6,
      '#a9693f',
    );
    c.at({ y: 0.12 }, () => bush(c, 0.115, '#f04f45', 3, '#57ad4b'));
  });
  c.at({ x: -0.2, y: 0.035, z: 0.41 }, () => fence(c, 0.46));
};

/** School: a bell tower with a clock, A B C over the door, a yard with a hopscotch. */
export const school = (/** @type {Clay} */ c) => {
  const [wall, brick, red] = ['#ffd98a', '#f2b75c', '#d8503f'];
  c.slab(0.96, 0.035, 0.94, '#e2d3b8', { cut: 0.06 });
  c.at({ y: 0.035, z: -0.14 }, () => {
    const [w, h, d] = [0.86, 0.34, 0.4];
    c.slab(w + 0.03, 0.04, d + 0.03, STONE);
    c.at({ y: 0.04 }, () => {
      c.slab(w, h, d, wall);
      const front = d / 2 + 0.008;
      for (const x of [-0.34, -0.21, 0.21, 0.34]) c.at({ x, y: 0.18, z: front }, () => pane(c, 0.1, 0.19));
      for (const x of [-0.3, -0.1, 0.1, 0.3]) c.at({ x, y: 0.18, z: -front, ry: Math.PI }, () => pane(c, 0.11, 0.19));
      for (const side of [-1, 1])
        for (const z of [-0.09, 0.09]) c.at({ x: side * (w / 2 + 0.008), y: 0.18, z, ry: (side * Math.PI) / 2 }, () => pane(c, 0.1, 0.19));
      c.at({ y: h }, () => {
        c.gable(w, 0.17, d, wall);
        roof(c, w, 0.17, d, red, { over: 0.05, tiles: '#c4452f' });
      });
    });
    // the middle part with the door, the letters and the clock
    c.at({ y: 0.0, z: 0.09 }, () => {
      c.slab(0.32, 0.6, 0.32, brick);
      c.at({ y: 0.035, z: 0.168 }, () => {
        door(c, 0.17, 0.25, '#3b83d6');
        c.at({ y: 0.31 }, () => {
          c.at({ z: 0.0 }, () => {
            c.line(
              [
                [-0.105, 0],
                [0.105, 0],
              ],
              0.095,
              '#ffffff',
            );
          });
          c.at({ z: 0.006 }, () => {
            for (const [char, x, hex] of /** @type {[string, number, string][]} */ ([
              ['A', -0.092, '#e8574c'],
              ['B', 0, '#2fa565'],
              ['C', 0.092, '#3b83d6'],
            ]))
              c.at({ x }, () => c.sign(char, 0.078, hex, 0.24));
          });
        });
        c.shining(0.6, () => {
          c.at({ y: 0.47 }, () => {
            disc(c, 0.085, '#ffffff', 16);
            c.at({ z: 0.005 }, () => {
              for (let i = 0; i < 4; i++)
                c.at({ rz: (i * TAU) / 4 }, () =>
                  c.line(
                    [
                      [0, 0.06],
                      [0, 0.068],
                    ],
                    0.014,
                    DARK,
                  ),
                );
              c.line(
                [
                  [0, 0.054],
                  [0, 0],
                  [0.036, 0.018],
                ],
                0.016,
                DARK,
              );
            });
          });
        });
      });
      // the bell under its own little roof
      c.at({ y: 0.6 }, () => {
        c.slab(0.36, 0.035, 0.36, '#ffffff', { under: true });
        for (const x of [-1, 1])
          for (const z of [-1, 1]) c.at({ x: x * 0.12, y: 0.035, z: z * 0.12 }, () => c.slab(0.036, 0.15, 0.036, '#ffffff'));
        c.at({ y: 0.055 }, () =>
          c.lathe(
            [
              [0.075, 0],
              [0.055, 0.03],
              [0.042, 0.085],
              [0.012, 0.11],
            ],
            10,
            GOLD,
            { under: true },
          ),
        );
        c.at({ y: 0.185 }, () => hipped(c, 0.36, 0.2, 0.36, red, { edge: 0.025, edgeHex: '#c4452f' }));
        c.at({ y: 0.42 }, () => c.blob(0.026, 0, GOLD));
      });
    });
  });
  // the yard: a hopscotch
  c.at({ x: -0.28, y: 0.039, z: 0.34, rx: -Math.PI / 2, rz: Math.PI / 2 }, () => {
    const colours = ['#ff8a3d', '#ffffff', '#5fc2e8', '#ffffff', '#ff8a3d'];
    colours.forEach((hex, i) => {
      const y = 0.17 - i * 0.085;
      for (const x of i % 2 ? [-0.04, 0.04] : [0])
        c.at({ x, y }, () =>
          c.line(
            [
              [0, -0.001],
              [0, 0.001],
            ],
            0.07,
            hex,
          ),
        );
    });
  });
  c.at({ x: 0.36, y: 0.03, z: 0.3 }, () => bush(c, 0.085, '', 3, '#69bb54'));
  c.at({ x: 0.24, y: 0.03, z: 0.38 }, () => bush(c, 0.06, '#ffffff', 6));
};

/** Shop: a striped awning, boxes of fruit, a big apple on the roof. */
export const shop = (/** @type {Clay} */ c) => {
  c.slab(0.94, 0.035, 0.92, '#e2d3b8', { cut: 0.06 });
  const [w, h, d] = [0.74, 0.44, 0.5];
  c.at({ y: 0.035, z: -0.13 }, () => {
    c.slab(w + 0.03, 0.04, d + 0.03, STONE);
    c.slab(w, h, d, '#fff3df');
    const front = d / 2 + 0.008;
    // the shop window and the door
    c.at({ x: -0.13, y: 0.17, z: front }, () => {
      c.line(
        [
          [-0.1, 0],
          [0.1, 0],
        ],
        0.2,
        '#2f8a60',
      );
      c.at({ z: 0.006 }, () =>
        c.line(
          [
            [-0.1, 0],
            [0.1, 0],
          ],
          0.165,
          '#a9e3f5',
        ),
      );
    });
    c.at({ x: 0.22, y: 0.04, z: front }, () => door(c, 0.15, 0.25, '#2f8a60'));
    for (const side of [-1, 1]) c.at({ x: side * (w / 2 + 0.008), y: 0.22, ry: (side * Math.PI) / 2 }, () => pane(c, 0.2, 0.17));
    for (const x of [-0.18, 0.18]) c.at({ x, y: 0.22, z: -front, ry: Math.PI }, () => pane(c, 0.16, 0.17));
    // the awning
    const n = 9;
    c.bare(() => {
      c.at({ y: 0.4, z: d / 2, rx: 0.5 }, () => {
        for (let i = 0; i < n; i++)
          c.at({ x: ((i + 0.5) / n - 0.5) * (w + 0.06), z: 0.115 }, () => {
            const hex = i % 2 ? '#ffffff' : '#e8483f';
            c.slab((w + 0.06) / n, 0.018, 0.23, hex, { under: true });
            // scallops at its edge
            c.at({ z: 0.115, y: 0.008, rx: -0.5 }, () => {
              const r = (w + 0.06) / n / 2;
              c.face(
                Array.from({ length: 6 }, (_, k) => [
                  Math.cos(Math.PI + (k * Math.PI) / 5) * r,
                  Math.sin(Math.PI + (k * Math.PI) / 5) * r * 1.1,
                  0.002,
                ]),
                hex,
                [0, 0, -1],
              );
            });
          });
      });
    });
    // a flat roof with a white edge
    c.at({ y: h }, () => {
      c.slab(w + 0.05, 0.05, d + 0.05, '#ffffff', { cap: '#c9bda9', under: true });
      // the apple
      c.shining(0.32, () => {
        c.at({ y: 0.05, z: 0.04 }, () => {
          c.slab(0.2, 0.03, 0.2, '#ffffff');
          c.at({ y: 0.03 }, () => {
            c.lathe(
              [
                [0.06, 0],
                [0.125, 0.035],
                [0.165, 0.115],
                [0.15, 0.2],
                [0.085, 0.24],
                [0.02, 0.215],
              ],
              14,
              '#e8483f',
              { soft: true },
            );
            c.at({ y: 0.21, rz: -0.15 }, () => c.slab(0.022, 0.095, 0.022, '#7a4b34'));
            c.at({ x: 0.015, y: 0.275, ry: 0.5 }, () => {
              for (const s of [-1, 1])
                c.face(
                  [
                    [0, 0, 0],
                    [0.05, 0.045, 0.03],
                    [0.125, 0.035, 0],
                    [0.055, 0.005, -0.03],
                  ],
                  '#5fbf4f',
                  [0.05, s, 0],
                );
            });
          });
        });
      });
    });
  });
  // fruit and vegetables in front
  /** @type {[number, string, string][]} */
  const boxes = [
    [-0.33, '#ff9a2e', '#ffb85c'],
    [-0.15, '#6cc04a', '#8fd166'],
    [0.03, '#e8483f', '#ff7a66'],
  ];
  for (const [x, hex, light] of boxes)
    c.at({ x, y: 0.035, z: 0.3, rx: 0.2 }, () => {
      c.slab(0.155, 0.085, 0.135, '#c98f57', { cap: '#8a5c38' });
      for (let i = 0; i < 6; i++)
        c.at({ x: ((i % 3) - 1) * 0.045, y: 0.1, z: (i < 3 ? -1 : 1) * 0.03 }, () => c.blob(0.03, 0, i % 2 ? hex : light, { seed: i }));
    });
};

/** English cottage with a café: timber walls, a steep roof with a huge cup, tables outside, a red telephone box. */
export const cafe = (/** @type {Clay} */ c) => {
  const beam = '#7a4b34';
  const [w, h, d] = [0.62, 0.36, 0.5];
  c.slab(0.92, 0.04, 0.9, '#cfd8b2', { cut: 0.12 });
  c.at({ x: -0.12, z: -0.06, y: 0.03 }, () => {
    c.slab(w + 0.05, 0.06, d + 0.05, STONE);
    c.at({ y: 0.05 }, () => {
      c.slab(w, h, d, CREAM);
      // beams on all four walls
      for (const [turn, width, depth] of [
        [0, w, d],
        [Math.PI / 2, d, w],
        [Math.PI, w, d],
        [-Math.PI / 2, d, w],
      ])
        c.at({ ry: turn }, () =>
          c.at({ z: depth / 2 + 0.006 }, () => {
            const x = width / 2 - 0.02;
            for (const at of [-x, x])
              c.line(
                [
                  [at, 0.02],
                  [at, h - 0.02],
                ],
                0.04,
                beam,
              );
            c.line(
              [
                [-x, h - 0.02],
                [x, h - 0.02],
              ],
              0.04,
              beam,
            );
          }),
        );
      const wall = d / 2 + 0.008;
      c.at({ x: 0.03, z: wall }, () => door(c, 0.13, 0.26, '#2f8a60'));
      for (const x of [-0.18, 0.22]) c.at({ x, y: 0.2, z: wall }, () => pane(c, 0.12, 0.15));
      c.at({ ry: Math.PI }, () => {
        for (const x of [-0.16, 0.16]) c.at({ x, y: 0.2, z: wall }, () => pane(c, 0.13, 0.15));
      });
      c.at({ ry: -Math.PI / 2 }, () => c.at({ y: 0.2, z: w / 2 + 0.008 }, () => pane(c, 0.14, 0.15)));
      c.at({ ry: Math.PI / 2 }, () => c.at({ y: 0.2, z: w / 2 + 0.008 }, () => pane(c, 0.14, 0.15)));
      // the roof: a wall under it and two thick leaves
      c.at({ y: h }, () => {
        c.gable(w, 0.33, d, CREAM);
        const lean = Math.atan2(0.33, d / 2);
        const long = Math.hypot(0.33, d / 2) + 0.09;
        for (const side of [0, Math.PI])
          c.at({ ry: side }, () =>
            c.at({ y: 0.36, rx: lean }, () =>
              c.at({ z: long / 2 }, () => {
                c.slab(w + 0.12, 0.05, long, '#5b86a8', { under: true });
                c.bare(() => {
                  c.at({ y: 0.012, z: 0.012 }, () => c.slab(w + 0.14, 0.05, long * 0.36, '#4c7497', { under: true }));
                });
              }),
            ),
          );
        // attic windows
        for (const side of [-1, 1])
          c.at({ x: (side * w) / 2 + side * 0.008, y: 0.12, ry: (side * Math.PI) / 2 }, () => pane(c, 0.09, 0.11, beam, '#ffe59a'));
        c.at({ x: -0.19, y: 0.1, z: -0.1 }, () => {
          c.slab(0.11, 0.38, 0.11, '#c9674f');
          c.at({ y: 0.36 }, () => c.slab(0.14, 0.04, 0.14, STONE));
          c.at({ y: 0.4 }, () =>
            c.lathe(
              [
                [0.035, 0],
                [0.028, 0.06],
              ],
              8,
              '#a8503d',
            ),
          );
        });
      });
    });
  });
  // the cup of tea on the ridge
  c.shining(0.3, () => {
    c.at({ x: 0.0, y: 0.755, z: -0.06 }, () => {
      c.at({ y: -0.03 }, () => c.slab(0.12, 0.05, 0.1, '#7a4b34'));
      c.at({ y: 0.02 }, () => {
        c.lathe(
          [
            [0.08, 0],
            [0.17, 0.02],
            [0.17, 0.03],
          ],
          14,
          '#ffffff',
          { under: true },
        );
        c.at({ y: 0.03 }, () => {
          c.lathe(
            [
              [0.065, 0],
              [0.105, 0.045],
              [0.125, 0.105],
              [0.13, 0.155],
            ],
            14,
            ['#ffffff', '#ffffff', '#e2574c'],
            { cap: '#8a4f2a' },
          );
          c.at({ x: 0.125, y: 0.085, rz: -0.2 }, () =>
            c.line(
              Array.from({ length: 7 }, (_, i) => [Math.sin((i / 6) * Math.PI) * 0.07, Math.cos((i / 6) * Math.PI) * 0.05]),
              0.024,
              '#ffffff',
              0.026,
            ),
          );
          // steam
          for (const [x, z, k] of [
            [-0.04, 0, 1],
            [0.045, 0.02, 0.8],
          ])
            c.at({ x, y: 0.17, z, s: k }, () =>
              c.line(
                [
                  [0, 0],
                  [0.022, 0.035],
                  [-0.012, 0.075],
                  [0.014, 0.12],
                ],
                0.024,
                '#ffffff',
                0.024,
              ),
            );
        });
      });
    });
  });
  // two tables with stools
  /** @type {[number, number, string][]} */
  const tables = [
    [-0.33, 0.35, '#e2574c'],
    [-0.02, 0.37, '#3b83d6'],
  ];
  for (const [x, z, hex] of tables)
    c.at({ x, y: 0.035, z }, () => {
      c.lathe(
        [
          [0.045, 0],
          [0.012, 0.012],
          [0.012, 0.11],
        ],
        6,
        '#5b4a63',
      );
      c.at({ y: 0.11 }, () =>
        c.lathe(
          [
            [0.085, 0],
            [0.085, 0.014],
          ],
          12,
          '#ffffff',
          { under: true },
        ),
      );
      c.at({ x: 0.02, y: 0.124, z: 0.015 }, () =>
        c.lathe(
          [
            [0.014, 0],
            [0.022, 0.026],
          ],
          7,
          hex,
          { cap: '#8a4f2a' },
        ),
      );
      for (const side of [-1, 1])
        c.at({ x: side * 0.115 }, () => {
          c.lathe(
            [
              [0.012, 0],
              [0.012, 0.055],
            ],
            5,
            '#5b4a63',
          );
          c.at({ y: 0.055 }, () =>
            c.lathe(
              [
                [0.038, 0],
                [0.038, 0.016],
              ],
              8,
              hex,
              { under: true },
            ),
          );
        });
    });
  // roses at the wall
  /** @type {[number, number][]} */
  const roses = [
    [-0.4, 0.2],
    [0.13, 0.22],
  ];
  roses.forEach(([x, z], i) => {
    c.at({ x, y: 0.09, z }, () => {
      c.blob(0.065, 1, '#5fae4c', { seed: i, rough: 0.2 });
      for (let k = 0; k < 3; k++)
        c.at({ x: (k - 1) * 0.04, y: 0.045 - Math.abs(k - 1) * 0.02, z: 0.035 }, () => c.blob(0.02, 0, i % 2 ? '#ffffff' : '#ff7fa5'));
    });
  });
  // the telephone box
  c.at({ x: 0.32, z: 0.28, y: 0.03 }, () => {
    const red = '#e23b3b';
    c.slab(0.21, 0.04, 0.21, '#b52c30');
    c.at({ y: 0.04 }, () => {
      c.slab(0.18, 0.4, 0.18, red);
      for (let i = 0; i < 4; i++)
        c.at({ ry: (i * Math.PI) / 2 }, () =>
          c.at({ z: 0.0915 }, () => {
            for (const x of [-0.032, 0.032])
              for (let k = 0; k < 4; k++)
                c.at({ x, y: 0.075 + k * 0.072 }, () =>
                  c.line(
                    [
                      [0, -0.004],
                      [0, 0.004],
                    ],
                    0.05,
                    '#d8f3fb',
                  ),
                );
            c.at({ y: 0.365 }, () =>
              c.line(
                [
                  [-0.05, 0],
                  [0.05, 0],
                ],
                0.032,
                '#ffffff',
              ),
            );
          }),
        );
      c.at({ y: 0.4 }, () => {
        c.slab(0.21, 0.03, 0.21, '#b52c30');
        c.at({ y: 0.03 }, () => c.slab(0.18, 0.05, 0.18, red, { top: 0.6 }));
      });
    });
  });
  c.glow(0.32, 0.32, 0.38, 0.6, { hex: '#ffd9a0', power: 0.35 });
  c.glow(-0.16, 0.05, 0.4, 0.8, { power: 0.42, flat: true });
};

/** Two narrow homes under one roof: two doors, two gables, a hedge between the gardens. */
export const terrace = (/** @type {Clay} */ c) => {
  garden(c, -0.33, 0.12);
  c.at({ x: 0.33, y: 0.035, z: 0.29 }, () => c.slab(0.15, 0.012, 0.34, '#efe2c8'));
  const [w, h, d] = [0.44, 0.5, 0.52];
  for (const s of [-1, 1]) {
    const wall = s < 0 ? CREAM : '#cfe8dc';
    c.at({ x: s * 0.22, y: 0.035, z: -0.11 }, () => {
      c.slab(w + 0.02, 0.04, d + 0.04, STONE);
      c.at({ y: 0.04 }, () => {
        c.slab(w - 0.002, h, d, wall);
        const front = d / 2 + 0.008;
        c.at({ x: s * 0.11, z: front }, () => {
          door(c, 0.125, 0.24, s < 0 ? '#d9574a' : '#3b83d6');
          // a little roof over it
          c.at({ y: 0.285, z: 0.05, rx: 0.4 }, () => c.dyed(() => c.slab(0.2, 0.022, 0.13, '#ffffff', { under: true })));
        });
        c.at({ x: s * -0.09, y: 0.15, z: front }, () => {
          pane(c, 0.13, 0.15);
          c.at({ y: -0.115 }, () => windowBox(c, 0.15, s < 0 ? '#ff7fa5' : '#ffd23f'));
        });
        for (const x of [-0.1, 0.1]) c.at({ x, y: 0.4, z: front }, () => pane(c, 0.11, 0.14));
        for (const x of [-0.11, 0.11]) for (const y of [0.15, 0.4]) c.at({ x, y, z: -front, ry: Math.PI }, () => pane(c, 0.12, 0.14));
        for (const y of [0.15, 0.4]) c.at({ x: s * (w / 2 + 0.008), y, ry: (s * Math.PI) / 2 }, () => pane(c, 0.14, 0.14));
        // each home has its own gable to the street
        c.at({ y: h, ry: Math.PI / 2 }, () => {
          c.gable(d, 0.23, w, wall);
          c.dyed(() => roof(c, d, 0.23, w - 0.035, '#ffffff', { over: 0.045, tiles: '#dcdcdc' }));
        });
        c.at({ y: h + 0.07, z: front }, () => {
          disc(c, 0.05, '#ffffff', 10);
          c.at({ z: 0.006 }, () => disc(c, 0.034, '#ffe59a', 10));
        });
      });
    });
  }
  // the chimney both share
  c.at({ y: 0.6, z: -0.13 }, () => chimney(c, 0.27));
  c.at({ y: 0.035, z: 0.3 }, () => c.slab(0.06, 0.1, 0.28, '#4f9f47', { cut: 0.015, cap: '#63b855' }));
  for (const s of [-1, 1]) c.at({ x: s * 0.14, y: 0.035, z: 0.42 }, () => fence(c, 0.17));
  c.at({ x: -0.12, y: 0.03, z: 0.24 }, () => bush(c, 0.055, '#ffffff', 2));
  c.at({ x: 0.12, y: 0.03, z: 0.24 }, () => bush(c, 0.055, '#ff7fa5', 4));
};

/** A tall house for many families: five floors, balconies in the colour of the house, washing on the roof. */
export const flats = (/** @type {Clay} */ c) => {
  c.slab(0.94, 0.035, 0.92, '#a9d977', { cut: 0.08 });
  c.at({ y: 0.035, z: 0.34 }, () => c.slab(0.2, 0.012, 0.24, '#efe2c8'));
  const [w, d, floor, floors] = [0.66, 0.5, 0.245, 5];
  c.at({ y: 0.035, z: -0.08 }, () => {
    c.slab(w + 0.04, 0.05, d + 0.04, STONE);
    c.at({ y: 0.05 }, () => {
      const front = d / 2 + 0.008;
      c.slab(w, floor * floors, d, '#fff6e6');
      // the middle part with the stairs
      c.at({ z: d / 2 - 0.02 }, () => c.dyed(() => c.slab(0.17, floor * floors + 0.1, 0.09, '#ffffff')));
      c.at({ z: front + 0.04 }, () => door(c, 0.12, 0.2, '#3f5a86'));
      c.at({ y: 0.235, z: front + 0.09 }, () => c.slab(0.24, 0.022, 0.13, '#ffffff', { under: true }));
      for (let k = 0; k < floors; k++) {
        const y = k * floor;
        if (k) c.at({ y: y + 0.12, z: front + 0.04 }, () => pane(c, 0.09, 0.1, '#ffffff', '#ffe59a'));
        c.at({ y: y + floor - 0.012 }, () => c.slab(w + 0.015, 0.018, d + 0.015, '#ffffff', { under: true }));
        for (const s of [-1, 1]) {
          c.at({ x: s * 0.21, y: y + 0.125, z: front }, () => pane(c, 0.15, 0.16));
          if (k) {
            // a balcony, on some a plant
            c.at({ x: s * 0.21, y: y + 0.012, z: front + 0.045 }, () => {
              c.slab(0.215, 0.02, 0.1, '#ffffff', { under: true });
              c.at({ y: 0.02, z: 0.04 }, () => c.dyed(() => c.slab(0.215, 0.075, 0.02, '#ffffff')));
              for (const e of [-1, 1]) c.at({ x: e * 0.0985, y: 0.02 }, () => c.dyed(() => c.slab(0.018, 0.075, 0.1, '#ffffff')));
              if ((k + (s > 0 ? 1 : 0)) % 2)
                c.at({ x: 0.05, y: 0.1, z: 0.035 }, () => c.blob(0.035, 0, k % 3 ? '#5fae4c' : '#ff7fa5', { seed: k }));
            });
          }
          for (const z of [-0.12, 0.1]) c.at({ x: s * (w / 2 + 0.008), y: y + 0.13, z, ry: (s * Math.PI) / 2 }, () => pane(c, 0.11, 0.13));
        }
        for (const x of [-0.21, 0, 0.21]) c.at({ x, y: y + 0.13, z: -front, ry: Math.PI }, () => pane(c, 0.12, 0.13));
      }
      c.at({ y: floor * floors }, () => {
        c.slab(w + 0.05, 0.045, d + 0.05, '#ffffff', { cap: '#d5cbbb', under: true });
        c.at({ y: 0.045 }, () => {
          c.at({ x: -0.19, z: -0.1 }, () => {
            c.dyed(() => c.slab(0.18, 0.13, 0.18, '#ffffff'));
            c.at({ y: 0.13 }, () => c.slab(0.21, 0.02, 0.21, '#ffffff', { under: true }));
          });
          // washing on a line
          for (const x of [0.03, 0.29]) c.at({ x, z: 0.1 }, () => c.slab(0.014, 0.15, 0.014, '#8a6a52'));
          bar(c, [0.03, 0.14, 0.1], [0.29, 0.14, 0.1], 0.008, '#ffffff');
          for (const [x, hex, long] of /** @type {[number, string, number][]} */ ([
            [0.085, '#ff7a66', 0.085],
            [0.16, '#5fc2e8', 0.07],
            [0.235, '#ffd23f', 0.09],
          ]))
            c.at({ x, y: 0.14 - long, z: 0.1 }, () => c.slab(0.056, long, 0.01, hex, { under: true }));
          // the aerial
          c.at({ x: 0.2, z: -0.16 }, () => {
            c.slab(0.012, 0.22, 0.012, '#8d9aa8');
            for (const [y, long] of [
              [0.13, 0.12],
              [0.17, 0.09],
              [0.21, 0.06],
            ])
              c.at({ y }, () => c.slab(long, 0.01, 0.01, '#8d9aa8', { under: true }));
          });
        });
      });
    });
  });
  c.at({ x: -0.34, y: 0.03, z: 0.34 }, () => bush(c, 0.08, '#ffffff', 2));
  c.at({ x: 0.34, y: 0.03, z: 0.34 }, () => bush(c, 0.08, '#ff7fa5', 5));
};

/** Hotel: four floors with awnings, a blue roof, golden stars, a red carpet between two small palms. */
export const hotel = (/** @type {Clay} */ c) => {
  const [wall, blue, red] = ['#f7dfc0', '#40598c', '#c93a46'];
  c.slab(0.96, 0.035, 0.94, '#e2d3b8', { cut: 0.06 });
  const [w, d, h] = [0.76, 0.48, 0.84];
  c.at({ y: 0.035, z: -0.13 }, () => {
    c.slab(w + 0.04, 0.045, d + 0.04, STONE);
    c.at({ y: 0.045 }, () => {
      c.slab(w, h, d, wall);
      const front = d / 2 + 0.008;
      for (const y of [0.28, 0.555]) c.at({ y }, () => c.slab(w + 0.025, 0.025, d + 0.025, '#ffffff', { under: true }));
      for (const x of [-1, 1]) for (const z of [-1, 1]) c.at({ x: (x * w) / 2, z: (z * d) / 2 }, () => c.slab(0.05, h, 0.05, '#ffffff'));
      const window = (/** @type {number} */ awning) => {
        pane(c, 0.11, 0.16);
        if (awning) c.at({ y: 0.085, z: 0.035, rx: 0.6 }, () => c.slab(0.145, 0.014, 0.09, red, { under: true }));
      };
      for (const y of [0.42, 0.7]) for (const x of [-0.27, -0.09, 0.09, 0.27]) c.at({ x, y, z: front }, () => window(1));
      for (const x of [-0.27, 0.27]) c.at({ x, y: 0.15, z: front }, () => pane(c, 0.15, 0.17, '#ffffff', '#ffe59a'));
      for (const s of [-1, 1])
        for (const y of [0.15, 0.42, 0.7])
          for (const z of [-0.1, 0.1]) c.at({ x: s * (w / 2 + 0.008), y, z, ry: (s * Math.PI) / 2 }, () => pane(c, 0.1, 0.15));
      for (const y of [0.15, 0.42, 0.7])
        for (const x of [-0.25, 0, 0.25]) c.at({ x, y, z: -front, ry: Math.PI }, () => pane(c, 0.12, 0.15));
      // the way in
      c.at({ z: front }, () => {
        door(c, 0.17, 0.23, '#7a3b2e', GOLD);
        for (const x of [-0.125, 0.125]) c.at({ x, z: 0.13 }, () => c.slab(0.02, 0.25, 0.02, GOLD));
        c.at({ y: 0.25, z: 0.075 }, () => c.slab(0.3, 0.05, 0.16, red, { under: true }));
        for (let i = 0; i < 5; i++) c.at({ x: (i - 2) * 0.052, y: 0.276, z: 0.158 }, () => star(c, 0.021, GOLD));
      });
      // the roof, steep and then flat, with round windows
      c.at({ y: h }, () => {
        c.slab(w + 0.06, 0.035, d + 0.06, '#ffffff', { under: true });
        c.at({ y: 0.035 }, () => c.slab(w + 0.02, 0.2, d + 0.02, blue, { top: 0.8, cap: '#5b76ac' }));
        for (const x of [-0.24, 0.24])
          c.at({ x, y: 0.115, z: d / 2 - 0.02 }, () => {
            c.slab(0.1, 0.09, 0.07, '#ffffff');
            c.at({ y: -0.0, z: 0.037 }, () => c.at({ y: 0.045 }, () => disc(c, 0.032, '#ffe59a', 9)));
            c.at({ y: 0.09 }, () => c.slab(0.12, 0.018, 0.09, blue, { under: true }));
          });
        // the big letter in a golden ring
        c.shining(0.7, () => {
          c.at({ y: 0.235, z: 0.1 }, () => {
            c.slab(0.07, 0.05, 0.05, GOLD);
            c.at({ y: 0.16 }, () => {
              for (const s of [0, Math.PI])
                c.at({ ry: s }, () => {
                  c.at({ z: 0.02 }, () => disc(c, 0.13, GOLD, 18));
                  c.at({ z: 0.024 }, () => disc(c, 0.108, '#ffffff', 18));
                  c.at({ z: 0.028 }, () => c.sign('H', 0.13, red, 0.24));
                });
              c.at({ z: -0.02, rx: Math.PI / 2 }, () =>
                c.lathe(
                  [
                    [0.13, 0],
                    [0.13, 0.04],
                  ],
                  18,
                  '#d99a1c',
                ),
              );
            });
          });
        });
        // two flags without a country
        for (const [x, hex] of /** @type {[number, string][]} */ ([
          [-0.3, '#8a5fd0'],
          [0.3, '#2fa99a'],
        ]))
          c.at({ x, y: 0.2, z: -0.05 }, () => {
            c.slab(0.014, 0.26, 0.014, '#ffffff');
            c.windy(
              (_, u) => Math.max(0, Math.abs(u - x)) * 0.14,
              () => {
                for (const s of [-1, 1])
                  c.face(
                    [
                      [0, 0.25, 0],
                      [0.13, 0.21, 0.01],
                      [0, 0.15, 0],
                    ],
                    hex,
                    [0, 0.2, s],
                  );
              },
            );
          });
      });
    });
  });
  // the carpet and the palms
  c.at({ y: 0.036, z: 0.34 }, () => c.slab(0.15, 0.008, 0.26, red));
  for (const x of [-0.2, 0.2])
    c.at({ x, y: 0.035, z: 0.33 }, () => {
      c.lathe(
        [
          [0.04, 0],
          [0.052, 0.07],
        ],
        8,
        '#ffffff',
        { cap: '#7a5238' },
      );
      c.at({ y: 0.07 }, () => c.slab(0.02, 0.1, 0.02, '#a9693f'));
      for (let k = 0; k < 6; k++)
        c.at({ y: 0.165, ry: (k * TAU) / 6 + x }, () => {
          const leaf = [
            [0, 0, 0],
            [0.028, 0.022, 0.05],
            [0, -0.012, 0.115],
            [-0.028, 0.022, 0.05],
          ];
          c.face(leaf, k % 2 ? '#4fae58' : '#6cc152', [0, -1, 0]);
          c.face(leaf, '#3f8f48', [0, 1, 0]);
        });
    });
  c.glow(0, 1.32, 0, 0.75, { hex: '#ffcf7a', power: 0.45 });
};
