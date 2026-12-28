// Buildings that serve the town: doctor, bank, town hall, fire station, post office, clock tower, newspaper.
// @ts-check

import { bar, board, bush, DARK, disc, door, GOLD, hipped, pane, roof, STONE, TAU, wheel } from './clay.js';

/** @typedef {import('./clay.js').Clay} Clay */

const PAVED = '#e2d3b8';
/** A clock on a wall, looking along +z. */
const clock = (/** @type {Clay} */ c, /** @type {number} */ r, rim = GOLD, at = 0.6) => {
  c.shining(0.62, () => {
    disc(c, r * 1.16, rim, 20);
    c.at({ z: 0.005 }, () => disc(c, r, '#fffdf4', 20));
    c.at({ z: 0.01 }, () => {
      c.piece();
      for (let i = 0; i < 12; i++)
        c.at({ rz: (i * TAU) / 12 }, () =>
          c.face(
            [
              [-r * 0.035, r * 0.76, 0],
              [r * 0.035, r * 0.76, 0],
              [r * 0.035, r * 0.92, 0],
              [-r * 0.035, r * 0.92, 0],
            ],
            DARK,
            [0, r * 0.8, -1],
          ),
        );
      c.line(
        [
          [0, r * 0.68],
          [0, 0],
          [Math.sin(at * TAU) * r * -0.5, Math.cos(at * TAU) * r * -0.5],
        ],
        r * 0.13,
        DARK,
      );
    });
  });
};

/** Health centre: white, with a big green cross on the roof and an ambulance at the door. */
export const doctor = (/** @type {Clay} */ c) => {
  const [green, blue] = ['#23a86b', '#3b83d6'];
  c.slab(0.96, 0.035, 0.94, '#dfe4e6', { cut: 0.06 });
  const [w, h, d] = [0.8, 0.42, 0.46];
  c.at({ y: 0.035, z: -0.18 }, () => {
    c.slab(w, h, d, '#ffffff');
    const front = d / 2 + 0.008;
    c.at({ y: 0.0 }, () => c.slab(w + 0.012, 0.06, d + 0.012, green));
    c.at({ z: front }, () => {
      board(c, 0.24, 0.27, '#a9e3f5');
      c.at({ y: 0.135 }, () => board(c, 0.24, 0.27, '#a9e3f5', 0.001));
      c.at({ y: 0.135, z: 0.004 }, () => {
        for (const x of [-0.12, 0, 0.12]) c.at({ x }, () => board(c, 0.018, 0.27, '#ffffff'));
        c.at({ y: 0.135 }, () => board(c, 0.258, 0.018, '#ffffff'));
      });
      c.at({ y: 0.3, z: 0.09 }, () => c.slab(0.36, 0.035, 0.2, green, { under: true }));
      for (const x of [-0.16, 0.16]) c.at({ x, z: 0.17 }, () => c.slab(0.022, 0.3, 0.022, '#ffffff'));
      for (const x of [-0.29, 0.29]) c.at({ x, y: 0.23 }, () => pane(c, 0.15, 0.17));
    });
    for (const s of [-1, 1])
      for (const z of [-0.11, 0.11]) c.at({ x: s * (w / 2 + 0.008), y: 0.23, z, ry: (s * Math.PI) / 2 }, () => pane(c, 0.13, 0.17));
    for (const x of [-0.26, 0, 0.26]) c.at({ x, y: 0.23, z: -front, ry: Math.PI }, () => pane(c, 0.14, 0.17));
    c.at({ y: h }, () => {
      c.slab(w + 0.04, 0.05, d + 0.04, '#ffffff', { cap: '#cfe0dc', under: true });
      // the upper floor with the cross on all sides
      c.at({ y: 0.05, z: -0.02 }, () => {
        c.slab(0.42, 0.3, 0.32, '#ffffff');
        c.at({ y: 0.3 }, () => c.slab(0.46, 0.04, 0.36, green, { under: true }));
        for (const [ry, z] of [
          [0, 0.168],
          [Math.PI, 0.168],
          [Math.PI / 2, 0.218],
          [-Math.PI / 2, 0.218],
        ])
          c.shining(0.75, () => {
            c.at({ ry }, () => c.at({ y: 0.155, z }, () => c.sign('+', 0.27, green, 0.36)));
          });
      });
    });
  });
  // the ambulance
  c.at({ x: 0.17, y: 0.035, z: 0.3, ry: -0.12 }, () => {
    c.at({ y: 0.035 }, () => {
      c.at({ x: 0.03 }, () => c.slab(0.27, 0.15, 0.15, '#ffffff'));
      c.at({ x: -0.155 }, () => c.slab(0.12, 0.09, 0.145, '#ffffff'));
      c.at({ x: -0.135, y: 0.09 }, () => c.slab(0.09, 0.05, 0.13, '#8fd3ec', { top: 0.72, cap: '#ffffff' }));
      for (const s of [-1, 1])
        c.at({ x: 0.03, y: 0.065, z: s * 0.0765, ry: s > 0 ? 0 : Math.PI }, () => {
          c.at({ y: -0.025 }, () => board(c, 0.27, 0.03, '#ff8a3d'));
          c.at({ y: 0.045, z: 0.002 }, () => c.sign('+', 0.07, blue, 0.34));
        });
      c.shining(0.8, () => {
        c.at({ x: -0.06, y: 0.15 }, () => c.slab(0.035, 0.028, 0.08, blue));
      });
    });
    for (const x of [-0.13, 0.1])
      for (const s of [-1, 1]) c.at({ x, y: 0.036, z: s * 0.058, ry: s > 0 ? 0 : Math.PI }, () => wheel(c, 0.036, 0.024));
  });
  c.glow(0, 0.68, 0, 0.75, { hex: '#5dffb0', power: 0.22 });
  c.at({ x: -0.34, y: 0.03, z: 0.33 }, () => bush(c, 0.075, '#ffffff', 2));
};

/** Bank: columns, a coin over the door, a pink piggy bank before the steps. */
export const bank = (/** @type {Clay} */ c) => {
  const wall = '#e9e2d4';
  c.slab(0.96, 0.035, 0.94, PAVED, { cut: 0.06 });
  c.at({ y: 0.035, z: -0.14 }, () => {
    for (const [i, k] of [0, 0.045, 0.09].entries())
      c.at({ y: i * 0.035 }, () => c.slab(0.88 - k, 0.035, 0.64 - k, i % 2 ? '#f6efe0' : STONE));
    c.at({ y: 0.105 }, () => {
      c.slab(0.66, 0.42, 0.42, wall);
      for (const x of [-0.31, -0.105, 0.105, 0.31])
        for (const z of [0.255, -0.255])
          c.at({ x, z }, () =>
            c.lathe(
              [
                [0.045, 0],
                [0.045, 0.03],
                [0.033, 0.04],
                [0.029, 0.37],
                [0.046, 0.39],
                [0.046, 0.42],
              ],
              9,
              '#ffffff',
            ),
          );
      c.at({ z: 0.216 }, () => door(c, 0.14, 0.3, '#3f6b5a', GOLD));
      for (const x of [-0.21, 0.21]) c.at({ x, y: 0.22, z: 0.216 }, () => pane(c, 0.09, 0.2));
      for (const s of [-1, 1])
        for (const z of [-0.1, 0.1]) c.at({ x: s * 0.336, y: 0.22, z, ry: (s * Math.PI) / 2 }, () => pane(c, 0.1, 0.2));
      for (const x of [-0.2, 0, 0.2]) c.at({ x, y: 0.22, z: -0.216, ry: Math.PI }, () => pane(c, 0.1, 0.2));
      c.at({ y: 0.42 }, () => {
        c.slab(0.78, 0.055, 0.62, '#ffffff', { under: true });
        c.at({ y: 0.055, ry: Math.PI / 2 }, () => {
          c.gable(0.6, 0.19, 0.76, '#f6efe0');
          roof(c, 0.6, 0.19, 0.76, '#5f9c86', { over: 0.025, thick: 0.03 });
        });
        // the coin
        c.shining(0.35, () => {
          for (const s of [0, Math.PI])
            c.at({ ry: s }, () =>
              c.at({ y: 0.135, z: 0.31 }, () => {
                c.at({ z: 0.022 }, () => disc(c, 0.105, '#e8a51f', 20));
                c.at({ z: 0.026 }, () => disc(c, 0.088, '#ffd23f', 20));
                c.at({ z: 0.031 }, () => c.sign('€', 0.115, '#a86a10', 0.17));
                c.at({ rx: Math.PI / 2, z: -0.01 }, () =>
                  c.lathe(
                    [
                      [0.105, 0],
                      [0.105, 0.032],
                    ],
                    20,
                    '#d9951a',
                  ),
                );
              }),
            );
        });
      });
    });
  });
  // the piggy bank
  c.at({ x: 0.27, y: 0.035, z: 0.34, ry: -0.5 }, () => {
    const [pink, dark] = ['#ff9db8', '#e87595'];
    for (const x of [-0.045, 0.045]) for (const z of [-0.035, 0.035]) c.at({ x, z }, () => c.slab(0.03, 0.05, 0.03, dark));
    c.at({ y: 0.1 }, () => {
      c.at({ rz: Math.PI / 2, y: 0 }, () => c.blob(0.083, 1, pink, { squash: 1.25 }));
      c.at({ x: 0.1, y: 0.005, ry: Math.PI / 2 }, () => {
        c.at({ rx: Math.PI / 2 }, () =>
          c.lathe(
            [
              [0.034, 0],
              [0.034, 0.03],
            ],
            8,
            dark,
          ),
        );
        for (const x of [-0.012, 0.012]) c.at({ x, z: 0.032 }, () => disc(c, 0.007, '#a8496a', 5));
      });
      for (const s of [-1, 1]) {
        c.at({ x: 0.06, y: 0.065, z: s * 0.04, rx: s * 0.4 }, () => c.slab(0.022, 0.04, 0.034, dark, { top: 0.2 }));
        c.at({ x: 0.088, y: 0.028, z: s * 0.036 }, () => c.blob(0.009, 0, DARK));
      }
      c.at({ y: 0.081 }, () => c.slab(0.05, 0.005, 0.012, DARK));
      // the coin that goes in
      c.at({ y: 0.115 }, () => {
        for (const s of [0, Math.PI]) c.at({ ry: s, z: 0 }, () => c.at({ z: 0.006 }, () => disc(c, 0.034, '#ffd23f', 12)));
      });
    });
  });
  c.at({ x: -0.36, y: 0.03, z: 0.34 }, () => bush(c, 0.07, '', 3, '#69bb54'));
};

/** Town hall: arches below, a balcony with flags, a clock in the gable. */
export const townhall = (/** @type {Clay} */ c) => {
  const [wall, stone, roofHex] = ['#ffe3a8', '#e9dcc3', '#c9573f'];
  c.slab(0.96, 0.035, 0.94, PAVED, { cut: 0.05 });
  const [w, d, h] = [0.84, 0.46, 0.68];
  c.at({ y: 0.035, z: -0.16 }, () => {
    c.slab(w + 0.04, 0.045, d + 0.04, STONE);
    c.slab(w, h, d, wall);
    const front = d / 2;
    for (const x of [-1, 1]) for (const z of [-1, 1]) c.at({ x: (x * w) / 2, z: (z * d) / 2 }, () => c.slab(0.06, h, 0.06, stone));
    // the arcade
    c.at({ z: front + 0.06 }, () => {
      const [n, wide] = [5, w / 5];
      c.at({ y: 0.26 }, () => c.slab(w + 0.02, 0.075, 0.14, stone, { under: true }));
      for (let i = 0; i <= n; i++) c.at({ x: (i - n / 2) * wide * 0.985, z: 0.04 }, () => c.slab(0.042, 0.27, 0.05, stone));
      for (let i = 0; i < n; i++)
        c.at({ x: (i - (n - 1) / 2) * wide * 0.985, z: 0.066, y: 0.18 }, () => {
          // the corners over an arch
          c.piece();
          const r = wide / 2 - 0.02;
          for (const s of [-1, 1])
            for (let k = 0; k < 4; k++) {
              const at = (/** @type {number} */ q) => [Math.sin((q / 4) * (Math.PI / 2)) * r * s, Math.cos((q / 4) * (Math.PI / 2)) * r];
              const [a, b] = [at(k), at(k + 1)];
              c.face(
                [
                  [a[0], a[1], 0],
                  [b[0], b[1], 0],
                  [b[0], 0.085, 0],
                  [a[0], 0.085, 0],
                ],
                stone,
                [0, 0, -1],
              );
            }
        });
    });
    c.at({ z: front + 0.006 }, () => {
      door(c, 0.16, 0.24, '#7a3b2e', stone);
      for (const x of [-0.31, 0.31]) c.at({ x, y: 0.13 }, () => pane(c, 0.12, 0.15, stone));
    });
    // the balcony over the arches
    c.at({ y: 0.335, z: front + 0.12 }, () => {
      c.at({ y: 0.07 }, () => c.slab(w - 0.04, 0.018, 0.022, '#ffffff', { under: true }));
      for (let i = 0; i < 13; i++) c.at({ x: ((i - 6) * (w - 0.07)) / 12 }, () => c.slab(0.018, 0.07, 0.016, '#ffffff'));
    });
    for (const x of [-0.29, 0, 0.29]) c.at({ x, y: 0.335, z: front + 0.006 }, () => door(c, 0.12, 0.22, '#7fb8d6', '#ffffff'));
    // three flags of the town, lilac and yellow
    for (const x of [-0.145, 0, 0.145])
      c.at({ x, y: 0.4, z: front + 0.12, rx: 0.5 }, () => {
        c.slab(0.013, 0.32, 0.013, '#ffffff');
        c.windy(
          (_, u) => Math.max(0, u - x) * 0.12,
          () => {
            for (const s of [-1, 1])
              for (const [k, hex] of ['#8a5fd0', '#ffd23f'].entries())
                c.face(
                  [
                    [0.005, 0.31 - k * 0.055, 0],
                    [0.115, 0.3 - k * 0.055, 0],
                    [0.115, 0.245 - k * 0.055, 0],
                    [0.005, 0.255 - k * 0.055, 0],
                  ],
                  hex,
                  [0.05, 0.25, s],
                );
          },
        );
      });
    for (const s of [-1, 1])
      for (const z of [-0.1, 0.1])
        for (const y of [0.17, 0.48]) c.at({ x: s * (w / 2 + 0.006), y, z, ry: (s * Math.PI) / 2 }, () => pane(c, 0.11, 0.17));
    for (const x of [-0.27, 0, 0.27])
      for (const y of [0.17, 0.48]) c.at({ x, y, z: -front - 0.006, ry: Math.PI }, () => pane(c, 0.12, 0.17));
    c.at({ y: h }, () => {
      c.slab(w + 0.06, 0.04, d + 0.06, '#ffffff', { under: true });
      c.at({ y: 0.04 }, () => hipped(c, w + 0.03, 0.2, d + 0.03, roofHex, { ridge: 0.5, edge: 0.01 }));
      // the gable with the clock and the little bell
      c.at({ y: 0.04, z: d / 2 - 0.05 }, () => {
        c.slab(0.32, 0.17, 0.12, wall);
        c.at({ y: 0.17, ry: Math.PI / 2 }, () => c.gable(0.12, 0.12, 0.34, stone));
        c.at({ y: 0.115, z: 0.064 }, () => clock(c, 0.076, GOLD, 0.17));
        c.at({ y: 0.27 }, () => {
          for (const x of [-0.045, 0.045]) c.at({ x }, () => c.slab(0.02, 0.1, 0.03, stone));
          c.at({ y: 0.1 }, () => c.slab(0.14, 0.02, 0.06, stone, { under: true }));
          c.at({ y: 0.025 }, () =>
            c.lathe(
              [
                [0.032, 0],
                [0.022, 0.035],
                [0.008, 0.055],
              ],
              8,
              GOLD,
              { under: true },
            ),
          );
        });
      });
    });
  });
  for (const x of [-0.37, 0.37]) c.at({ x, y: 0.03, z: 0.37 }, () => bush(c, 0.065, '#ffd23f', x > 0 ? 2 : 5));
};

/** Fire station: red, two wide gates, a tower for the hoses, the engine with its ladder coming out. */
export const firestation = (/** @type {Clay} */ c) => {
  const [red, deep, white] = ['#e2473d', '#b9352e', '#fff6e8'];
  c.slab(0.96, 0.035, 0.94, '#d3d6da', { cut: 0.05 });
  const [w, h, d] = [0.7, 0.42, 0.5];
  c.at({ x: -0.1, y: 0.035, z: -0.17 }, () => {
    c.slab(w, h, d, red);
    const front = d / 2 + 0.006;
    for (const [x, open] of [
      [-0.17, 0],
      [0.17, 1],
    ])
      c.at({ x, y: 0.15, z: front }, () => {
        board(c, 0.28, 0.3, white);
        c.at({ z: 0.004 }, () => {
          if (open) {
            board(c, 0.24, 0.27, '#4a4258');
            c.at({ y: 0.115 }, () => board(c, 0.24, 0.04, '#d7dce2', 0.004));
          } else for (let i = 0; i < 5; i++) c.at({ y: -0.107 + i * 0.054 }, () => board(c, 0.24, 0.046, i === 3 ? '#a9e3f5' : '#d7dce2'));
        });
      });
    c.at({ y: 0.365, z: front }, () => {
      for (const [i, x] of [-0.25, -0.125, 0, 0.125, 0.25].entries()) c.at({ x }, () => board(c, 0.09, 0.05, i % 2 ? white : '#ffd23f'));
    });
    for (const s of [-1, 1])
      for (const z of [-0.12, 0.1]) c.at({ x: s * (w / 2 + 0.006), y: 0.22, z, ry: (s * Math.PI) / 2 }, () => pane(c, 0.13, 0.17));
    for (const x of [-0.2, 0, 0.2]) c.at({ x, y: 0.22, z: -front, ry: Math.PI }, () => pane(c, 0.12, 0.17));
    c.at({ y: h }, () => c.slab(w + 0.04, 0.05, d + 0.04, white, { cap: '#c9c2bb', under: true }));
  });
  // the tower
  c.at({ x: 0.34, y: 0.035, z: -0.24 }, () => {
    c.slab(0.23, 0.98, 0.25, deep);
    for (const y of [0.3, 0.6]) c.at({ y }, () => c.slab(0.245, 0.025, 0.265, white, { under: true }));
    c.at({ y: 0.45, z: 0.13 }, () => pane(c, 0.1, 0.15));
    c.at({ y: 0.15, z: 0.13 }, () => pane(c, 0.1, 0.15));
    c.at({ x: 0.12, y: 0.45, ry: Math.PI / 2 }, () => pane(c, 0.1, 0.15));
    for (let i = 0; i < 4; i++)
      c.at({ ry: (i * TAU) / 4 }, () =>
        c.at({ y: 0.8, z: i % 2 ? 0.121 : 0.131 }, () => {
          board(c, 0.15, 0.2, '#4a4258');
          c.at({ y: -0.085, z: 0.004 }, () => board(c, 0.15, 0.03, white));
        }),
      );
    c.at({ y: 0.98 }, () => {
      c.slab(0.28, 0.035, 0.3, white, { under: true });
      c.at({ y: 0.035 }, () => hipped(c, 0.27, 0.14, 0.29, red, { edge: 0.012 }));
      c.at({ y: 0.185 }, () => {
        c.slab(0.04, 0.03, 0.04, white);
        c.shining(0.9, () => {
          c.at({ y: 0.045 }, () => c.blob(0.034, 1, '#3b83d6'));
        });
      });
    });
  });
  // the engine
  c.at({ x: 0.1, y: 0.035, z: 0.25, ry: -0.06 }, () => {
    c.at({ y: 0.04 }, () => {
      c.at({ z: -0.06 }, () => c.slab(0.17, 0.12, 0.28, '#f0382f'));
      c.at({ z: 0.135 }, () => c.slab(0.17, 0.15, 0.12, '#f0382f'));
      c.at({ y: 0.045, z: 0.197 }, () => c.at({ y: 0.05 }, () => board(c, 0.14, 0.065, '#a9e3f5')));
      c.at({ y: 0.028, z: 0.197 }, () => {
        board(c, 0.17, 0.03, white);
        for (const x of [-0.058, 0.058]) c.at({ x, z: 0.003 }, () => disc(c, 0.014, '#ffe59a', 7));
      });
      for (const s of [-1, 1]) {
        c.at({ x: s * 0.0865, y: 0.05, z: -0.06, ry: (s * Math.PI) / 2 }, () => board(c, 0.28, 0.026, '#ffd23f'));
        c.at({ x: s * 0.0865, y: 0.1, z: 0.135, ry: (s * Math.PI) / 2 }, () => board(c, 0.075, 0.06, '#a9e3f5'));
        c.shining(0.8, () => {
          c.at({ x: s * 0.05, y: 0.15, z: 0.135 }, () => c.slab(0.05, 0.026, 0.04, '#3b83d6'));
        });
      }
      // the ladder
      c.at({ y: 0.15, z: -0.19, rx: -0.14 }, () => {
        for (const x of [-0.034, 0.034]) c.at({ x, z: 0.17 }, () => c.slab(0.014, 0.018, 0.36, '#e9edf0', { under: true }));
        for (let i = 0; i < 7; i++) c.at({ z: 0.02 + i * 0.05 }, () => c.slab(0.07, 0.012, 0.012, '#c4ced6', { under: true }));
      });
    });
    for (const z of [-0.12, 0.12])
      for (const s of [-1, 1]) c.at({ x: s * 0.067, y: 0.04, z, ry: (s * Math.PI) / 2 }, () => wheel(c, 0.04, 0.024));
  });
};

/** Post office: yellow, a huge letter on the roof, a letter box at the door. */
export const post = (/** @type {Clay} */ c) => {
  const [yellow, blue] = ['#ffcf3d', '#34507a'];
  c.slab(0.94, 0.035, 0.92, PAVED, { cut: 0.06 });
  const [w, h, d] = [0.72, 0.42, 0.5];
  c.at({ x: -0.03, y: 0.035, z: -0.14 }, () => {
    c.slab(w + 0.03, 0.05, d + 0.03, STONE);
    c.slab(w, h, d, yellow);
    const front = d / 2 + 0.008;
    c.at({ y: 0.05, z: front }, () => door(c, 0.16, 0.25, blue));
    for (const x of [-0.24, 0.24]) c.at({ x, y: 0.22, z: front }, () => pane(c, 0.14, 0.17));
    for (const s of [-1, 1])
      for (const z of [-0.11, 0.11]) c.at({ x: s * (w / 2 + 0.008), y: 0.22, z, ry: (s * Math.PI) / 2 }, () => pane(c, 0.13, 0.17));
    for (const x of [-0.2, 0, 0.2]) c.at({ x, y: 0.22, z: -front, ry: Math.PI }, () => pane(c, 0.12, 0.17));
    c.at({ y: h - 0.05, z: 0 }, () => c.slab(w + 0.02, 0.03, d + 0.02, blue, { under: true }));
    c.at({ y: h }, () => {
      c.slab(w + 0.06, 0.05, d + 0.06, '#ffffff', { cap: '#e8dcc0', under: true });
      // the letter leans back a little, its picture on both sides
      c.at({ y: 0.05, z: 0.02, rx: -0.12 }, () => {
        const [lw, lh] = [0.56, 0.36];
        c.at({ y: 0.01 }, () => c.slab(lw, lh, 0.05, '#fffdf4'));
        c.shining(0.3, () => {
          for (const s of [0, Math.PI])
            c.at({ ry: s }, () =>
              c.at({ y: 0.01 + lh / 2, z: 0.027 }, () => {
                // the red and blue edge of an air letter
                c.piece();
                for (let i = 0; i < 12; i++)
                  for (const y of [-1, 1])
                    c.at({ x: ((i - 5.5) * lw) / 12, y: y * (lh / 2 - 0.016) }, () =>
                      board(c, lw / 24, 0.028, i % 2 ? '#e8574c' : '#3b83d6'),
                    );
                c.at({ z: 0.002 }, () => {
                  c.line(
                    [
                      [-lw / 2 + 0.03, lh / 2 - 0.045],
                      [0, -0.035],
                      [lw / 2 - 0.03, lh / 2 - 0.045],
                    ],
                    0.024,
                    '#b9a98c',
                  );
                  c.at({ y: -0.03, z: 0.004 }, () => disc(c, 0.052, '#d8434e', 14));
                  c.at({ y: -0.03, z: 0.008 }, () => disc(c, 0.034, '#f0707a', 14));
                });
              }),
            );
        });
      });
    });
  });
  // the letter box
  c.at({ x: 0.3, y: 0.035, z: 0.31 }, () => {
    c.lathe(
      [
        [0.062, 0],
        [0.062, 0.03],
        [0.054, 0.035],
        [0.054, 0.2],
        [0.066, 0.205],
        [0.066, 0.225],
        [0.04, 0.255],
        [0.0, 0.262],
      ],
      12,
      ['#34507a', '#34507a', yellow, yellow, '#34507a', yellow, yellow],
    );
    c.at({ y: 0.165, z: 0.054 }, () => board(c, 0.055, 0.016, DARK));
    c.at({ y: 0.105, z: 0.055 }, () => board(c, 0.05, 0.05, '#ffffff'));
  });
  // parcels
  c.at({ x: -0.3, y: 0.035, z: 0.32, ry: 0.3 }, () => {
    for (const [x, y, s, ry] of [
      [0, 0, 0.14, 0],
      [0.13, 0, 0.1, 0.5],
      [0.01, 0.12, 0.09, 0.4],
    ])
      c.at({ x, y, ry }, () => {
        c.slab(s, s * 0.85, s, '#d3a169');
        c.slab(s * 0.18, s * 0.86, s * 1.01, '#e8574c');
        c.slab(s * 1.01, s * 0.86, s * 0.18, '#e8574c');
      });
  });
};

/** Clock tower: a tall brick tower with a big clock on every side and a green pointed roof. */
export const clocktower = (/** @type {Clay} */ c) => {
  const [brick, light] = ['#cf7350', '#f6e7cb'];
  c.slab(0.9, 0.035, 0.9, PAVED, { cut: 0.14 });
  c.at({ y: 0.035 }, () => {
    c.slab(0.6, 0.06, 0.6, STONE, { cut: 0.04 });
    c.at({ y: 0.06 }, () => c.slab(0.52, 0.06, 0.52, '#f1e4cd', { cut: 0.03 }));
    c.at({ y: 0.12 }, () => {
      c.slab(0.4, 1.0, 0.4, brick);
      for (const x of [-1, 1]) for (const z of [-1, 1]) c.at({ x: x * 0.195, z: z * 0.195 }, () => c.slab(0.075, 1.0, 0.075, light));
      for (const y of [0.33, 0.66]) c.at({ y }, () => c.slab(0.47, 0.035, 0.47, light, { under: true }));
      for (let i = 0; i < 4; i++)
        c.at({ ry: (i * TAU) / 4 }, () => {
          c.at({ z: 0.206 }, () => {
            if (i) c.at({ y: 0.17 }, () => pane(c, 0.13, 0.2, light));
            else door(c, 0.16, 0.26, '#3f6b5a', light);
            c.at({ y: 0.5 }, () => pane(c, 0.13, 0.2, light));
          });
          // the clock stands out of the tower
          c.at({ y: 0.99, z: 0.262 }, () => clock(c, 0.19, GOLD, 0.15));
        });
      c.at({ y: 0.75 }, () => {
        c.slab(0.49, 0.03, 0.49, '#ffffff', { under: true });
        c.slab(0.515, 0.48, 0.515, light, { under: true });
        c.at({ y: 0.48 }, () => {
          c.slab(0.58, 0.04, 0.58, '#ffffff', { under: true });
          // small towers at the corners and the roof between them
          for (const x of [-1, 1])
            for (const z of [-1, 1])
              c.at({ x: x * 0.245, y: 0.04, z: z * 0.245 }, () => {
                c.slab(0.07, 0.08, 0.07, light);
                c.at({ y: 0.08 }, () => c.slab(0.09, 0.1, 0.09, '#3f9c7f', { top: 0.05 }));
              });
          c.at({ y: 0.04 }, () => {
            c.slab(0.4, 0.05, 0.4, '#3f9c7f');
            c.at({ y: 0.05 }, () => c.slab(0.42, 0.4, 0.42, '#4cb393', { top: 0.12, under: true }));
            c.at({ y: 0.44 }, () => {
              c.slab(0.018, 0.12, 0.018, GOLD);
              c.at({ y: 0.13 }, () => c.blob(0.032, 0, GOLD));
            });
          });
        });
      });
    });
  });
  for (const [x, z] of [
    [-0.36, 0.34],
    [0.36, 0.34],
  ])
    c.at({ x, y: 0.03, z }, () => bush(c, 0.065, '#ffffff', x > 0 ? 3 : 6));
};

/** Newspaper: big windows, a roll of paper on the roof that becomes a newspaper over the wall, a stand at the door. */
export const newspaper = (/** @type {Clay} */ c) => {
  const [wall, dark] = ['#8fa6c9', '#3d4a66'];
  c.slab(0.96, 0.035, 0.94, PAVED, { cut: 0.06 });
  const [w, h, d] = [0.8, 0.66, 0.48];
  /** A printed page, `pw` × `ph`, its middle at the origin, looking along +z. */
  const page = (/** @type {number} */ pw, /** @type {number} */ ph) => {
    c.shining(0.42, () => {
      board(c, pw, ph, '#fffdf4');
      c.at({ z: 0.003 }, () => {
        c.at({ y: ph * 0.38 }, () => board(c, pw * 0.8, ph * 0.12, dark));
        c.at({ x: -pw * 0.2, y: ph * 0.08 }, () => board(c, pw * 0.42, ph * 0.34, '#7fc4e8'));
        c.at({ x: -pw * 0.2, y: ph * 0.02, z: 0.002 }, () => {
          c.at({ x: pw * 0.08, y: ph * 0.09 }, () => disc(c, ph * 0.055, '#ffd23f', 9));
          c.piece();
          c.face(
            [
              [-pw * 0.21, -ph * 0.11, 0],
              [pw * 0.21, -ph * 0.11, 0],
              [pw * 0.1, ph * 0.03, 0],
              [-pw * 0.06, ph * 0.11, 0],
            ],
            '#5fae4c',
            [0, 0, -1],
          );
        });
        for (let i = 0; i < 4; i++) c.at({ x: pw * 0.23, y: ph * (0.22 - i * 0.095) }, () => board(c, pw * 0.34, ph * 0.035, '#98a3b8'));
        for (let i = 0; i < 3; i++)
          for (const x of [-0.2, 0.23])
            c.at({ x: pw * x, y: -ph * (0.19 + i * 0.095) }, () => board(c, pw * (x < 0 ? 0.42 : 0.34), ph * 0.035, '#98a3b8'));
      });
    });
  };
  c.at({ y: 0.035, z: -0.16 }, () => {
    c.slab(w + 0.03, 0.045, d + 0.03, STONE);
    c.slab(w, h, d, wall);
    const front = d / 2 + 0.008;
    c.at({ x: 0.24, z: front }, () => c.at({ y: 0.045 }, () => door(c, 0.15, 0.24, '#e8574c')));
    for (const y of [0.36, 0.55]) c.at({ x: 0.24, y, z: front }, () => pane(c, 0.2, 0.13));
    for (const s of [-1, 1])
      for (const y of [0.17, 0.36, 0.55])
        for (const z of [-0.11, 0.11]) c.at({ x: s * (w / 2 + 0.008), y, z, ry: (s * Math.PI) / 2 }, () => pane(c, 0.15, 0.13));
    for (const y of [0.17, 0.36, 0.55]) for (const x of [-0.25, 0, 0.25]) c.at({ x, y, z: -front, ry: Math.PI }, () => pane(c, 0.17, 0.13));
    c.at({ y: h }, () => c.slab(w + 0.05, 0.05, d + 0.05, '#ffffff', { cap: '#cfd6e2', under: true }));
    // the page comes down the front from the roll
    c.at({ x: -0.15, y: 0.42, z: front + 0.022 }, () => page(0.42, 0.56));
    c.at({ x: -0.15, y: h + 0.13, z: front - 0.075 }, () => {
      c.at({ rz: Math.PI / 2 }, () =>
        c.at({ y: -0.23 }, () =>
          c.lathe(
            [
              [0.098, 0],
              [0.098, 0.46],
            ],
            16,
            '#fffdf4',
            { under: true, cap: '#e9e2d0' },
          ),
        ),
      );
      for (const s of [-1, 1])
        c.at({ x: s * 0.232, ry: (s * Math.PI) / 2 }, () => {
          disc(c, 0.062, '#d9d2c0', 14);
          c.at({ z: 0.003 }, () => disc(c, 0.03, '#8a6a52', 10));
        });
      for (const s of [-1, 1]) c.at({ x: s * 0.25, y: -0.085 }, () => c.slab(0.03, 0.12, 0.09, dark));
      // from the roll to the wall
      c.piece();
      c.face(
        [
          [-0.21, 0.0, 0.0985],
          [0.21, 0.0, 0.0985],
          [0.21, -0.1, 0.0985],
          [-0.21, -0.1, 0.0985],
        ],
        '#fffdf4',
        [0, 0, 0],
      );
    });
    // a dish that hears the news
    c.at({ x: 0.27, y: h + 0.05, z: -0.05 }, () => {
      c.slab(0.03, 0.12, 0.03, dark);
      c.at({ y: 0.17, rx: -0.6, ry: 0.5 }, () => {
        c.at({ rx: Math.PI / 2 }, () =>
          c.lathe(
            [
              [0.02, -0.03],
              [0.075, -0.012],
              [0.115, 0.03],
            ],
            12,
            '#ffffff',
            { cap: '#dfe6ee' },
          ),
        );
        bar(c, [0, 0, 0.03], [0, 0, 0.1], 0.012, dark);
        c.at({ z: 0.105 }, () => c.blob(0.018, 0, '#e8574c'));
      });
    });
  });
  // the stand with the papers of today
  c.at({ x: -0.18, y: 0.035, z: 0.34 }, () => {
    c.slab(0.36, 0.1, 0.13, '#2f8a60');
    for (const x of [-0.115, 0, 0.115]) c.at({ x, y: 0.1, rx: -0.5 }, () => c.at({ y: 0.055, z: 0.02 }, () => page(0.095, 0.12)));
    for (const x of [-0.17, 0.17]) c.at({ x, z: -0.05 }, () => c.slab(0.018, 0.27, 0.018, '#ffffff'));
    for (let i = 0; i < 6; i++)
      c.at({ x: (i - 2.5) * 0.064, y: 0.27, rx: 0.35 }, () => c.slab(0.064, 0.014, 0.19, i % 2 ? '#ffffff' : '#2f8a60', { under: true }));
  });
};
