// Village: water tower, park, solar station, the Asturian hórreo, church.
// @ts-check

import { bar, bush, CREAM, disc, door, GLOW, GOLD, hipped, roof, STONE, TAU } from './clay.js';

/** @typedef {import('./clay.js').Clay} Clay */

/** Water tower: a round tank with a drop on four long legs, a ladder, a tap with a puddle. */
export const watertower = (/** @type {Clay} */ c) => {
  c.lathe(
    [
      [0.44, 0],
      [0.42, 0.04],
    ],
    16,
    STONE,
  );
  const [low, high, top] = [0.29, 0.2, 0.68];
  const steel = '#7f93ab';
  const corner = (/** @type {number} */ i, /** @type {number} */ r, /** @type {number} */ y) => {
    const a = ((i + 0.5) * TAU) / 4;
    return [Math.sin(a) * r * 1.3, y, Math.cos(a) * r * 1.3];
  };
  for (let i = 0; i < 4; i++) {
    bar(c, corner(i, low, 0.03), corner(i, high, top), 0.045, steel);
    const [a, b] = [0.34, 0.27];
    bar(c, corner(i, a - 0.075, 0.24), corner(i + 1, a - 0.075, 0.24), 0.026, steel);
    bar(c, corner(i, b, 0.06), corner(i + 1, b - 0.04, 0.44), 0.018, '#a9b9cc');
    bar(c, corner(i + 1, b, 0.06), corner(i, b - 0.04, 0.44), 0.018, '#a9b9cc');
    bar(c, corner(i, b - 0.045, 0.45), corner(i + 1, b - 0.045, 0.45), 0.026, steel);
  }
  // the pipe down the middle
  c.lathe(
    [
      [0.05, 0.03],
      [0.05, 0.66],
    ],
    8,
    '#4d9fdb',
  );
  // the tank
  c.at({ y: 0.66 }, () => {
    c.lathe(
      [
        [0.05, -0.04],
        [0.24, 0.02],
        [0.33, 0.07],
        [0.33, 0.12],
      ],
      18,
      ['#3f8fcc', '#4d9fdb', '#ffffff'],
      { under: true },
    );
    c.lathe(
      [
        [0.32, 0.12],
        [0.32, 0.42],
      ],
      18,
      '#58b4ec',
    );
    c.lathe(
      [
        [0.335, 0.41],
        [0.335, 0.45],
      ],
      18,
      '#ffffff',
      { under: true },
    );
    c.at({ y: 0.45 }, () => {
      c.lathe(
        [
          [0.35, 0],
          [0.19, 0.12],
          [0.0, 0.2],
        ],
        18,
        ['#e8604f', '#f07a63'],
        { under: true },
      );
      c.at({ y: 0.2 }, () => c.blob(0.035, 0, GOLD));
    });
    // a big white drop on three sides
    for (let i = 0; i < 3; i++)
      c.at({ ry: 0.52 + (i * TAU) / 3 }, () =>
        c.at({ y: 0.26, z: 0.331 }, () => {
          c.piece();
          const drop = Array.from({ length: 12 }, (_, k) => {
            const a = (k / 12) * TAU;
            return [Math.sin(a) * 0.095 * (1 - Math.max(0, Math.cos(a)) * 0.75), Math.cos(a) * (Math.cos(a) > 0 ? 0.135 : 0.095) - 0.01, 0];
          });
          c.face(drop, '#ffffff', [0, 0, -1]);
          c.at({ x: -0.02, y: -0.03, z: 0.004 }, () => disc(c, 0.02, '#bfe6fb', 8));
        }),
      );
  });
  // a ladder at the back
  c.at({ x: -0.0, y: 0.03, z: -0.36, rx: 0.06 }, () => {
    for (const x of [-0.05, 0.05]) c.at({ x }, () => c.slab(0.016, 1.06, 0.016, '#ffffff'));
    for (let i = 0; i < 10; i++) c.at({ y: 0.08 + i * 0.1 }, () => c.slab(0.1, 0.014, 0.014, '#ffffff'));
  });
  c.glow(0.2, 0.02, 0.4, 0.5, { hex: '#6fc8ff', power: 0.3, flat: true });
  // a tap in front
  c.at({ x: 0.2, y: 0.04, z: 0.33 }, () => {
    c.slab(0.05, 0.13, 0.05, '#3f8fcc');
    c.at({ y: 0.1, z: 0.045 }, () => c.slab(0.028, 0.028, 0.07, GOLD, { under: true }));
    c.at({ y: 0.004, z: 0.1, rx: -Math.PI / 2 }, () => disc(c, 0.055, '#7fd3f5', 10));
  });
};

/** Park: a slide, a swing, a sandpit, a hedge around. */
export const park = (/** @type {Clay} */ c) => {
  c.slab(0.96, 0.04, 0.96, '#7cc653', { cut: 0.1 });
  c.at({ y: 0.04 }, () => {
    // the hedge behind and at the side, open to the front
    const leaf = '#4f9f47';
    for (const [x, z, w, d] of [
      [0, -0.43, 0.8, 0.09],
      [-0.43, -0.06, 0.09, 0.66],
    ])
      c.at({ x, z }, () => c.slab(w, 0.11, d, leaf, { cut: 0.025, cap: '#63b855' }));
    // a path
    c.at({ x: 0.06, z: 0.33 }, () => c.slab(0.78, 0.01, 0.13, '#f3e3c3', { cut: 0.05 }));
    // the swing
    c.at({ x: -0.15, z: -0.17, ry: 0.12 }, () => {
      const red = '#ee5a4f';
      const [half, high] = [0.23, 0.46];
      for (const x of [-half, half]) for (const z of [-0.13, 0.13]) bar(c, [x * 1.08, 0, z], [x, high, 0], 0.034, red);
      c.at({ y: high }, () => bar(c, [-half - 0.03, 0, 0], [half + 0.03, 0, 0], 0.04, '#ffd23f'));
      for (const [x, lean, hex] of /** @type {[number, number, string][]} */ ([
        [-0.105, 0.42, '#3b83d6'],
        [0.105, -0.2, '#ff9a2e'],
      ]))
        c.at({ x, y: high, rx: lean }, () => {
          for (const s of [-0.042, 0.042]) bar(c, [s, 0, 0], [s, -0.33, 0], 0.011, '#ffffff');
          c.at({ y: -0.345 }, () => c.slab(0.12, 0.022, 0.065, hex, { under: true }));
        });
    });
    // the slide: a little tower and a long yellow tongue to the front
    c.at({ x: 0.27, z: -0.2 }, () => {
      for (const x of [-0.075, 0.075]) for (const z of [-0.075, 0.075]) c.at({ x, z }, () => c.slab(0.028, 0.56, 0.028, '#ffffff'));
      c.at({ y: 0.3 }, () => c.slab(0.19, 0.024, 0.19, '#3b83d6', { under: true }));
      c.at({ y: 0.56 }, () => hipped(c, 0.24, 0.14, 0.24, '#ee5a4f', { edge: 0.02 }));
      for (let i = 0; i < 4; i++) c.at({ y: 0.05 + i * 0.07, z: -0.09 }, () => c.slab(0.15, 0.016, 0.016, '#ffd23f', { under: true }));
      // the tongue, steep and then flat
      const line = [
        [0.09, 0.32],
        [0.13, 0.31],
        [0.34, 0.09],
        [0.42, 0.05],
        [0.5, 0.045],
      ];
      for (let i = 0; i < line.length - 1; i++) {
        const [[z0, y0], [z1, y1]] = [line[i], line[i + 1]];
        c.piece();
        c.face(
          [
            [-0.06, y0, z0],
            [0.06, y0, z0],
            [0.06, y1, z1],
            [-0.06, y1, z1],
          ],
          '#ffd23f',
          [0, -9, 0],
        );
        c.face(
          [
            [-0.06, y0 - 0.02, z0],
            [0.06, y0 - 0.02, z0],
            [0.06, y1 - 0.02, z1],
            [-0.06, y1 - 0.02, z1],
          ],
          '#e0a526',
          [0, 9, 0],
        );
        for (const s of [-1, 1])
          for (const k of [-1, 1])
            c.face(
              [
                [s * 0.066, y0 - 0.02, z0],
                [s * 0.066, y1 - 0.02, z1],
                [s * 0.066, y1 + 0.032, z1],
                [s * 0.066, y0 + 0.032, z0],
              ],
              '#ffb52e',
              [s * 0.066 - k, 0.2, 0.2],
            );
      }
    });
    // the sandpit with a bucket and a ball
    c.at({ x: -0.23, z: 0.18 }, () => {
      c.lathe(
        [
          [0.15, 0],
          [0.15, 0.035],
          [0.125, 0.035],
          [0.125, 0.022],
        ],
        12,
        '#ff8a3d',
        { cap: '#fbe3a6' },
      );
      c.at({ x: 0.04, y: 0.022, z: 0.02 }, () =>
        c.lathe(
          [
            [0.026, 0],
            [0.036, 0.055],
          ],
          8,
          '#e8483f',
          { cap: '#fbe3a6' },
        ),
      );
      c.at({ x: -0.045, y: 0.02, z: -0.02 }, () =>
        c.lathe(
          [
            [0.05, 0],
            [0.0, 0.045],
          ],
          8,
          '#fff0c4',
        ),
      );
    });
    c.at({ x: 0.0, y: 0.045, z: 0.2 }, () => c.blob(0.045, 1, (x, y) => (Math.abs(y) < 0.35 ? '#ffffff' : x > 0 ? '#3b83d6' : '#ee5a4f')));
    c.at({ x: 0.41, z: 0.21 }, () => bush(c, 0.055, '#ffd23f', 2, '#5fae4c'));
  });
};

/** Solar station: rows of blue panels to the sun, a small house with a lightning, a lamp that shines. */
export const solar = (/** @type {Clay} */ c) => {
  c.slab(0.96, 0.035, 0.94, '#dfe4e6', { cut: 0.06 });
  c.at({ y: 0.035 }, () => {
    const panel = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ cols) => {
      c.bare(() => {
        const [cw, ch] = [0.115, 0.1];
        const [w, h] = [cols * cw + 0.02, 2 * ch + 0.02];
        c.at({ x, z }, () => {
          for (const s of [-1, 1]) {
            c.at({ x: s * w * 0.32, z: -0.075 }, () => c.slab(0.024, 0.2, 0.024, '#8d9aa8'));
            c.at({ x: s * w * 0.32, z: 0.07 }, () => c.slab(0.024, 0.09, 0.024, '#8d9aa8'));
          }
          c.at({ y: 0.145, rx: 0.68 }, () => {
            c.at({ y: -0.012 }, () => c.slab(w, 0.022, h, '#f4f7f9', { under: true }));
            for (let i = 0; i < cols; i++)
              for (const k of [-1, 1])
                c.at({ x: (i - (cols - 1) / 2) * cw, y: 0.012, z: (k * ch) / 2 }, () => {
                  const [u, v] = [cw / 2 - 0.007, ch / 2 - 0.007];
                  const cell = [
                    [-u, 0, v],
                    [u, 0, v],
                    [u, 0, -v],
                    [-u, 0, -v],
                  ];
                  c.face(cell, (i + (k > 0 ? 1 : 0)) % 2 ? '#2f5fc4' : '#2852b0', [0, -1, 0]);
                  // the sky in the glass
                  c.face(
                    [
                      [-u, 0.002, -v],
                      [-u + u * 1.1, 0.002, -v],
                      [-u, 0.002, -v + v * 1.3],
                    ],
                    '#6f9cf0',
                    [0, -1, 0],
                  );
                });
          });
        });
      });
    };
    panel(-0.14, 0.24, 5);
    panel(-0.14, -0.06, 5);
    panel(-0.23, -0.33, 3);
    // the house of the station
    c.at({ x: 0.22, z: -0.3 }, () => {
      c.slab(0.3, 0.3, 0.24, '#ffffff');
      c.at({ y: 0.3 }, () => c.slab(0.34, 0.035, 0.28, '#ff9a2e', { under: true }));
      const bolt = (/** @type {number} */ s) => {
        c.piece();
        // two triangles that lean on each other
        c.face(
          [
            [0.022 * s, 0.09 * s, 0],
            [-0.05 * s, -0.012 * s, 0],
            [0.012 * s, -0.012 * s, 0],
          ],
          '#ffb300',
          [0, 0, -1],
        );
        c.face(
          [
            [-0.022 * s, -0.09 * s, 0],
            [0.05 * s, 0.012 * s, 0],
            [-0.012 * s, 0.012 * s, 0],
          ],
          '#ffb300',
          [0, 0, -1],
        );
      };
      c.at({ y: 0.155, z: 0.124 }, () => bolt(1.25));
      c.at({ x: 0.154, y: 0.155, ry: Math.PI / 2 }, () => bolt(1.25));
      c.at({ y: 0.155, z: -0.124, ry: Math.PI }, () => bolt(1.25));
    });
    c.glow(0.33, 0.37, 0.24, 0.8, { hex: '#ffd76a', power: 0.4 });
    c.glow(0.33, 0.03, 0.24, 1.2, { hex: '#ffbf4a', power: 0.34, flat: true });
    // the big lamp: here the light comes from
    c.at({ x: 0.33, z: 0.24 }, () => {
      c.lathe(
        [
          [0.095, 0],
          [0.085, 0.04],
          [0.05, 0.05],
          [0.05, 0.13],
          [0.058, 0.135],
          [0.058, 0.155],
          [0.05, 0.16],
          [0.058, 0.18],
          [0.058, 0.2],
        ],
        10,
        ['#8d9aa8', '#a9b6c2', '#c4ced6', '#8d9aa8', '#c4ced6', '#8d9aa8', '#c4ced6', '#8d9aa8'],
      );
      c.at({ y: 0.2 }, () =>
        glow(c, [
          [0.05, 0],
          [0.075, 0.05],
          [0.115, 0.11],
          [0.12, 0.165],
          [0.09, 0.225],
          [0.045, 0.255],
          [0, 0.262],
        ]),
      );
    });
  });
};
/** A profile turned around y that shines by itself. */
const glow = (/** @type {Clay} */ c, /** @type {number[][]} */ profile) => {
  const n = 12;
  c.piece();
  for (let k = 0; k < profile.length - 1; k++)
    for (let i = 0; i < n; i++) {
      const at = (/** @type {number[]} */ [r, y], /** @type {number} */ j) => [Math.sin((j / n) * TAU) * r, y, Math.cos((j / n) * TAU) * r];
      const quad = [at(profile[k], i), at(profile[k], i + 1), at(profile[k + 1], i + 1), at(profile[k + 1], i)];
      c.face(k === profile.length - 2 ? quad.slice(0, 3) : quad, GLOW, [0, 0.13, 0]);
    }
};

/**
 * Hórreo, the granary of Asturias: a square wooden room on four stone pillars (pegollos) with flat stones (muelas) on them, so that no
 * mouse gets up; walls of upright boards; a gallery with corn hung out to dry; four roof slopes that meet in one point; stone steps
 * that stop before the door.
 */
export const horreo = (/** @type {Clay} */ c) => {
  const [oak, dark, light] = ['#96603a', '#6f4429', '#b47a4b'];
  const stone = '#cfc3ae';
  c.slab(0.94, 0.03, 0.94, '#b9cf8e', { cut: 0.12 });
  c.at({ y: 0.03 }, () => {
    for (const x of [-0.27, 0.27])
      for (const z of [-0.27, 0.27])
        c.at({ x, z }, () => {
          c.slab(0.17, 0.035, 0.17, '#bdb09a');
          c.at({ y: 0.035 }, () => c.slab(0.135, 0.27, 0.135, stone, { top: 0.62 }));
          c.at({ y: 0.305 }, () => c.slab(0.24, 0.04, 0.24, '#ded3bf', { cut: 0.03, under: true }));
        });
    // the beams and the floor
    c.at({ y: 0.345 }, () => {
      for (const z of [-0.27, 0.27]) c.at({ z }, () => c.slab(0.76, 0.05, 0.075, dark, { under: true }));
      c.at({ y: 0.05 }, () => c.slab(0.78, 0.035, 0.78, dark, { cap: light, under: true }));
    });
    c.at({ y: 0.43 }, () => {
      // the room: boards stand upright
      const [w, h] = [0.54, 0.32];
      c.slab(w, h, w, oak);
      for (let side = 0; side < 4; side++)
        c.at({ ry: (side * TAU) / 4 }, () => {
          c.at({ z: w / 2 + 0.003 }, () => {
            for (let i = 1; i < 8; i++) {
              const x = -w / 2 + (i * w) / 8;
              c.line(
                [
                  [x, 0.012],
                  [x, h - 0.01],
                ],
                0.01,
                dark,
              );
            }
          });
          // the gallery: posts, a rail, thin balusters
          c.at({ z: 0.372 }, () => {
            for (const x of [-0.372, -0.13, 0.13]) c.at({ x }, () => c.slab(0.026, h + 0.01, 0.026, dark));
            const open = side === 0; // the way in
            for (const [from, to] of open
              ? [
                  [-0.372, -0.13],
                  [0.13, 0.372],
                ]
              : [[-0.372, 0.372]]) {
              c.at({ x: (from + to) / 2, y: 0.105 }, () => c.slab(to - from, 0.02, 0.028, light, { under: true }));
              const n = Math.round((to - from) / 0.068);
              for (let i = 1; i < n; i++) c.at({ x: from + (i * (to - from)) / n }, () => c.slab(0.02, 0.105, 0.012, light));
            }
          });
        });
      // the door
      c.at({ z: w / 2 + 0.006 }, () => {
        c.line(
          [
            [0, 0.065],
            [0, 0.145],
          ],
          0.15,
          dark,
        );
        c.at({ z: 0.004 }, () =>
          c.line(
            [
              [0, 0.062],
              [0, 0.142],
            ],
            0.118,
            '#c98a55',
          ),
        );
        c.at({ x: 0.035, y: 0.1, z: 0.012 }, () => c.blob(0.012, 0, '#3d3d46'));
      });
      // corn hung out to dry on two sides
      for (const [turn, from] of [
        [0, 0.18],
        [TAU / 4, -0.31],
        [TAU / 4, 0.09],
        [-TAU / 4, -0.1],
      ])
        c.at({ ry: turn }, () => {
          for (let i = 0; i < 4; i++)
            for (let k = 0; k < 3; k++)
              c.at({ x: from + i * 0.052 + (k % 2) * 0.012, y: h - 0.05 - k * 0.058, z: 0.392, rz: (i % 2) * 0.3 - 0.15 }, () =>
                c.blob(0.02, 0, (i + k) % 3 ? '#ffc93c' : '#f5ab2c', { squash: 1.9 }),
              );
        });
      // the roof of tiles, one point on top
      c.at({ y: h }, () => {
        const tile = '#d2694a';
        hipped(c, 0.92, 0.235, 0.92, tile, { edge: 0.032, edgeHex: '#7d4b2e' });
        // rows of tiles run down every slope
        const [half, rise, base] = [0.46, 0.235, 0.032];
        for (let side = 0; side < 4; side++)
          c.at({ ry: (side * TAU) / 4 }, () => {
            c.piece();
            for (let i = -4; i <= 4; i++) {
              const x = i * 0.094;
              const reach = 1 - Math.abs(x) / half; // how far up the slope this row goes
              const up = Math.max(0.02, reach - 0.04);
              const at = (/** @type {number} */ k, /** @type {number} */ dx, /** @type {number} */ lift) => [
                x + dx,
                base + rise * k + lift,
                half * (1 - k) + lift * 0.5,
              ];
              c.face([at(-0.02, -0.024, 0.004), at(-0.02, 0, 0.022), at(up, 0, 0.022), at(up, -0.024, 0.004)], '#dd7a58', [x, -9, -9]);
              c.face([at(-0.02, 0.024, 0.004), at(-0.02, 0, 0.022), at(up, 0, 0.022), at(up, 0.024, 0.004)], '#bd573a', [x, -9, -9]);
            }
          });
        // ridges and the stone on top
        for (const x of [-1, 1]) for (const z of [-1, 1]) bar(c, [x * 0.45, 0.045, z * 0.45], [0, 0.28, 0], 0.034, '#e08a66');
        c.at({ y: 0.255 }, () =>
          c.lathe(
            [
              [0.05, 0],
              [0.03, 0.045],
              [0.036, 0.06],
              [0.0, 0.12],
            ],
            7,
            stone,
          ),
        );
      });
    });
    // a small lantern over the way in
    c.at({ y: 0.62, z: 0.36 }, () => c.shining(1, () => c.blob(0.026, 0, '#ffd98a')));
    c.glow(0, 0.6, 0.38, 0.5, { power: 0.5 });
    c.glow(0, 0.02, 0.48, 1.0, { power: 0.45, flat: true });
    // the steps stand apart: a mouse cannot jump
    c.at({ z: 0.4, x: 0 }, () => {
      for (let i = 0; i < 4; i++)
        c.at({ x: -0.25 + i * 0.07, z: 0.0 }, () => c.slab(0.072, 0.07 + i * 0.07, 0.13, i % 2 ? '#ded3bf' : stone));
    });
  });
};

/** Village church: white walls, a bell tower with a pointed roof and a cross, coloured windows. */
export const church = (/** @type {Clay} */ c) => {
  c.slab(0.9, 0.035, 0.96, '#cfe0a8', { cut: 0.1 });
  const [slate, blue] = ['#5f7fa6', '#54749b'];
  const arch = (/** @type {number} */ w, /** @type {number} */ h, /** @type {string[]} */ glass) => {
    c.shining(0.6, () => {
      door(c, w, h, glass[0], '#e2d3b8');
      c.at({ z: 0.016 }, () => {
        c.line(
          [
            [0, 0.01],
            [0, h - 0.01],
          ],
          0.012,
          '#ffffff',
        );
        glass.slice(1).forEach((hex, i) =>
          c.at({ x: (i % 2 ? -1 : 1) * w * 0.24, y: h * (0.25 + 0.3 * i) }, () =>
            c.line(
              [
                [0, -0.014],
                [0, 0.014],
              ],
              w * 0.36,
              hex,
            ),
          ),
        );
      });
    });
  };
  c.at({ y: 0.035 }, () => {
    // the nave, its ridge from the front to the back
    c.at({ z: -0.12 }, () => {
      const [w, h, d] = [0.46, 0.36, 0.62];
      c.slab(w + 0.05, 0.045, d + 0.05, STONE);
      c.slab(w, h, d, CREAM);
      for (const side of [-1, 1])
        for (const z of [-0.2, -0.02, 0.16])
          c.at({ x: side * (w / 2 + 0.006), y: 0.1, z, ry: (side * Math.PI) / 2 }, () =>
            arch(0.085, 0.19, z === -0.02 ? ['#e8604f', '#ffd23f', '#58b4ec'] : ['#58b4ec', '#ffd23f', '#e8604f']),
          );
      c.at({ y: h, ry: Math.PI / 2 }, () => {
        c.gable(d, 0.26, w, CREAM);
        roof(c, d, 0.26, w, slate, { over: 0.055, tiles: blue });
      });
      // a round window at the back
      c.at({ y: 0.36, z: -d / 2 - 0.006, ry: Math.PI }, () => {
        disc(c, 0.085, '#e2d3b8', 14);
        c.at({ z: 0.006 }, () => disc(c, 0.064, '#58b4ec', 14));
        for (let i = 0; i < 4; i++)
          c.at({ z: 0.01, rz: (i * TAU) / 8 }, () =>
            c.line(
              [
                [-0.06, 0],
                [0.06, 0],
              ],
              0.01,
              '#ffffff',
            ),
          );
      });
    });
    // the tower
    c.at({ z: 0.24 }, () => {
      const w = 0.28;
      c.slab(w + 0.05, 0.045, w + 0.05, STONE);
      c.slab(w, 0.66, w, '#fffaf0');
      c.at({ y: 0.42 }, () => c.slab(w + 0.03, 0.03, w + 0.03, '#e2d3b8', { under: true }));
      c.at({ y: 0.045, z: w / 2 + 0.006 }, () => door(c, 0.14, 0.25, '#a9693f', '#e2d3b8'));
      c.at({ y: 0.355, z: w / 2 + 0.006 }, () => {
        disc(c, 0.05, '#e2d3b8', 12);
        c.at({ z: 0.005 }, () => disc(c, 0.034, '#ffd23f', 12));
      });
      // an opening with a bell on every side
      for (let side = 0; side < 4; side++)
        c.at({ ry: (side * TAU) / 4 }, () =>
          c.at({ y: 0.465, z: w / 2 + 0.006 }, () => {
            door(c, 0.12, 0.17, '#4a4258', '#e2d3b8');
            c.at({ y: 0.045, z: 0.022 }, () => {
              c.piece();
              c.face(
                [
                  [-0.042, 0, 0],
                  [0.042, 0, 0],
                  [0.026, 0.03, 0],
                  [0.02, 0.07, 0],
                  [0, 0.085, 0],
                  [-0.02, 0.07, 0],
                  [-0.026, 0.03, 0],
                ],
                GOLD,
                [0, 0.03, -1],
              );
              c.at({ y: -0.006 }, () => c.blob(0.012, 0, '#c98a1c'));
            });
          }),
        );
      c.at({ y: 0.66 }, () => {
        c.slab(w + 0.06, 0.035, w + 0.06, '#e2d3b8', { under: true });
        c.at({ y: 0.035 }, () => hipped(c, w + 0.03, 0.36, w + 0.03, slate, { edge: 0.02, edgeHex: blue }));
        c.at({ y: 0.39 }, () => {
          c.at({ y: 0.01 }, () => c.blob(0.028, 0, GOLD));
          c.slab(0.024, 0.17, 0.024, GOLD);
          c.at({ y: 0.1 }, () => c.slab(0.1, 0.024, 0.024, GOLD, { under: true }));
        });
      });
    });
    c.glow(0, 0.02, 0.5, 0.8, { power: 0.45, flat: true });
    c.glow(0, 0.6, 0.24, 0.6, { hex: '#ffcf7a', power: 0.22 });
    // a path, bushes, a cypress
    c.at({ z: 0.43 }, () => c.slab(0.16, 0.012, 0.09, '#efe2c8'));
    c.at({ x: -0.3, z: 0.33 }, () => bush(c, 0.075, '#ffffff', 1));
    c.at({ x: 0.31, z: 0.24 }, () => {
      c.lathe(
        [
          [0.02, 0],
          [0.075, 0.05],
          [0.07, 0.2],
          [0.0, 0.42],
        ],
        8,
        ['#a9693f', '#3f8f55', '#4a9d5e'],
      );
    });
  });
};
