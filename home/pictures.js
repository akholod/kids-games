// The picture of every game, 48 × 36 scene pixels, its middle for small thumbnails, and one short line under its title. A game without a picture gets a plain one.
// (x, y) = the top left corner; the caller clips.
import { noise } from './pixel.js';

/** @type {Record<string, { short: { uk: string, es: string }, middle?: [number, number], draw: (g: any, x: number, y: number) => void }>} */
export const PICTURES = {
  'naturales-animales': {
    short: { uk: 'Naturales · тварини', es: 'Naturales · los animales' },
    middle: [26, 20],
    draw(g, x, y) {
      g.fade(x, y, 48, 22, 'o1', 'y1');
      g.ellipse(x + 35, y + 11, 7, 7, 'y2');
      g.row(x + 2, y + 6, 9, 'y2');
      g.rect(x, y + 22, 48, 14, 'n3');
      g.dither(x, y + 26, 48, 10, 'n2', 5);
      g.row(x, y + 22, 48, 'n5');
      g.rect(x + 40, y + 12, 2, 11, 'n0');
      g.ellipse(x + 41, y + 10, 7, 3, 'g1');
      g.ellipse(x + 39, y + 9, 4, 1, 'g2');
      // lion
      g.sprite(
        [
          '..KKKKKKK..',
          '.KBBBBBBBK.',
          'KBBYYYYYBBK',
          'KBYYYYYYYBK',
          'KBYKYYYKYBK',
          'KBYYYYYYYBK',
          'KBYYYKYYYBK',
          'KBBYKKKYBBK',
          '.KBBYYYBBK.',
          '..KKKKKKK..',
        ],
        x + 1,
        y + 13,
        { K: 'k0', B: 'n1', Y: 'y1' },
      );
      // jeep
      g.box(x + 16, y + 19, 22, 9, 'g2', 'k0');
      g.box(x + 20, y + 11, 13, 9, 'b4', 'k0');
      g.col(x + 27, y + 12, 7, 'k0');
      g.row(x + 18, y + 11, 17, 'k0');
      g.row(x + 17, y + 20, 20, 'g3');
      g.rect(x + 35, y + 22, 2, 2, 'y2');
      g.sprite(['WW.', '.WW'], x + 22, y + 24, { W: 'w' });
      g.sprite(['.WW', 'WW.'], x + 29, y + 24, { W: 'w' });
      for (const a of [21, 33]) {
        g.ellipse(x + a, y + 28, 3, 3, 'k1', 'k0');
        g.dot(x + a, y + 28, 's3');
      }
    },
  },
  'naturales-entorno': {
    short: { uk: 'Naturales · довкілля', es: 'Naturales · el entorno' },
    middle: [22, 15],
    draw(g, x, y) {
      g.fade(x, y, 48, 20, 'b3', 'b4');
      g.poly(
        [
          [x + 3, y + 22],
          [x + 14, y + 5],
          [x + 25, y + 22],
        ],
        's2',
      );
      g.poly(
        [
          [x + 11, y + 10],
          [x + 14, y + 5],
          [x + 17, y + 10],
        ],
        'w',
      );
      g.poly(
        [
          [x + 18, y + 22],
          [x + 30, y + 9],
          [x + 42, y + 22],
        ],
        's1',
      );
      g.poly(
        [
          [x + 27, y + 12],
          [x + 30, y + 9],
          [x + 33, y + 12],
        ],
        'w',
      );
      g.rect(x, y + 20, 48, 16, 'g3');
      g.dither(x, y + 28, 48, 8, 'g2', 6);
      g.row(x, y + 20, 48, 'g4');
      g.poly(
        [
          [x + 20, y + 20],
          [x + 23, y + 20],
          [x + 36, y + 35],
          [x + 18, y + 35],
        ],
        'b2',
      );
      g.row(x + 22, y + 26, 5, 'w');
      g.row(x + 25, y + 31, 6, 'b4');
      g.rect(x + 8, y + 24, 2, 6, 'n1');
      g.ellipse(x + 8, y + 21, 5, 4, 'g1');
      g.ellipse(x + 7, y + 20, 3, 2, 'g2');
      g.sprite(['.O.O..', 'OOOOO.', '.OKOOR', '.OOO..'], x + 38, y + 24, { O: 'o1', K: 'k0', R: 'k0' });
      g.ellipse(x + 40, y + 6, 3, 3, 'y2');
    },
  },
  'lengua-mundo': {
    short: { uk: 'Lengua · легенди', es: 'Lengua · leyendas' },
    middle: [36, 14],
    draw(g, x, y) {
      g.rect(x, y, 48, 36, 't1');
      g.dither(x, y, 48, 36, 't0', 4);
      g.ellipse(x + 24, y + 21, 12, 12, 'b2', 'k0');
      g.sprite(['..GGG....', '.GGGGG...', '.GGGG....', '..GG..GG.', '...G.GGGG', '..GG.GGG.', '..GGG.G..', '...G.....'], x + 17, y + 13, {
        G: 'g3',
      });
      g.dither(x + 28, y + 18, 7, 12, 'b1', 7);
      for (const [bx, by, t, c, tx] of /** @type {any[][]} */ ([
        [0, 3, 'HOLA', 'w', 'k0'],
        [30, 1, 'HI!', 'y1', 'k0'],
      ])) {
        const w = g.textWidth(t) + 5;
        const q = Math.min(w, 47 - bx);
        g.box(x + bx, y + by, q, 11, c, 'k0', true);
        g.text(t, x + bx + 3, y + by + 2, tx);
      }
    },
  },
  'lengua-poemas': {
    short: { uk: 'Lengua · слова й вірші', es: 'Lengua · palabras y poemas' },
    middle: [24, 14],
    draw(g, x, y) {
      g.rect(x, y, 48, 36, 'p1');
      for (let i = 0; i < 48; i += 12) g.rect(x + i, y, 6, 36, 'p0');
      g.rect(x, y + 29, 48, 7, 'g2');
      g.row(x, y + 29, 48, 'g4');
      /** @type {any[][]} */
      const L = [
        ['B', 3, 13, 'r2'],
        ['V', 14, 13, 'b2'],
        ['C', 25, 13, 'y1'],
        ['Z', 36, 13, 'g3'],
      ];
      for (const [t, a, b, c] of L) {
        g.sprite(
          [
            '.KKK.KKK.',
            'KCCCKCCCK',
            'KCCCCCCCK',
            '.KCCCCCK.',
            '.KCCCCCK.',
            '.KCCCCCK.',
            '.KCCCCCK.',
            '.KCCCCCK.',
            '.KCCCCCK.',
            '.KKKKKKK.',
          ],
          x + a,
          y + b,
          { K: 'k0', C: c },
        );
        g.text(t, x + a + 2, y + b + 2, t === 'C' ? 'k0' : 'w');
      }
      g.sprite(['K.KKKKK.K', 'KKYYYYYKK', '.KYWYYYK.', '..KYYYK..', '...KYK...', '..KYYYK..', '..KKKKK..'], x + 19, y + 3, {
        K: 'k0',
        Y: 'y1',
        W: 'w',
      });
    },
  },
  chytanka: {
    short: { uk: 'Українська · читаємо', es: 'Ucraniano · leer' },
    middle: [26, 19],
    draw(g, x, y) {
      g.rect(x, y, 48, 19, 'b2');
      g.dither(x, y + 6, 48, 13, 'b3', 6);
      g.rect(x, y + 19, 48, 17, 'y1');
      g.dither(x, y + 24, 48, 12, 'o1', 3);
      for (let i = 1; i < 48; i += 4) {
        g.col(x + i, y + 15 + (i % 3), 5, 'y1');
        g.dot(x + i, y + 14 + (i % 3), 'y2');
      }
      g.box(x + 6, y + 14, 16, 12, 'r2', 'k0');
      g.box(x + 23, y + 9, 13, 17, 'g2', 'k0');
      g.box(x + 35, y + 16, 9, 10, 'g2', 'k0');
      g.rect(x + 39, y + 11, 3, 5, 'k0');
      g.ellipse(x + 40, y + 6, 3, 2, 'w');
      g.ellipse(x + 36, y + 4, 3, 2, 'w');
      g.box(x + 26, y + 11, 7, 6, 'y2', 'k0');
      g.box(x + 9, y + 16, 5, 5, 'y2', 'k0');
      g.box(x + 15, y + 16, 5, 5, 'y2', 'k0');
      g.row(x + 3, y + 30, 43, 'n1');
      for (let i = 3; i < 46; i += 4) g.col(x + i, y + 31, 2, 'n1');
      for (const a of [10, 18, 27, 34, 40]) {
        g.ellipse(x + a, y + 27, 2, 2, 's2', 'k0');
      }
    },
  },
  dictado: {
    short: { uk: 'Lengua · диктант', es: 'Lengua · dictado' },
    middle: [27, 16],
    draw(g, x, y) {
      g.rect(x, y, 48, 36, 'r1');
      g.dither(x, y, 48, 36, 'r0', 5);
      g.box(x + 13, y + 4, 23, 29, 'w');
      g.box(x + 19, y + 2, 11, 5, 's2');
      for (let j = 0; j < 4; j++) g.row(x + 16, y + 11 + j * 5, [16, 13, 16, 9][j], 'sm');
      g.text('B', x + 17, y + 9, 'b1');
      g.poly(
        [
          [x + 27, y + 26],
          [x + 39, y + 10],
          [x + 43, y + 13],
          [x + 31, y + 29],
        ],
        'y1',
        'k0',
      );
      g.rect(x + 27, y + 27, 3, 3, 'n5');
      g.dot(x + 26, y + 30, 'k0');
      g.dot(x + 27, y + 29, 'k0');
      g.rect(x + 40, y + 8, 4, 4, 'q1');
      g.ellipse(x + 7, y + 25, 5, 5, 's3', 'k0');
      g.box(x + 7, y + 19, 9, 5, 's3');
      g.dot(x + 7, y + 25, 'k0');
      g.row(x + 2, y + 13, 3, 'y1');
      g.row(x + 1, y + 16, 3, 'y1');
      g.row(x + 5, y + 10, 3, 'y1');
    },
  },
  'sociales-planeta': {
    short: { uk: 'Sociales · Земля й карти', es: 'Sociales · Tierra y mapas' },
    middle: [22, 18],
    draw(g, x, y) {
      g.rect(x, y, 48, 36, 'b0');
      for (let i = 0; i < 14; i++) g.dot(x + Math.floor(noise(i, 2) * 48), y + Math.floor(noise(i, 7) * 36), i % 3 ? 'b3' : 'w');
      g.ellipse(x + 22, y + 19, 13, 13, 'b2', 'k0');
      g.sprite(
        ['..GGGg....', '.GGGGGg...', '.GGGGG..g.', '..GGG..GGg', '...G..GGGG', '..GG..GGG.', '..GGG..GG.', '..GG...G..', '..G.......'],
        x + 14,
        y + 11,
        { G: 'g2', g: 'g3' },
      );
      g.dither(x + 27, y + 10, 8, 18, 'b1', 7);
      g.ellipse(x + 40, y + 7, 4, 4, 's3', 'k0');
      g.dot(x + 39, y + 6, 's1');
      g.line(x + 22, y + 3, x + 22, y + 5, 'y1');
      g.line(x + 22, y + 33, x + 22, y + 35, 'y1');
      g.ellipse(x + 40, y + 28, 5, 5, 'w', 'k0');
      g.col(x + 40, y + 24, 4, 'r2');
      g.col(x + 40, y + 28, 4, 'b1');
    },
  },
  'sociales-clima': {
    short: { uk: 'Sociales · погода й клімат', es: 'Sociales · tiempo y clima' },
    middle: [27, 14],
    draw(g, x, y) {
      g.fade(x, y, 48, 26, 'b3', 'b4');
      g.ellipse(x + 40, y + 6, 4, 4, 'y1');
      g.ellipse(x + 7, y + 8, 5, 3, 'w');
      g.ellipse(x + 12, y + 7, 4, 3, 'w');
      for (const a of [5, 9, 13]) g.col(x + a, y + 13, 3, 'b2');
      g.poly(
        [
          [x, y + 36],
          [x, y + 27],
          [x + 14, y + 23],
          [x + 30, y + 29],
          [x + 47, y + 25],
          [x + 47, y + 36],
        ],
        'g3',
      );
      g.dither(x, y + 30, 48, 6, 'g2', 6);
      g.ellipse(x + 27, y + 12, 9, 9, 'r2', 'k0');
      g.col(x + 27, y + 4, 17, 'y1');
      g.col(x + 22, y + 6, 13, 'y1');
      g.col(x + 32, y + 6, 13, 'y1');
      g.line(x + 21, y + 20, x + 25, y + 26, 'k0');
      g.line(x + 33, y + 20, x + 29, y + 26, 'k0');
      g.box(x + 24, y + 26, 7, 5, 'n3');
    },
  },
  'english-animals': {
    short: { uk: 'English · тварини', es: 'English · los animales' },
    middle: [24, 19],
    draw(g, x, y) {
      g.rect(x, y, 48, 36, 'g1');
      g.dither(x, y, 48, 36, 'g0', 5);
      for (const [a, b] of [
        [4, 4],
        [42, 5],
        [2, 22],
        [45, 24],
      ]) {
        g.ellipse(x + a, y + b, 6, 3, 'g2');
        g.row(x + a - 4, y + b, 8, 'g3');
      }
      g.ellipse(x + 24, y + 25, 14, 9, 'g3', 'k0');
      for (const s of [-7, 7]) {
        g.ellipse(x + 24 + s, y + 13, 5, 5, 'g3', 'k0');
        g.ellipse(x + 24 + s, y + 13, 3, 3, 'w');
        g.rect(x + 24 + s, y + 12, 2, 3, 'k0');
      }
      g.row(x + 15, y + 26, 19, 'k0');
      g.dot(x + 14, y + 25, 'k0');
      g.dot(x + 34, y + 25, 'k0');
      g.dither(x + 15, y + 28, 19, 5, 'g4', 9);
      g.rect(x + 12, y + 23, 2, 1, 'q1');
      g.rect(x + 34, y + 23, 2, 1, 'q1');
    },
  },
  'english-bedroom': {
    short: { uk: 'English · моя кімната', es: 'English · mi habitación' },
    middle: [25, 17],
    draw(g, x, y) {
      g.rect(x, y, 48, 27, 'p1');
      g.rect(x, y + 27, 48, 9, 'n3');
      g.row(x, y + 27, 48, 'n1');
      g.box(x + 4, y + 3, 13, 12, 'b0', 'w');
      g.dot(x + 8, y + 7, 'y2');
      g.dot(x + 12, y + 10, 'w');
      g.box(x + 3, y + 17, 4, 15, 'n2');
      g.box(x + 6, y + 23, 28, 8, 'b2');
      g.box(x + 6, y + 20, 10, 5, 'w', 'k0', true);
      g.row(x + 7, y + 24, 26, 'b3');
      g.ellipse(x + 25, y + 14, 5, 6, 'g4', 'k0');
      g.rect(x + 22, y + 12, 2, 3, 'k0');
      g.rect(x + 26, y + 12, 2, 3, 'k0');
      g.row(x + 23, y + 17, 4, 'g1');
      g.col(x + 22, y + 6, 3, 'k0');
      g.col(x + 28, y + 6, 3, 'k0');
      g.dot(x + 22, y + 5, 'y1');
      g.dot(x + 28, y + 5, 'y1');
      g.box(x + 37, y + 22, 9, 10, 'n2');
      g.poly(
        [
          [x + 37, y + 17],
          [x + 39, y + 11],
          [x + 43, y + 11],
          [x + 45, y + 17],
        ],
        'y1',
        'k0',
      );
      g.col(x + 41, y + 18, 4, 'k0');
    },
  },
  'word-match': {
    short: { uk: 'English · нові слова', es: 'English · palabras nuevas' },
    middle: [24, 16],
    draw(g, x, y) {
      g.rect(x, y, 48, 36, 'g2');
      for (let i = 0; i < 48; i += 16) g.rect(x + i, y, 8, 36, 'g3');
      for (const [a, b, c, t] of /** @type {any[][]} */ ([
        [3, 8, 'b2', 'A'],
        [18, 4, 'r2', 'B'],
        [33, 8, 'y1', 'C'],
      ])) {
        g.darken(x + a + 1, y + b + 2, 13, 24);
        g.box(x + a, y + b, 13, 23, 'w', 'k0', true);
        g.rect(x + a + 2, y + b + 2, 9, 10, c);
        g.text(t, x + a + 4, y + b + 4, c === 'y1' ? 'k0' : 'w');
        g.row(x + a + 3, y + b + 15, 7, 'k2');
        g.row(x + a + 3, y + b + 18, 5, 's2');
      }
      g.sprite(['..K..', '.KYK.', 'KYYYK', '.KYK.', '..K..'], x + 22, y + 29, { K: 'k0', Y: 'y1' });
    },
  },
  'math-exam': {
    short: { uk: 'Mates · до іспиту', es: 'Mates · para el examen' },
    middle: [30, 14],
    draw(g, x, y) {
      g.rect(x, y, 48, 36, 'o1');
      g.dither(x, y, 48, 36, 'y1', 7);
      g.box(x + 8, y + 3, 26, 31, 'w');
      for (let j = 0; j < 7; j++) g.row(x + 9, y + 7 + j * 4, 24, 'b4');
      g.col(x + 13, y + 4, 29, 'q2');
      g.text('25', x + 16, y + 6, 'b1');
      g.text('+7', x + 16, y + 15, 'b1');
      g.row(x + 15, y + 23, 14, 'k0');
      g.text('32', x + 16, y + 25, 'r1');
      g.ellipse(x + 38, y + 10, 8, 8, 'r2', 'k0');
      g.text('10', x + 33, y + 7, 'w');
    },
  },
  'column-math': {
    short: { uk: 'Mates · множення', es: 'Mates · multiplicar' },
    middle: [23, 15],
    draw(g, x, y) {
      g.box(x, y, 48, 36, 'g1', 'n2');
      g.rect(x + 1, y + 1, 46, 1, 'n4');
      g.dither(x + 2, y + 24, 44, 10, 'g0', 4);
      g.text('24', x + 19, y + 5, 'w');
      g.text('×3', x + 18, y + 14, 'y2');
      g.row(x + 13, y + 22, 20, 'w');
      g.text('72', x + 19, y + 25, 'g4');
      g.text('1', x + 12, y + 4, 'o1');
      g.box(x + 36, y + 30, 8, 3, 'w', 's3');
    },
  },
  'cultura-asturiana': {
    short: { uk: 'Астурія · традиції', es: 'Asturias · tradiciones' },
    middle: [18, 21],
    draw(g, x, y) {
      g.fade(x, y, 48, 18, 'b3', 'b4');
      g.poly(
        [
          [x, y + 20],
          [x + 12, y + 6],
          [x + 24, y + 20],
        ],
        's2',
      );
      g.poly(
        [
          [x + 9, y + 10],
          [x + 12, y + 6],
          [x + 15, y + 10],
        ],
        'w',
      );
      g.rect(x, y + 18, 48, 18, 'g3');
      g.dither(x, y + 26, 48, 10, 'g2', 6);
      g.row(x, y + 18, 48, 'g4'); // a cow
      g.box(x + 12, y + 19, 22, 11, 'n3', 'k0', true);
      g.rect(x + 16, y + 20, 5, 4, 'w');
      g.rect(x + 25, y + 24, 5, 4, 'w');
      for (const a of [14, 19, 27, 31]) g.box(x + a, y + 28, 3, 6, 'n3');
      g.box(x + 5, y + 15, 10, 9, 'n4', 'k0', true);
      g.rect(x + 6, y + 20, 8, 3, 'q2');
      g.dot(x + 7, y + 21, 'k0');
      g.dot(x + 12, y + 21, 'k0');
      g.dot(x + 7, y + 18, 'k0');
      g.dot(x + 12, y + 18, 'k0');
      g.line(x + 4, y + 11, x + 6, y + 15, 'w');
      g.line(x + 15, y + 11, x + 13, y + 15, 'w');
      g.col(x + 34, y + 21, 7, 'k0');
      g.ellipse(x + 10, y + 26, 1, 1, 'y1'); // hórreo far away
      g.poly(
        [
          [x + 33, y + 12],
          [x + 40, y + 6],
          [x + 47, y + 12],
        ],
        'r1',
        'k0',
      );
      g.box(x + 35, y + 12, 11, 5, 'n3');
      g.col(x + 36, y + 17, 2, 's1');
      g.col(x + 44, y + 17, 2, 's1');
    },
  },
  religion: {
    short: { uk: 'Religión · теми 1–3', es: 'Religión · temas 1–3' },
    middle: [24, 17],
    draw(g, x, y) {
      g.fade(x, y, 48, 24, 'b3', 'b4');
      ['r2', 'o1', 'y1', 'g3', 'b2', 'p1'].forEach((c, k) => {
        for (let a = 0; a <= 60; a++) {
          const t = (Math.PI * a) / 60;
          g.dot(x + 24 + Math.cos(t) * (22 - k), y + 24 - Math.sin(t) * (22 - k), c);
          g.dot(x + 24 + Math.cos(t) * (21.5 - k), y + 24 - Math.sin(t) * (21.5 - k), c);
        }
      });
      g.rect(x, y + 26, 48, 10, 'b2');
      g.dither(x, y + 30, 48, 6, 'b1', 7);
      g.poly(
        [
          [x + 7, y + 19],
          [x + 41, y + 19],
          [x + 36, y + 29],
          [x + 12, y + 29],
        ],
        'n2',
        'k0',
      );
      g.row(x + 10, y + 22, 28, 'n3');
      g.row(x + 11, y + 25, 26, 'n1');
      g.box(x + 17, y + 12, 14, 8, 'n4');
      g.poly(
        [
          [x + 14, y + 12],
          [x + 24, y + 6],
          [x + 34, y + 12],
        ],
        'r1',
        'k0',
      );
      g.box(x + 22, y + 14, 5, 5, 'y1');
      g.row(x + 5, y + 30, 9, 'w');
      g.row(x + 30, y + 31, 10, 'w');
      g.sprite(['.WW..', 'WWWWO', '.WW..'], x + 38, y + 9, { W: 'w', O: 'o1' });
    },
  },
  goalkeeper: {
    short: { uk: 'Футзал · відбивай удари', es: 'Fútbol sala · para los tiros' },
    middle: [24, 14],
    draw(g, x, y) {
      g.rect(x, y, 48, 27, 'k2');
      g.dither(x, y, 48, 27, 'k1', 7);
      for (let i = -30; i < 48; i += 5) {
        g.clip(x + 4, y + 4, 40, 23, () => {
          g.line(x + i, y + 4, x + i + 23, y + 27, 's1');
          g.line(x + i + 23, y + 4, x + i, y + 27, 's1');
        });
      }
      g.rect(x, y + 27, 48, 9, 'g3');
      g.row(x, y + 27, 48, 'w');
      g.rect(x + 2, y + 2, 44, 3, 'w');
      g.rect(x + 2, y + 2, 3, 26, 'w');
      g.rect(x + 43, y + 2, 3, 26, 'w');
      for (let i = 6; i < 40; i += 8) g.rect(x + i, y + 2, 4, 3, 'r2');
      for (const s of [0, 1]) {
        const a = x + 13 + s * 13;
        g.box(a, y + 12, 9, 9, 'y1', 'k0', true);
        for (let i = 0; i < 3; i++) g.box(a + i * 3, y + 7, 4, 7, 'y1');
        g.rect(a + 1, y + 13, 7, 2, 'y1');
        g.rect(a + 2, y + 20, 5, 4, 'o1');
      }
      g.ellipse(x + 24, y + 11, 4, 4, 'w', 'k0');
      g.rect(x + 23, y + 10, 2, 2, 'k0');
    },
  },
  'penalty-multiply': {
    short: { uk: 'Розв’яжи — і гол!', es: 'Resuelve y ¡gol!' },
    middle: [24, 13],
    draw(g, x, y) {
      g.rect(x, y, 48, 36, 'g3');
      for (let i = 0; i < 36; i += 12) g.rect(x, y + i, 48, 6, 'g2');
      g.box(x + 7, y + 3, 34, 14, 'w', 'k0', true);
      g.textCenter('6×7', x + 24, y + 7, 'r1');
      g.ellipse(x + 24, y + 26, 7, 7, 'w', 'k0');
      g.sprite(['.KKK.', 'KKKKK', '.KKK.'], x + 22, y + 25, { K: 'k0' });
      for (const [a, b] of [
        [18, 22],
        [29, 22],
        [19, 31],
        [29, 31],
      ])
        g.dot(x + a, y + b, 'k0');
      for (const a of [4, 9, 37, 42]) g.row(x + a, y + 26, 4, 'y2');
    },
  },
  'football-quiz': {
    short: { uk: 'Клуби, зірки, правила', es: 'Clubes, estrellas y reglas' },
    middle: [26, 15],
    draw(g, x, y) {
      g.rect(x, y, 48, 36, 'p1');
      g.dither(x, y, 48, 36, 'p0', 5);
      g.sprite(
        [
          'KKKKKKKKKKK',
          'KYYYWWYYYYK',
          'KYYWWYYYYOK',
          'KYYWYYYYYOK',
          '.KYYYYYYOK.',
          '.KYYYYYOOK.',
          '..KYYYOOK..',
          '...KKOKK...',
          '....KOK....',
          '..KKYOOKK..',
          '..KNNNNNK..',
          '..KKKKKKK..',
        ],
        x + 6,
        y + 13,
        { K: 'k0', Y: 'y1', W: 'w', O: 'o1', N: 'n2' },
      );
      g.col(x + 4, y + 14, 5, 'y1');
      g.col(x + 18, y + 14, 5, 'y1');
      g.box(x + 23, y + 4, 21, 20, 'w', 'k0', true);
      g.poly(
        [
          [x + 25, y + 23],
          [x + 31, y + 23],
          [x + 24, y + 29],
        ],
        'w',
      );
      g.sprite(
        ['.BBBB.', 'BB..BB', '....BB', '...BB.', '..BB..', '..BB..', '......', '..BB..', '..BB..'].flatMap((r) => [r]),
        x + 30,
        y + 9,
        { B: 'b1' },
      );
    },
  },
  island: {
    short: { uk: 'Відповідай і будуй місто', es: 'Responde y construye tu ciudad' },
    middle: [24, 19],
    draw(g, x, y) {
      g.fade(x, y, 48, 20, 'b3', 'b4');
      g.rect(x, y + 20, 48, 16, 'b2').dither(x, y + 28, 48, 8, 'b1', 6);
      g.ellipse(x + 8, y + 6, 5, 2, 'w').ellipse(x + 13, y + 5, 4, 2, 'w');
      g.ellipse(x + 41, y + 6, 4, 4, 'y2');
      // the island from above: water, beach, grass
      g.ellipse(x + 24, y + 26, 23, 9, 'b4')
        .ellipse(x + 24, y + 25, 21, 8, 'n5')
        .ellipse(x + 24, y + 24, 19, 7, 'g3');
      g.row(x + 15, y + 17, 19, 'g4').rect(x + 7, y + 25, 34, 2, 's2');
      for (let i = 9; i < 40; i += 6) g.row(x + i, y + 25, 3, 'w');
      const home = (left, foot, w, h, wall, roof) => {
        g.box(x + left, y + foot - h, w, h + 1, wall);
        g.poly(
          [
            [x + left - 1, y + foot - h],
            [x + left + (w >> 1), y + foot - h - 5],
            [x + left + w, y + foot - h],
          ],
          roof,
          'k0',
        );
        g.rect(x + left + (w >> 1) - 1, y + foot - h + 3, 2, 2, 'b3');
      };
      home(8, 23, 9, 7, 'n5', 'b2');
      home(19, 22, 11, 9, 'y2', 'r2');
      home(32, 23, 8, 6, 'w', 'p1');
      // a football ground in front
      g.box(x + 17, y + 27, 16, 5, 'g2', 'w').col(x + 25, y + 28, 3, 'w');
      g.ellipse(x + 11, y + 28, 2, 2, 'g1').ellipse(x + 37, y + 28, 2, 2, 'g1');
    },
  },
  workshop: {
    short: { uk: 'Ciencias · ліхтарик', es: 'Ciencias · la linterna' },
    middle: [31, 16],
    draw(g, x, y) {
      // a dim workshop wall, the bench
      g.rect(x, y, 48, 27, 't0');
      g.dither(x, y, 48, 6, 'g0', 8);
      for (let i = 3; i < 48; i += 5) for (let j = 3; j < 25; j += 5) g.dot(x + i, y + j, 'g0');
      g.rect(x, y + 27, 48, 9, 'n2')
        .row(x, y + 27, 48, 'n4')
        .row(x, y + 28, 48, 'n3')
        .row(x, y + 33, 48, 'n1');
      // the light
      g.poly(
        [
          [x + 32, y + 9],
          [x + 48, y + 1],
          [x + 48, y + 29],
          [x + 32, y + 21],
        ],
        'y1',
      );
      g.poly(
        [
          [x + 32, y + 11],
          [x + 48, y + 5],
          [x + 48, y + 25],
          [x + 32, y + 19],
        ],
        'y2',
      );
      g.poly(
        [
          [x + 32, y + 13],
          [x + 48, y + 10],
          [x + 48, y + 20],
          [x + 32, y + 17],
        ],
        'w',
      );
      // the torch: button, tail, grip, head, steel ring
      g.rect(x + 1, y + 13, 2, 5, 'o1');
      g.box(x + 2, y + 10, 6, 11, 'k1', 'k0').row(x + 3, y + 12, 4, 's1');
      g.box(x + 7, y + 11, 15, 9, 'k1', 'k0').row(x + 8, y + 13, 13, 's2');
      for (let i = 9; i < 21; i += 2)
        g.dot(x + i, y + 12, 'k2')
          .dot(x + i, y + 15, 'k2')
          .dot(x + i + 1, y + 16, 'k2')
          .dot(x + i, y + 17, 'k2');
      g.poly(
        [
          [x + 21, y + 11],
          [x + 25, y + 7],
          [x + 29, y + 7],
          [x + 29, y + 23],
          [x + 25, y + 23],
          [x + 21, y + 19],
        ],
        'k1',
        'k0',
      );
      g.col(x + 24, y + 9, 13, 'k0')
        .row(x + 25, y + 10, 4, 's2')
        .row(x + 23, y + 12, 2, 's1');
      g.box(x + 29, y + 6, 4, 19, 's2', 'k0')
        .rect(x + 30, y + 8, 2, 4, 'w')
        .rect(x + 30, y + 20, 2, 3, 's1');
      // what lies on the bench: a battery and the brass part
      g.box(x + 6, y + 27, 15, 7, 'k2', 'k0')
        .rect(x + 16, y + 28, 4, 5, 'o1')
        .rect(x + 21, y + 29, 2, 3, 's3');
      g.row(x + 7, y + 29, 9, 's1')
        .dot(x + 18, y + 30, 'w')
        .row(x + 17, y + 30, 3, 'w')
        .col(x + 18, y + 29, 3, 'w');
      g.box(x + 27, y + 27, 8, 7, 'y1', 'k0')
        .col(x + 29, y + 28, 5, 'n3')
        .col(x + 31, y + 28, 5, 'n3')
        .row(x + 28, y + 28, 6, 'y2');
    },
  },
  'coach-simon': {
    short: { uk: 'Запам’ятай і повтори', es: 'Recuerda y repite' },
    middle: [24, 17],
    draw(g, x, y) {
      g.rect(x, y, 48, 36, 'k1');
      g.rect(x, y + 29, 48, 7, 'g2');
      g.box(x + 6, y + 4, 36, 26, 'k0', 'w');
      g.col(x + 7, y + 5, 25, 'w');
      g.col(x + 40, y + 5, 25, 'w');
      g.rect(x + 8, y + 6, 15, 11, 'r2');
      g.rect(x + 25, y + 6, 15, 11, 'b1');
      g.rect(x + 8, y + 19, 15, 10, 'y1');
      g.rect(x + 25, y + 19, 15, 10, 'g1');
      g.rect(x + 10, y + 8, 5, 2, 'q2');
      g.dither(x + 8, y + 6, 15, 11, 'o1', 5);
      g.ellipse(x + 24, y + 18, 5, 5, 'w', 'k0');
      g.poly(
        [
          [x + 22, y + 15],
          [x + 22, y + 21],
          [x + 27, y + 18],
        ],
        'k0',
      );
    },
  },
};
