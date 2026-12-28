// Station and airport.
// @ts-check

import { bar, board, bush, DARK, disc, door, GLOW, GOLD, hipped, pane, pin, STONE, TAU, wheel } from './clay.js';

/** @typedef {import('./clay.js').Clay} Clay */

/** Station: a long house with a clock, a glass roof over the platform, a red and white train on the rails. */
export const station = (/** @type {Clay} */ c) => {
  const [brick, light, green] = ['#d98a5c', '#fff1d8', '#2f8a7a'];
  c.slab(0.97, 0.035, 0.94, '#d9d2c7', { cut: 0.04 });
  const [w, h, d] = [0.84, 0.34, 0.3];
  c.at({ y: 0.035, z: -0.27 }, () => {
    c.slab(w + 0.02, 0.04, d + 0.02, STONE);
    c.slab(w, h, d, brick);
    const front = d / 2 + 0.006;
    for (const x of [-0.33, -0.19, 0.19, 0.33]) c.at({ x, y: 0.04, z: front }, () => door(c, 0.085, 0.2, '#a9e3f5', light));
    for (const x of [-0.31, -0.1, 0.1, 0.31]) c.at({ x, y: 0.19, z: -front, ry: Math.PI }, () => pane(c, 0.11, 0.17, light));
    for (const s of [-1, 1]) c.at({ x: s * (w / 2 + 0.006), y: 0.19, ry: (s * Math.PI) / 2 }, () => pane(c, 0.13, 0.17, light));
    c.at({ y: h }, () => {
      c.slab(w + 0.05, 0.035, d + 0.05, light, { under: true });
      c.at({ y: 0.035 }, () => hipped(c, w + 0.03, 0.14, d + 0.03, green, { ridge: 0.56, edge: 0.012 }));
    });
    // the middle with the clock
    c.at({ z: 0.03 }, () => {
      c.slab(0.24, 0.56, 0.28, light);
      for (const s of [-1, 1]) c.at({ x: s * 0.115, z: 0.125 }, () => c.slab(0.035, 0.56, 0.04, brick));
      c.at({ z: 0.146 }, () => {
        door(c, 0.12, 0.23, green, brick);
        c.shining(0.6, () => {
          for (const [z, r, hex] of /** @type {[number, number, string][]} */ ([
            [0, 0.084, DARK],
            [0.004, 0.07, '#fffdf4'],
          ]))
            c.at({ y: 0.42, z }, () => disc(c, r, hex, 18));
          c.at({ y: 0.42, z: 0.008 }, () =>
            c.line(
              [
                [0, 0.048],
                [0, 0],
                [0.032, 0.012],
              ],
              0.011,
              DARK,
            ),
          );
        });
      });
      c.at({ y: 0.56 }, () => {
        c.slab(0.3, 0.03, 0.34, light, { under: true });
        c.at({ y: 0.03 }, () => hipped(c, 0.28, 0.17, 0.32, green, { edge: 0.012 }));
        c.at({ y: 0.205 }, () => c.blob(0.022, 0, GOLD));
      });
    });
  });
  // the platform and its roof on thin columns
  c.at({ y: 0.035, z: 0.015 }, () => {
    c.slab(0.94, 0.045, 0.22, '#e9dfcc');
    c.at({ y: 0.046, z: 0.092 }, () => c.slab(0.94, 0.002, 0.02, '#ffd23f'));
    c.at({ y: 0.045 }, () => {
      for (const x of [-0.4, -0.2, 0.2, 0.4]) {
        c.at({ x, z: 0.045 }, () => c.slab(0.016, 0.24, 0.016, green));
        c.at({ x, y: 0.2, z: 0.045 }, () => bar(c, [0, 0, 0], [0, 0.04, -0.07], 0.012, green));
      }
      for (let i = 0; i < 10; i++)
        c.at({ x: (i - 4.5) * 0.094, y: 0.24, z: 0.005, rx: 0.1 }, () =>
          c.slab(0.09, 0.012, 0.2, i % 2 ? '#bfe6f2' : '#d9f2fa', { under: true }),
        );
      for (const [x, hex, ry] of /** @type {[number, string, number][]} */ ([
        [-0.3, '#ff8a3d', 0.4],
        [-0.02, '#8a5fd0', -0.3],
        [0.29, '#2fa99a', 0.1],
      ]))
        c.at({ x, z: 0.02, ry }, () => pin(c, 0.17, hex));
      c.at({ x: 0.33, z: 0.035 }, () => c.slab(0.04, 0.04, 0.024, '#a9693f'));
    });
  });
  // rails and sleepers
  c.at({ y: 0.035, z: 0.29 }, () => {
    c.slab(0.97, 0.012, 0.24, '#b3a894');
    for (let i = 0; i < 12; i++) c.at({ x: (i - 5.5) * 0.082, y: 0.012 }, () => c.slab(0.034, 0.012, 0.19, '#8a5a34'));
    for (const z of [-0.055, 0.055]) c.at({ y: 0.024, z }, () => c.slab(0.97, 0.014, 0.014, '#c4ced6'));
    // the train
    c.bare(() => {
      c.at({ y: 0.04 }, () => {
        const [red, white] = ['#e2473d', '#ffffff'];
        const side = (/** @type {number} */ from, /** @type {number} */ to) => {
          const long = to - from;
          for (const s of [-1, 1])
            c.at({ x: (from + to) / 2, y: 0.115, z: s * 0.0765, ry: s > 0 ? 0 : Math.PI }, () => {
              const n = Math.round(long / 0.085);
              for (let i = 0; i < n; i++) c.at({ x: (i - (n - 1) / 2) * 0.083 }, () => board(c, 0.058, 0.055, '#a9e3f5'));
            });
        };
        for (const [from, to] of [
          [-0.45, -0.16],
          [-0.14, 0.15],
        ]) {
          const mid = (from + to) / 2;
          c.at({ x: mid, y: 0.02 }, () => {
            c.slab(to - from, 0.14, 0.15, white, { cut: 0.012 });
            c.slab(to - from + 0.003, 0.05, 0.154, red, { cut: 0.012 });
            c.at({ y: 0.14 }, () => c.slab(to - from - 0.03, 0.02, 0.12, '#c4ced6'));
          });
          side(from, to);
          for (const x of [from + 0.06, to - 0.06])
            for (const s of [-1, 1]) c.at({ x, y: 0.018, z: s * 0.05, ry: s > 0 ? 0 : Math.PI }, () => wheel(c, 0.022, 0.016));
        }
        // the engine with a round nose
        c.at({ x: 0.165, y: 0.02 }, () => {
          c.piece();
          const shape = [
            [0, 0],
            [0.27, 0],
            [0.29, 0.03],
            [0.27, 0.075],
            [0.18, 0.15],
            [0.0, 0.16],
          ];
          for (const s of [-1, 1])
            c.face(
              shape.map(([x, y]) => [x, y, s * 0.075]),
              red,
              [0.1, 0.05, 0],
            );
          for (let i = 0; i < shape.length; i++) {
            const [p, q] = [shape[i], shape[(i + 1) % shape.length]];
            const glass = i === 3;
            c.face(
              [
                [p[0], p[1], 0.075],
                [q[0], q[1], 0.075],
                [q[0], q[1], -0.075],
                [p[0], p[1], -0.075],
              ],
              glass ? '#8fd3ec' : i === 1 || i === 2 ? white : red,
              [0.1, 0.05, 0],
            );
          }
          for (const s of [-1, 1]) {
            c.at({ x: 0.09, y: 0.095, z: s * 0.0765, ry: s > 0 ? 0 : Math.PI }, () => {
              for (const x of [-0.045, 0.035]) c.at({ x: x * s }, () => board(c, 0.055, 0.05, '#a9e3f5'));
            });
            c.at({ x: 0.13, y: 0.04, z: s * 0.0765, ry: s > 0 ? 0 : Math.PI }, () => board(c, 0.24, 0.022, GOLD));
            for (const x of [0.06, 0.2]) c.at({ x, y: -0.002, z: s * 0.05, ry: s > 0 ? 0 : Math.PI }, () => wheel(c, 0.022, 0.016));
            c.at({ x: 0.286, y: 0.042, z: s * 0.042, ry: Math.PI / 2 }, () => {
              c.piece();
              c.face(
                [
                  [-0.013, -0.011, 0],
                  [0.013, -0.011, 0],
                  [0.013, 0.011, 0],
                  [-0.013, 0.011, 0],
                ],
                GLOW,
                [0, 0, -1],
              );
            });
          }
        });
      });
    });
  });
  c.glow(0.46, 0.13, 0.29, 0.55, { hex: '#fff3c4', power: 0.6 });
  c.glow(0, 0.09, 0.05, 1.5, { power: 0.4, flat: true });
};

/** A plane, its nose along +x, about 0.9 long. */
const plane = (/** @type {Clay} */ c, main = '#ffffff', tail = '#ff8a3d') => {
  c.bare(() => {
    c.at({ rz: -Math.PI / 2 }, () =>
      c.lathe(
        [
          [0.012, -0.46],
          [0.045, -0.33],
          [0.072, -0.2],
          [0.076, 0.24],
          [0.06, 0.33],
          [0.03, 0.39],
          [0, 0.405],
        ],
        12,
        [main, main, main, main, main, '#d7dce2'],
        { soft: true },
      ),
    );
    /** A wing: outline [x, z] with a small thickness. */
    const wing = (/** @type {number[][]} */ outline, /** @type {number} */ y, /** @type {string} */ hex, lift = 0) => {
      c.piece();
      const up = (/** @type {number[]} */ [x, z], /** @type {number} */ k) => [x, y + k + Math.abs(z) * lift, z];
      c.face(
        outline.map((p) => up(p, 0.007)),
        hex,
        [0, -9, 0],
      );
      c.face(
        outline.map((p) => up(p, -0.007)),
        hex,
        [0, 9, 0],
      );
      outline.forEach((p, i) => {
        const q = outline[(i + 1) % outline.length];
        c.face([up(p, -0.007), up(q, -0.007), up(q, 0.007), up(p, 0.007)], '#d7dce2', [
          outline[0][0] - 0.05,
          y,
          (outline[0][1] + outline[2][1]) / 2,
        ]);
      });
    };
    for (const s of [-1, 1]) {
      wing(
        [
          [0.11, s * 0.05],
          [-0.12, s * 0.42],
          [-0.19, s * 0.42],
          [-0.09, s * 0.05],
        ],
        -0.03,
        '#eef2f5',
        0.06,
      );
      c.at({ x: -0.165, y: -0.004, z: s * 0.42 }, () => c.slab(0.06, 0.05, 0.01, tail, { top: 0.6 }));
      wing(
        [
          [-0.33, s * 0.02],
          [-0.42, s * 0.16],
          [-0.46, s * 0.16],
          [-0.43, s * 0.02],
        ],
        0.03,
        '#eef2f5',
      );
      // the engine under the wing
      c.at({ x: 0.03, y: -0.055, z: s * 0.17, rz: -Math.PI / 2 }, () =>
        c.lathe(
          [
            [0.022, -0.06],
            [0.035, -0.02],
            [0.036, 0.055],
            [0.026, 0.06],
          ],
          9,
          ['#c4ced6', tail, '#ffffff'],
          { cap: DARK, under: true },
        ),
      );
      // windows and a stripe
      c.piece();
      for (let i = 0; i < 9; i++)
        c.at({ x: -0.18 + i * 0.048, y: 0.022, z: s * 0.0745, ry: s > 0 ? 0 : Math.PI, rx: -0.28 }, () =>
          board(c, 0.022, 0.024, '#3f6fa8'),
        );
      c.at({ x: 0.3, y: 0.045, z: s * 0.045, ry: s > 0 ? 0.55 : Math.PI - 0.55, rx: -0.4 }, () => board(c, 0.055, 0.03, '#3f6fa8'));
    }
    // the fin
    c.piece();
    const fin = [
      [-0.3, 0.05],
      [-0.42, 0.21],
      [-0.475, 0.21],
      [-0.445, 0.03],
    ];
    for (const s of [-1, 1])
      c.face(
        fin.map(([x, y]) => [x, y, s * 0.009]),
        tail,
        [-0.4, 0.1, 0],
      );
    c.face(
      [
        [-0.3, 0.05, -0.009],
        [-0.3, 0.05, 0.009],
        [-0.42, 0.21, 0.009],
        [-0.42, 0.21, -0.009],
      ],
      '#ffa75c',
      [-0.45, 0.05, 0],
    );
    c.face(
      [
        [-0.445, 0.03, -0.009],
        [-0.445, 0.03, 0.009],
        [-0.475, 0.21, 0.009],
        [-0.475, 0.21, -0.009],
      ],
      '#e87a2f',
      [-0.3, 0.1, 0],
    );
  });
};

/** Airport, 2 × 2 cells: the runway with a big plane, a hall with a curved glass front, the control tower, a small plane, a wind sock. */
export const airport = (/** @type {Clay} */ c) => {
  const [grey, white, glass] = ['#8f8c9c', '#ffffff', '#8fd3ec'];
  c.slab(1.94, 0.035, 1.92, '#a9d977', { cut: 0.12 });
  c.at({ y: 0.035 }, () => {
    // the apron before the hall and the runway at the front
    c.at({ x: 0.03, z: -0.1 }, () => c.slab(1.6, 0.01, 0.75, '#b7b4c0', { cut: 0.06 }));
    c.bare(() => {
      c.at({ z: 0.6 }, () => {
        c.slab(1.88, 0.014, 0.56, '#f1e7d6', { cut: 0.04 });
        c.at({ y: 0.004 }, () => c.slab(1.84, 0.014, 0.5, grey, { cut: 0.03 }));
        c.at({ y: 0.0195, rx: -Math.PI / 2 }, () => {
          c.piece();
          for (let i = 0; i < 7; i++) c.at({ x: (i - 3) * 0.2 }, () => board(c, 0.11, 0.022, white));
          for (const s of [-1, 1])
            for (let i = 0; i < 6; i++) c.at({ x: s * 0.82, y: (i - 2.5) * 0.072 }, () => board(c, 0.13, 0.036, white));
          for (const y of [-0.225, 0.225]) c.at({ y }, () => board(c, 1.74, 0.012, white));
        });
        for (const s of [-1, 1])
          for (let i = 0; i < 8; i++)
            c.shining(1, () => {
              c.at({ x: (i - 3.5) * 0.24, y: 0.014, z: s * 0.262 }, () => c.blob(0.014, 0, i % 2 ? '#ffd23f' : '#5fd3ff'));
            });
      });
    });
    // yellow line from the hall to the runway
    c.at({ y: 0.0125, rx: -Math.PI / 2 }, () => {
      c.line(
        [
          [0.36, 0.05],
          [0.36, -0.2],
          [0.5, -0.42],
        ],
        0.018,
        '#ffd23f',
      );
    });
    // the big plane is about to start
    c.at({ x: -0.1, y: 0.125, z: 0.6 }, () => {
      c.at({ s: 1.35 }, () => plane(c));
    });
    for (const [x, z] of [
      [0.26, 0.6],
      [-0.2, 0.52],
      [-0.2, 0.68],
    ])
      c.at({ x, y: 0.012, z }, () => c.slab(0.035, 0.05, 0.035, DARK));
    // the small one stands before the hall
    c.at({ x: 0.4, y: 0.088, z: 0.02, ry: -0.9 }, () => {
      c.at({ s: 0.72 }, () => plane(c, '#ffe08a', '#e2473d'));
      c.at({ y: -0.08 }, () => c.slab(0.03, 0.04, 0.03, DARK));
    });
    // the hall
    c.at({ x: -0.22, z: -0.56 }, () => {
      const [w, d] = [1.16, 0.5];
      c.slab(w + 0.04, 0.05, d + 0.06, STONE);
      // a wave of a roof over glass: profile [z, y] from the back to the front
      const wave = [
        [-0.27, 0.36],
        [-0.12, 0.45],
        [0.05, 0.49],
        [0.2, 0.44],
        [0.33, 0.34],
      ];
      const n = 8;
      for (let i = 0; i < n; i++) {
        const [x0, x1] = [-w / 2 + (i * w) / n, -w / 2 + ((i + 1) * w) / n];
        c.piece();
        c.face(
          [
            [x0 + 0.008, 0.05, d / 2],
            [x1 - 0.008, 0.05, d / 2],
            [x1 - 0.008, 0.4, d / 2 + 0.02],
            [x0 + 0.008, 0.4, d / 2 + 0.02],
          ],
          i % 2 ? glass : '#a9e3f5',
          [0, 0.2, -1],
        );
        c.face(
          [
            [x0, 0.05, d / 2 - 0.004],
            [x1, 0.05, d / 2 - 0.004],
            [x1, 0.41, d / 2 + 0.016],
            [x0, 0.41, d / 2 + 0.016],
          ],
          white,
          [0, 0.2, -1],
        );
        c.face(
          [
            [x0 + 0.01, 0.05, -d / 2],
            [x1 - 0.01, 0.05, -d / 2],
            [x1 - 0.01, 0.37, -d / 2],
            [x0 + 0.01, 0.37, -d / 2],
          ],
          i % 2 ? '#f0f3f6' : '#dfe6ec',
          [0, 0.2, 1],
        );
      }
      c.piece();
      for (const s of [-1, 1]) {
        const x = (s * w) / 2;
        c.face(
          [
            [x, 0.05, -d / 2],
            [x, 0.05, d / 2],
            [x, 0.4, d / 2 + 0.01],
            [x, 0.44, 0.2],
            [x, 0.48, 0.05],
            [x, 0.44, -0.12],
            [x, 0.36, -d / 2],
          ],
          '#eef2f5',
          [0, 0.2, 0],
        );
        c.at({ x: x + s * 0.004, y: 0.22, ry: (s * Math.PI) / 2 }, () => board(c, 0.34, 0.2, glass));
      }
      c.piece();
      for (let k = 0; k < wave.length - 1; k++) {
        const [[z0, y0], [z1, y1]] = [wave[k], wave[k + 1]];
        const x = w / 2 + 0.05;
        c.face(
          [
            [-x, y0 + 0.03, z0],
            [x, y0 + 0.03, z0],
            [x, y1 + 0.03, z1],
            [-x, y1 + 0.03, z1],
          ],
          '#3b83d6',
          [0, 0, 0],
        );
        c.face(
          [
            [-x, y0, z0],
            [x, y0, z0],
            [x, y1, z1],
            [-x, y1, z1],
          ],
          '#dfe6ec',
          [0, 9, 0],
        );
        for (const s of [-1, 1])
          c.face(
            [
              [s * x, y0, z0],
              [s * x, y1, z1],
              [s * x, y1 + 0.03, z1],
              [s * x, y0 + 0.03, z0],
            ],
            white,
            [0, 0.3, 0],
          );
      }
      c.face(
        [
          [-w / 2 - 0.05, 0.34, 0.33],
          [w / 2 + 0.05, 0.34, 0.33],
          [w / 2 + 0.05, 0.37, 0.33],
          [-w / 2 - 0.05, 0.37, 0.33],
        ],
        white,
        [0, 0.3, 0],
      );
      c.at({ y: 0.05, z: d / 2 + 0.012 }, () => door(c, 0.16, 0.2, '#e2473d'));
      // a small plane in a circle is the sign
      c.shining(0.6, () => {
        c.at({ y: 0.5, z: 0.1 }, () => {
          c.slab(0.05, 0.05, 0.04, white);
          c.at({ y: 0.17 }, () => {
            c.at({ rx: Math.PI / 2, z: -0.02 }, () =>
              c.lathe(
                [
                  [0.14, 0],
                  [0.14, 0.04],
                ],
                18,
                '#ffb52e',
              ),
            );
            for (const s of [0, Math.PI])
              c.at({ ry: s }, () => {
                c.at({ z: 0.021 }, () => disc(c, 0.14, '#ffd23f', 18));
                c.at({ z: 0.025, rz: -0.6 }, () => {
                  c.piece();
                  for (const shape of [
                    [
                      [-0.013, -0.09],
                      [0.013, -0.09],
                      [0.017, 0.07],
                      [0, 0.1],
                      [-0.017, 0.07],
                    ],
                    [
                      [-0.1, -0.02],
                      [0, 0.03],
                      [0, -0.0],
                      [-0.1, -0.04],
                    ],
                    [
                      [0.1, -0.02],
                      [0, 0.03],
                      [0, -0.0],
                      [0.1, -0.04],
                    ],
                    [
                      [-0.042, -0.085],
                      [0, -0.06],
                      [0.042, -0.085],
                      [0.042, -0.095],
                      [-0.042, -0.095],
                    ],
                  ])
                    c.face(
                      shape.map(([x, y]) => [x, y, 0]),
                      DARK,
                      [0, 0, -1],
                    );
                });
              });
          });
        });
      });
    });
    // the control tower
    c.at({ x: 0.68, z: -0.62 }, () => {
      c.lathe(
        [
          [0.2, 0],
          [0.2, 0.05],
          [0.1, 0.07],
        ],
        14,
        STONE,
      );
      c.lathe(
        [
          [0.095, 0.07],
          [0.075, 0.45],
          [0.073, 0.55],
          [0.07, 0.86],
        ],
        14,
        [white, '#e2473d', white],
      );
      c.at({ y: 0.86 }, () => {
        c.lathe(
          [
            [0.07, 0],
            [0.17, 0.09],
            [0.17, 0.12],
          ],
          14,
          ['#dfe6ec', white],
        );
        c.lathe(
          [
            [0.155, 0.12],
            [0.185, 0.27],
          ],
          14,
          glass,
        );
        for (let i = 0; i < 14; i += 2) {
          const a = (i / 14) * TAU;
          bar(c, [Math.sin(a) * 0.157, 0.12, Math.cos(a) * 0.157], [Math.sin(a) * 0.187, 0.27, Math.cos(a) * 0.187], 0.012, white);
        }
        c.lathe(
          [
            [0.21, 0.27],
            [0.21, 0.3],
            [0.1, 0.345],
          ],
          14,
          ['#3b83d6', '#5b9be3'],
          { under: true },
        );
        c.at({ y: 0.345 }, () => {
          c.slab(0.016, 0.2, 0.016, white);
          c.at({ y: 0.2 }, () => c.blob(0.024, 0, '#e2473d'));
          c.at({ x: 0.045 }, () => c.slab(0.05, 0.04, 0.09, white));
        });
      });
    });
    // the wind sock
    c.at({ x: 0.83, z: 0.2 }, () => {
      c.slab(0.016, 0.34, 0.016, white);
      c.windy(
        (_, x) => Math.max(0, x - 0.83) * 0.2,
        () =>
          c.at({ y: 0.315, rz: -Math.PI / 2 - 0.15 }, () =>
            c.lathe(
              [
                [0.038, 0],
                [0.034, 0.045],
                [0.03, 0.09],
                [0.025, 0.135],
                [0.02, 0.18],
              ],
              8,
              ['#ff8a3d', white, '#ff8a3d', white],
              { under: true },
            ),
          ),
      );
    });
    // a luggage cart, people, trees
    c.at({ x: 0.02, y: 0.01, z: -0.16, ry: 0.3 }, () => {
      c.at({ x: 0.1, y: 0.02 }, () => c.slab(0.09, 0.07, 0.07, '#ffd23f'));
      for (const [x, hex] of /** @type {[number, string][]} */ ([
        [-0.02, '#e2473d'],
        [-0.13, '#2fa99a'],
      ])) {
        c.at({ x, y: 0.02 }, () => c.slab(0.09, 0.02, 0.07, '#8d9aa8'));
        c.at({ x: x - 0.015, y: 0.04 }, () => c.slab(0.04, 0.04, 0.05, hex));
        c.at({ x: x + 0.025, y: 0.04 }, () => c.slab(0.028, 0.03, 0.04, '#a9693f'));
      }
      for (const x of [0.1, -0.02, -0.13])
        for (const s of [-1, 1]) c.at({ x, y: 0.016, z: s * 0.025, ry: s > 0 ? 0 : Math.PI }, () => wheel(c, 0.016, 0.012));
    });
    for (const [x, z, hex] of /** @type {[number, number, string][]} */ ([
      [-0.32, -0.2, '#8a5fd0'],
      [-0.24, -0.17, '#ff7fa5'],
      [-0.5, -0.14, '#3b83d6'],
    ]))
      c.at({ x, y: 0.01, z, ry: x * 4 }, () => pin(c, 0.19, hex));
    for (const [x, z, seed] of [
      [0.86, -0.3, 2],
      [0.86, -0.05, 5],
      [-0.86, -0.86, 1],
      [-0.86, 0.22, 4],
      [0.4, -0.86, 3],
    ])
      c.at({ x, z }, () => bush(c, 0.08, seed % 2 ? '#ffffff' : '', seed));
  });
  c.glow(0.68, 1.12, -0.62, 1.0, { hex: '#9fe0ff', power: 0.42 });
  c.glow(0, 0.08, 0.6, 2.4, { hex: '#a9b8ff', power: 0.3, flat: true });
  c.glow(0, 0.07, -0.1, 1.7, { power: 0.35, flat: true });
};
