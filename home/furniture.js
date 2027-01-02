// Furniture of the rooms. One prop = [width, height, draw(g, x, y)]: things on the wall hang from y, things on the floor stand on y.
import { noise } from './pixel.js';
import { ball, clock } from './yard.js';

/** A row of book spines; the seed decides which ones. */
const books = (g, x, y, w, h, seed = 1) => {
  const C = ['r2', 'b2', 'y1', 'g2', 'p1', 't2', 'o1', 'w', 'q1'];
  for (let i = 0; i < w; ) {
    const bw = noise(i, seed) > 0.6 ? 3 : 2,
      bh = h - Math.floor(noise(i + 9, seed) * 3);
    if (noise(seed, i) > 0.08 && i + bw <= w) {
      const c = C[Math.floor(noise(i + 4, seed) * C.length)];
      g.rect(x + i, y + h - bh, bw, bh, c);
      g.darken(x + i + bw - 1, y + h - bh, 1, bh);
      if (bh > 5) g.dot(x + i, y + h - bh + 2, 'y2');
    }
    i += bw;
  }
};

/** A bookcase with n shelves. */
const shelf = (g, x, y, w, h, n, seed = 1) => {
  g.box(x, y, w, h, 'n1');
  const s = Math.floor((h - 1) / n);
  for (let j = 0; j < n; j++) {
    books(g, x + 2, y + 2 + j * s, w - 4, s - 3, seed + j);
    g.rect(x + 1, y + (j + 1) * s - 1, w - 2, 2, 'n3');
    g.row(x + 1, y + (j + 1) * s + 1, w - 2, 'n0');
  }
};

const desk = (g, x, y, w, c = 'n3') => {
  g.rect(x + 2, y + 3, 3, 9, 'n1');
  g.rect(x + w - 5, y + 3, 3, 9, 'n1');
  g.box(x, y, w, 4, c);
  g.row(x + 1, y + 1, w - 2, 'n4');
  g.darken(x + 1, y + 12, w, 1);
};

const flask = (g, x, y, c, k = 'round') => {
  if (k === 'round') g.sprite(['..KK..', '..WK..', '..WK..', '.KWWK.', 'KWCCCK', 'KCCCCK', '.KKKK.'], x, y - 7, { K: 'k0', W: 'b4', C: c });
  else g.sprite(['KKKK', 'KWWK', 'KWWK', 'KCCK', 'KCCK', 'KCCK', '.KK.'], x, y - 7, { K: 'k0', W: 'b4', C: c });
};

const microscope = (g, x, y) =>
  g.sprite(
    ['...KKK...', '..KSSK...', '.KSSK....', 'KSSKKK...', '.KK..KK..', '......KK.', '..KKK.KK.', '.....KK..', '.KKKKKKK.', 'KSSSSSSSK'],
    x,
    y,
    { K: 'k0', S: 's2' },
  );

/** A lamp on a post, `h` high. */
const lantern = (g, x, y, h) => {
  const top = y - h;
  g.rect(x + 4, top + 10, 3, h - 10, 'k1').col(x + 5, top + 10, h - 11, 'k2');
  g.box(x + 2, y - 3, 7, 3, 'k1');
  g.box(x + 1, top + 2, 9, 10, 'l2', 'k0')
    .rect(x + 4, top + 4, 3, 6, 'l3')
    .light(x + 1, top + 2, 9, 10);
  g.box(x, top, 11, 3, 'k1')
    .glow(x + 5, top + 8, 24, 22)
    .glow(x + 5, y + 2, 78, 13);
  if (g.winter) g.row(x, top - 1, 11, 'w').row(x + 1, top, 9, 'sn');
};

/** @type {Record<string, [number, number, (g: any, x: number, y: number) => void]>} */
export const FURNITURE = {
  flower: [
    15,
    19,
    (g, x, y) => {
      g.box(x, y, 15, 19, 'w');
      g.col(x + 7, y + 6, 9, 'g1');
      g.ellipse(x + 4, y + 9, 2, 1, 'g2');
      g.ellipse(x + 10, y + 11, 2, 1, 'g2');
      g.ellipse(x + 7, y + 5, 2, 2, 'q1');
      g.dot(x + 7, y + 5, 'y1');
    },
  ],
  flasks: [
    32,
    11,
    (g, x, y) => {
      g.box(x, y + 8, 32, 3, 'n3');
      flask(g, x + 1, y + 8, 'r2');
      flask(g, x + 9, y + 8, 'y1', 't');
      flask(g, x + 15, y + 8, 'g3');
      flask(g, x + 24, y + 8, 'p2', 't');
    },
  ],
  /** The microscope and the flasks on one shelf: the floor of the lab is for the terrarium and the lion. */
  labshelf: [
    32,
    13,
    (g, x, y) => {
      g.box(x, y + 10, 32, 3, 'n3');
      microscope(g, x + 1, y);
      flask(g, x + 12, y + 10, 'r2');
      flask(g, x + 20, y + 10, 'y1', 't');
      flask(g, x + 25, y + 10, 'g3');
    },
  ],
  window: [
    18,
    18,
    (g, x, y) => {
      g.box(x, y, 18, 18, 'sk1', 'n1');
      g.rect(x + 1, y + 9, 16, 5, 'sk3');
      g.ellipse(x + 6, y + 6, 3, 2, 'cl');
      g.dot(x + 12, y + 4, 'st');
      g.dot(x + 4, y + 10, 'st');
      g.rect(x + 1, y + 13, 16, 4, g.winter ? 'sn' : 'g3');
      g.col(x + 8, y + 1, 16, 'n2');
      g.col(x + 9, y + 1, 16, 'n2');
      g.row(x + 1, y + 8, 16, 'n2');
      g.row(x - 1, y + 18, 20, 'n4');
      if (g.winter) g.row(x + 1, y + 16, 16, 'w');
    },
  ],
  micro: [
    24,
    22,
    (g, x, y) => {
      desk(g, x, y - 12, 24, 's3');
      microscope(g, x + 7, y - 22);
    },
  ],
  terrarium: [
    34,
    27,
    (g, x, y) => {
      desk(g, x, y - 12, 34, 's3');
      g.box(x + 2, y - 26, 30, 14, 'b4');
      g.rect(x + 3, y - 16, 28, 3, 'n2');
      g.ellipse(x + 8, y - 18, 3, 3, 'g2');
      g.ellipse(x + 26, y - 19, 3, 4, 'g1');
      g.sprite(['.....GG', 'G.GGGGK', '.GG.G.G'], x + 12, y - 19, { G: 'g3', K: 'k0' });
      g.row(x + 3, y - 25, 28, 'w');
      g.row(x + 1, y - 27, 32, 'k0');
    },
  ],
  skeleton: [
    16,
    40,
    (g, x, y) => {
      g.col(x + 13, y - 40, 39, 'k1');
      g.row(x + 7, y - 40, 7, 'k1');
      g.row(x + 9, y - 1, 7, 'k1');
      g.sprite(
        [
          '..KKKKK..',
          '.KWWWWWK.',
          'KWWWWWWWK',
          'KWKKWKKWK',
          'KWKKWKKWK',
          '.KWWKWWK.',
          '..KWWWK..',
          '..KKWKK..',
          '.KWWWWWK.',
          'KWKWWWKWK',
          'KWKKWKKWK',
          'KWKWWWKWK',
          'KWKKWKKWK',
          '.K.KWK.K.',
          '..KWWWK..',
          '..KWKWK..',
          '..KWKWK..',
          '..KWKWK..',
          '..KWKWK..',
          '..KWKWK..',
          '.KWWKWWK.',
        ],
        x + 1,
        y - 37,
        { K: 'k0', W: 'w' },
      );
    },
  ],
  shelfA: [35, 46, (g, x, y) => shelf(g, x, y - 46, 35, 46, 4, 3)],
  shelfB: [26, 46, (g, x, y) => shelf(g, x, y - 46, 26, 46, 4, 9)],
  lowshelf: [
    30,
    24,
    (g, x, y) => {
      shelf(g, x, y - 24, 30, 24, 2, 5);
    },
  ],
  armchair: [
    32,
    30,
    (g, x, y) => {
      g.col(x + 27, y - 24, 23, 'k1');
      g.row(x + 24, y - 1, 7, 'k1');
      g.poly(
        [
          [x + 22, y - 22],
          [x + 25, y - 29],
          [x + 29, y - 29],
          [x + 32, y - 22],
        ],
        'l2',
        'k0',
      );
      g.lighten(x + 16, y - 21, 16, 14, 4);
      g.box(x + 1, y - 17, 20, 11, 'g3', 'k0', true);
      g.box(x + 2, y - 9, 18, 9, 'g2');
      g.box(x, y - 14, 5, 14, 'g2', 'k0', true);
      g.box(x + 17, y - 14, 5, 14, 'g1', 'k0', true);
      g.sprite(['WWW.WWW', 'WSWKWSW', 'WWWKWWW'], x + 7, y - 12, { W: 'w', S: 's2', K: 'k0' });
    },
  ],
  abc: [
    16,
    17,
    (g, x, y) => {
      g.box(x, y, 16, 17, 'w');
      g.text('A', x + 2, y + 3, 'r1');
      g.text('B', x + 9, y + 3, 'b1');
      g.row(x + 3, y + 12, 10, 's2');
    },
  ],
  map: [
    42,
    24,
    (g, x, y) => {
      g.box(x, y, 42, 24, 'b4', 'n1');
      g.sprite(
        [
          '.GGGg.........gGGGGGG.',
          'GGGGg...gg..GGGGGGGGGG',
          '.GGg....gGG.GGGGGGGGG.',
          '..G.....GGGG.GGGGGG...',
          '...G....GGGGg..GG.G...',
          '...GGg...GGg....g..g..',
          '...GGG...GG.......gg..',
          '...GG....Gg......GGGg.',
          '...G..............gG..',
        ],
        x + 5,
        y + 5,
        { G: 'g2', g: 'g3' },
      );
      g.sprite(['.GGg', 'GGG.', 'GG..'], x + 31, y + 6, { G: 'g2', g: 'g3' });
      g.row(x + 1, y + 16, 40, 'b3');
    },
  ],
  balloon: [
    18,
    25,
    (g, x, y) => {
      g.ellipse(x + 9, y + 8, 8, 8, 'r2', 'k0');
      g.col(x + 9, y + 1, 15, 'y1');
      g.col(x + 5, y + 2, 13, 'y1');
      g.col(x + 13, y + 2, 13, 'y1');
      g.line(x + 4, y + 15, x + 7, y + 20, 'k0');
      g.line(x + 14, y + 15, x + 11, y + 20, 'k0');
      g.box(x + 6, y + 20, 7, 5, 'n3');
    },
  ],
  bigglobe: [
    26,
    31,
    (g, x, y) => {
      g.ellipse(x + 13, y - 17, 12, 12, null, 'y1');
      g.ellipse(x + 13, y - 17, 10, 10, 'b2', 'k0');
      g.sprite(['..GGg....', '.GGGGg...', '.GGGG..g.', '..GG..GGg', '...g.GGGG', '..GG.GGg.', '..GGg.G..', '...G.....'], x + 8, y - 23, {
        G: 'g2',
        g: 'g3',
      });
      g.dither(x + 16, y - 20, 7, 11, 'b1', 7);
      g.dot(x + 9, y - 24, 'w');
      g.rect(x + 12, y - 5, 3, 3, 'n1');
      g.box(x + 6, y - 3, 15, 3, 'n2');
    },
  ],
  compass: [
    32,
    19,
    (g, x, y) => {
      desk(g, x, y - 12, 32);
      g.sprite(['...KKK...', '.KKWRWKK.', 'KWWWRWWWK', 'KWWWKWWWK', 'KWWWBWWWK', '.KKWBWKK.', '...KKK...'], x + 4, y - 19, {
        K: 'k0',
        W: 'w',
        R: 'r2',
        B: 'b1',
      });
      g.box(x + 17, y - 16, 12, 4, 'n5');
      g.row(x + 19, y - 14, 7, 'r2');
    },
  ],
  hi: [
    24,
    16,
    (g, x, y) => {
      g.box(x, y, 24, 13, 'w', 'k0', true);
      g.textCenter('HI!', x + 12, y + 3, 'b1');
      g.rect(x + 5, y + 12, 4, 1, 'w');
      g.dot(x + 5, y + 13, 'k0');
      g.dot(x + 6, y + 14, 'k0');
      g.dot(x + 7, y + 13, 'k0');
    },
  ],
  /** «HI!» on a poster: on the map a bubble would look like the frog's words. */
  greeting: [
    24,
    15,
    (g, x, y) =>
      g
        .box(x, y, 24, 15, 'w', 'b0')
        .box(x + 1, y + 1, 22, 13, null, 'b3')
        .textCenter('HI!', x + 12, y + 4, 'b1'),
  ],
  phonebox: [
    23,
    41,
    (g, x, y) => {
      g.box(x + 1, y - 38, 21, 38, 'r2');
      g.box(x + 3, y - 41, 17, 4, 'r1');
      g.box(x + 4, y - 35, 15, 5, 'w');
      g.row(x + 6, y - 33, 11, 'k1');
      for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) g.rect(x + 4 + i * 5, y - 28 + j * 6, 4, 5, 'b4');
      g.col(x + 20, y - 36, 35, 'r1');
    },
  ],
  bus: [
    32,
    26,
    (g, x, y) => {
      desk(g, x, y - 12, 32);
      g.box(x + 9, y - 25, 21, 13, 'r2', 'k0', true);
      g.rect(x + 11, y - 23, 17, 3, 'b4');
      g.rect(x + 11, y - 18, 17, 3, 'b4');
      g.col(x + 16, y - 23, 8, 'r2');
      g.col(x + 22, y - 23, 8, 'r2');
      g.ellipse(x + 14, y - 12, 1, 1, 'k0');
      g.ellipse(x + 25, y - 12, 1, 1, 'k0');
      g.sprite(['K.K.', 'GGG.', 'GGGG'], x + 3, y - 15, { K: 'w', G: 'g2' });
    },
  ],
  board: [
    46,
    27,
    (g, x, y) => {
      g.box(x, y, 46, 25, 'g1', 'n1');
      g.row(x, y + 25, 46, 'n3');
      g.text('3×4=12', x + 6, y + 4, 'w');
      g.text('7+8=?', x + 6, y + 14, 'y2');
      g.rect(x + 37, y + 23, 5, 1, 'w');
    },
  ],
  /** For low rooms: it hangs between the resident and the red tag. */
  smallboard: [
    27,
    26,
    (g, x, y) => {
      g.box(x, y, 27, 25, 'g1', 'n1');
      g.row(x, y + 25, 27, 'n3');
      g.text('3×4', x + 5, y + 4, 'w');
      g.text('7+8', x + 5, y + 14, 'y2');
    },
  ],
  tinyboard: [
    27,
    15,
    (g, x, y) => {
      g.box(x, y, 27, 14, 'g1', 'n1').row(x, y + 14, 27, 'n3');
      g.text('3×4', x + 5, y + 4, 'w');
    },
  ],
  abacus: [
    21,
    23,
    (g, x, y) => {
      g.rect(x, y, 21, 23, 'n1');
      g.rect(x + 1, y + 1, 19, 21, 'n5');
      for (let j = 0; j < 4; j++) {
        g.row(x + 1, y + 4 + j * 5, 19, 'k1');
        const c = ['r2', 'b2', 'g2', 'p1'][j],
          n = [5, 3, 4, 2][j];
        for (let i = 0; i < 5; i++) g.rect(x + 1 + (i < n ? i * 3 : i * 3 + 4), y + 3 + j * 5, 2, 3, c);
      }
    },
  ],
  blocks: [
    33,
    22,
    (g, x, y) => {
      const B = (a, b, t, c) => {
        g.box(x + a, y - b, 11, 11, c);
        g.row(x + a + 1, y - b + 1, 9, 'w');
        g.text(t, x + a + 3, y - b + 2, 'k0');
      };
      B(0, 11, '1', 'r2');
      B(11, 11, '2', 'b3');
      B(22, 11, '3', 'g3');
      B(16, 22, '+', 'y1');
    },
  ],
  pencils: [
    26,
    24,
    (g, x, y) => {
      desk(g, x, y - 12, 26);
      g.box(x + 3, y - 20, 9, 8, 'b2');
      for (const [a, c] of /** @type {any[][]} */ ([
        [4, 'y1'],
        [7, 'r2'],
        [9, 'g3'],
      ])) {
        g.col(x + a, y - 25, 5, c);
        g.col(x + a + 1, y - 24, 4, c);
      }
      g.box(x + 14, y - 15, 10, 3, 'w');
      g.row(x + 15, y - 14, 7, 's2');
    },
  ],
  painting: [
    24,
    19,
    (g, x, y) => {
      g.box(x, y, 24, 19, 'y1', 'n1');
      g.rect(x + 2, y + 2, 20, 9, 'b3');
      g.ellipse(x + 17, y + 5, 2, 2, 'y2');
      g.rect(x + 2, y + 11, 20, 6, 'g3');
      g.poly(
        [
          [x + 4, y + 13],
          [x + 9, y + 6],
          [x + 14, y + 13],
        ],
        'p1',
      );
    },
  ],
  hands: [
    18,
    16,
    (g, x, y) => {
      g.box(x, y, 18, 16, 'w');
      for (const [a, c] of /** @type {any[][]} */ ([
        [3, 'r2'],
        [10, 'b2'],
      ])) {
        g.rect(x + a, y + 7, 5, 5, c);
        for (let i = 0; i < 5; i += 2) g.col(x + a + i, y + 3, 4, c);
      }
    },
  ],
  easel: [
    24,
    40,
    (g, x, y) => {
      g.line(x + 11, y - 40, x + 2, y - 1, 'n1', 2);
      g.line(x + 12, y - 40, x + 21, y - 1, 'n1', 2);
      g.col(x + 12, y - 30, 29, 'n1');
      g.box(x + 1, y - 35, 22, 19, 'w');
      g.ellipse(x + 9, y - 27, 4, 4, 'r2');
      g.ellipse(x + 15, y - 24, 4, 4, 'y1');
      g.line(x + 5, y - 20, x + 18, y - 20, 'b2', 2);
      g.box(x, y - 16, 24, 3, 'n3');
    },
  ],
  paints: [
    30,
    21,
    (g, x, y) => {
      desk(g, x, y - 12, 30, 'n4');
      ['r2', 'y1', 'b2', 'g3'].forEach((c, i) => {
        g.box(x + 3 + i * 6, y - 18, 6, 6, 'w');
        g.rect(x + 4 + i * 6, y - 18, 4, 2, c);
      });
      g.line(x + 25, y - 21, x + 27, y - 13, 'n2');
    },
  ],
  notes: [
    38,
    18,
    (g, x, y) => {
      g.box(x, y, 38, 18, 'w');
      for (let j = 0; j < 5; j++) g.row(x + 2, y + 4 + j * 2, 34, 's2');
      for (const [a, b] of [
        [8, 10],
        [15, 8],
        [22, 11],
        [29, 6],
      ]) {
        g.rect(x + a, y + b, 3, 2, 'k0');
        g.col(x + a + 2, y + b - 6, 7, 'k0');
      }
      g.col(x + 4, y + 3, 11, 'p1');
    },
  ],
  guitar: [
    15,
    34,
    (g, x, y) => {
      g.rect(x + 6, y - 34, 3, 18, 'n1');
      g.box(x + 5, y - 35, 5, 5, 'n0');
      g.ellipse(x + 7, y - 14, 5, 4, 'o1', 'k0');
      g.ellipse(x + 7, y - 6, 7, 6, 'o1', 'k0');
      g.rect(x + 3, y - 12, 9, 6, 'o1');
      g.ellipse(x + 7, y - 10, 2, 2, 'n0');
      g.row(x + 4, y - 4, 7, 'n1');
    },
  ],
  piano: [
    40,
    30,
    (g, x, y) => {
      g.box(x, y - 30, 40, 30, 'n1');
      g.rect(x + 1, y - 29, 38, 2, 'n2');
      g.box(x + 1, y - 17, 38, 6, 'w');
      for (let i = 4; i < 37; i += 4) g.col(x + i, y - 16, 4, 's2');
      for (let i = 3; i < 36; i += 4) if (i % 12 !== 3) g.rect(x + i, y - 16, 2, 2, 'k0');
      g.box(x + 12, y - 27, 16, 9, 'w');
      g.row(x + 14, y - 24, 11, 's1');
      g.row(x + 14, y - 21, 9, 's1');
      g.rect(x + 18, y - 3, 4, 2, 'y1');
    },
  ],
  drum: [
    22,
    17,
    (g, x, y) => {
      g.box(x, y - 13, 22, 13, 'r2', 'k0', true);
      g.ellipse(x + 11, y - 13, 10, 3, 'w', 'k0');
      for (let i = 2; i < 20; i += 5) g.line(x + i, y - 9, x + i + 3, y - 2, 'y1');
    },
  ],
  cups: [
    27,
    44,
    (g, x, y) => {
      const Y = y - 44;
      g.box(x, Y, 27, 44, 'n2');
      g.box(x + 2, Y + 2, 23, 13, 'b4');
      g.box(x + 2, Y + 16, 23, 13, 'b4');
      g.box(x + 2, Y + 30, 23, 12, 'n3');
      g.col(x + 13, Y + 31, 10, 'n1');
      const cup = (a, b) =>
        g.sprite(['Y.YYY.Y', 'YYYWYYY', '.YYYYY.', '..YYY..', '...O...', '..OOO..'], a, b, { Y: 'y1', W: 'w', O: 'o1' });
      cup(x + 5, Y + 8);
      cup(x + 15, Y + 8);
      cup(x + 10, Y + 22);
      g.ellipse(x + 6, Y + 26, 2, 2, 'r2');
      g.ellipse(x + 21, Y + 26, 2, 2, 'b2');
      g.row(x + 3, Y + 3, 21, 'w');
      g.light(x + 2, Y + 2, 23, 27);
    },
  ],
  notice: [
    26,
    18,
    (g, x, y) => {
      g.box(x, y, 26, 18, 'n4', 'n1');
      for (const [a, b, w, h, c] of /** @type {any[][]} */ ([
        [2, 2, 8, 6, 'w'],
        [12, 3, 5, 7, 'y2'],
        [19, 2, 5, 5, 'q2'],
        [4, 10, 7, 5, 'b4'],
        [15, 11, 8, 5, 'w'],
      ])) {
        g.rect(x + a, y + b, w, h, c);
        g.dot(x + a + (w >> 1), y + b, 'r2');
      }
    },
  ],
  clockp: [15, 15, (g, x, y) => clock(g, x + 7, y + 7, 7)],
  shirts: [
    44,
    24,
    (g, x, y) => {
      g.row(x, y + 1, 44, 'n1');
      [
        ['r2', '1'],
        ['b2', '7'],
        ['y1', '9'],
      ].forEach(([c, t], i) => {
        const X = x + 2 + i * 14;
        g.col(X + 6, y + 1, 3, 'k1');
        g.sprite(
          [
            '..KKK.KKK..',
            '.KCCCKCCCK.',
            'KCCCCCCCCCK',
            'KCKCCCCCKCK',
            '.KKCCCCCKK.',
            '..KCCCCCK..',
            '..KCCCCCK..',
            '..KCCCCCK..',
            '..KCCCCCK..',
            '..KCCCCCK..',
            '..KCCCCCK..',
            '..KCCCCCK..',
            '..KKKKKKK..',
          ],
          X + 1,
          y + 4,
          { K: 'k0', C: c },
        );
        g.text(t, X + 4, y + 8, c === 'y1' ? 'k0' : 'w');
      });
    },
  ],
  tactics: [
    36,
    24,
    (g, x, y) => {
      g.box(x, y, 36, 24, 'g2', 'w');
      g.col(x + 18, y + 1, 22, 'g4');
      g.ellipse(x + 18, y + 12, 4, 4, null, 'g4');
      for (const [a, b] of [
        [7, 6],
        [7, 17],
        [13, 11],
      ])
        g.rect(x + a, y + b, 3, 3, 'r2');
      for (const [a, b] of [
        [26, 6],
        [26, 16],
      ])
        g.rect(x + a, y + b, 3, 3, 'y1');
      g.line(x + 16, y + 11, x + 25, y + 5, 'w');
    },
  ],
  ballbag: [
    28,
    24,
    (g, x, y) => {
      desk(g, x, y - 9, 28, 'n3');
      for (const [a, b] of [
        [5, 9],
        [14, 9],
        [22, 9],
        [10, 15],
        [18, 15],
      ])
        ball(g, x + a, y - b + 0);
    },
  ],
  goalp: [
    44,
    28,
    (g, x, y) => {
      g.clip(x, y - 27, 44, 27, () => {
        for (let i = -30; i < 72; i += 4) {
          g.line(x + i, y - 27, x + i + 27, y, 's3');
          g.line(x + i + 27, y - 27, x + i, y, 's3');
        }
      });
      g.rect(x, y - 28, 44, 3, 'k0');
      g.rect(x, y - 28, 44, 2, 'w');
      g.rect(x, y - 28, 2, 28, 'w');
      g.rect(x + 42, y - 28, 2, 28, 'w');
      for (let i = 3; i < 42; i += 8) g.rect(x + i, y - 28, 4, 2, 'r2');
    },
  ],
  corn: [
    40,
    14,
    (g, x, y) => {
      g.row(x, y, 40, 'n1');
      for (let i = 1; i < 40; i += 5) {
        g.rect(x + i, y + 1, 3, 9, 'y1');
        g.col(x + i + 2, y + 2, 7, 'o1');
        g.dot(x + i, y + 2, 'y2');
        g.dot(x + i + 1, y + 10, 'g2');
      }
    },
  ],
  gaita: [
    26,
    34,
    (g, x, y) => {
      g.ellipse(x + 12, y - 9, 10, 8, 'r1', 'k0');
      g.dither(x + 5, y - 9, 14, 8, 'r0', 6);
      g.line(x + 16, y - 15, x + 23, y - 34, 'n1', 3);
      g.row(x + 21, y - 30, 4, 'y1');
      g.line(x + 7, y - 15, x + 3, y - 24, 'n1', 2);
      g.line(x + 4, y - 6, x, y - 1, 'n1', 2);
      g.row(x + 18, y - 22, 4, 'y1');
    },
  ],
  cheese: [
    28,
    20,
    (g, x, y) => {
      desk(g, x, y - 12, 28);
      g.poly(
        [
          [x + 4, y - 13],
          [x + 4, y - 18],
          [x + 16, y - 20],
          [x + 16, y - 13],
        ],
        'y1',
        'k0',
      );
      g.dot(x + 8, y - 15, 'o1');
      g.dot(x + 12, y - 17, 'o1');
      g.box(x + 18, y - 21, 7, 9, 'w', 'k0', true);
      g.row(x + 19, y - 17, 5, 'b3');
      g.col(x + 25, y - 19, 4, 'k0');
      g.dot(x + 18, y - 22, 'k0');
    },
  ],
  porthole: [
    18,
    18,
    (g, x, y) => {
      g.ellipse(x + 9, y + 9, 8, 8, 'b3', 'n1');
      g.ellipse(x + 9, y + 9, 7, 7, 'b3', 'n3');
      g.rect(x + 4, y + 10, 11, 4, 'b2');
      g.row(x + 5, y + 11, 4, 'w');
    },
  ],
  hay: [
    34,
    18,
    (g, x, y) => {
      g.box(x, y - 14, 34, 14, 'y1');
      g.dither(x + 1, y - 13, 32, 12, 'o1', 5);
      g.col(x + 10, y - 14, 14, 'n2');
      g.col(x + 23, y - 14, 14, 'n2');
      g.sprite(['.KKKKK..', 'KWWWWWK.', 'KWWWWWWK', 'KWWWWKFK', '.KWWWWKK', '.K.K.K..'], x + 12, y - 20, { K: 'k0', W: 'w', F: 'n4' });
    },
  ],
  elephant: [
    30,
    26,
    (g, x, y) => {
      g.box(x, y - 20, 22, 16, 's2', 'k0', true);
      for (const a of [2, 8, 14]) g.box(x + a, y - 6, 6, 6, 's2');
      g.sprite(
        [
          '...KKKKKKK....',
          '.KKSSSSSSSKK..',
          'KDDSKSSSSSSSK.',
          'KDDDKSSSKSSSK.',
          'KDDDKSSSSSSSKK',
          'KDDDKSSSSSqSSK',
          '.KDDKSSSSSSSSK',
          '..KKSSSSSWKSSK',
          '..KSSSSSSWKSSK',
          '..KSSSSSSSKSK.',
          '..KSSSSSSSKK..',
          '..KKKKKKKK....',
        ],
        x + 14,
        y - 26,
        { K: 'k0', S: 's2', D: 's1', W: 'w', q: 'q2' },
      );
    },
  ],
  screens: [
    34,
    27,
    (g, x, y) => {
      desk(g, x, y - 12, 34, 's3');
      const screen = (left, color) => {
        g.box(x + left, y - 27, 14, 11, 'k1', 'k0', true).rect(x + left + 2, y - 25, 10, 7, color);
        g.row(x + left + 3, y - 23, 5, 'w')
          .row(x + left + 3, y - 21, 7, 'w')
          .rect(x + left + 5, y - 16, 4, 4, 'k0');
      };
      screen(2, 'b2');
      screen(18, 'g3');
    },
  ],
  robot: [
    20,
    30,
    (g, x, y) => {
      g.col(x + 10, y - 30, 4, 'k0').rect(x + 9, y - 30, 3, 2, 'r2');
      g.box(x + 3, y - 27, 14, 10, 's3', 'k0', true)
        .rect(x + 6, y - 24, 3, 3, 'b2')
        .rect(x + 12, y - 24, 3, 3, 'b2')
        .row(x + 7, y - 19, 7, 'k1');
      g.box(x + 1, y - 17, 18, 12, 's2', 'k0', true)
        .rect(x + 6, y - 14, 3, 3, 'y1')
        .rect(x + 11, y - 14, 3, 3, 'r2');
      g.box(x + 3, y - 5, 5, 5, 'k2').box(x + 12, y - 5, 5, 5, 'k2');
    },
  ],
  code: [
    28,
    19,
    (g, x, y) => {
      g.box(x, y, 28, 19, 'k1', 'n1');
      g.row(x + 3, y + 4, 9, 'g4')
        .row(x + 6, y + 7, 13, 'b3')
        .row(x + 6, y + 10, 9, 'y1')
        .row(x + 3, y + 13, 6, 'g4');
    },
  ],
  // ---- the jetty of the pier ----
  lantern: [11, 40, (g, x, y) => lantern(g, x, y, 40)],
  /** It fits under the cards. */
  lowLantern: [11, 31, (g, x, y) => lantern(g, x, y, 31)],
  /** Building bricks for the town on the island. */
  bricks: [
    30,
    20,
    (g, x, y) => {
      g.box(x + 4, y - 20, 9, 9, 'y1').row(x + 5, y - 19, 7, 'y2');
      g.box(x + 13, y - 18, 11, 7, 'b2').row(x + 14, y - 17, 9, 'b3');
      g.poly(
        [
          [x + 13, y - 18],
          [x + 18, y - 24],
          [x + 23, y - 18],
        ],
        'r2',
        'k0',
      );
      g.box(x, y - 12, 30, 12, 'n4');
      g.row(x + 1, y - 11, 28, 'n5')
        .row(x + 1, y - 6, 28, 'n1')
        .rect(x + 4, y - 11, 2, 10, 'n2')
        .rect(x + 24, y - 11, 2, 10, 'n2');
      if (g.winter) g.row(x + 1, y - 12, 28, 'w');
    },
  ],
  /** A bucket and a fishing rod over the water. */
  rod: [
    26,
    30,
    (g, x, y) => {
      g.line(x + 9, y - 1, x + 25, y - 29, 'n1', 2);
      g.col(x + 26, y - 29, 22, 's3').rect(x + 25, y - 8, 3, 2, 'r2');
      g.poly(
        [
          [x, y - 10],
          [x + 12, y - 10],
          [x + 10, y - 1],
          [x + 2, y - 1],
        ],
        'b2',
        'k0',
      );
      g.row(x + 1, y - 9, 11, 'b4').col(x + 3, y - 7, 5, 'b3');
      g.sprite(['.OO.O', 'OKOOO', '.OO.O'], x + 4, y - 13, { O: 'o1', K: 'k0' });
    },
  ],
};

/**
 * Props with equal gaps between them.
 * @param {string[]} names @param {number} from @param {number} to @param {(draw: any, x: number, w: number) => void} put
 */
export const spreadProps = (names, from, to, put) => {
  const total = names.reduce((sum, name) => sum + FURNITURE[name][0], 0);
  const gap = (to - from - total) / Math.max(1, names.length - 1);
  let x = from;
  for (const name of names) {
    const [w, , draw] = FURNITURE[name];
    put(draw, Math.round(x), w);
    x += w + gap;
  }
};

/** The same things again and again along a wall that is wider than a screen, never two equal ones side by side. */
export const repeatProps = (/** @type {string[]} */ names, /** @type {number} */ width) => {
  let row = names;
  for (let i = 1; i < Math.round(width / 460); i++) row = [...row, ...names.slice(row.at(-1) === names[0] ? 1 : 0)];
  return row;
};

/** Half of a ladder, scene px. */
export const LADDER_HALF = 8;
/**
 * A ladder from the ground at y1 through the floor at y0 and a little over it: red rails and steps like the stairs of the school.
 * @param {any} g @param {number} x its middle @param {number} y0 @param {number} y1
 */
export const drawLadder = (g, x, y0, y1) => {
  const top = y0 - 15;
  // the way through the floor
  g.rect(x - LADDER_HALF, y0 - 6, LADDER_HALF * 2 + 1, 14, 'k0');
  g.darken(x - LADDER_HALF + 3, y0 + 8, LADDER_HALF * 2 + 1, y1 - y0 - 10, 7);
  for (let y = y1 - 5; y > y0 - 8; y -= 7) g.box(x - 6, y - 1, 13, 4, 'n3').row(x - 5, y, 11, 'n5');
  for (const side of [x - LADDER_HALF, x + LADDER_HALF - 3])
    g.box(side, top, 4, y1 - top + 1, 'r1').col(side + 1, top + 1, y1 - top - 1, 'r2');
};

/** Where a thing `w` wide may stand near `x`: beside the places where the pupil stops. */
export const clearOf = (/** @type {number[]} */ stops, /** @type {number} */ x, /** @type {number} */ w, /** @type {number} */ width) => {
  const stop = stops.find((at) => x < at + 13 && x + w > at - 13);
  if (stop === undefined) return x;
  const isLeft = x + w / 2 < stop ? stop - 13 - w > 2 : stop + 13 + w > width - 2;
  return isLeft ? stop - 13 - w : stop + 13;
};
