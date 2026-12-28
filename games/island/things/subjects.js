// Buildings of the subjects from the prototype: observatory, library, greenhouse, lighthouse.
// @ts-check

import { ripple } from './bridge.js';
import { arc, board, CREAM, door, GOLD, mix, pane, STONE, TAU } from './clay.js';

/** @typedef {import('./clay.js').Clay} Clay */

/** Observatory: numbers around the drum, a dome with a telescope, toy blocks with signs. */
export const observatory = (/** @type {Clay} */ c) => {
  c.lathe(
    [
      [0.45, 0],
      [0.45, 0.05],
      [0.41, 0.05],
      [0.41, 0.1],
    ],
    20,
    STONE,
  );
  c.lathe(
    [
      [0.355, 0.1],
      [0.34, 0.6],
    ],
    20,
    CREAM,
  );
  c.lathe(
    [
      [0.375, 0.58],
      [0.385, 0.62],
      [0.385, 0.67],
      [0.36, 0.68],
    ],
    20,
    GOLD,
  );
  // the dome
  c.at({ y: 0.67 }, () => {
    c.lathe(
      arc(0.355, 0.36, 0, Math.PI / 2, 6).map(([r, y]) => [Math.max(r, 0), y]),
      20,
      '#5f74e0',
      { soft: true },
    );
    // its opening, seen from the front and from above
    c.at({ ry: Math.PI / 2 }, () => {
      const inner = arc(0.362, 0.367, Math.PI * 0.42, Math.PI * 0.93, 7);
      for (let i = 0; i < inner.length - 1; i++) {
        const [[x0, y0], [x1, y1]] = [inner[i], inner[i + 1]];
        c.window(() => {
          c.face(
            [
              [x0, y0, -0.085],
              [x1, y1, -0.085],
              [x1, y1, 0.085],
              [x0, y0, 0.085],
            ],
            '#2c3474',
          );
        }, 0.75);
      }
      for (const z of [-0.095, 0.095]) c.at({ z }, () => c.line(inner, 0.03, '#8fa0f5', 0.025));
    });
    // the telescope
    c.at({ y: 0.12, z: 0.06, rx: 0.86 }, () => {
      c.lathe(
        [
          [0.055, 0],
          [0.055, 0.36],
          [0.075, 0.36],
          [0.075, 0.5],
        ],
        10,
        [CREAM, GOLD, GOLD],
        { cap: '#bfeaff' },
      );
      c.at({ y: 0.25 }, () =>
        c.lathe(
          [
            [0.063, 0],
            [0.063, 0.045],
          ],
          10,
          '#e8574c',
        ),
      );
    });
  });
  c.at({ y: 0.1, z: 0.346 }, () => door(c, 0.15, 0.29, '#3f9c8f'));
  /** @type {[string, number, string][]} */
  const around = [
    ['1', -0.88, '#e8574c'],
    ['2', 0.88, '#3b83d6'],
    ['3', 1.9, '#2fa565'],
    ['+', Math.PI, '#e8574c'],
    ['×', -1.9, '#8a5fd0'],
  ];
  for (const [char, a, hex] of around) c.at({ ry: a }, () => c.at({ y: 0.35, z: 0.358, rx: -0.03 }, () => c.sign(char, 0.27, hex)));
  // toy blocks
  c.at({ x: -0.34, z: 0.38, ry: 0.35 }, () => {
    c.slab(0.17, 0.17, 0.17, '#ff8a3d');
    c.at({ y: 0.085, z: 0.088 }, () => c.sign('+', 0.12, '#ffffff', 0.24));
    c.at({ y: 0.085, x: 0.088, ry: Math.PI / 2 }, () => c.sign('2', 0.11, '#ffffff'));
    c.at({ y: 0.17, ry: 0.7 }, () => {
      c.slab(0.12, 0.12, 0.12, '#3b83d6');
      c.at({ y: 0.06, z: 0.063 }, () => c.sign('1', 0.085, '#ffffff'));
      c.at({ y: 0.06, x: -0.063, ry: -Math.PI / 2 }, () => c.sign('×', 0.085, '#ffffff'));
    });
  });
};

/** Library: columns, and a huge open book instead of a roof. */
export const library = (/** @type {Clay} */ c) => {
  c.slab(0.9, 0.05, 0.84, STONE, { cut: 0.05 });
  c.at({ y: 0.05 }, () => c.slab(0.82, 0.05, 0.74, '#f1e4cd', { cut: 0.04 }));
  c.at({ y: 0.1 }, () => {
    c.slab(0.62, 0.42, 0.46, '#ffb38f');
    for (const [x, z] of [-0.31, -0.105, 0.105, 0.31].flatMap((x) => [
      [x, 0.3],
      [x, -0.3],
    ]))
      c.at({ x, z }, () =>
        c.lathe(
          [
            [0.045, 0],
            [0.045, 0.03],
            [0.032, 0.04],
            [0.028, 0.36],
            [0.045, 0.38],
            [0.045, 0.42],
          ],
          8,
          '#ffffff',
        ),
      );
    c.at({ z: 0.236 }, () => door(c, 0.15, 0.32, '#8c4a63'));
    for (const x of [-0.205, 0.205]) c.at({ x, y: 0.22, z: 0.236 }, () => pane(c, 0.09, 0.2));
    c.at({ ry: Math.PI }, () => {
      for (const x of [-0.205, 0, 0.205]) c.at({ x, y: 0.22, z: 0.236 }, () => pane(c, 0.09, 0.2));
    });
    for (const s of [-1, 1])
      c.at({ ry: (s * Math.PI) / 2 }, () => {
        for (const x of [-0.12, 0.12]) c.at({ x, y: 0.22, z: 0.316 }, () => pane(c, 0.1, 0.2));
      });
    c.at({ y: 0.42 }, () => c.slab(0.78, 0.05, 0.72, '#f1e4cd', { cut: 0.03 }));
  });
  // the book lies open and leans to the front
  c.bare(() => {
    c.at({ y: 0.66, z: 0.02, rx: 0.2 }, () => {
      const depth = 0.7;
      for (const s of [-1, 1]) {
        /** Top line of the pages from the middle to the edge. */
        const top = [
          [0, 0.035],
          [0.05, 0.095],
          [0.14, 0.13],
          [0.25, 0.12],
          [0.36, 0.085],
          [0.43, 0.05],
        ];
        c.at({ rz: s * 0.05 }, () => {
          c.at({ x: s * 0.23 }, () => c.slab(0.47, 0.035, depth + 0.05, '#d8434e', { under: true }));
          c.piece();
          const z = depth / 2;
          for (let i = 0; i < top.length - 1; i++) {
            const [[x0, y0], [x1, y1]] = [top[i], top[i + 1]];
            c.face(
              [
                [s * x0, y0, z],
                [s * x1, y1, z],
                [s * x1, y1, -z],
                [s * x0, y0, -z],
              ],
              i ? '#fffdf4' : '#efe4cf',
              [s * 0.2, -1, 0],
            );
          }
          const edge = [[0, 0.03], ...top, [0.43, 0.03]].map(([x, y]) => [s * x, y]);
          for (const e of [-1, 1])
            c.face(
              edge.map(([x, y]) => [x, y, e * z]),
              '#e9dcc0',
              [0, 0, 0],
            );
          c.face(
            [
              [s * 0.43, 0.05, z],
              [s * 0.43, 0.05, -z],
              [s * 0.43, 0.03, -z],
              [s * 0.43, 0.03, z],
            ],
            '#e9dcc0',
          );
          // what is written on the page
          c.at({ x: s * 0.235, y: 0.132, rx: -Math.PI / 2 }, () => {
            if (s < 0) c.at({ y: 0.02, x: -0.01 }, () => c.sign('Ñ', 0.34, '#d8434e', 0.2));
            else
              for (let k = 0; k < 5; k++)
                c.line(
                  [
                    [-0.11, 0.2 - k * 0.1],
                    [k === 4 ? 0.0 : 0.1, 0.2 - k * 0.1],
                  ],
                  0.03,
                  '#7b93b8',
                );
          });
        });
      }
      // the ribbon
      c.at({ x: 0.012, y: 0.05, z: 0.37 }, () =>
        c.line(
          [
            [0, 0],
            [0, -0.15],
          ],
          0.05,
          GOLD,
          0.012,
        ),
      );
    });
  });
  // ink and a feather by the steps
  c.at({ x: 0.37, z: 0.36, y: 0.05 }, () => {
    c.lathe(
      [
        [0.075, 0],
        [0.085, 0.06],
        [0.04, 0.09],
        [0.045, 0.12],
      ],
      10,
      '#3d4a86',
    );
    c.at({ y: 0.09, rz: -0.3, ry: 0.4 }, () => {
      c.line(
        [
          [0, 0],
          [0, 0.12],
        ],
        0.014,
        '#fffdf4',
        0.014,
      );
      c.prism(
        [
          [-0.045, 0],
          [0, 0.008],
          [0.045, 0],
          [0, -0.008],
        ],
        0.1,
        0.32,
        '#7fd0f0',
        { top: 0.35 },
      );
    });
  });
};

/** Greenhouse: white ribs, real glass, plants inside, a sunflower at the door. */
export const greenhouse = (/** @type {Clay} */ c, /** @type {Clay} */ glass) => {
  c.slab(0.9, 0.04, 0.88, '#cfd8b2', { cut: 0.1 });
  const [rx, ry, half] = [0.33, 0.52, 0.36];
  const frame = '#ffffff';
  c.at({ x: -0.06, y: 0.04, z: -0.04 }, () => {
    c.slab(0.74, 0.13, 0.78, '#d9785a');
    c.at({ y: 0.13 }, () => {
      c.slab(0.64, 0.012, 0.68, '#7a5238');
      const rib = arc(rx, ry, 0, Math.PI, 8);
      for (const z of [-half, 0, half]) c.at({ z }, () => c.line(rib, 0.032, frame, 0.032));
      for (const [i, [x, y]] of rib.entries())
        if (i % 2 === 0) c.at({ x, y: y - 0.012, z: 0 }, () => c.slab(0.028, 0.028, half * 2, frame, { under: true }));
      // the glass
      for (let i = 0; i < 8; i++) {
        const [[x0, y0], [x1, y1]] = [rib[i], rib[i + 1]];
        glass.at({ x: -0.06, y: 0.17, z: -0.04 }, () =>
          glass.face(
            [
              [x0, y0, half],
              [x1, y1, half],
              [x1, y1, -half],
              [x0, y0, -half],
            ],
            '#c9f4ff',
          ),
        );
      }
      for (const s of [-1, 1])
        glass.at({ x: -0.06, y: 0.17, z: -0.04 + s * half }, () =>
          glass.face(
            rib.map(([x, y]) => [x, y, 0]),
            '#c9f4ff',
            [0, 0, -s],
          ),
        );
      // the garden
      /** @type {[number, number, number, string][]} */
      const bushes = [
        [-0.17, -0.2, 0.13, '#4fae58'],
        [0.15, -0.18, 0.15, '#77c04b'],
        [-0.15, 0.17, 0.14, '#69bb54'],
        [0.17, 0.16, 0.12, '#3f9f5d'],
      ];
      c.shining(0.3, () => {
        bushes.forEach(([x, z, r, hex], i) => {
          c.at({ x, y: r * 0.9, z }, () => {
            c.blob(r, 1, hex, { seed: i * 7, rough: 0.22 });
            for (let k = 0; k < 4; k++) {
              const a = k * 1.7 + i;
              c.at({ x: Math.cos(a) * r * 0.75, y: r * (0.35 + 0.15 * (k % 3)), z: Math.sin(a) * r * 0.75 }, () =>
                c.blob(0.026, 0, ['#f04f45', '#ffb52e', '#ff7fb0', '#f04f45'][i]),
              );
            }
          });
        });
      });
      c.at({ y: 0.01 }, () => {
        c.lathe(
          [
            [0.02, 0],
            [0.014, 0.3],
          ],
          6,
          '#57a34a',
        );
        for (let k = 0; k < 6; k++)
          c.at({ y: 0.24 + (k % 2) * 0.05, ry: (k * TAU) / 6 }, () =>
            c.at({ rx: 0.5 }, () =>
              c.face(
                [
                  [0, 0, 0],
                  [0.05, 0.02, 0.09],
                  [0, 0.04, 0.2],
                  [-0.05, 0.02, 0.09],
                ],
                '#5cc06a',
                [0, -1, 0],
              ),
            ),
          );
      });
      c.at({ z: half + 0.02, y: -0.13 }, () => door(c, 0.17, 0.42, '#7fc7b4'));
    });
  });
  // the sunflower
  c.windy(
    (y) => Math.max(0, y - 0.1) * 0.05,
    () =>
      c.at({ x: 0.37, y: 0.03, z: 0.33 }, () => {
        c.lathe(
          [
            [0.075, 0],
            [0.095, 0.1],
            [0.105, 0.1],
            [0.105, 0.125],
          ],
          10,
          '#c9674f',
          { cap: '#7a5238' },
        );
        c.lathe(
          [
            [0.016, 0.1],
            [0.013, 0.56],
          ],
          6,
          '#57a34a',
        );
        for (const s of [-1, 1])
          c.at({ y: 0.28, ry: s * 1.2 }, () =>
            c.face(
              [
                [0, 0, 0],
                [0.05, 0.07, 0.08],
                [0, 0.06, 0.17],
                [-0.05, 0.07, 0.08],
              ],
              '#6bbf52',
              [0, -1, 0],
            ),
          );
        c.at({ y: 0.6, z: 0.02, rx: -0.45, ry: 0.35 }, () => {
          for (let k = 0; k < 10; k++)
            c.at({ rz: (k * TAU) / 10 }, () =>
              [-1, 1].forEach((back) =>
                c.face(
                  [
                    [-0.022, 0.05, 0],
                    [0.022, 0.05, 0],
                    [0.03, 0.11, 0.012],
                    [0, 0.16, 0],
                    [-0.03, 0.11, 0.012],
                  ],
                  k % 2 ? '#ffd23f' : '#ffbe26',
                  [0, 0.1, back],
                ),
              ),
            );
          c.at({ rx: Math.PI / 2 }, () =>
            c.lathe(
              [
                [0.075, -0.02],
                [0.07, 0.02],
                [0.04, 0.035],
              ],
              10,
              '#7a4b2a',
              { under: true },
            ),
          );
        });
      }),
  );
  c.glow(-0.06, 0.4, -0.04, 1.35, { hex: '#c6ff9a', power: 0.34 });
  c.glow(0, 0.05, 0.3, 1.5, { hex: '#d6ffa0', power: 0.32, flat: true });
};

/** The port with its lighthouse: stripes, a small house, the globe on top, a quay, a pier with a boat (its front is the water). */
export const lighthouse = (/** @type {Clay} */ c) => {
  // the port: a stone quay, water before it, a wooden pier with a red boat
  c.at({ y: 0.003 }, () => {
    c.slab(0.98, 0.02, 0.98, '#e8fbff', { cut: 0.1 });
    c.at({ y: 0.004 }, () => c.slab(0.94, 0.02, 0.94, '#4fbfe6', { cut: 0.09 }));
    c.at({ x: 0.0, z: -0.14 }, () => c.slab(0.94, 0.06, 0.66, '#d3c6b0', { cut: 0.08, cap: '#e6dac6' }));
    for (const [x, z, long] of [
      [-0.3, 0.4, 0.14],
      [0.36, 0.44, 0.1],
      [-0.38, 0.27, 0.09],
    ])
      ripple(c, x, z, long, { y: 0.0305 });
  });
  c.at({ x: 0.12, y: 0.055, z: 0.32 }, () => {
    for (let i = 0; i < 6; i++)
      c.at({ z: -0.12 + i * 0.052 }, () => c.slab(0.17, 0.016, 0.044, i % 2 ? '#c98a55' : '#b5744a', { under: true }));
    for (const x of [-0.085, 0.085])
      for (const z of [0.0, 0.14])
        c.at({ x, y: -0.045, z }, () => {
          c.slab(0.028, 0.1, 0.028, '#8a5230');
          c.at({ y: 0.1 }, () => c.slab(0.034, 0.012, 0.034, '#fff6e8'));
        });
  });
  c.at({ x: -0.17, y: 0.022, z: 0.335, ry: 0.12 }, () => {
    c.piece();
    const [low, high] = [0.72, 1].map((k) =>
      [
        [-0.16, 0.045],
        [-0.02, 0.07],
        [0.1, 0.05],
        [0.18, 0],
        [0.1, -0.05],
        [-0.02, -0.07],
        [-0.16, -0.045],
      ].map(([x, z]) => [x * k, k < 1 ? 0 : 0.075, z * k]),
    );
    low.forEach((p, i) => {
      const j = (i + 1) % low.length;
      c.face([p, low[j], high[j], high[i]], '#e8574c', [0, 0.04, 0]);
    });
    c.face(
      high.map(([x, , z]) => [x * 0.94, 0.06, z * 0.9]),
      '#d9a063',
      [0, -1, 0],
    );
    c.at({ x: -0.075, y: 0.06 }, () => {
      c.slab(0.08, 0.075, 0.075, '#ffffff');
      c.at({ y: 0.075 }, () => c.slab(0.1, 0.014, 0.09, '#3b83d6', { under: true }));
      c.at({ x: 0.042, y: 0.045, ry: Math.PI / 2 }, () => board(c, 0.05, 0.034, '#8fd3ec'));
    });
    c.at({ x: 0.03, y: 0.06 }, () => c.slab(0.01, 0.15, 0.01, '#8a6a52'));
    c.at({ x: 0.06, y: 0.06 }, () => c.slab(0.05, 0.03, 0.05, '#ffd23f'));
  });
  // boxes and a bollard on the quay
  c.at({ x: -0.34, y: 0.066, z: 0.09, ry: 0.3 }, () => {
    c.slab(0.09, 0.075, 0.09, '#c98f57');
    c.at({ x: 0.085, z: -0.02 }, () => c.slab(0.065, 0.055, 0.065, '#3b83d6'));
    c.at({ y: 0.075 }, () => c.slab(0.06, 0.05, 0.06, '#ff8a3d'));
  });
  c.at({ y: 0.05, z: -0.12 }, () => c.blob(0.36, 1, '#bdb09c', { seed: 5, rough: 0.12, squash: 0.18 }));
  c.at({ x: -0.06, y: 0.03, z: -0.15 }, () => {
    const bands = 6;
    const [low, high, r0, r1] = [0.06, 0.92, 0.25, 0.165];
    for (let i = 0; i < bands; i++) {
      const [a, b] = [i / bands, (i + 1) / bands];
      c.lathe(
        [
          [mix(r0, r1, a), mix(low, high, a)],
          [mix(r0, r1, b), mix(low, high, b)],
        ],
        16,
        i % 2 ? '#ffffff' : '#ee5a4f',
      );
    }
    c.lathe(
      [
        [0.17, 0.89],
        [0.235, 0.94],
        [0.235, 0.98],
      ],
      16,
      '#3f5a86',
    );
    for (let i = 0; i < 8; i++)
      c.at({ ry: (i * TAU) / 8 }, () => c.at({ y: 0.98, z: 0.222 }, () => c.slab(0.014, 0.075, 0.014, '#ffffff')));
    c.lathe(
      [
        [0.215, 1.045],
        [0.23, 1.045],
        [0.23, 1.065],
        [0.215, 1.065],
      ],
      16,
      '#ffffff',
    );
    c.lathe(
      [
        [0.12, 0.98],
        [0.1, 1.06],
        [0.05, 1.1],
      ],
      12,
      GOLD,
    );
    // the globe leans like the real one
    c.at({ y: 1.33, rz: -0.38 }, () => {
      const land = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
        if (Math.abs(y) > 0.9) return '#ffffff';
        const v = Math.sin(x * 3.1 + 1.2) + Math.sin(z * 3.7 + y * 2.2 + 0.4) + Math.sin(y * 4.1 - x * 2.3 + 2);
        return v > 0.55 ? (v > 1.5 ? '#f2d071' : '#6fc95a') : '#3f9fe6';
      };
      c.shining(0.5, () => {
        c.blob(0.225, 2, land);
      });
      c.line(arc(0.26, 0.26, -Math.PI / 2, Math.PI / 2, 12), 0.03, GOLD, 0.03);
      for (const y of [-0.25, 0.25]) c.at({ y }, () => c.blob(0.028, 0, GOLD));
    });
    // windows climb around the tower
    for (const [a, y] of [
      [0.5, 0.45],
      [1.5, 0.62],
      [-0.7, 0.72],
      [3.3, 0.4],
    ])
      c.at({ ry: a }, () => {
        const r = mix(r0, r1, (y - low) / (high - low));
        c.at({ y, z: r + 0.004, rx: -0.1 }, () => {
          c.line(
            [
              [0, -0.03],
              [0, 0.03],
            ],
            0.075,
            '#3f5a86',
          );
          c.at({ z: 0.006 }, () =>
            c.line(
              [
                [0, -0.028],
                [0, 0.028],
              ],
              0.045,
              '#ffe59a',
            ),
          );
        });
      });
  });
  // the keeper's house
  c.at({ x: 0.26, y: 0.063, z: 0.02 }, () => {
    c.slab(0.3, 0.2, 0.26, CREAM);
    c.at({ z: 0.134 }, () => door(c, 0.09, 0.16, '#3b83d6'));
    c.at({ x: 0.154, y: 0.11, ry: Math.PI / 2 }, () => pane(c, 0.1, 0.1));
    c.at({ y: 0.2 }, () => {
      c.gable(0.3, 0.13, 0.26, CREAM);
      for (const side of [0, Math.PI])
        c.at({ ry: side }, () =>
          c.at({ y: 0.15, rx: 0.785 }, () => c.at({ z: 0.105 }, () => c.slab(0.36, 0.03, 0.23, '#ee5a4f', { under: true }))),
        );
    });
  });
  // its light goes round over the sea
  c.glow(-0.06, 1.1, -0.15, 1.3, { hex: '#ffe9a8', power: 0.75 });
  c.glow(-0.06, 1.08, -0.15, 7.5, { hex: '#fff0b8', power: 0.5, beam: true });
  c.glow(0.1, 0.06, 0.4, 1.2, { power: 0.35, flat: true });
};
