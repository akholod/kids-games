// What stands on the free grass of the yard, on the quay and on the beach: a playground, a pond, a fishing place. Background only:
// nothing here has a name or a button. As in home/yard.js, (x, y) is the middle of a thing on the ground, and the season comes from
// the canvas. Things stay lower than the quay behind the yard (lying screens), and above the line the pupil walks on.
import { noise } from './pixel.js';
import { ball, bush, groundTiles, snowcap, snowman, tree } from './yard.js';

/** @typedef {import('./pixel.js').Pixels} Pixels */
/** @typedef {import('./landscape.js').Animate} Animate */

// ---- Furniture of the yard ----

/** A street lamp, 46 high; it shines in the evening. */
const lamp = (/** @type {Pixels} */ g, x, y) => {
  g.shadow(x + 1, y, 5, 1);
  g.rect(x - 1, y - 35, 3, 35, 'k0').col(x, y - 34, 32, 's1');
  g.rect(x - 2, y - 3, 5, 3, 'k0').row(x - 1, y - 2, 3, 's1');
  g.box(x - 3, y - 43, 7, 9, 'gl').col(x - 1, y - 42, 7, 'gh');
  g.row(x - 4, y - 44, 9, 'k0')
    .row(x - 2, y - 45, 5, 'k0')
    .dot(x, y - 46, 'k0');
  snowcap(g, x - 3, y - 44, 7);
  g.glow(x, y - 38, 17).glow(x, y - 1, 30, 8);
};

/** A bench, 26 × 14. */
const bench = (/** @type {Pixels} */ g, x, y) => {
  g.shadow(x + 1, y, 13, 1);
  for (const dx of [-10, 8]) g.rect(x + dx, y - 11, 2, 11, 'k0');
  g.box(x - 13, y - 14, 26, 5, 'n3').row(x - 12, y - 13, 24, 'n5');
  g.box(x - 13, y - 7, 26, 4, 'n3').row(x - 12, y - 6, 24, 'n5');
  snowcap(g, x - 12, y - 14, 24);
  snowcap(g, x - 12, y - 7, 24);
};

/** A low fence of planks from x to x + w. */
const fence = (/** @type {Pixels} */ g, x, y, w) => {
  g.row(x, y - 6, w, 'n1')
    .row(x, y - 5, w, 'n4')
    .row(x, y - 2, w, 'n1');
  for (let i = 0; i < w; i += 7) {
    g.rect(x + i, y - 9, 3, 9, 'n3')
      .col(x + i, y - 9, 9, 'n5')
      .col(x + i + 2, y - 9, 9, 'n1')
      .dot(x + i + 1, y - 10, 'n4');
    if (g.winter) g.row(x + i, y - 10, 3, 'w');
  }
};

/** Flowers in the grass; under the snow there are none. */
const flowers = (/** @type {Pixels} */ g, x, y, w) => {
  if (g.winter) return;
  for (let i = 0; i < w; i += 4) {
    const top = y - 3 - Math.round(noise(x + i, 6) * 2);
    g.col(x + i + 1, top, y - top, 'g1');
    g.rect(x + i, top - 1, 3, 2, ['q1', 'y1', 'w', 'p2', 'r2'][Math.floor(noise(i, x) * 5)]).dot(x + i + 1, top - 1, 'y2');
  }
};

/** A cat that sits, 10 × 11. */
const CAT = [
  'K..K......',
  'KKKK......',
  'KOOOK.....',
  'KKOKK.....',
  'KOWOK...KK',
  '.KKOOK.KOK',
  '.KWOOOKKOK',
  '.KWOOOOKOK',
  '.KWOKOOOK.',
  '.KOKOOOKK.',
  '..KKKKK...',
];

/** Two swings, 42 × 40; a cat has taken one of them. */
const swings = (/** @type {Pixels} */ g, x, y, /** @type {Animate} */ animate) => {
  const top = y - 40;
  g.shadow(x + 1, y, 22, 2);
  g.darken(x - 14, y - 1, 11, 2).darken(x + 4, y - 1, 11, 2);
  for (const side of [-1, 1]) {
    g.line(x + side * 18, top + 2, x + side * 21, y - 1, 'k0', 3).line(x + side * 18 + 1, top + 3, x + side * 21 + 1, y - 2, 'b2');
    g.line(x + side * 18, top + 2, x + side * 14, y - 4, 'k0', 2);
  }
  g.box(x - 21, top, 43, 4, 'b2').row(x - 20, top + 1, 41, 'b3');
  snowcap(g, x - 20, top, 41);
  const seat = (/** @type {Pixels} */ at, cx, /** @type {number} */ far) => {
    const lift = Math.abs(far) > 2 ? 1 : 0;
    for (const dx of [-4, 4]) at.line(cx + dx, top + 4, cx + dx + far, y - 10 - lift, 'k1');
    at.box(cx - 6 + far, y - 10 - lift, 13, 3, 'r2').row(cx - 5 + far, y - 9 - lift, 11, 'o1');
    return y - 10 - lift;
  };
  seat(g, x - 9, 0);
  snowcap(g, x - 14, y - 10, 11);
  // the swing with the cat goes to and fro
  animate({ x: x - 2, y: top + 4, w: 23, h: 34, count: 4, every: 3 }, (at, k) => {
    const far = [0, 3, 0, -3][k];
    const on = seat(at, x + 9, far);
    at.sprite(CAT, x + 5 + far, on - 10, { K: 'k0', O: 'o1', W: 'w' });
  });
};

/** A slide with a small roof, 48 × 45; it ends at the right. */
const slide = (/** @type {Pixels} */ g, x, y) => {
  const X = x - 24;
  g.shadow(x, y, 24, 2);
  // the tower with its ladder
  for (const dx of [2, 13]) g.rect(X + dx, y - 36, 3, 36, 'k0').col(X + dx + 1, y - 35, 34, 'n4');
  for (let j = 4; j < 22; j += 4) g.row(X + 5, y - j, 8, 'k0').row(X + 5, y - j - 1, 8, 'n4');
  g.box(X, y - 26, 19, 4, 'n3').row(X + 1, y - 25, 17, 'n5');
  // a wall with a round window
  g.rect(X + 5, y - 35, 8, 9, 'g3')
    .darken(X + 5, y - 35, 8, 3)
    .ellipse(X + 9, y - 30, 2, 2, 'y1');
  // the chute
  g.poly(
    [
      [X + 16, y - 27],
      [X + 38, y - 6],
      [X + 47, y - 5],
      [X + 47, y - 1],
      [X + 36, y - 1],
      [X + 16, y - 21],
    ],
    'y1',
    'k0',
  );
  for (let i = 0; i < 21; i++) g.dot(X + 18 + i, y - 24 + i, 'y2').rect(X + 18 + i, y - 21 + i, 1, 2, 'o1');
  g.row(X + 38, y - 4, 8, 'y2').row(X + 37, y - 2, 10, 'o1');
  if (g.winter) {
    for (let i = 0; i < 22; i++) g.rect(X + 17 + i, y - 27 + i, 2, 2, 'w');
    g.row(X + 38, y - 6, 9, 'w');
  }
  g.poly(
    [
      [X - 3, y - 36],
      [X + 9, y - 45],
      [X + 21, y - 36],
    ],
    'r2',
    'k0',
  ).row(X + 2, y - 39, 13, 'r1');
  snowcap(g, X + 3, y - 41, 13);
};

/** Sand in a wooden frame with a castle, a bucket and a spade, 30 × 12. In winter: snow and a sledge. */
const sandpit = (/** @type {Pixels} */ g, x, y) => {
  g.poly(
    [
      [x - 12, y - 8],
      [x + 12, y - 8],
      [x + 15, y - 1],
      [x - 15, y - 1],
    ],
    g.winter ? 'w' : 'n5',
    'k0',
  );
  g.row(x - 12, y - 7, 25, 'n2');
  g.rect(x - 15, y - 2, 31, 2, 'n3')
    .row(x - 15, y - 2, 31, 'n4')
    .row(x - 15, y, 31, 'k0');
  if (g.winter) {
    snowcap(g, x - 14, y - 2, 29);
    return sledge(g, x, y - 3);
  }
  g.dither(x - 11, y - 6, 24, 4, 'n4', 4);
  sandcastle(g, x - 4, y - 3, false);
  bucket(g, x + 8, y - 3, 'r2');
};

const sledge = (/** @type {Pixels} */ g, x, y) => {
  g.row(x - 9, y, 18, 'k0')
    .dot(x + 9, y - 1, 'k0')
    .dot(x + 10, y - 2, 'k0')
    .dot(x + 10, y - 3, 'k0');
  g.col(x - 6, y - 3, 3, 'k0').col(x + 5, y - 3, 3, 'k0');
  g.box(x - 9, y - 6, 19, 4, 'r2').row(x - 8, y - 5, 17, 'o1');
};

/** Two or three towers of sand; the big one has a flag. */
const sandcastle = (/** @type {Pixels} */ g, x, y, /** @type {boolean} */ big) => {
  const towers = big
    ? [
        [-9, 7],
        [3, 7],
        [-3, 11],
      ]
    : [
        [-5, 5],
        [1, 7],
      ];
  if (big) g.box(x - 8, y - 5, 16, 6, 'n4');
  for (const [dx, h] of towers) {
    g.box(x + dx, y - h, 6, h + 1, 'n4').col(x + dx + 1, y - h + 1, h - 1, 'n5');
    g.dot(x + dx, y - h - 1, 'k0')
      .dot(x + dx + 2, y - h - 1, 'k0')
      .dot(x + dx + 4, y - h - 1, 'k0');
  }
  if (!big) return;
  g.col(x, y - 17, 6, 'k0').rect(x + 1, y - 17, 5, 3, 'r2');
  g.rect(x - 1, y - 3, 3, 4, 'n1');
};

const bucket = (/** @type {Pixels} */ g, x, y, color) => {
  g.poly(
    [
      [x - 3, y - 6],
      [x + 3, y - 6],
      [x + 2, y],
      [x - 2, y],
    ],
    color,
    'k0',
  );
  g.row(x - 2, y - 5, 5, 'w');
};

// ---- The pond ----

const DUCK = ['.....KKK..', '....KGGGK.', '....KGKGOO', 'KK..KGGGK.', 'KNKKKWWWK.', 'KNSSNNNSK.', '.KSSSNSSK.', '..KKKKKK..'];
const DUCKLING = ['..KKK.', '..KYKO', 'KKKYYK', 'KYYYYK', '.KKKK.'];

/** A plant of the water's edge with brown heads, `n` stems. */
const reeds = (/** @type {Pixels} */ g, x, y, n) => {
  const [stem, light] = g.winter ? ['n2', 'n4'] : ['g1', 'g3'];
  for (let i = 0; i < n; i++) {
    const h = 9 + Math.round(noise(i, x) * 8);
    const at = x + i * 3;
    const lean = i < n / 2 ? -1 : 1;
    g.col(at, y - h, h, stem).line(at + 1, y, at + 1 + lean * 2, y - Math.round(h * 0.6), light);
    if (i % 2 === 0) {
      g.rect(at - 1, y - h - 1, 2, 5, 'n1').col(at - 1, y - h - 1, 4, 'n3');
      if (g.winter) g.row(at - 1, y - h - 2, 2, 'w');
    }
  }
};

/** A willow over the water, 38 high. */
const willow = (/** @type {Pixels} */ g, x, y) => {
  g.shadow(x + 2, y, 14, 3);
  g.poly(
    [
      [x - 3, y],
      [x - 1, y - 18],
      [x + 3, y - 18],
      [x + 4, y],
    ],
    'n1',
    'k0',
  ).col(x, y - 16, 15, 'n2');
  const cy = y - 27;
  g.ellipse(x, cy, 15, 11, 'k0');
  const strand = (/** @type {number} */ dx) => 11 + Math.round(noise(dx, 3) * 7 + Math.abs(dx) * 0.3);
  for (let dx = -16; dx <= 16; dx++) if (Math.abs(dx) > 4 || dx & 1) g.col(x + dx, cy + 1, strand(dx) + 1, 'k0');
  g.ellipse(x, cy, 14, 10, 'g2');
  for (let dx = -15; dx <= 15; dx++)
    if (Math.abs(dx) > 4 || dx & 1) g.col(x + dx, cy, strand(dx), dx % 3 === 0 ? 'g3' : dx & 1 ? 'g2' : 'g1');
  g.ellipse(x - 3, cy - 4, 9, 5, 'g3');
  for (let i = 0; i < 9; i++) g.row(x - 11 + Math.floor(noise(i, 8) * 16), cy - 8 + Math.floor(noise(8, i) * 9), 2, 'g4');
  if (!g.winter) return;
  g.ellipse(x - 1, cy - 6, 11, 4, 'w');
  g.dither(x - 13, cy - 3, 26, 3, 'sn', 7);
  for (let dx = -14; dx <= 14; dx += 4) g.col(x + dx, cy + strand(dx) - 4, 3, 'w');
};

/** A pond, 76 × 23, y = its near bank; ducks swim on it. In winter they stand on the ice. */
const pond = (/** @type {Pixels} */ g, x, y, /** @type {Animate} */ animate) => {
  const cy = y - 11;
  const { dk } = groundTiles(g);
  g.ellipse(x, cy, 38, 11, dk);
  g.ellipse(x, cy - 1, 37, 10, g.winter ? 'w' : 'n4');
  g.ellipse(x, cy, 36, 9, g.winter ? 'b3' : 'b1');
  g.ellipse(x, cy + 1, 35, 8, g.winter ? 'b4' : 'b2');
  for (let i = 0; i < 16; i++) {
    const dy = Math.round(noise(i, 14) * 13) - 6;
    const half = 32 * Math.sqrt(1 - (dy / 9) ** 2) - 5;
    const dx = Math.round((noise(14, i) * 2 - 1) * half);
    g.row(x + dx - 2, cy + 1 + dy, 3 + (i & 3), i % 3 ? (g.winter ? 'w' : 'b3') : 'w');
  }
  if (g.winter)
    g.line(x - 18, cy + 3, x - 8, cy - 2, 'b3')
      .line(x - 8, cy - 2, x - 3, cy + 1, 'b3')
      .line(x + 12, cy + 5, x + 22, cy + 2, 'b3');
  else
    for (const [dx, dy] of [
      [-24, 3],
      [-18, 5],
      [20, 5],
    ]) {
      g.ellipse(x + dx, cy + dy, 3, 1, 'g3').dot(x + dx + 1, cy + dy, 'b2');
      if (dx !== -18) g.rect(x + dx - 1, cy + dy - 2, 2, 2, 'q2').dot(x + dx, cy + dy - 1, 'y1');
    }
  for (const [dx, dy, w] of [
    [-33, 6, 5],
    [-27, 9, 6],
    [28, 8, 6],
    [34, 4, 4],
  ])
    g.box(x + dx - 2, cy + dy - 1, w, 4, 's2', 'k0', true).row(x + dx - 1, cy + dy, w - 3, g.winter ? 'w' : 's3');
  const colors = { K: 'k0', G: 'g1', W: 'w', O: 'o1', N: 'n2', S: 's2', Y: 'y1' };
  animate({ x: x - 9, y: cy - 8, w: 31, h: 14, count: 4, every: 5 }, (at, k) => {
    const go = [0, 1, 2, 1][k];
    const line = cy + 2;
    at.sprite(DUCK, x + 7 + go, line - 7, colors).sprite(DUCKLING, x - 1 + go, line - 3 + (k & 1), colors);
    at.sprite(DUCKLING, x - 8 + go, line - 3 + ((k + 1) & 1), colors);
    if (at.winter) return;
    at.row(x + 8 + go, line + 1, 8, 'b4')
      .row(x - 1 + go, line + 3, 5, 'b3')
      .row(x - 8 + go, line + 3, 5, 'b3');
  });
};

// ---- The two meadows ----

/** An apple tree, 45 high; the apples hang in summer only. */
const appleTree = (/** @type {Pixels} */ g, x, y) => {
  tree(g, x, y, 1.7);
  if (g.winter) return;
  for (const [dx, up] of [
    [-9, 21],
    [-3, 29],
    [4, 18],
    [6, 32],
    [11, 24],
    [-5, 16],
  ])
    g.rect(x + dx, y - up, 2, 2, 'r2').dot(x + dx, y - up + 1, 'r1');
};

/** The first free stretch of the yard: a playground. */
export const playground = (/** @type {Pixels} */ g, { x0, y }, /** @type {Animate} */ animate) => {
  lamp(g, x0 + 4, y - 9);
  swings(g, x0 + 30, y - 6, animate);
  slide(g, x0 + 79, y - 11);
  sandpit(g, x0 + 85, y);
  if (g.winter) snowman(g, x0 + 60, y - 2);
  else ball(g, x0 + 60, y - 3);
};

/** The second one: a pond under a willow. */
export const pondside = (/** @type {Pixels} */ g, { x0, y }, /** @type {Animate} */ animate) => {
  appleTree(g, x0 + 3, y - 12);
  bench(g, x0 + 47, y - 31);
  willow(g, x0 + 85, y - 18);
  pond(g, x0 + 60, y - 4, animate);
  lamp(g, x0 + 21, y - 8);
  reeds(g, x0 + 27, y - 4, 3);
  reeds(g, x0 + 93, y - 5, 3);
  flowers(g, x0 - 4, y - 3, 14);
};

/** The end of the yard behind the last path: a tree, a lamp and a fence, x = the edge of the world. */
export const yardEnd = (/** @type {Pixels} */ g, x, y) => {
  tree(g, x - 18, y - 13, 1.35);
  lamp(g, x - 42, y - 11);
  fence(g, x - 50, y - 4, 52);
  flowers(g, x - 44, y - 1, 10);
};

/** The meadow left of a school that makes room for the walking buttons (lying phones), `w` wide. */
export const besideSchool = (/** @type {Pixels} */ g, w, y) => {
  appleTree(g, w - 22, y - 21);
  bush(g, w - 50, y - 38, 13);
  bush(g, w - 60, y - 33, 10);
};

// ---- The quay ----

const GULL = ['..KKK....', '.KWWWK...', 'OOWKWKKK.', '.KWWWSSSK', '.KWWWWSSK', '..KWWWKK.', '...KKK...', '...O.O...'];

/** A lifebuoy on a post, 13 × 18. */
const lifebuoy = (/** @type {Pixels} */ g, x, y) => {
  g.rect(x - 1, y - 18, 3, 18, 'k0').col(x, y - 17, 17, 'n3');
  g.ellipse(x, y - 11, 6, 6, 'k0').ellipse(x, y - 11, 5, 5, 'r2');
  g.rect(x - 1, y - 16, 3, 11, 'w').rect(x - 5, y - 12, 11, 3, 'w');
  g.ellipse(x, y - 11, 2, 2, 'k0').ellipse(x, y - 11, 1, 1, 'n3');
  snowcap(g, x - 2, y - 17, 5);
};

/** A fishing rod in its stand, a bucket and a small fish in it. */
const fishing = (/** @type {Pixels} */ g, x, y) => {
  g.line(x, y - 1, x + 14, y - 19, 'n1', 2).line(x + 14, y - 19, x + 18, y - 21, 'n1');
  g.col(x + 18, y - 20, 17, 's3').rect(x + 17, y - 4, 3, 3, 'r2');
  g.rect(x + 1, y - 5, 3, 5, 'k0').rect(x + 3, y - 6, 3, 3, 's1');
  g.row(x - 9, y - 9, 3, 'b3')
    .dot(x - 7, y - 8, 'b3')
    .dot(x - 10, y - 10, 'b3');
  bucket(g, x - 8, y - 1, 'b2');
};

/** Three crates with a lantern on top and a gull beside them. */
const crates = (/** @type {Pixels} */ g, x, y) => {
  for (const [dx, up] of [
    [-11, 0],
    [0, 0],
    [-6, 9],
  ]) {
    g.box(x + dx, y - up - 10, 11, 10, 'n3').row(x + dx + 1, y - up - 9, 9, 'n5');
    g.row(x + dx + 1, y - up - 6, 9, 'n1').row(x + dx + 1, y - up - 3, 9, 'n1');
    snowcap(g, x + dx + 1, y - up - 10, 9);
  }
  // a lantern for the evening
  g.rect(x - 2, y - 27, 3, 1, 'k0')
    .box(x - 3, y - 26, 5, 7, 'gl')
    .row(x - 3, y - 25, 5, 'k0');
  snowcap(g, x - 2, y - 26, 3);
  g.glow(x - 1, y - 22, 13);
  for (let j = 0; j < 9; j += 2) g.light(x - 20 + (j & 2), y - 9 + j, 7, 1).light(x + 13 + (j & 2), y - 9 + j, 6, 1);
  g.sprite(GULL, x + 12, y - 8, { K: 'k0', W: 'w', S: 's2', O: 'o1' });
};

/** Things on the boards between the ark and the pier; `at` = where each stands. */
export const quayside = (/** @type {Pixels} */ g, y, /** @type {{ buoy: number, rod: number, crates: number }} */ at) => {
  lifebuoy(g, at.buoy, y);
  fishing(g, at.rod, y);
  crates(g, at.crates, y);
};

/** A kite on a long string; (x, y) = its middle, `to` = where it is tied. */
export const kite = (/** @type {Pixels} */ g, x, y, /** @type {[number, number]} */ to, /** @type {Animate} */ animate) => {
  const steps = Math.max(Math.abs(to[0] - x), to[1] - y);
  for (let i = 5; i < steps; i++) {
    const t = i / steps;
    if (i & 1) g.dot(x + (to[0] - x) * t ** 1.7, y + (to[1] - y) * t, 'w');
  }
  animate({ x: x - 7, y: y - 9, w: 30, h: 22, count: 2, every: 5 }, (on, k) => {
    // the tail
    for (let i = 0; i < 16; i++) on.dot(x + 4 + i, y + 7 + Math.round(Math.sin(i / 2 + k * 2) * 1.5) + (i >> 2), 'k1');
    for (const i of [5, 10, 15])
      on.rect(x + 3 + i, y + 6 + Math.round(Math.sin(i / 2 + k * 2) * 1.5) + (i >> 2), 3, 3, i === 10 ? 'y1' : 'r2');
    on.poly(
      [
        [x - 5, y - 8],
        [x + 5, y - 4],
        [x + 5, y + 7],
        [x - 6, y + 2],
      ],
      'r2',
      'k0',
    );
    on.poly(
      [
        [x - 4, y - 6],
        [x + 3, y - 3],
        [x, y],
      ],
      'y1',
    ).line(x - 4, y - 7, x + 4, y + 6, 'k0');
  });
};

// ---- The beach (standing screens) ----

/** A sunshade with a towel, 26 × 26. */
const sunshade = (/** @type {Pixels} */ g, x, y) => {
  g.shadow(x + 3, y, 12, 2);
  g.poly(
    [
      [x + 3, y - 4],
      [x + 17, y - 4],
      [x + 20, y],
      [x + 5, y],
    ],
    'b3',
    'k0',
  );
  g.line(x + 8, y - 3, x + 10, y - 1, 'w', 2).line(x + 13, y - 3, x + 15, y - 1, 'w', 2);
  g.rect(x, y - 22, 2, 22, 'k0').col(x, y - 20, 19, 'n4');
  for (let j = 0; j < 9; j++) {
    const half = Math.round(13 * Math.sqrt(1 - ((8 - j) / 9) ** 2));
    for (let i = -half; i <= half; i++) {
      const part = Math.floor(((i / (half + 1)) * 2.5 + 2.5) % 5);
      g.dot(x + i, y - 26 + j, i === -half || i === half || j === 0 ? 'k0' : part & 1 ? 'w' : 'r2');
    }
  }
  g.row(x - 13, y - 17, 27, 'k0').rect(x, y - 28, 2, 2, 'k0');
};

/** A rowing boat pulled up on the sand, bottom up, 32 × 11. */
const oldBoat = (/** @type {Pixels} */ g, x, y) => {
  g.shadow(x + 1, y, 17, 1);
  g.poly(
    [
      [x - 16, y],
      [x - 11, y - 8],
      [x - 4, y - 11],
      [x + 5, y - 11],
      [x + 12, y - 8],
      [x + 16, y],
    ],
    'b2',
    'k0',
  );
  g.row(x - 14, y - 2, 28, 'w')
    .row(x - 12, y - 6, 24, 'b1')
    .row(x - 5, y - 10, 10, 'b3');
  snowcap(g, x - 9, y - 9, 18);
};

/** How far the beach reaches into the sea at x: a cove between `from` and `to`. */
export const beachDepth = (/** @type {number} */ from, /** @type {number} */ to) => (/** @type {number} */ x) =>
  x <= from || x >= to ? 0 : Math.round(11 * Math.sin((Math.PI * (x - from)) / (to - from)) ** 0.6);

/** Things on the sand from `x`; y = the edge of the water without the cove. */
export const beach = (/** @type {Pixels} */ g, x, y) => {
  oldBoat(g, x + 132, y + 1);
  if (g.winter) return snowman(g, x + 88, y + 6);
  sunshade(g, x + 34, y + 7);
  sandcastle(g, x + 82, y + 6, true);
  bucket(g, x + 98, y + 5, 'y1');
  // a starfish
  g.sprite(['..O..', 'OOYOO', '.OOO.', '.O.O.'], x + 66, y + 4, { O: 'o1', Y: 'y1' });
};
