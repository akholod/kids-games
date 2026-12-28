// Farm, windmill, vet, the Asturian water mill, the ark.
// @ts-check

import { ripple } from './bridge.js';
import { bar, board, bush, DARK, disc, door, football, pane, roof, STONE, TAU } from './clay.js';

/** @typedef {import('./clay.js').Clay} Clay */
/** @typedef {import('../things3d.js').Turning} Turning */

/** An animal from two lumps: a body on four legs and a head. Looks along +x. */
const beast = (
  /** @type {Clay} */ c,
  /** @type {{ long: number, high: number, wide: number, legs: number, hex: string, dark?: string, neck?: number }} */ {
    long,
    high,
    wide,
    legs,
    hex,
    dark = hex,
    neck = 0,
  },
) => {
  for (const x of [-1, 1])
    for (const z of [-1, 1]) c.at({ x: x * long * 0.36, z: z * wide * 0.32 }, () => c.slab(wide * 0.26, legs + 0.01, wide * 0.26, dark));
  c.at({ y: legs }, () => c.slab(long, high, wide, hex, { cut: wide * 0.18, top: 0.92 }));
  c.at({ x: long * 0.5, y: legs + high * 0.55 + neck }, () => c.slab(long * 0.36, high * 0.72, wide * 0.72, hex, { cut: wide * 0.12 }));
};

/** Farm: a red barn, a silo, a spotted cow behind the fence, rows of carrots and a pumpkin. */
export const farm = (/** @type {Clay} */ c) => {
  const [red, white] = ['#d24b3e', '#fff6e8'];
  c.slab(0.96, 0.035, 0.94, '#a9d977', { cut: 0.06 });
  // the barn with its broken roof, the gable to the front
  c.at({ x: -0.12, y: 0.035, z: -0.18 }, () => {
    const [w, h, d] = [0.5, 0.3, 0.48];
    c.slab(w, h, d, red);
    const outline = [
      [-w / 2, 0],
      [w / 2, 0],
      [w * 0.36, 0.17],
      [0, 0.27],
      [-w * 0.36, 0.17],
    ];
    c.at({ y: h }, () => {
      c.piece();
      for (const s of [-1, 1])
        c.face(
          outline.map(([x, y]) => [x, y, (s * d) / 2]),
          red,
          [0, 0.1, 0],
        );
      c.piece();
      const over = [
        [-w / 2 - 0.03, -0.035],
        [-w * 0.36 - 0.012, 0.18],
        [0, 0.292],
        [w * 0.36 + 0.012, 0.18],
        [w / 2 + 0.03, -0.035],
      ];
      const z = d / 2 + 0.035;
      for (let i = 0; i < 4; i++) {
        const [[x0, y0], [x1, y1]] = [over[i], over[i + 1]];
        const hex = i === 0 || i === 3 ? '#6d7f92' : '#8497aa';
        c.face(
          [
            [x0, y0, z],
            [x1, y1, z],
            [x1, y1, -z],
            [x0, y0, -z],
          ],
          hex,
          [0, 0, 0],
        );
        c.face(
          [
            [x0, y0, z],
            [x1, y1, z],
            [x1 * 0.93, y1 - 0.03, z],
            [x0 * 0.93, y0 - 0.005, z],
          ],
          white,
          [0, 0.1, 0],
        );
        c.face(
          [
            [x0, y0, -z],
            [x1, y1, -z],
            [x1 * 0.93, y1 - 0.03, -z],
            [x0 * 0.93, y0 - 0.005, -z],
          ],
          white,
          [0, 0.1, 0],
        );
      }
    });
    // the gate with its white cross, a round window over it
    const cross = (/** @type {number} */ gw, /** @type {number} */ gh) => {
      board(c, gw, gh, '#b33c31');
      c.at({ z: 0.003 }, () => {
        const [x, y] = [gw / 2 - 0.012, gh / 2 - 0.012];
        c.line(
          [
            [-x, -y],
            [x, -y],
            [x, y],
            [-x, y],
            [-x, -y],
          ],
          0.022,
          white,
        );
        c.line(
          [
            [-x, -y],
            [x, y],
          ],
          0.02,
          white,
        );
        c.line(
          [
            [-x, y],
            [x, -y],
          ],
          0.02,
          white,
        );
      });
    };
    for (const s of [1, -1])
      c.at({ ry: s > 0 ? 0 : Math.PI }, () =>
        c.at({ y: 0.125, z: d / 2 + 0.005 }, () => {
          c.at({ x: -0.075 }, () => cross(0.145, 0.24));
          c.at({ x: 0.075 }, () => cross(0.145, 0.24));
          c.at({ y: 0.26 }, () => {
            disc(c, 0.062, white, 12);
            c.at({ z: 0.004 }, () => disc(c, 0.044, '#ffe59a', 12));
          });
        }),
      );
    for (const s of [-1, 1])
      for (const z of [-0.12, 0.1]) c.at({ x: s * (w / 2 + 0.006), y: 0.16, z, ry: (s * Math.PI) / 2 }, () => pane(c, 0.11, 0.12));
  });
  // the silo
  c.at({ x: 0.31, y: 0.035, z: -0.28 }, () => {
    c.lathe(
      [
        [0.125, 0],
        [0.125, 0.2],
        [0.125, 0.23],
        [0.125, 0.43],
        [0.125, 0.46],
        [0.125, 0.62],
      ],
      14,
      ['#e6ebef', '#a9b6c2', '#e6ebef', '#a9b6c2', '#e6ebef'],
    );
    c.at({ y: 0.62 }, () =>
      c.lathe(
        [
          [0.135, 0],
          [0.1, 0.075],
          [0, 0.12],
        ],
        14,
        red,
        { soft: true },
      ),
    );
  });
  // the field: brown rows with green tops
  c.at({ x: 0.25, y: 0.035, z: 0.24 }, () => {
    c.slab(0.36, 0.012, 0.36, '#8a5c38', { cut: 0.03 });
    for (let i = 0; i < 4; i++)
      c.at({ x: -0.125 + i * 0.083, y: 0.01 }, () => {
        c.slab(0.045, 0.022, 0.31, '#a26d44', { top: 0.8 });
        for (let k = 0; k < 4; k++)
          c.at({ y: 0.02, z: -0.115 + k * 0.076 }, () => {
            if (i === 3) c.at({ y: 0.018 }, () => c.blob(0.032, 0, '#ff8a2e', { squash: 0.8 }));
            else {
              c.slab(0.022, 0.02, 0.022, '#ff8a3d');
              c.at({ y: 0.018 }, () => c.slab(0.036, 0.05, 0.036, k % 2 ? '#5fae4c' : '#74c257', { top: 0.3 }));
            }
          });
      });
  });
  // the cow
  c.at({ x: -0.24, y: 0.035, z: 0.24, ry: 0.35 }, () => {
    beast(c, { long: 0.2, high: 0.105, wide: 0.105, legs: 0.05, hex: '#ffffff', dark: '#e9e2dc' });
    c.at({ x: 0.142, y: 0.09 }, () => c.slab(0.03, 0.045, 0.066, '#ffb7c5'));
    for (const s of [-1, 1]) {
      c.at({ x: 0.075, y: 0.17, z: s * 0.034 }, () => c.slab(0.014, 0.03, 0.014, '#e9dcc3'));
      c.at({ x: 0.1, y: 0.125, z: s * 0.0385, ry: s > 0 ? 0 : Math.PI }, () => board(c, 0.012, 0.014, DARK));
      c.at({ x: -0.03, y: 0.11, z: s * 0.0535, ry: s > 0 ? 0 : Math.PI }, () => {
        board(c, 0.06, 0.05, DARK);
        c.at({ x: s * -0.05, y: 0.015 }, () => board(c, 0.03, 0.04, DARK));
      });
    }
    c.at({ x: -0.03, y: 0.1555, rx: -Math.PI / 2 }, () => board(c, 0.07, 0.05, DARK));
  });
  // bales of hay and the fence
  c.at({ x: 0.13, y: 0.035, z: -0.02 }, () => {
    c.slab(0.12, 0.08, 0.08, '#f2c94f');
    c.at({ y: 0.08, x: 0.01 }, () => c.slab(0.09, 0.06, 0.07, '#ffdb6b'));
  });
  for (const y of [0.075, 0.115]) c.at({ x: -0.24, y, z: 0.43 }, () => c.slab(0.42, 0.018, 0.014, white));
  for (let i = 0; i < 4; i++) c.at({ x: -0.43 + i * 0.127, y: 0.035, z: 0.43 }, () => c.slab(0.024, 0.12, 0.024, white));
};

/** A wind turbine: a white mast, three long wings that turn, a small meadow with sheep. */
export const windmill = (/** @type {Clay} */ c, /** @type {Clay} */ _glass, /** @type {Turning} */ turning) => {
  const white = '#ffffff';
  c.slab(0.9, 0.035, 0.9, '#a9d977', { cut: 0.2 });
  c.at({ y: 0.035 }, () => {
    c.lathe(
      [
        [0.17, 0],
        [0.17, 0.04],
        [0.13, 0.05],
      ],
      14,
      STONE,
    );
    c.lathe(
      [
        [0.062, 0.05],
        [0.056, 0.32],
        [0.054, 0.38],
        [0.032, 1.36],
      ],
      12,
      [white, '#e8574c', white],
    );
    c.at({ z: 0.066, y: 0.05 }, () => door(c, 0.055, 0.12, '#8d9aa8', '#d7dce2'));
    // the head with the hub
    c.at({ y: 1.375, z: -0.03 }, () => {
      c.slab(0.09, 0.085, 0.24, '#f0f3f6', { cut: 0.02, under: true });
      c.shining(0.9, () => {
        c.at({ y: 0.085, z: -0.09 }, () => c.slab(0.02, 0.04, 0.02, '#e8574c'));
      });
      c.glow(0, 0.11, -0.09, 0.4, { hex: '#ff5a4a', power: 0.6 });
    });
    // a box with a lightning: the light comes from here
    c.at({ x: 0.27, z: 0.13 }, () => {
      c.slab(0.14, 0.13, 0.11, '#e6ebef');
      c.at({ y: 0.13 }, () => c.slab(0.16, 0.022, 0.13, '#8d9aa8', { under: true }));
      c.at({ y: 0.066, z: 0.057 }, () => {
        c.piece();
        c.face(
          [
            [0.014, 0.05, 0],
            [-0.028, -0.006, 0],
            [0.006, -0.006, 0],
          ],
          '#ffb300',
          [0, 0, -1],
        );
        c.face(
          [
            [-0.014, -0.05, 0],
            [0.028, 0.006, 0],
            [-0.006, 0.006, 0],
          ],
          '#ffb300',
          [0, 0, -1],
        );
      });
    });
    // two sheep
    for (const [x, z, ry] of [
      [-0.26, 0.2, 0.5],
      [-0.1, 0.32, -0.6],
    ])
      c.at({ x, z, ry }, () => {
        for (const u of [-0.03, 0.03]) for (const v of [-0.018, 0.018]) c.at({ x: u, z: v }, () => c.slab(0.012, 0.04, 0.012, DARK));
        c.at({ y: 0.066 }, () => c.blob(0.055, 1, '#fffaf0', { rough: 0.18, seed: 3, squash: 0.8 }));
        c.at({ x: 0.058, y: 0.062 }, () => c.slab(0.034, 0.034, 0.03, DARK));
      });
  });
  turning({ y: 1.45, z: 0.115, speed: -0.13 }, (r) => {
    r.at({ rx: Math.PI / 2, z: -0.02 }, () =>
      r.lathe(
        [
          [0.05, 0],
          [0.045, 0.04],
          [0, 0.075],
        ],
        10,
        '#e6ebef',
        { under: true },
      ),
    );
    for (let i = 0; i < 3; i++)
      r.at({ rz: (i * TAU) / 3 }, () => {
        r.piece();
        const wing = [
          [-0.018, 0.03],
          [0.028, 0.05],
          [0.048, 0.15],
          [0.03, 0.4],
          [0.006, 0.6],
          [-0.008, 0.6],
          [-0.018, 0.2],
        ];
        for (const s of [-1, 1])
          for (let k = 1; k < wing.length - 1; k++)
            r.face(
              [wing[0], wing[k], wing[k + 1]].map(([x, y]) => [x, y, s * 0.006 + x * 0.35]),
              y60(wing[k][1]) ? '#e8574c' : white,
              [0.01, 0.2, -s * 9],
            );
      });
  });
};
const y60 = (/** @type {number} */ y) => y > 0.55;

/** Vet: mint walls, a big paw, a dog before its kennel, a cat on the roof. */
export const vet = (/** @type {Clay} */ c) => {
  const [mint, coral] = ['#9fdcc8', '#ff7a66'];
  c.slab(0.96, 0.035, 0.94, '#a9d977', { cut: 0.07 });
  c.at({ x: -0.12, y: 0.047, z: 0.3 }, () => c.slab(0.2, 0.006, 0.34, '#efe2c8'));
  const [w, h, d] = [0.72, 0.4, 0.48];
  const paw = (/** @type {number} */ s, /** @type {string} */ hex) => {
    c.piece();
    c.face(
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * TAU;
        return [Math.sin(a) * s * 0.3, Math.cos(a) * s * (Math.cos(a) > 0 ? 0.26 : 0.22) - s * 0.14, 0];
      }),
      hex,
      [0, 0, -1],
    );
    for (const [x, y, r] of [
      [-0.34, 0.1, 0.11],
      [-0.13, 0.28, 0.125],
      [0.13, 0.28, 0.125],
      [0.34, 0.1, 0.11],
    ])
      c.at({ x: x * s, y: y * s }, () => disc(c, r * s, hex, 9));
  };
  c.at({ x: -0.08, y: 0.035, z: -0.16 }, () => {
    c.slab(w + 0.03, 0.045, d + 0.03, STONE);
    c.slab(w, h, d, mint);
    const front = d / 2 + 0.008;
    c.at({ x: -0.04, y: 0.045, z: front }, () => door(c, 0.15, 0.24, coral));
    for (const x of [-0.25, 0.22]) c.at({ x, y: 0.21, z: front }, () => pane(c, 0.16, 0.16));
    for (const s of [-1, 1])
      for (const z of [-0.11, 0.11]) c.at({ x: s * (w / 2 + 0.008), y: 0.21, z, ry: (s * Math.PI) / 2 }, () => pane(c, 0.13, 0.16));
    for (const x of [-0.2, 0, 0.2]) c.at({ x, y: 0.21, z: -front, ry: Math.PI }, () => pane(c, 0.12, 0.16));
    c.at({ y: h }, () => {
      c.slab(w + 0.06, 0.05, d + 0.06, '#ffffff', { cap: '#cfe6dc', under: true });
      // the round sign with the paw, on both sides
      c.shining(0.45, () => {
        c.at({ x: -0.03, y: 0.05, z: 0.08 }, () => {
          c.slab(0.09, 0.05, 0.07, '#ffffff');
          c.at({ y: 0.22 }, () => {
            c.at({ rx: Math.PI / 2, z: -0.025 }, () =>
              c.lathe(
                [
                  [0.2, 0],
                  [0.2, 0.05],
                ],
                20,
                '#e9695a',
              ),
            );
            for (const s of [0, Math.PI])
              c.at({ ry: s }, () => {
                c.at({ z: 0.026 }, () => disc(c, 0.2, coral, 20));
                c.at({ z: 0.03 }, () => disc(c, 0.172, '#ffffff', 20));
                c.at({ z: 0.034 }, () => paw(0.27, coral));
              });
          });
        });
      });
      // the cat
      c.at({ x: 0.25, y: 0.05, z: 0.13, ry: -0.6 }, () => {
        const ginger = '#f0953e';
        c.slab(0.06, 0.075, 0.1, ginger, { top: 0.75 });
        c.at({ y: 0.07, z: 0.03 }, () => {
          c.slab(0.062, 0.052, 0.055, ginger, { cut: 0.01 });
          for (const s of [-1, 1]) {
            c.at({ x: s * 0.02, y: 0.05 }, () => c.slab(0.02, 0.024, 0.016, ginger, { top: 0.1 }));
            c.at({ x: s * 0.014, y: 0.03, z: 0.0285 }, () => board(c, 0.009, 0.012, DARK));
          }
        });
        bar(c, [0, 0.01, -0.05], [0.05, 0.07, -0.08], 0.018, ginger);
      });
    });
  });
  // the kennel and the dog
  c.at({ x: 0.33, y: 0.035, z: 0.1, ry: -0.35 }, () => {
    c.slab(0.2, 0.13, 0.19, '#e8574c');
    c.at({ y: 0.13, ry: Math.PI / 2 }, () => {
      c.gable(0.19, 0.085, 0.2, '#e8574c');
      roof(c, 0.19, 0.085, 0.2, '#5b86a8', { over: 0.022, thick: 0.02 });
    });
    c.at({ z: 0.097 }, () => door(c, 0.1, 0.125, '#4a4258', '#ffffff'));
  });
  c.at({ x: 0.22, y: 0.035, z: 0.33, ry: -0.9 }, () => {
    const fur = '#c98a4e';
    beast(c, { long: 0.13, high: 0.062, wide: 0.062, legs: 0.045, hex: fur, neck: 0.035 });
    c.at({ x: 0.1, y: 0.118 }, () => c.slab(0.035, 0.022, 0.03, '#ffffff'));
    c.at({ x: 0.119, y: 0.132 }, () => c.slab(0.01, 0.012, 0.014, DARK));
    for (const s of [-1, 1]) {
      c.at({ x: 0.055, y: 0.118, z: s * 0.027 }, () => c.slab(0.022, 0.045, 0.01, '#8a5a34'));
      c.at({ x: 0.08, y: 0.148, z: s * 0.0235, ry: s > 0 ? 0 : Math.PI }, () => board(c, 0.009, 0.011, DARK));
    }
    bar(c, [-0.06, 0.1, 0], [-0.1, 0.155, 0], 0.016, fur);
  });
  c.at({ x: 0.1, y: 0.06, z: 0.4 }, () => football(c, 0.026, '#ffffff', '#3b83d6', 1));
  c.at({ x: -0.38, y: 0.03, z: 0.33 }, () => bush(c, 0.075, '#ffffff', 4));
};

/**
 * Water mill of Asturias: a low stone house with a slate roof that stands over the stream. Its wheel (rodezno) lies flat under the house and is
 * turned by the water that shoots onto its wooden spoons; the millstones are inside, sacks of flour wait at the door.
 */
export const mill = (/** @type {Clay} */ c, /** @type {Clay} */ _glass, /** @type {Turning} */ turning) => {
  const [stone, light, dark, slate] = ['#c9bda8', '#ddd2be', '#a2957f', '#5c6b7c'];
  const water = '#4fbfe6';
  c.slab(0.96, 0.035, 0.94, '#a2d06f', { cut: 0.08 });
  // the stream comes from the back at the left, runs under the house and away to the front
  c.at({ x: -0.2, y: 0.035 }, () => {
    c.slab(0.42, 0.018, 0.94, dark);
    c.at({ y: 0.004 }, () => c.slab(0.35, 0.018, 0.94, water));
    for (const [x, z, long] of [
      [0.05, 0.4, 0.14],
      [-0.07, 0.33, 0.1],
      [0.03, -0.43, 0.13],
    ])
      ripple(c, x, z, long, { y: 0.024 });
    for (const [x, z, r] of [
      [-0.2, 0.42, 0.04],
      [0.2, 0.36, 0.035],
      [-0.2, 0.28, 0.03],
      [0.19, 0.45, 0.028],
    ])
      c.at({ x, y: 0.018, z }, () => c.blob(r, 0, x > 0 ? light : stone, { seed: 3, rough: 0.3, squash: 0.7 }));
  });
  c.at({ y: 0.035, z: -0.13 }, () => {
    const [w, h, d] = [0.8, 0.5, 0.5];
    const front = d / 2;
    // the walls: over the water the front is open, a low arch
    c.at({ x: 0.2 }, () => c.slab(0.4, h, d, stone));
    c.at({ x: -0.385 }, () => c.slab(0.03, h, d, stone));
    c.at({ x: -0.2, y: 0.225 }, () => c.slab(0.36, h - 0.225, d, stone));
    c.at({ x: -0.2, z: -0.06 }, () => c.slab(0.36, 0.24, d - 0.16, '#5a5348'));
    c.piece();
    for (let i = 0; i < 8; i++) {
      const at = (/** @type {number} */ k) => [-0.19 + Math.cos((k / 8) * Math.PI) * 0.19, 0.06 + Math.sin((k / 8) * Math.PI) * 0.165];
      const [a, b] = [at(i), at(i + 1)];
      c.face(
        [
          [a[0], a[1], front],
          [b[0], b[1], front],
          [b[0], 0.23, front],
          [a[0], 0.23, front],
        ],
        stone,
        [0, 0.2, 0],
      );
    }
    c.piece();
    for (let i = 0; i < 7; i++) {
      const at = (/** @type {number} */ k, /** @type {number} */ r) => [
        -0.19 + Math.cos(k * Math.PI) * r,
        0.06 + Math.sin(k * Math.PI) * r * 0.87,
        front + 0.006,
      ];
      const [p, q] = [i / 7 + 0.01, (i + 1) / 7 - 0.01];
      c.face([at(p, 0.19), at(q, 0.19), at(q, 0.235), at(p, 0.235)], i % 2 ? light : dark, [0, 0.1, 0]);
    }
    // single stones in the walls
    c.piece();
    for (const [x, y, sw] of [
      [0.33, 0.1, 0.09],
      [0.05, 0.42, 0.1],
      [0.35, 0.4, 0.08],
      [-0.28, 0.36, 0.1],
      [-0.08, 0.32, 0.07],
      [-0.34, 0.46, 0.06],
    ])
      c.at({ x, y, z: front + 0.004 }, () => board(c, sw, 0.05, y > 0.38 ? light : '#b5a78f'));
    for (const s of [-1, 1])
      for (const [z, y, sw] of [
        [-0.14, 0.12, 0.09],
        [0.1, 0.2, 0.11],
        [-0.02, 0.38, 0.09],
        [0.16, 0.42, 0.07],
      ])
        c.at({ x: s * 0.404, y, z, ry: (s * Math.PI) / 2 }, () => board(c, sw, 0.05, y > 0.3 ? light : '#b5a78f'));
    c.at({ x: 0.2, z: front + 0.006 }, () => door(c, 0.14, 0.27, '#8a5a34', dark));
    c.at({ x: -0.19, y: 0.37, z: front + 0.006 }, () => pane(c, 0.1, 0.1, '#8a5a34'));
    c.at({ x: 0.406, y: 0.3, z: 0, ry: Math.PI / 2 }, () => pane(c, 0.1, 0.1, '#8a5a34'));
    for (const x of [-0.2, 0.2]) c.at({ x, y: 0.32, z: -front - 0.006, ry: Math.PI }, () => pane(c, 0.1, 0.1, '#8a5a34'));
    c.at({ y: h }, () => {
      c.gable(w, 0.22, d, stone);
      roof(c, w, 0.22, d, slate, { over: 0.05, tiles: '#516070' });
      c.at({ x: 0.26, y: 0.08, z: -0.08 }, () => {
        c.slab(0.1, 0.24, 0.1, light);
        c.at({ y: 0.24 }, () => c.slab(0.13, 0.025, 0.13, dark, { under: true }));
      });
    });
    // the wooden channel that brings the water down onto the wheel
    c.at({ x: -0.33, y: 0.2, z: front + 0.03, rx: 0.5 }, () => {
      c.slab(0.085, 0.014, 0.2, '#8a5a34', { under: true });
      for (const s of [-1, 1]) c.at({ x: s * 0.038 }, () => c.slab(0.012, 0.045, 0.2, '#a9693f', { under: true }));
      c.at({ y: 0.015 }, () => c.slab(0.062, 0.014, 0.2, '#86dcf2'));
    });
  });
  // the wheel lies on the water, half under the arch
  turning({ x: -0.19, y: 0.125, z: 0.15, rx: -Math.PI / 2, speed: 0.22 }, (r) => {
    r.at({ rx: Math.PI / 2, z: -0.03 }, () =>
      r.lathe(
        [
          [0.035, -0.02],
          [0.035, 0.09],
          [0.02, 0.15],
        ],
        8,
        '#8a5a34',
        { cap: '#a9693f' },
      ),
    );
    for (let i = 0; i < 10; i++)
      r.at({ rz: (i * TAU) / 10 }, () => {
        r.at({ y: 0.03, z: -0.012 }, () => r.slab(0.024, 0.07, 0.024, '#a9693f', { under: true }));
        r.at({ y: 0.09, z: -0.022, ry: 0.5 }, () => r.slab(0.052, 0.055, 0.044, i % 2 ? '#c98a55' : '#b5744a', { under: true }));
      });
  });
  // a millstone at the wall, sacks of flour
  c.at({ x: 0.4, y: 0.15, z: 0.17, ry: 0.35, rx: -0.2 }, () => {
    c.at({ rx: Math.PI / 2 }, () =>
      c.lathe(
        [
          [0.105, 0],
          [0.105, 0.04],
        ],
        16,
        '#b5a78f',
      ),
    );
    c.at({ z: 0.04 }, () => disc(c, 0.105, '#ddd2be', 16));
    c.at({ z: 0.043 }, () => disc(c, 0.026, '#5a5348', 8));
    c.piece();
    for (let i = 0; i < 8; i++) c.at({ z: 0.043, rz: (i * TAU) / 8 }, () => board(c, 0.007, 0.001, '#a2957f'));
    for (let i = 0; i < 8; i++) c.at({ z: 0.043, rz: (i * TAU) / 8 }, () => c.at({ y: 0.064 }, () => board(c, 0.009, 0.062, '#a2957f')));
  });
  for (const [x, z, k] of [
    [0.13, 0.24, 1],
    [0.23, 0.3, 0.9],
    [0.32, 0.36, 0.75],
  ])
    c.at({ x, y: 0.035, z, s: k }, () => {
      c.lathe(
        [
          [0.05, 0],
          [0.062, 0.04],
          [0.055, 0.1],
          [0.024, 0.125],
          [0.034, 0.145],
        ],
        8,
        ['#f6ead2', '#fff6e2', '#f6ead2', '#d9b98a'],
        { cap: '#ffffff' },
      );
    });
};

/** Noah's ark on the shore: a big wooden ship with a house on it, animals look out, a dove on the roof, the rainbow behind. */
export const ark = (/** @type {Clay} */ c) => {
  const [wood, light, dark] = ['#b06f3f', '#cf9257', '#8a5230'];
  // the last of the water around the ship
  c.at({ y: 0.004 }, () => {
    c.lathe(
      [
        [0.47, 0],
        [0.45, 0.016],
      ],
      18,
      '#e8fbff',
      { cap: '#5cc4e6' },
    );
    for (const [x, z, long] of [
      [-0.3, 0.3, 0.14],
      [0.28, 0.32, 0.12],
      [0.33, -0.26, 0.12],
    ])
      ripple(c, x, z, long, { y: 0.0225, hex: '#c9f1fb' });
  });
  // the rainbow
  c.at({ z: -0.27, y: 0.0 }, () => {
    const colours = ['#ff6f61', '#ffb347', '#ffe066', '#7ed56f', '#5fb8f0', '#a78bff'];
    c.piece();
    const n = 16;
    c.shining(0.42, () => {
      colours.forEach((hex, k) => {
        const [r1, r0] = [0.475 - k * 0.026, 0.475 - (k + 1) * 0.026];
        for (let i = 0; i < n; i++)
          for (const s of [-1, 1]) {
            const at = (/** @type {number} */ r, /** @type {number} */ q) => [
              Math.cos((q / n) * Math.PI) * r,
              Math.sin((q / n) * Math.PI) * r * 2.05,
              s * 0.012,
            ];
            c.face([at(r0, i), at(r0, i + 1), at(r1, i + 1), at(r1, i)], hex, [0, 0.3, -s * 9]);
          }
      });
    });
  });
  // the hull: rings from the keel up, pointed at both ends
  const ring = (/** @type {number} */ long, /** @type {number} */ wide, /** @type {number} */ y, /** @type {number} */ rise) =>
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * TAU;
      const u = Math.cos(a);
      return [u * long, y + rise * u ** 4, Math.sin(a) * wide * (1 - 0.35 * u ** 4)];
    });
  c.at({ z: 0.05 }, () => {
    const rings = [
      ring(0.26, 0.11, 0.02, 0.01),
      ring(0.36, 0.185, 0.11, 0.03),
      ring(0.41, 0.215, 0.2, 0.05),
      ring(0.445, 0.23, 0.285, 0.085),
    ];
    rings.slice(1).forEach((upper, k) => {
      c.piece();
      upper.forEach((p, i) => {
        const j = (i + 1) % 16;
        c.face([rings[k][i], rings[k][j], upper[j], p], k % 2 ? light : wood, [0, 0.16, 0]);
      });
    });
    c.piece();
    const edge = ring(0.46, 0.242, 0.29, 0.085);
    edge.forEach((p, i) => {
      const q = edge[(i + 1) % 16];
      const low = (/** @type {number[]} */ [x, y, z]) => [x, y - 0.035, z];
      c.face([low(p), low(q), q, p], dark, [0, 0.27, 0]);
      c.face([p, q, [q[0] * 0.9, q[1], q[2] * 0.86], [p[0] * 0.9, p[1], p[2] * 0.86]], dark, [0, -9, 0]);
    });
    c.face(
      ring(0.42, 0.21, 0.262, 0.06).map(([x, , z]) => [x, 0.268, z]),
      '#d9a063',
      [0, -9, 0],
    );
    // round windows in the side
    for (const s of [-1, 1])
      for (const x of [-0.2, 0, 0.2])
        c.at({ x, y: 0.165, z: s * (0.205 - Math.abs(x) * 0.05), ry: s > 0 ? 0 : Math.PI }, () => {
          disc(c, 0.036, dark, 10);
          c.at({ z: 0.004 }, () => disc(c, 0.024, '#ffe59a', 10));
        });
    // the house on the deck
    c.at({ y: 0.265 }, () => {
      const [w, h, d] = [0.46, 0.2, 0.24];
      c.slab(w, h, d, '#e2b277');
      for (const y of [0.066, 0.133]) c.at({ y }, () => c.slab(w + 0.008, 0.01, d + 0.008, '#c9935a', { under: true }));
      for (const s of [1, -1])
        c.at({ ry: s > 0 ? 0 : Math.PI }, () =>
          c.at({ z: d / 2 + 0.006 }, () => {
            door(c, 0.09, 0.15, dark, '#fff1d8');
            for (const x of [-0.15, 0.15]) c.at({ x, y: 0.1 }, () => pane(c, 0.09, 0.09, '#fff1d8', '#ffe59a'));
          }),
        );
      c.at({ y: h }, () => {
        c.gable(w, 0.13, d, '#e2b277');
        roof(c, w, 0.13, d, '#c9573f', { over: 0.045, thick: 0.035, tiles: '#b54a35' });
        // the dove with a green twig
        c.at({ x: 0.13, y: 0.165 }, () => {
          c.blob(0.042, 1, '#ffffff', { squash: 0.8 });
          c.at({ x: 0.038, y: 0.032 }, () => c.blob(0.024, 0, '#ffffff'));
          c.at({ x: 0.064, y: 0.03 }, () => c.slab(0.02, 0.01, 0.01, '#ff9a2e'));
          c.at({ x: 0.076, y: 0.018 }, () => c.blob(0.017, 0, '#5fae4c'));
          c.at({ x: -0.048, y: 0.004, rz: 0.4 }, () => c.slab(0.05, 0.012, 0.034, '#e9edf2', { under: true }));
        });
      });
    });
    // two giraffes look out at the front, an elephant at the back
    for (const [x, z, high] of [
      [0.31, 0.045, 0.36],
      [0.345, -0.055, 0.3],
    ])
      c.at({ x, y: 0.26, z }, () => {
        const spot = '#c9802e';
        c.slab(0.052, high, 0.052, '#ffd23f', { top: 0.8 });
        for (let k = 0; k < 4; k++)
          for (const ry of [0, Math.PI / 2, -Math.PI / 2, Math.PI])
            c.at({ ry }, () =>
              c.at({ x: k % 2 ? 0.008 : -0.008, y: 0.05 + (k * high) / 4.6, z: 0.0265 - k * 0.0012 }, () => board(c, 0.024, 0.03, spot)),
            );
        c.at({ x: 0.018, y: high - 0.012 }, () => {
          c.slab(0.09, 0.052, 0.05, '#ffd23f', { cut: 0.01 });
          c.at({ x: 0.04, y: 0.0 }, () => c.slab(0.036, 0.034, 0.044, '#fff1d8'));
          for (const s of [-1, 1]) {
            c.at({ x: -0.02, y: 0.05, z: s * 0.014 }, () => c.slab(0.01, 0.035, 0.01, spot));
            c.at({ x: 0.012, y: 0.034, z: s * 0.0265, ry: s > 0 ? 0 : Math.PI }, () => board(c, 0.012, 0.013, DARK));
          }
        });
      });
    c.at({ x: -0.32, y: 0.262 }, () => {
      const grey = '#9fb0c4';
      c.at({ y: 0.07 }, () => c.blob(0.085, 1, grey));
      for (const s of [-1, 1]) {
        c.at({ x: 0.0, y: 0.045, z: s * 0.082 }, () => c.slab(0.07, 0.085, 0.014, '#b6c4d4', { cut: 0.004 }));
        c.at({ x: -0.068, y: 0.09, z: s * 0.034 }, () => c.blob(0.012, 0, DARK));
      }
      bar(c, [-0.075, 0.075, 0], [-0.125, 0.02, 0], 0.034, grey);
      bar(c, [-0.125, 0.02, 0], [-0.17, 0.06, 0], 0.026, grey);
    });
  });
  // the way down to the beach
  c.at({ x: -0.02, y: 0.14, z: 0.375, rx: 0.68 }, () => {
    c.slab(0.13, 0.018, 0.33, light, { under: true });
    for (let i = 0; i < 6; i++) c.at({ y: 0.018, z: -0.135 + i * 0.054 }, () => c.slab(0.13, 0.01, 0.012, dark));
  });
  c.glow(0, 0.5, 0.05, 1.3, { hex: '#ffd08a', power: 0.32 });
};
