// The stadium: the prize for a whole city, 2 × 2 cells. A bowl of coloured seats full of people around a green pitch with a match on it, a white
// roof on ribs, four masts with floodlights, a screen, a golden ball over the gate. No club, no crest: the colours are those of the town.
// Also here: the lines and the goals, for the small pitch too.
// @ts-check

import { bar, board, bush, chance, DARK, football, GLOW, GOLD, pin, TAU } from './clay.js';

/** @typedef {import('./clay.js').Clay} Clay */

const WHITE = '#ffffff';

/** Mown stripes and all the lines of a football pitch, long along x, its middle at the origin at height y. */
export const field = (
  /** @type {Clay} */ c,
  /** @type {number} */ long,
  /** @type {number} */ wide,
  /** @type {number} */ y,
  stripes = 8,
) => {
  c.bare(() => {
    const [x, z] = [long / 2, wide / 2];
    const up = [0, -9, 0];
    const flat = (
      /** @type {number} */ x0,
      /** @type {number} */ z0,
      /** @type {number} */ x1,
      /** @type {number} */ z1,
      /** @type {string} */ hex,
      h = y,
    ) =>
      c.face(
        [
          [x0, h, z0],
          [x1, h, z0],
          [x1, h, z1],
          [x0, h, z1],
        ],
        hex,
        up,
      );
    c.piece();
    const more = long * 0.035;
    for (let i = 0; i < stripes; i++) {
      const [a, b] = [-x - more + (i * (long + more * 2)) / stripes, -x - more + ((i + 1) * (long + more * 2)) / stripes];
      flat(a, -z - more, b, z + more, i % 2 ? '#55b04a' : '#6cc45a');
    }
    const t = long * 0.0085; // half a line
    const h = y + 0.0025;
    const line = (/** @type {number} */ x0, /** @type {number} */ z0, /** @type {number} */ x1, /** @type {number} */ z1) =>
      flat(Math.min(x0, x1) - t, Math.min(z0, z1) - t, Math.max(x0, x1) + t, Math.max(z0, z1) + t, WHITE, h);
    for (const s of [-1, 1]) {
      line(-x, s * z, x, s * z);
      line(s * x, -z, s * x, z);
      for (const [deep, half] of [
        [0.155, 0.29],
        [0.06, 0.15],
      ]) {
        const [u, v] = [s * (x - long * deep), wide * half];
        line(u, -v, u, v);
        line(u, v, s * x, v);
        line(u, -v, s * x, -v);
      }
      flat(s * (x - long * 0.11) - t * 1.4, -t * 1.4, s * (x - long * 0.11) + t * 1.4, t * 1.4, WHITE, h);
    }
    line(0, -z, 0, z);
    const r = wide * 0.15;
    const n = 20;
    for (let i = 0; i < n; i++) {
      const at = (/** @type {number} */ k, /** @type {number} */ q) => [Math.sin((k / n) * TAU) * q, h, Math.cos((k / n) * TAU) * q];
      c.face([at(i, r - t), at(i + 1, r - t), at(i + 1, r + t), at(i, r + t)], WHITE, up);
    }
    flat(-t * 1.6, -t * 1.6, t * 1.6, t * 1.6, WHITE, h);
  });
};

/** A goal with a net, its mouth to +z at z = 0, the net behind. */
export const goal = (/** @type {Clay} */ c, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ deep) => {
  const p = w * 0.055;
  for (const s of [-1, 1]) {
    c.at({ x: (s * w) / 2 }, () => c.slab(p, h, p, WHITE));
    bar(c, [(s * w) / 2, 0.004, 0], [(s * w) / 2, 0.004, -deep], p * 0.7, '#dfe6ec');
  }
  c.at({ y: h }, () => c.slab(w + p, p, p, WHITE, { under: true }));
  // threads: the back falls from the bar to the ground
  const net = '#eef2f5';
  const n = 6;
  for (let i = 0; i <= n; i++) bar(c, [-w / 2 + (i * w) / n, h, 0], [-w / 2 + (i * w) / n, 0, -deep], p * 0.22, net);
  for (const k of [0.25, 0.5, 0.75]) bar(c, [-w / 2, h * (1 - k), -deep * k], [w / 2, h * (1 - k), -deep * k], p * 0.22, net);
};

/** A closed line around the pitch: half axes a and b, between a rectangle and an ellipse. */
const bowl = (/** @type {number} */ n, /** @type {number} */ a, /** @type {number} */ b) =>
  Array.from({ length: n }, (_, i) => {
    const t = ((i + 0.5) / n) * TAU;
    const [s, k] = [Math.sin(t), Math.cos(t)];
    const round = (/** @type {number} */ v) => Math.sign(v) * Math.abs(v) ** 0.62;
    return [round(s) * a, round(k) * b];
  });

const SEATS = ['#8a5fd0', '#ffd23f', '#ff6f61', '#3fa9f5'];
const CROWD = ['#ffd23f', '#ff6f61', '#ffffff', '#3b83d6', '#8a5fd0', '#ff8a3d', '#6cc04a', '#ff7fa5'];

export const stadium = (/** @type {Clay} */ c) => {
  const N = 40;
  c.slab(1.95, 0.035, 1.95, '#e9dfcc', { cut: 0.2 });
  // light paving around the bowl
  c.at({ y: 0.035 }, () => {
    const [LONG, WIDE] = [1.02, 0.66];
    const rows = 9;
    const line = (/** @type {number} */ k) => {
      const u = k / rows;
      return { a: 0.635 + 0.245 * u, b: 0.465 + 0.415 * u, y: 0.045 + 0.4 * u ** 1.25 };
    };
    const at = (/** @type {number[]} */ [x, z], /** @type {number} */ y) => [x, y, z];
    c.shining(0.5, () => {
      // ---- the pitch and the match ----
      c.at({ y: 0.012 }, () => {
        c.piece();
        const lawn = bowl(N, 0.62, 0.45);
        c.face(
          lawn.map(([x, z]) => [x, 0, z]),
          '#4f9f45',
          [0, -9, 0],
        );
        field(c, LONG, WIDE, 0.003, 10);
        for (const s of [-1, 1]) c.at({ x: (s * LONG) / 2, y: 0.004, ry: (-s * Math.PI) / 2 }, () => goal(c, 0.17, 0.08, 0.05));
        const [home, away] = ['#ff5a4d', '#3b83d6'];
        for (const [x, z, team, ry] of /** @type {[number, number, string, number][]} */ ([
          [-0.46, 0.01, '#ffd23f', 1.6],
          [-0.27, -0.17, home, 1.2],
          [-0.25, 0.15, home, 1.9],
          [-0.05, -0.06, home, 1.5],
          [0.1, 0.17, home, 1.4],
          [0.2, -0.08, home, 1.7],
          [0.465, -0.01, '#6fe0a0', -1.6],
          [0.3, -0.2, away, -1.5],
          [0.29, 0.09, away, -1.2],
          [0.06, 0.03, away, -1.7],
          [-0.1, 0.21, away, -1.9],
          [-0.14, -0.22, away, -1.4],
          [0.02, -0.17, DARK, 0.4],
        ]))
          c.at({ x, y: 0.005, z, ry }, () => pin(c, 0.105, team, team === DARK ? DARK : WHITE));
        c.at({ x: 0.245, y: 0.022, z: -0.045 }, () => football(c, 0.02, WHITE, DARK, 1));
      });
      // ---- the stands ----
      // steps of seats from the pitch outwards: half axes and height of every row
      // a low wall with bright boards around the pitch
      c.piece();
      const [first, wall] = [bowl(N, line(0).a, line(0).b), bowl(N, line(0).a - 0.012, line(0).b - 0.012)];
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        c.face(
          [at(wall[i], 0.012), at(wall[j], 0.012), at(wall[j], 0.048), at(wall[i], 0.048)],
          ['#ffffff', '#ffd23f', '#5fd3ff', '#ff8a3d'][i % 4],
          [first[i][0] * 2, 0.03, first[i][1] * 2],
        );
        c.face([at(wall[i], 0.048), at(wall[j], 0.048), at(first[j], 0.048), at(first[i], 0.048)], '#dfe6ec', [0, -9, 0]);
      }
      /** Which places are gates and stairs: narrow, without seats. */
      const stairs = (/** @type {number} */ i) => i % 5 === 2;
      for (let k = 0; k < rows; k++) {
        const [p, q] = [line(k), line(k + 1)];
        const [inner, outer] = [bowl(N, p.a, p.b), bowl(N, q.a, q.b)];
        const walk = k === 4; // a way round between the two tiers
        c.piece();
        for (let i = 0; i < N; i++) {
          const j = (i + 1) % N;
          const seat = SEATS[Math.floor(i / 5) % SEATS.length];
          const hex = walk || stairs(i) ? '#f1ece2' : seat;
          const shade = walk || stairs(i) ? '#cfc8bb' : seat;
          c.face([at(inner[i], p.y), at(inner[j], p.y), at(inner[j], q.y), at(inner[i], q.y)], shade, [
            inner[i][0] * 2,
            p.y,
            inner[i][1] * 2,
          ]);
          c.face([at(inner[i], q.y), at(inner[j], q.y), at(outer[j], q.y), at(outer[i], q.y)], hex, [0, -9, 0]);
          if (walk || stairs(i)) continue;
          // people: about two of three places are taken
          for (let e = 0; e < 2; e++) {
            if (chance(i, k, e + 3) > 0.72) continue;
            const t = 0.28 + e * 0.46;
            const [x, z] = [0, 1].map(
              (m) => (inner[i][m] * (1 - t) + inner[j][m] * t) * 0.45 + (outer[i][m] * (1 - t) + outer[j][m] * t) * 0.55,
            );
            c.at({ x, y: q.y, z, ry: Math.atan2(-x, -z) }, () => {
              const h = 0.044 + chance(i, k, e) * 0.014;
              fan(c, h, CROWD[Math.floor(chance(i, k, e + 7) * CROWD.length)], chance(i, k, e + 11) < 0.3);
            });
          }
        }
      }
    });
    // ---- the outer wall: ribs, glass between them, a coloured band ----
    const top = line(rows);
    const rim = bowl(N, top.a, top.b);
    const foot = bowl(N, top.a + 0.015, top.b + 0.015);
    const lip = bowl(N, top.a + 0.045, top.b + 0.045);
    c.piece();
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      const inside = [0, 0.2, 0];
      c.face([at(foot[i], 0), at(foot[j], 0), at(foot[j], 0.16), at(foot[i], 0.16)], i % 2 ? '#6b5a9c' : '#5d4d8c', inside);
      c.face([at(foot[i], 0.16), at(foot[j], 0.16), at(lip[j], 0.36), at(lip[i], 0.36)], i % 2 ? '#a9e3f5' : '#8fd3ec', inside);
      c.face([at(lip[i], 0.36), at(lip[j], 0.36), at(lip[j], 0.41), at(lip[i], 0.41)], GOLD, inside);
      c.face([at(lip[i], 0.41), at(lip[j], 0.41), at(lip[j], 0.475), at(lip[i], 0.475)], WHITE, inside);
      c.face([at(lip[i], 0.475), at(lip[j], 0.475), at(rim[j], 0.475), at(rim[i], 0.475)], WHITE, [0, -9, 0]);
      c.face([at(rim[i], 0.445), at(rim[j], 0.445), at(rim[j], 0.475), at(rim[i], 0.475)], '#dfe6ec', [rim[i][0] * 2, 0.46, rim[i][1] * 2]);
    }
    for (let i = 0; i < N; i += 2) {
      const [x, z] = lip[i];
      bar(c, [x * 1.012, 0, z * 1.012], [x * 1.02, 0.47, z * 1.02], 0.026, WHITE);
    }
    // ---- the roof: white wings over three sides, the front stays open to the sun ----
    const over = bowl(N, 0.77, 0.67);
    const edge = bowl(N, top.a + 0.075, top.b + 0.075);
    const covered = (/** @type {number} */ i) => {
      const [x, z] = lip[i];
      return z < 0.56 || Math.abs(x) > 0.74;
    };
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      if (!covered(i) || !covered(j)) continue;
      const [low, high] = [0.6, 0.69];
      c.piece();
      c.face([at(edge[i], low), at(edge[j], low), at(over[j], high), at(over[i], high)], i % 2 ? '#f4f7fa' : WHITE, [0, -9, 0]);
      c.face(
        [at(edge[i], low - 0.012), at(edge[j], low - 0.012), at(over[j], high - 0.012), at(over[i], high - 0.012)],
        '#cfdbe6',
        [0, 9, 0],
      );
      c.face([at(over[i], high - 0.03), at(over[j], high - 0.03), at(over[j], high + 0.002), at(over[i], high + 0.002)], GOLD, [
        over[i][0] * 2,
        high,
        over[i][1] * 2,
      ]);
      c.face([at(edge[i], low - 0.03), at(edge[j], low - 0.03), at(edge[j], low), at(edge[i], low)], '#8a5fd0', [0, 0.6, 0]);
      if (i % 2) {
        // a rib that carries it
        bar(c, [lip[i][0], 0.46, lip[i][1]], [edge[i][0], low, edge[i][1]], 0.02, WHITE);
        bar(c, [edge[i][0], low + 0.012, edge[i][1]], [over[i][0], high + 0.014, over[i][1]], 0.016, '#cfdbe6');
      }
    }
    // small flags all around the roof
    for (let i = 1; i < N; i += 4) {
      if (!covered(i)) continue;
      const [x, z] = edge[i];
      c.at({ x, y: 0.59, z }, () => {
        c.slab(0.009, 0.15, 0.009, WHITE);
        c.windy(
          (_, u) => Math.max(0, u - x) * 0.2,
          () => {
            for (const s of [-1, 1])
              c.face(
                [
                  [0, 0.15, 0],
                  [0.075, 0.125, 0],
                  [0, 0.1, 0],
                ],
                SEATS[(i >> 2) % 4],
                [0, 0.12, s],
              );
          },
        );
      });
    }
    // ---- floodlights ----
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        c.at({ x: sx * 0.86, z: sz * 0.86, ry: Math.atan2(-sx, -sz) }, () => {
          c.slab(0.11, 0.05, 0.11, '#c9bfae');
          for (const x of [-0.03, 0.03]) bar(c, [x, 0.05, 0], [x * 0.6, 0.93, 0], 0.017, '#e6ebef');
          for (let i = 0; i < 7; i++) {
            const y = 0.1 + i * 0.118;
            bar(c, [-0.03 * (1 - i * 0.05), y, 0], [0.03 * (1 - i * 0.05), y + 0.1, 0], 0.009, '#c4ced6');
          }
          c.at({ y: 0.92, rx: 0.5, s: 0.8 }, () => {
            c.slab(0.26, 0.17, 0.028, '#5b6473', { under: true });
            for (let i = 0; i < 4; i++)
              for (let k = 0; k < 3; k++) c.at({ x: (i - 1.5) * 0.06, y: 0.034 + k * 0.052 }, () => board(c, 0.05, 0.042, GLOW, 0.0165));
          });
        });
    // their light: a halo at every mast, a bright pool over the pitch, a shine all around the bowl
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.glow(sx * 0.83, 0.99, sz * 0.83, 0.8, { hex: '#fff3cf', power: 0.55 });
    c.glow(0, 0.3, 0, 2.3, { hex: '#fff0c4', power: 0.13 });
    c.glow(0, 0.03, 0, 3.3, { hex: '#b9a4ff', power: 0.34, flat: true });
    // ---- the screen at the back: 2 : 1 ----
    c.shining(0.75, () => {
      c.at({ y: 0.7, z: -0.74, rx: 0.12 }, () => {
        for (const x of [-0.16, 0.16]) c.at({ x, y: -0.08 }, () => c.slab(0.024, 0.12, 0.024, '#c4ced6'));
        c.slab(0.52, 0.27, 0.04, '#2f2a44', { under: true });
        for (const ry of [0, Math.PI])
          c.at({ ry }, () =>
            c.at({ y: 0.135, z: 0.0215 }, () => {
              board(c, 0.485, 0.235, '#1f3a6e');
              c.at({ x: -0.13, z: 0.003 }, () => board(c, 0.17, 0.03, '#ff5a4d', 0));
              for (const [x, char, hex] of /** @type {[number, string, string][]} */ ([
                [-0.13, '2', '#ff7a66'],
                [0.13, '1', '#7fc4ff'],
              ]))
                c.at({ x, y: 0.0, z: 0.006 }, () => {
                  board(c, 0.15, 0.19, '#16294f', -0.001);
                  c.sign(char, 0.14, hex, 0.22);
                });
              for (const y of [-0.032, 0.032]) c.at({ y, z: 0.004 }, () => board(c, 0.022, 0.022, WHITE));
            }),
          );
      });
    });
    // ---- the gate at the front ----
    c.at({ z: 0.915 }, () => {
      for (const s of [-1, 1]) {
        c.at({ x: s * 0.2 }, () => {
          c.slab(0.1, 0.46, 0.12, WHITE);
          c.at({ y: 0.46 }, () => c.slab(0.13, 0.03, 0.15, GOLD, { under: true }));
          c.at({ y: 0.49 }, () => {
            c.slab(0.01, 0.2, 0.01, WHITE);
            c.windy(
              (_, x) => Math.max(0, x - s * 0.2) * 0.2,
              () => {
                for (const e of [-1, 1])
                  c.face(
                    [
                      [0, 0.2, 0],
                      [0.1, 0.165, 0],
                      [0, 0.13, 0],
                    ],
                    s < 0 ? '#8a5fd0' : '#ff6f61',
                    [0, 0.16, e],
                  );
              },
            );
          });
          c.at({ y: 0.24, z: 0.062 }, () => board(c, 0.05, 0.36, '#8a5fd0'));
        });
        c.at({ x: s * 0.075, y: 0.13, z: 0.005 }, () => board(c, 0.13, 0.26, '#7fc4e8', 0.045));
      }
      c.at({ y: 0.26 }, () => c.slab(0.32, 0.17, 0.1, '#8a5fd0', { under: true }));
      c.shining(0.8, () => {
        c.at({ y: 0.345, z: 0.052 }, () => {
          for (const x of [-0.1, 0, 0.1]) c.at({ x }, () => badge(c));
        });
      });
      c.at({ y: 0.43 }, () => {
        c.slab(0.36, 0.03, 0.13, WHITE, { under: true });
        // the golden ball
        c.at({ y: 0.03 }, () => c.slab(0.09, 0.03, 0.09, GOLD, { top: 0.7 }));
        c.shining(0.6, () => {
          c.at({ y: 0.16 }, () => football(c, 0.115, '#ffd84d', '#c98a1c', 2));
        });
      });
    });
    // people on their way in, trees at the corners
    for (const [x, z, h, hex] of /** @type {[number, number, number, string][]} */ ([
      [-0.38, 0.93, 0.17, '#ff6f61'],
      [-0.3, 0.945, 0.12, '#ffd23f'],
      [0.36, 0.94, 0.17, '#3b83d6'],
      [0.44, 0.92, 0.16, '#8a5fd0'],
    ]))
      c.at({ x, z, ry: 3.3 + x }, () => pin(c, h, hex));
    for (const s of [-1, 1]) {
      c.at({ x: s * 0.62, z: 0.93 }, () => bush(c, 0.05, '#ffd23f', s + 3));
      c.at({ x: s * 0.94, z: 0.6 }, () => bush(c, 0.045, '', s + 5));
      c.at({ x: s * 0.94, z: -0.6 }, () => bush(c, 0.045, '', s + 6));
    }
  });
};
/** Somebody in the stands: a coloured body and a head, only the sides that are seen: from the front and from above. */
const fan = (/** @type {Clay} */ c, /** @type {number} */ h, /** @type {string} */ hex, arms = false) => {
  c.piece();
  const box = (
    /** @type {number} */ w,
    /** @type {number} */ d,
    /** @type {number} */ y0,
    /** @type {number} */ y1,
    /** @type {string} */ front,
    /** @type {string} */ top,
  ) => {
    const [x, z] = [w / 2, d / 2];
    c.face(
      [
        [-x, y0, z],
        [x, y0, z],
        [x, y1, z],
        [-x, y1, z],
      ],
      front,
      [0, y0, -1],
    );
    c.face(
      [
        [-x, y1, -z],
        [x, y1, -z],
        [x, y1, z],
        [-x, y1, z],
      ],
      top,
      [0, -9, 0],
    );
    for (const s of [-1, 1])
      c.face(
        [
          [s * x, y0, z],
          [s * x, y0, -z],
          [s * x, y1, -z],
          [s * x, y1, z],
        ],
        front,
        [0, y0, 0],
      );
  };
  box(0.034, 0.02, 0, h * 0.6, hex, hex);
  box(0.021, 0.02, h * 0.6, h, '#f2c49a', ['#6b4630', '#3a3440', '#c98a3f'][Math.round(h * 1000) % 3]);
  // hands up: a goal!
  if (arms)
    for (const s of [-1, 1])
      c.at({ x: s * 0.018, y: h * 0.5, rz: s * -0.35 }, () =>
        c.face(
          [
            [-0.004, 0, 0.008],
            [0.004, 0, 0.008],
            [0.004, h * 0.62, 0.008],
            [-0.004, h * 0.62, 0.008],
          ],
          hex,
          [0, 0, -1],
        ),
      );
};
/** A small golden star in a white circle, over the gate. */
const badge = (/** @type {Clay} */ c) => {
  c.piece();
  const star = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * TAU;
    const r = i % 2 ? 0.017 : 0.037;
    return [Math.sin(a) * r, Math.cos(a) * r, 0];
  });
  star.forEach((p, i) => {
    c.face([[0, 0, 0], p, star[(i + 1) % 10]], GOLD, [0, 0, -1]);
  });
};
