// Buildings to have fun in: cinema, swimming pool, market, theatre, open-air stage with a gaita.
// @ts-check

import { ripple } from './bridge.js';
import { bar, board, bush, DARK, disc, door, GLOW, GOLD, hipped, pane, pin, STONE, star, TAU } from './clay.js';

/** @typedef {import('./clay.js').Clay} Clay */

const PAVED = '#e2d3b8';

/** Cinema: a clapperboard on the roof, a bright sign with lamps, posters, a huge bucket of popcorn. */
export const cinema = (/** @type {Clay} */ c) => {
  const [wall, violet, white] = ['#7a5bb0', '#5b3f94', '#ffffff'];
  c.slab(0.96, 0.035, 0.94, PAVED, { cut: 0.06 });
  const [w, h, d] = [0.82, 0.46, 0.54];
  c.at({ y: 0.035, z: -0.15 }, () => {
    c.slab(w + 0.03, 0.04, d + 0.03, STONE);
    c.slab(w, h, d, wall);
    const front = d / 2;
    // the way in: glass doors under a roof with lamps
    c.at({ y: 0.145, z: front + 0.006 }, () => {
      board(c, 0.34, 0.22, '#ffe59a');
      c.at({ z: 0.003 }, () => {
        for (const x of [-0.165, -0.055, 0.055, 0.165]) c.at({ x }, () => board(c, 0.018, 0.22, '#e2473d'));
      });
    });
    c.shining(0.7, () => {
      c.at({ y: 0.275, z: front + 0.075 }, () => {
        c.slab(0.62, 0.09, 0.16, '#e2473d', { under: true });
        c.at({ y: 0.045, z: 0.0815 }, () => {
          board(c, 0.55, 0.055, '#fff6d8');
          for (let i = 0; i < 5; i++) c.at({ x: (i - 2) * 0.1, z: 0.003 }, () => star(c, 0.021, '#e2473d'));
        });
        for (const y of [0.0, 0.09]) for (let i = 0; i < 10; i++) c.at({ x: (i - 4.5) * 0.066, y, z: 0.083 }, () => lamp(c, 0.011));
      });
    });
    // posters
    for (const [x, a, b] of /** @type {[number, string, string][]} */ ([
      [-0.31, '#5fc2e8', '#ffd23f'],
      [0.31, '#ff8a3d', '#2fa99a'],
    ]))
      c.at({ x, y: 0.15, z: front + 0.006 }, () => {
        board(c, 0.135, 0.19, GOLD);
        c.at({ z: 0.003 }, () => board(c, 0.115, 0.17, a));
        c.at({ y: 0.02, z: 0.006 }, () => (x < 0 ? star(c, 0.045, b) : disc(c, 0.04, b, 10)));
        c.at({ y: -0.062, z: 0.006 }, () => board(c, 0.09, 0.018, white));
      });
    for (const s of [-1, 1])
      c.shining(0.5, () => {
        c.at({ x: s * (w / 2 + 0.005), y: 0.24, ry: (s * Math.PI) / 2 }, () => {
          // a strip of film along the side
          board(c, 0.46, 0.16, DARK);
          for (let i = 0; i < 4; i++)
            c.at({ x: (i - 1.5) * 0.113, z: 0.003 }, () => board(c, 0.095, 0.092, ['#ffd23f', '#5fc2e8', '#ff7fa5', '#7ed56f'][i]));
          for (let i = 0; i < 9; i++)
            for (const y of [-0.063, 0.063]) c.at({ x: (i - 4) * 0.05, y, z: 0.003 }, () => board(c, 0.022, 0.018, white));
        });
      });
    c.at({ y: 0.17, z: -front - 0.005, ry: Math.PI }, () => door(c, 0.15, 0.2, violet));
    c.at({ y: h }, () => {
      c.slab(w + 0.05, 0.05, d + 0.05, white, { cap: '#cbbfdc', under: true });
      // the clapperboard, the same from behind
      c.at({ y: 0.05, z: 0.03, rx: -0.1 }, () => {
        const [bw, bh] = [0.5, 0.3];
        c.slab(bw, bh, 0.05, DARK);
        for (const s of [0, Math.PI])
          c.at({ ry: s }, () =>
            c.at({ y: bh / 2, z: 0.0265 }, () => {
              c.at({ y: 0.06 }, () => board(c, bw * 0.88, 0.012, white));
              c.at({ y: -0.035 }, () => board(c, bw * 0.88, 0.012, white));
              c.at({ x: -0.13, y: 0.105 }, () => board(c, 0.15, 0.02, '#8f8a9c'));
              c.at({ x: 0.12, y: 0.105 }, () => board(c, 0.12, 0.02, '#8f8a9c'));
              c.at({ y: 0.013 }, () => {
                c.at({ x: -0.12 }, () => c.sign('1', 0.062, '#ffd23f'));
                c.at({ x: 0.12 }, () => c.sign('2', 0.062, '#ffd23f'));
              });
              c.at({ y: -0.092 }, () => {
                c.piece();
                c.face(
                  [
                    [-0.028, -0.035, 0.001],
                    [0.04, 0, 0.001],
                    [-0.028, 0.035, 0.001],
                  ],
                  '#ff6f61',
                  [0, 0, -1],
                );
              });
            }),
          );
        // its two striped arms
        const arm = () => {
          c.slab(bw, 0.055, 0.055, white, { under: true });
          for (const s of [0, Math.PI])
            c.at({ ry: s }, () => {
              c.piece();
              for (let i = 0; i < 5; i++) {
                const x = -bw / 2 + 0.02 + i * 0.1;
                c.face(
                  [
                    [x, 0.002, 0.0285],
                    [x + 0.05, 0.002, 0.0285],
                    [x + 0.085, 0.053, 0.0285],
                    [x + 0.035, 0.053, 0.0285],
                  ],
                  DARK,
                  [0, 0, -1],
                );
              }
            });
        };
        c.at({ y: bh }, arm);
        c.at({ x: -bw / 2, y: bh + 0.057, rz: 0.3 }, () => c.at({ x: bw / 2 }, arm));
      });
    });
  });
  // popcorn
  c.at({ x: 0.33, y: 0.035, z: 0.33 }, () => {
    c.lathe(
      [
        [0.062, 0],
        [0.09, 0.17],
      ],
      12,
      white,
    );
    c.piece();
    for (let i = 0; i < 12; i += 2) {
      const at = (/** @type {number} */ k, /** @type {number} */ r, /** @type {number} */ y) => [
        Math.sin((k / 12) * TAU) * r,
        y,
        Math.cos((k / 12) * TAU) * r,
      ];
      c.face([at(i, 0.0625, 0), at(i + 1, 0.0625, 0), at(i + 1, 0.091, 0.17), at(i, 0.091, 0.17)], '#e2473d', [0, 0.08, 0]);
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const r = i ? 0.028 + (i % 3) * 0.02 : 0;
      c.at({ x: Math.sin(a) * r, y: 0.18 + (i % 2) * 0.016 + (i ? 0 : 0.035), z: Math.cos(a) * r }, () =>
        c.blob(0.033, 0, i % 3 ? '#fff6d8' : '#ffe08a', { seed: i, rough: 0.25 }),
      );
    }
  });
  c.at({ x: -0.36, y: 0.03, z: 0.35 }, () => bush(c, 0.065, '#ffd23f', 2));
  c.glow(0, 0.35, 0.24, 1.0, { hex: '#ff7a5c', power: 0.4 });
  c.glow(0, 0.05, 0.36, 1.5, { hex: '#ff8f5a', power: 0.5, flat: true });
};
/** A tiny lamp that shines. */
const lamp = (/** @type {Clay} */ c, /** @type {number} */ r) => {
  c.piece();
  c.face(
    [
      [-r, 0, 0],
      [0, -r, 0],
      [r, 0, 0],
      [0, r, 0],
    ],
    GLOW,
    [0, 0, -1],
  );
};

/** Swimming pool: blue water with lanes, a slide in a curve, a diving board, rings, sunshades. */
export const pool = (/** @type {Clay} */ c) => {
  c.slab(0.96, 0.05, 0.94, '#f3e6cd', { cut: 0.07 });
  c.at({ y: 0.05 }, () => {
    // the basin
    c.at({ x: -0.06, z: 0.06 }, () => {
      c.slab(0.7, 0.022, 0.6, '#ffffff', { cut: 0.09 });
      c.shining(0.5, () => {
        c.at({ y: 0.003 }, () => c.slab(0.62, 0.022, 0.52, '#45bdea', { cut: 0.075 }));
      });
      for (const z of [-0.085, 0.085])
        for (let i = 0; i < 10; i++)
          c.at({ x: (i - 4.5) * 0.06, y: 0.03, z }, () => c.slab(0.042, 0.014, 0.018, i % 2 ? '#ffffff' : '#ff6f61', { under: true }));
      for (const [x, z, long] of [
        [-0.18, 0.18, 0.13],
        [0.16, 0.02, 0.12],
        [-0.12, -0.02, 0.11],
        [0.2, -0.17, 0.1],
        [-0.02, 0.21, 0.1],
      ])
        ripple(c, x, z, long, { y: 0.0285, hex: '#a5e6fa' });
      // swimmers: a child in a ring, a duck
      c.at({ x: -0.13, y: 0.035, z: -0.17 }, () => {
        c.lathe(
          [
            [0.045, 0.0],
            [0.075, 0.008],
            [0.078, 0.024],
            [0.052, 0.034],
          ],
          12,
          ['#ff7fa5', '#ffffff', '#ff7fa5'],
        );
        c.at({ y: 0.012 }, () => c.slab(0.05, 0.05, 0.04, '#ffd23f'));
        c.at({ y: 0.09 }, () => c.blob(0.037, 0, '#f7cfa8'));
        c.at({ y: 0.1, z: -0.004 }, () => c.slab(0.06, 0.03, 0.056, '#5b3a24', { top: 0.6 }));
      });
      c.at({ x: 0.12, y: 0.045, z: 0.17, ry: 0.6 }, () => {
        c.blob(0.042, 1, '#ffd23f', { squash: 0.7 });
        c.at({ x: 0.03, y: 0.045 }, () => c.blob(0.026, 0, '#ffd23f'));
        c.at({ x: 0.058, y: 0.043 }, () => c.slab(0.024, 0.01, 0.018, '#ff8a3d'));
      });
      // the ladder into the water
      for (const z of [0.05, 0.11]) {
        bar(c, [0.33, 0.0, z], [0.33, 0.09, z], 0.012, '#c4ced6');
        bar(c, [0.33, 0.09, z], [0.285, 0.09, z], 0.012, '#c4ced6');
        bar(c, [0.285, 0.09, z], [0.285, 0.02, z], 0.012, '#c4ced6');
      }
    });
    // the slide: a tower at the back and a tongue that goes round
    c.at({ x: 0.3, z: -0.34 }, () => {
      for (const x of [-0.065, 0.065]) for (const z of [-0.05, 0.05]) c.at({ x, z }, () => c.slab(0.024, 0.44, 0.024, '#ffffff'));
      c.at({ y: 0.4 }, () => c.slab(0.17, 0.024, 0.14, '#8a5fd0', { under: true }));
      for (let i = 0; i < 6; i++) c.at({ x: 0.075, y: 0.06 + i * 0.06 }, () => c.slab(0.014, 0.014, 0.1, '#ffd23f'));
      for (const z of [-0.05, 0.05]) c.at({ y: 0.42, z }, () => c.slab(0.16, 0.06, 0.014, '#ffd23f'));
    });
    const n = 12;
    const at = (/** @type {number} */ i) => {
      const u = i / n;
      const a = u * Math.PI * 0.62;
      return { x: 0.22 - Math.sin(a) * 0.36, z: -0.34 + (1 - Math.cos(a)) * 0.2, y: 0.415 - 0.375 * (u * u * (3 - 2 * u)), a };
    };
    c.piece();
    for (let i = 0; i < n; i++) {
      const [p, q] = [at(i), at(i + 1)];
      const side = (/** @type {{ x: number, z: number, y: number, a: number }} */ o, /** @type {number} */ s, /** @type {number} */ up) => [
        o.x + Math.sin(o.a) * s,
        o.y + up,
        o.z + Math.cos(o.a) * s,
      ];
      c.face([side(p, -0.05, 0), side(p, 0.05, 0), side(q, 0.05, 0), side(q, -0.05, 0)], '#7fdcf5', [0, -9, 0]);
      for (const s of [-1, 1]) {
        c.face([side(p, s * 0.05, 0), side(q, s * 0.05, 0), side(q, s * 0.062, 0.045), side(p, s * 0.062, 0.045)], '#ff8a3d', [
          p.x,
          9,
          p.z,
        ]);
        c.face([side(p, s * 0.062, 0.045), side(q, s * 0.062, 0.045), side(q, s * 0.058, -0.02), side(p, s * 0.058, -0.02)], '#ffa75c', [
          p.x,
          p.y - 0.1,
          p.z,
        ]);
      }
      c.face([side(p, -0.058, -0.02), side(p, 0.058, -0.02), side(q, 0.058, -0.02), side(q, -0.058, -0.02)], '#e87a2f', [0, 9, 0]);
    }
    const leg = at(6);
    c.at({ x: leg.x, z: leg.z }, () => c.slab(0.022, leg.y, 0.022, '#ffffff'));
    // the diving board
    c.at({ x: 0.38, z: 0.27 }, () => {
      c.slab(0.07, 0.11, 0.08, '#ffffff');
      c.at({ x: -0.07, y: 0.11 }, () => c.slab(0.24, 0.018, 0.07, '#3b83d6', { under: true }));
    });
    // a sunshade and two loungers
    c.bare(() => {
      for (const [x, z, a, b] of /** @type {[number, number, string, string][]} */ ([
        [-0.35, 0.41, '#ff6f61', '#ffffff'],
        [0.08, 0.42, '#ffd23f', '#2fa99a'],
      ]))
        c.at({ x, z }, () => {
          c.slab(0.013, 0.24, 0.013, '#ffffff');
          c.at({ y: 0.2 }, () => {
            c.piece();
            for (let i = 0; i < 8; i++) {
              const p = (/** @type {number} */ k) => [Math.sin((k / 8) * TAU) * 0.115, 0, Math.cos((k / 8) * TAU) * 0.115];
              c.face([p(i), p(i + 1), [0, 0.065, 0]], i % 2 ? a : b, [0, -0.1, 0]);
              c.face([p(i), p(i + 1), [0, 0.055, 0]], '#d9cdb8', [0, 9, 0]);
            }
          });
        });
    });
    for (const [x, hex] of /** @type {[number, string][]} */ ([
      [-0.2, '#5fc2e8'],
      [-0.08, '#ff7fa5'],
    ]))
      c.at({ x, z: 0.425 }, () => {
        c.at({ y: 0.02 }, () => c.slab(0.055, 0.016, 0.08, hex, { under: true }));
        c.at({ y: 0.03, z: -0.035, rx: -0.9 }, () => c.slab(0.055, 0.06, 0.014, hex));
      });
  });
  c.glow(-0.06, 0.09, 0.06, 1.15, { hex: '#5fd0ff', power: 0.42, flat: true });
};

/** Market: four stalls with striped roofs, full of fruit, fish, bread and cheese. */
export const market = (/** @type {Clay} */ c) => {
  c.slab(0.96, 0.035, 0.94, PAVED, { cut: 0.06 });
  // paving of the square
  c.at({ y: 0.036, rx: -Math.PI / 2 }, () => {
    c.piece();
    for (let i = 0; i < 9; i++)
      for (let k = 0; k < 9; k++) if ((i + k) % 2) c.at({ x: (i - 4) * 0.1, y: (k - 4) * 0.1 }, () => board(c, 0.09, 0.09, '#d6c4a4'));
  });
  const stall = (/** @type {string} */ hex, /** @type {(x: number, i: number) => void} */ goods, wood = '#b5744a') => {
    const [w, d, h] = [0.38, 0.2, 0.4];
    c.slab(w, 0.13, d, wood);
    c.at({ z: d / 2 + 0.004, y: 0.065 }, () => {
      for (let i = 0; i < 5; i++) c.at({ x: (i - 2) * 0.076 }, () => board(c, 0.068, 0.11, i % 2 ? '#c98a55' : '#a9693f'));
    });
    c.at({ y: 0.13, z: 0.01, rx: 0.12 }, () => c.slab(w + 0.02, 0.02, d + 0.03, '#d9a063', { under: true }));
    for (let i = 0; i < 3; i++) c.at({ x: (i - 1) * 0.12, y: 0.15 }, () => goods((i - 1) * 0.12, i));
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        c.at({ x: x * (w / 2 - 0.015), z: z * (d / 2) }, () => c.slab(0.018, h - (z > 0 ? 0.05 : 0), 0.018, '#fff6e8'));
    // the roof in stripes, falling to the front, with a wavy edge
    const n = 8;
    const wide = (w + 0.07) / n;
    c.bare(() => {
      c.at({ y: h - 0.005, z: 0.015, rx: 0.26 }, () => {
        for (let i = 0; i < n; i++)
          c.at({ x: (i - (n - 1) / 2) * wide }, () => {
            const col = i % 2 ? '#ffffff' : hex;
            c.slab(wide, 0.018, d + 0.12, col, { under: true });
            c.at({ y: 0.012, z: (d + 0.12) / 2 + 0.001 }, () => {
              c.piece();
              c.face(
                Array.from({ length: 6 }, (_, k) => [
                  -Math.cos((k / 5) * Math.PI) * wide * 0.5,
                  -Math.sin((k / 5) * Math.PI) * wide * 0.8,
                  0,
                ]),
                col,
                [0, 0, -1],
              );
            });
          });
      });
    });
  };
  const heap = (/** @type {string} */ a, /** @type {string} */ b, r = 0.027) => {
    for (let i = 0; i < 5; i++)
      c.at({ x: ((i % 3) - 1) * r * 1.5, y: r * 0.6 + (i > 2 ? r * 0.7 : 0), z: 0.045 - (i > 2 ? 0.03 : 0) }, () =>
        c.blob(r, 0, i % 2 ? a : b, { seed: i }),
      );
  };
  c.at({ y: 0.035 }, () => {
    c.at({ x: -0.235, z: -0.24 }, () =>
      stall('#e2473d', (_, i) =>
        heap(
          ...[
            /** @type {[string, string]} */ (['#e2473d', '#ff6f61']),
            /** @type {[string, string]} */ (['#6cc04a', '#8fd166']),
            /** @type {[string, string]} */ (['#ffb52e', '#ffc94f']),
          ][i],
        ),
      ),
    );
    c.at({ x: 0.235, z: -0.24 }, () =>
      stall('#3b83d6', () => {
        // fish on ice
        c.slab(0.1, 0.014, 0.1, '#e8f6fb');
        for (const z of [-0.02, 0.03])
          c.at({ y: 0.02, z, ry: 0.2 }, () => {
            c.blob(0.035, 0, '#8fb4cc', { squash: 0.45 });
            c.at({ x: -0.04 }, () => c.slab(0.022, 0.012, 0.034, '#6f9ab8'));
          });
      }),
    );
    c.at({ x: -0.235, z: 0.21 }, () =>
      stall('#2fa565', (_, i) => {
        // bread
        for (const [x, z] of [
          [-0.02, 0.04],
          [0.025, 0.01],
          [-0.015, -0.03],
        ])
          c.at({ x, y: 0.016, z, ry: i }, () => c.blob(0.03, 0, i % 2 ? '#d9924a' : '#e8ad63', { squash: 0.65, seed: i }));
      }),
    );
    c.at({ x: 0.235, z: 0.21 }, () =>
      stall('#ffb52e', (_, i) => {
        // cheese
        c.at({ z: 0.02 }, () =>
          c.lathe(
            [
              [0.042, 0],
              [0.042, 0.032],
            ],
            9,
            i === 1 ? '#e8574c' : '#ffd86b',
            { cap: '#ffe8a4' },
          ),
        );
        c.at({ x: 0.01, y: 0.032, z: 0.01 }, () =>
          c.lathe(
            [
              [0.028, 0],
              [0.028, 0.024],
            ],
            8,
            '#fff1c4',
          ),
        );
      }),
    );
    // people who buy, a basket
    c.at({ x: -0.06, z: 0.01, ry: -2.2 }, () => pin(c, 0.27, '#ff7fa5', '#5b4a63'));
    c.at({ x: 0.1, z: 0.03, ry: 2.6 }, () => pin(c, 0.29, '#3b83d6', '#8a6a52', '#c98a5e', '#2f2a33'));
    c.at({ x: 0.03, z: 0.42, ry: 3.3 }, () => pin(c, 0.23, '#ffd23f', '#3f5a86', '#eab48a', '#a4552f'));
    c.at({ x: 0.02, z: -0.08 }, () => {
      c.slab(0.07, 0.05, 0.05, '#c98f57');
      c.at({ y: 0.05 }, () => c.blob(0.028, 0, '#6cc04a'));
    });
  });
  // lamps under the roofs
  for (const x of [-0.235, 0.235]) for (const z of [-0.24, 0.21]) c.glow(x, 0.25, z + 0.1, 0.52, { power: 0.55 });
  c.glow(0, 0.045, 0.05, 1.7, { power: 0.5, flat: true });
};

/** Theatre: wide steps, columns, a red curtain, the laughing and the crying mask over them. */
export const theatre = (/** @type {Clay} */ c) => {
  const [wall, red, deep] = ['#f3dcc4', '#c62f3d', '#9c2230'];
  c.slab(0.96, 0.035, 0.94, PAVED, { cut: 0.06 });
  c.at({ y: 0.035, z: -0.14 }, () => {
    for (const [i, k] of [0, 0.05, 0.1].entries())
      c.at({ y: i * 0.032 }, () => c.slab(0.92 - k, 0.032, 0.64 - k, i % 2 ? '#f6efe0' : STONE));
    c.at({ y: 0.096 }, () => {
      const [w, h, d] = [0.76, 0.5, 0.44];
      c.slab(w, h, d, wall);
      const front = d / 2;
      c.shining(0.45, () => {
        // the stage opening with the curtain drawn to the sides
        c.at({ y: 0.2, z: front + 0.004 }, () => {
          board(c, 0.4, 0.38, '#4a2f3c');
          c.at({ y: -0.14, z: 0.002 }, () => board(c, 0.4, 0.1, '#c98a55'));
          c.at({ y: 0.02, z: 0.003 }, () => disc(c, 0.085, '#ffe9a8', 14));
        });
        for (const s of [-1, 1])
          c.at({ y: 0.012, z: front + 0.012 }, () => {
            c.piece();
            // folds: narrow at the tie, wide below and above
            for (let i = 0; i < 4; i++) {
              const [a, b] = [i / 4, (i + 1) / 4];
              const x = (/** @type {number} */ u, /** @type {number} */ wide) => s * (0.2 - u * wide);
              const hex = i % 2 ? deep : red;
              c.face(
                [
                  [x(a, 0.13), 0, 0.012],
                  [x(b, 0.13), 0, 0.012],
                  [x(b, 0.075), 0.16, 0.012],
                  [x(a, 0.075), 0.16, 0.012],
                ],
                hex,
                [0, 0.1, -1],
              );
              c.face(
                [
                  [x(a, 0.075), 0.16, 0.012],
                  [x(b, 0.075), 0.16, 0.012],
                  [x(b, 0.2), 0.38, 0.012],
                  [x(a, 0.2), 0.38, 0.012],
                ],
                hex,
                [0, 0.2, -1],
              );
            }
            c.at({ x: s * 0.163, y: 0.16, z: 0.018 }, () => board(c, 0.08, 0.022, GOLD));
          });
        c.at({ y: 0.4, z: front + 0.03 }, () => {
          for (let i = 0; i < 7; i++)
            c.at({ x: (i - 3) * 0.058 }, () => {
              c.piece();
              c.face(
                Array.from({ length: 6 }, (_, k) => [-Math.cos((k / 5) * Math.PI) * 0.029, -Math.sin((k / 5) * Math.PI) * 0.05, 0]),
                i % 2 ? deep : red,
                [0, 0, -1],
              );
            });
          c.at({ y: 0.012 }, () => board(c, 0.42, 0.026, GOLD));
        });
        // an actor in the light
        c.at({ y: 0.004, z: front + 0.045 }, () => pin(c, 0.2, '#3b83d6', '#ffd23f'));
      });
      for (const x of [-0.325, -0.235, 0.235, 0.325])
        c.at({ x, z: front + 0.05 }, () =>
          c.lathe(
            [
              [0.04, 0],
              [0.04, 0.03],
              [0.03, 0.04],
              [0.027, 0.45],
              [0.042, 0.47],
              [0.042, 0.5],
            ],
            9,
            '#ffffff',
          ),
        );
      for (const s of [-1, 1])
        for (const z of [-0.1, 0.1]) c.at({ x: s * (w / 2 + 0.006), y: 0.27, z, ry: (s * Math.PI) / 2 }, () => pane(c, 0.11, 0.24));
      for (const x of [-0.24, 0, 0.24]) c.at({ x, y: 0.27, z: -front - 0.006, ry: Math.PI }, () => pane(c, 0.12, 0.24));
      c.at({ y: h }, () => {
        c.at({ z: 0.04 }, () => c.slab(w + 0.08, 0.06, d + 0.14, '#ffffff', { under: true }));
        c.at({ y: 0.06 }, () => hipped(c, w + 0.02, 0.16, d, '#5b76ac', { ridge: 0.5, edge: 0.012 }));
        // the masks on a red round board
        c.shining(0.42, () => {
          c.at({ y: 0.2, z: front + 0.06 }, () => {
            c.at({ y: -0.14 }, () => c.slab(0.44, 0.11, 0.05, '#ffffff'));
            for (const s of [-1, 1])
              c.at({ x: s * 0.105, rz: s * -0.14, z: 0.02 }, () => {
                c.at({ rx: Math.PI / 2, z: -0.045 }, () =>
                  c.lathe(
                    [
                      [0.115, 0],
                      [0.115, 0.045],
                    ],
                    16,
                    s < 0 ? '#e8a51f' : '#c4ced6',
                    { under: true },
                  ),
                );
                c.at({ z: 0.002 }, () => disc(c, 0.115, s < 0 ? '#ffd23f' : '#f2f5f8', 16));
                c.at({ z: 0.007 }, () => {
                  for (const e of [-1, 1])
                    c.at({ x: e * 0.042, y: 0.03 }, () =>
                      c.line(
                        [
                          [-0.02, s < 0 ? 0 : e * 0.012],
                          [0, s < 0 ? 0.013 : 0.005],
                          [0.02, s < 0 ? 0 : -e * 0.012],
                        ],
                        0.013,
                        DARK,
                      ),
                    );
                  c.line(
                    Array.from({ length: 7 }, (_, k) => {
                      const a = (k / 6 - 0.5) * 1.9;
                      return [Math.sin(a) * 0.062, s < 0 ? -0.005 - Math.cos(a) * 0.058 : -0.078 + Math.cos(a) * 0.052];
                    }),
                    0.016,
                    DARK,
                  );
                  if (s > 0) c.at({ x: 0.045, y: -0.005 }, () => disc(c, 0.012, '#5fc2e8', 6));
                });
              });
          });
        });
      });
    });
  });
  for (const x of [-0.38, 0.38]) c.at({ x, y: 0.03, z: 0.37 }, () => bush(c, 0.065, '#ff7fa5', x > 0 ? 1 : 4));
  c.glow(0, 0.33, 0.16, 0.8, { hex: '#ffb070', power: 0.42 });
  c.glow(0, 0.05, 0.36, 1.4, { hex: '#ffb870', power: 0.5, flat: true });
};

/**
 * Open-air stage: a piper in Asturian dress plays the gaita, a drummer beside; a big gaita is the sign over them: the velvet bag with its fringe,
 * the chanter in front, the long drone over the shoulder.
 */
export const stage = (/** @type {Clay} */ c) => {
  const [wood, dark, blue] = ['#c98a55', '#8a5230', '#2f6fb8'];
  c.slab(0.96, 0.035, 0.94, '#a9d977', { cut: 0.08 });
  c.at({ y: 0.035, z: -0.14 }, () => {
    // the floor
    c.slab(0.86, 0.12, 0.54, dark, { cut: 0.04, cap: wood });
    for (let i = 0; i < 9; i++) c.at({ x: (i - 4) * 0.092, y: 0.06, z: 0.272 }, () => board(c, 0.082, 0.1, i % 2 ? '#b5744a' : '#a9693f'));
    for (const [i, z] of [0.3, 0.345].entries()) c.at({ x: 0.28, z }, () => c.slab(0.2, 0.08 - i * 0.04, 0.05, '#d9a063'));
    c.at({ y: 0.12 }, () => {
      // the shell behind: bands of light blue and white
      const n = 12;
      for (let k = 0; k < 3; k++) {
        const [z0, z1] = [-0.25 + k * 0.13, -0.25 + (k + 1) * 0.13];
        const [r0, r1] = [0.36 + k * 0.02, 0.38 + k * 0.02];
        const at = (/** @type {number} */ i, /** @type {number} */ r, /** @type {number} */ z) => [
          Math.cos((i / n) * Math.PI) * r * 1.05,
          Math.sin((i / n) * Math.PI) * r * 1.5,
          z,
        ];
        c.piece();
        for (let i = 0; i < n; i++) {
          c.face([at(i, r0, z0), at(i + 1, r0, z0), at(i + 1, r1, z1), at(i, r1, z1)], k % 2 ? '#ffffff' : '#7fc4e8', [0, 9, 0]);
          c.face(
            [at(i, r0 + 0.015, z0), at(i + 1, r0 + 0.015, z0), at(i + 1, r1 + 0.015, z1), at(i, r1 + 0.015, z1)],
            k % 2 ? '#f0f3f6' : blue,
            [0, 0, 0],
          );
        }
        if (k === 2) {
          c.piece();
          for (let i = 0; i < n; i++) {
            c.face([at(i, r1 - 0.012, z1), at(i + 1, r1 - 0.012, z1), at(i + 1, r1 + 0.03, z1), at(i, r1 + 0.03, z1)], GOLD, [0, 0.2, 0]);
            if (i) {
              const [x, y] = at(i, r1 + 0.009, z1);
              c.at({ x, y, z: z1 + 0.006 }, () => lamp(c, 0.013));
            }
          }
        }
      }
      c.piece();
      c.face(
        Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * Math.PI) * 0.378, Math.sin((i / n) * Math.PI) * 0.54, -0.249]),
        '#d7ecf7',
        [0, 0.2, -1],
      );
      c.face(
        Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * Math.PI) * 0.378, Math.sin((i / n) * Math.PI) * 0.54, -0.251]),
        blue,
        [0, 0.2, 1],
      );
      // the big gaita stands on the shell: everybody sees what is played here
      c.at({ x: 0.03, y: 0.8, z: 0.0 }, () => {
        c.at({ y: -0.19 }, () => c.slab(0.09, 0.1, 0.09, GOLD, { top: 0.6 }));
        gaita(c, 1.3);
      });
      // the musicians
      c.shining(0.45, () => {
        c.at({ x: -0.15, z: 0.06, ry: 0.15 }, () => {
          piper(c);
          c.at({ x: 0.015, y: 0.185, z: 0.062, ry: -0.2 }, () => gaita(c, 0.42));
        });
        c.at({ x: 0.17, z: 0.05, ry: -0.2 }, () => {
          piper(c);
          // the drum
          c.at({ y: 0.115, z: 0.09, rx: 0.25 }, () => {
            c.lathe(
              [
                [0.062, 0],
                [0.062, 0.075],
              ],
              12,
              ['#c62f3d'],
              { cap: '#fff6e2', under: true },
            );
            for (const y of [0.002, 0.066])
              c.at({ y }, () =>
                c.lathe(
                  [
                    [0.066, 0],
                    [0.066, 0.012],
                  ],
                  12,
                  GOLD,
                ),
              );
          });
          bar(c, [-0.06, 0.2, 0.05], [-0.015, 0.205, 0.12], 0.01, '#e9dcc3');
          bar(c, [0.06, 0.21, 0.05], [0.02, 0.215, 0.12], 0.01, '#e9dcc3');
        });
      });
    });
  });
  // benches for the listeners
  for (const [x, z] of [
    [-0.24, 0.3],
    [-0.24, 0.41],
    [0.02, 0.41],
  ])
    c.at({ x, y: 0.035, z }, () => {
      for (const s of [-0.075, 0.075]) c.at({ x: s }, () => c.slab(0.02, 0.04, 0.035, dark));
      c.at({ y: 0.04 }, () => c.slab(0.2, 0.016, 0.05, '#d9a063', { under: true }));
    });
  c.at({ x: 0.39, y: 0.03, z: 0.38 }, () => bush(c, 0.06, '#ffd23f', 2));
  c.glow(0, 0.42, -0.1, 1.05, { power: 0.5 });
  c.glow(0, 0.05, 0.28, 1.6, { power: 0.5, flat: true });
};
/** Asturian dress: a black pointed cap (montera), a white shirt, a red waistcoat, dark breeches, white stockings. */
const piper = (/** @type {Clay} */ c) => {
  for (const x of [-0.026, 0.026]) {
    c.at({ x, z: 0.004 }, () => c.slab(0.034, 0.016, 0.05, '#3a3440'));
    c.at({ x, y: 0.012 }, () => c.slab(0.028, 0.05, 0.03, '#ffffff'));
  }
  c.at({ y: 0.058 }, () => c.slab(0.1, 0.06, 0.07, '#4a3b34', { top: 0.92 }));
  c.at({ y: 0.115 }, () => c.slab(0.1, 0.016, 0.072, '#c62f3d'));
  c.at({ y: 0.13 }, () => {
    c.slab(0.1, 0.095, 0.068, '#ffffff', { top: 0.85 });
    for (const x of [-0.032, 0.032]) c.at({ x, y: 0.045, z: 0.034 }, () => board(c, 0.03, 0.09, '#c62f3d'));
    c.at({ y: 0.045, z: -0.035, ry: Math.PI }, () => board(c, 0.092, 0.09, '#c62f3d'));
    for (const s of [-1, 1]) bar(c, [s * 0.052, 0.075, 0], [s * 0.05, 0.03, 0.06], 0.026, '#ffffff');
  });
  c.at({ y: 0.265 }, () => c.blob(0.046, 1, '#f7cfa8'));
  c.at({ y: 0.283 }, () => {
    c.slab(0.084, 0.034, 0.084, '#2f2a33', { top: 0.86 });
    c.at({ x: 0.014, y: 0.03 }, () => c.slab(0.058, 0.044, 0.05, '#2f2a33', { top: 0.15 }));
  });
};
/** The Asturian bagpipe, about half a cell wide at `s` = 1, looking along +z. */
const gaita = (/** @type {Clay} */ c, /** @type {number} */ s) =>
  c.at({ s }, () => {
    const [velvet, box, ring] = ['#b3203a', '#5a3524', '#f3ead6'];
    /** A turned pipe with rings from a to b. */
    const pipe = (
      /** @type {number[]} */ a,
      /** @type {number[]} */ b,
      /** @type {number} */ r,
      /** @type {number[]} */ rings,
      bell = 0,
    ) => {
      bar(c, a, b, r * 2, box);
      for (const t of rings) {
        const [p, q] = [t - 0.035, t + 0.035].map((k) => a.map((v, i) => v + (b[i] - v) * k));
        bar(c, p, q, r * 3, ring);
      }
      if (bell) {
        const p = a.map((v, i) => v + (b[i] - v) * 0.9);
        bar(c, p, b, r * bell, box);
      }
    };
    // the bag: thick in the middle, narrow where the pipes begin; a golden fringe along its lower side
    c.at({ rz: Math.PI / 2 - 0.22 }, () =>
      c.lathe(
        [
          [0, -0.19],
          [0.055, -0.165],
          [0.1, -0.09],
          [0.115, 0],
          [0.09, 0.095],
          [0.045, 0.165],
          [0, 0.185],
        ],
        12,
        velvet,
        { soft: true },
      ),
    );
    for (let i = 0; i < 11; i++) {
      const u = (i / 10) * 2 - 1;
      const [x, y] = [u * 0.16, -Math.sqrt(1 - (u * 0.92) ** 2) * 0.112];
      const [cs, sn] = [Math.cos(0.22), -Math.sin(0.22)];
      for (const z of [-0.012, 0.012])
        c.at({ x: x * cs - y * sn, y: x * sn + y * cs - 0.018, z }, () =>
          c.slab(0.018, 0.04, 0.012, i % 2 ? GOLD : '#fff0b0', { under: true }),
        );
    }
    // the long drone over the shoulder, the blowpipe up, the chanter down to the hands
    pipe([-0.1, 0.075, -0.02], [-0.36, 0.33, -0.02], 0.015, [0.1, 0.4, 0.72], 3.4);
    pipe([0.05, 0.09, 0.01], [0.075, 0.25, 0.06], 0.01, [0.15, 0.55]);
    pipe([0.165, -0.035, 0.01], [0.28, -0.26, 0.05], 0.014, [0.08, 0.3], 3.4);
    // a cord with tassels
    c.at({ x: -0.2, y: 0.16, z: 0.02 }, () => {
      bar(c, [0, 0.03, 0], [0.01, -0.06, 0.01], 0.01, GOLD);
      c.at({ x: 0.01, y: -0.085, z: 0.01 }, () => c.slab(0.022, 0.035, 0.022, GOLD, { under: true }));
    });
  });
