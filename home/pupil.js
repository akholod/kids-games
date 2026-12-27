// The pupil: one sprite (20 × 30 scene pixels) for every player. The shirt comes from the profile's kit
// ({ pattern, c1, c2, mark } of shared/kit.js), hair and skin from the look. Nothing here touches the DOM at import time.
import { brightness, darkerHex, INDEX, Pixels } from './pixel.js';

// ---- The kit ----

/** The shirt colours: the same names and values as KFKit.COLORS in shared/kit.js (a classic script, so it cannot be imported). */
export const KIT_COLORS = {
  red: '#e2463f',
  orange: '#f07a2a',
  yellow: '#f2b632',
  green: '#18a06a',
  teal: '#1c9fb0',
  sky: '#5cc3f0',
  blue: '#2f7de1',
  navy: '#1f3a7a',
  purple: '#8a5ad8',
  pink: '#e85b9a',
  white: '#f7f6f0',
  black: '#24262c',
};
/** The shirt of a guest and of a player whose kit cannot be read. */
export const DEFAULT_KIT = /** @type {KFKit} */ ({ pattern: 'stripes', c1: 'blue', c2: 'white', mark: '⚽' });

/** Any kit → one that can be drawn. @returns {KFKit} */
export const usableKit = (/** @type {Partial<KFKit> | null | undefined} */ kit) => {
  if (!kit || typeof kit !== 'object') return DEFAULT_KIT;
  if (kit.pattern === 'club' && Object.hasOwn(CLUB_SHIRTS, kit.club ?? ''))
    return { pattern: 'club', club: kit.club, c1: kit.c1, c2: kit.c2, mark: String(kit.mark ?? '') };
  const known = (/** @type {string} */ color, /** @type {KFKitColor} */ instead) =>
    /** @type {KFKitColor} */ (Object.hasOwn(KIT_COLORS, color) ? color : instead);
  const c1 = known(kit.c1, DEFAULT_KIT.c1);
  return {
    pattern: Object.hasOwn(SHIRTS, kit.pattern) ? kit.pattern : 'plain',
    c1,
    c2: known(kit.c2, c1),
    mark: String(kit.mark ?? ''),
  };
};

/** Exact colours of the club shirts: a copy of `colors` in KFKit.CLUB_ART (shared/kit.js), for the same reason; a test compares them. */
export const CLUB_COLORS = {
  'madrid-white': { a: '#ffffff', b: '#c9a24b' },
  barcelona: { a: '#004d98', b: '#a50044', t: '#edbb00' },
  'madrid-stripes': { a: '#d0202e', b: '#ffffff', t: '#1d2c63' },
  bilbao: { a: '#e2231a', b: '#ffffff', t: '#15161a' },
  'sevilla-green': { a: '#00954c', b: '#ffffff' },
  'san-sebastian': { a: '#0a56a8', b: '#ffffff' },
  villarreal: { a: '#ffe11a', b: '#17305f' },
  'sevilla-white': { a: '#ffffff', b: '#d0121f' },
  vigo: { a: '#8fc9ef', b: '#ffffff', t: '#d5202c' },
  oviedo: { a: '#1a4fc0', b: '#ffffff' },
  gijon: { a: '#dc1f2b', b: '#ffffff', t: '#1f4aa8' },
  mallorca: { a: '#d8141c', b: '#17171b', t: '#e8b93c' },
  granada: { a: '#d3202b', b: '#ffffff', t: '#1d46a0' },
  castellon: { a: '#17171b', b: '#ffffff' },
  cadiz: { a: '#ffd90f', b: '#0a4fb0' },
  valladolid: { a: '#6b2a8f', b: '#ffffff' },
  eibar: { a: '#8e1537', b: '#16285c', t: '#ffffff' },
  'london-red': { a: '#e30613', b: '#ffffff' },
  'liverpool-red': { a: '#c00d22', b: '#ffffff', t: '#e3b23c' },
  'london-blue': { a: '#0b3fa0', b: '#ffffff', t: '#d9b04a' },
  'manchester-sky': { a: '#6cabdd', b: '#ffffff', t: '#1c2c5b' },
  'manchester-red': { a: '#da291c', b: '#141416', t: '#ffffff' },
  'london-white': { a: '#ffffff', b: '#132257' },
  newcastle: { a: '#17171b', b: '#ffffff' },
  birmingham: { a: '#6d0f38', b: '#95c8ea', t: '#ffffff' },
  'liverpool-blue': { a: '#0a3fae', b: '#ffffff' },
};
/** One entry of CLUB_SHIRTS. */
const club = (
  /** @type {string} */ small,
  /** @type {string} */ big,
  /** @type {string} */ sleeves,
  /** @type {string} */ collar,
  /** @type {string} */ cuffs,
  /** @type {string} */ shorts,
  /** @type {string} */ socks,
) => ({ small, big, sleeves, collar, cuffs, shorts, socks });
/**
 * The same shirts in pixels. a, b, t = CLUB_COLORS; w, k = white, black.
 * small, big: the columns of the body (rows with `hoops`) on the walking pupil and on the portrait; sleeves: a letter, or two of them for
 * stripes; collar, cuffs, shorts, socks: letters.
 * @type {Record<string, { small: string, big: string, hoops?: boolean, sleeves: string, collar: string, cuffs: string, shorts: string, socks: string }>}
 */
const CLUB_SHIRTS = {
  'madrid-white': club('aaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa', 'a', 'b', 'b', 'w', 'w'),
  barcelona: club('bbaabbaabb', 'aabbbaaabbbbaaabbbaa', 'a', 'a', 't', 'a', 'a'),
  'madrid-stripes': club('ababaababa', 'aabbaabbaaaabbaabbaa', 'ab', 't', 't', 't', 'a'),
  bilbao: club('aabbaabbaa', 'aabbbaaabbbbaaabbbaa', 'ab', 't', 't', 't', 't'),
  'sevilla-green': club('ababababab', 'aabbaabbaaaabbaabbaa', 'a', 'b', 'b', 'w', 'a'),
  'san-sebastian': club('baabaabaab', 'bbaaabbbaaaabbbaaabb', 'b', 'a', 'a', 'w', 'a'),
  villarreal: club('aaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa', 'a', 'a', 'b', 'a', 'a'),
  'sevilla-white': club('baaaaaaaab', 'baaaaaaaaaaaaaaaaaab', 'a', 'b', 'b', 'w', 'w'),
  vigo: club('aaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa', 'a', 'b', 't', 'w', 'a'),
  oviedo: club('aaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa', 'a', 'b', 'b', 'w', 'a'),
  gijon: club('aabbaabbaa', 'aaaabbbbaaaabbbbaaaa', 'a', 't', 't', 't', 'a'),
  mallorca: club('baaaaaaaab', 'bbaaaaaaaaaaaaaaaabb', 'b', 'b', 'a', 'k', 'k'),
  granada: { ...club('aabbaabb', 'aaaabbbbaaaabbbbaa', 'a', 't', 't', 't', 'a'), hoops: true },
  castellon: club('abbabbabba', 'aabbaabbbbbbbbaabbaa', 'b', 'a', 'a', 'k', 'k'),
  cadiz: club('baaaaaaaab', 'bbaaaaaaaaaaaaaaaabb', 'a', 'b', 'b', 'b', 'a'),
  valladolid: club('aabbaabbaa', 'aaaabbbbaaaabbbbaaaa', 'a', 'b', 'b', 'w', 'a'),
  eibar: club('ababaababa', 'aabbaabbaaaabbaabbaa', 'a', 'b', 'b', 'b', 'b'),
  'london-red': club('aaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa', 'b', 'a', 'a', 'w', 'a'),
  'liverpool-red': club('aaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa', 'a', 'b', 't', 'a', 'a'),
  'london-blue': club('aaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa', 'a', 'b', 't', 'a', 'w'),
  'manchester-sky': club('aaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa', 'a', 'b', 't', 'w', 'a'),
  'manchester-red': club('aaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa', 'a', 'b', 'b', 'w', 'k'),
  'london-white': club('aaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa', 'a', 'b', 'b', 'b', 'w'),
  newcastle: club('aabbaabbaa', 'aaaabbbbaaaabbbbaaaa', 'a', 'a', 'b', 'k', 'k'),
  birmingham: club('aaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa', 'b', 'b', 'a', 'w', 'b'),
  'liverpool-blue': club('aaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa', 'a', 'b', 'b', 'w', 'w'),
};

// ---- The look ----

/** Hair colours: base, light, dark. */
export const HAIR_COLORS = {
  black: ['#2b2738', '#4d4868', '#1b1830'],
  brown: ['#6f3b35', '#a05e3c', '#40222f'],
  chestnut: ['#9a4f2c', '#cc7c45', '#6a3024'],
  blond: ['#e2a93f', '#ffe08a', '#b0762b'],
  ginger: ['#d9592b', '#ff9450', '#9c3524'],
  fair: ['#f0d08c', '#fff0c0', '#c79c5b'],
  blue: ['#2f7de1', '#7cc0ff', '#1f4f9c'],
  pink: ['#e2609c', '#ffadcf', '#a63a70'],
};
/** Skin tones: base, shade, cheeks, mouth. */
export const SKIN_TONES = {
  s1: ['#ffdcc2', '#eeb193', '#f7b3b5', '#c23342'],
  s2: ['#f9c8a0', '#e09a72', '#f7ada6', '#c23342'],
  s3: ['#e8ab7b', '#c58354', '#e58f7a', '#a92f3c'],
  s4: ['#c68552', '#a0633a', '#cf7a5c', '#8c2a38'],
  s5: ['#97603c', '#74452c', '#a95f4a', '#5f1f30'],
  s6: ['#6d4330', '#512f26', '#844a3e', '#421a2a'],
};
export const HAIR_STYLES = ['short', 'spiky', 'curly', 'buzz', 'bob', 'long', 'tail', 'braids'];
/** @type {SchoolLook} */
export const DEFAULT_LOOK = { hair: 'short', color: 'brown', skin: 's2', glasses: false };

/** Any look → one that can be drawn. @returns {SchoolLook} */
export const usableLook = (/** @type {Partial<SchoolLook> | null | undefined} */ look) => ({
  hair: HAIR_STYLES.includes(look?.hair) ? look.hair : DEFAULT_LOOK.hair,
  color: Object.hasOwn(HAIR_COLORS, look?.color ?? '') ? look.color : DEFAULT_LOOK.color,
  skin: Object.hasOwn(SKIN_TONES, look?.skin ?? '') ? look.skin : DEFAULT_LOOK.skin,
  glasses: !!look?.glasses,
});

/** Palette entries of one player, for Pixels.toCanvas({ colors }). */
export const playerColors = (/** @type {KFKit} */ kit, /** @type {SchoolLook} */ look) => {
  const [ha, hb, hd] = HAIR_COLORS[look.color];
  const [fa, fb, fc, fm] = SKIN_TONES[look.skin];
  return { ha, hb, hd, fa, fb, fc, fm, ...shirtColors(kit) };
};
/** The shirt's colours by palette names. The trim of a club shirt borrows t2 and t1: nothing else on the pupil has them. */
const shirtColors = (/** @type {KFKit} */ kit) => {
  if (kit.pattern !== 'club') {
    const [c1, c2] = [KIT_COLORS[kit.c1], KIT_COLORS[kit.c2]];
    return { c1, c1d: darkerHex(c1), c2, c2d: darkerHex(c2, 0.8) };
  }
  const { a, b, t = b } = CLUB_COLORS[kit.club];
  // nearly black cloth gets no darker: its folds are a little lighter
  const fold = (/** @type {string} */ hex, k = 0.74) =>
    brightness(hex) < 30 ? '#34353f' : darkerHex(hex, brightness(hex) > 190 ? 0.82 : k);
  return { c1: a, c1d: fold(a), c2: b, c2d: fold(b, 0.8), t2: t, t1: fold(t) };
};

// ---- Sprites. K outline, H/h/j hair, F/f/q/R face, 1 shirt, c collar and cuffs, P/p shorts, G socks, B boots, N/M gloves ----

/** @type {Record<string, string>} */
const LEGEND = {
  K: 'k0',
  H: 'ha',
  h: 'hb',
  j: 'hd',
  F: 'fa',
  f: 'fb',
  W: 'w',
  q: 'fc',
  R: 'fm',
  P: 'k2',
  p: 'k1',
  G: 'w',
  B: 'r2',
  N: 'y1',
  M: 'o1',
};

const HEAD = {
  front: [
    '......KKKKKKKK......',
    '....KKHHHHHHHHKK....',
    '...KHHhhhHHHHHHHK...',
    '..KHHhhHHHHHHHHHHK..',
    '..KHhHHHHHHHHHHHHK..',
    '..KHHHHHHHHHHHHHHK..',
    '..KHHHFFHHHFFHHHHK..',
    '.KKHFFFFFFFFFFFFHKK.',
    '.KfHFFWKFFFFWKFFHfK.',
    '.KFFFFKKFFFFKKFFFFK.',
    '..KFqqKKFFFFKKqqFK..',
    '..KfFFFFFFFFFFFFfK..',
    '...KfFFFFRRFFFFfK...',
    '....KKffFFFFffKK....',
  ],
  side: [
    '......KKKKKKKK......',
    '....KKHHHHHHHHKK....',
    '...KHHhhhHHHHHHHK...',
    '..KHHhhHHHHHHHHHHK..',
    '..KHhHHHHHHHHHHHHK..',
    '..KHHHHHHHHHHHFHHK..',
    '..KHHHHHHHHHFFFFFK..',
    '..KHHHHHHFFFFFFFFK..',
    '..KHHfFHFFWKFFWKFK..',
    '..KHHFfFFFKKFFKKFK..',
    '...KHFFFqqKKFFKKFK..',
    '...KHfFFFFFFFFFFFK..',
    '....KffFFFFFFRRFK...',
    '.....KKffFFFFFKK....',
  ],
  back: [
    '......KKKKKKKK......',
    '....KKHHHHHHHHKK....',
    '...KHHhhhHHHHHHHK...',
    '..KHHhhHHHHHHHHHHK..',
    '..KHhHHHHHHHHHHHHK..',
    '..KHHHHHHHHHHHHHHK..',
    '..KHHHHHHHHHHHHHHK..',
    '.KKHHHHHHHHHHHHHHKK.',
    '.KfHHHHHHHHHHHHHHfK.',
    '.KFHHHHHHHHHHHHHHFK.',
    '..KHHHHHHHHHHHHHHK..',
    '..KjHHHHHHHHHHHHjK..',
    '...KjjHHHHHHHHjjK...',
    '....KKjjjjjjjjKK....',
  ],
};
/** Columns 5–14 are the front of the shirt, sleeves and arms are outside; the last row is the belt. */
const TORSO = {
  front: [
    '....K11ccffcc11K....',
    '..KK1111cccc1111KK..',
    '.K11K1111111111K11K.',
    '.K11K1111111111K11K.',
    '.KccK1111111111KccK.',
    '.KFfK1111111111KfFK.',
    '.KNNK1111111111KNNK.',
    '.KNMK1111111111KMNK.',
    '..KKKPPPPPPPPPPKKK..',
  ],
  back: [
    '....K11cccccc11K....',
    '..KK111111111111KK..',
    '.K11K1111111111K11K.',
    '.K11K1111111111K11K.',
    '.KccK1111111111KccK.',
    '.KFfK1111111111KfFK.',
    '.KNNK1111111111KNNK.',
    '.KNMK1111111111KMNK.',
    '..KKKPPPPPPPPPPKKK..',
  ],
  // three-quarter view; the near arm is drawn over it
  side: [
    '.....K11ccffcK......',
    '....K1111cccc1KK....',
    '....K1111111111K....',
    '....K1111111111K....',
    '....K1111111111K....',
    '....K1111111111K....',
    '....K1111111111K....',
    '....K1111111111K....',
    '....KPPPPPPPPPPK....',
  ],
};
const LEGS = {
  front: [
    [
      '...KPPPPPKKPPPPPK...',
      '...KPPPpKKKKpPPPK...',
      '....KFFK....KFFK....',
      '....KGGK....KGGK....',
      '....KGGK....KGGK....',
      '...KBBBK....KBBBK...',
      '...KKKKK....KKKKK...',
    ],
    [
      '...KPPPPPKKPPPPPK...',
      '...KPPPpKKKKpPPPK...',
      '....KFFK....KFFK....',
      '....KGGK....KGGK....',
      '...KBBBK....KGGK....',
      '...KKKKK....KBBBK...',
      '............KKKKK...',
    ],
    [
      '...KPPPPPKKPPPPPK...',
      '...KPPPpKKKKpPPPK...',
      '....KFFK....KFFK....',
      '....KGGK....KGGK....',
      '....KGGK....KBBBK...',
      '...KBBBK....KKKKK...',
      '...KKKKK............',
    ],
  ],
  side: {
    // stands, wide step, legs together (two variants)
    stand: [
      '....KPPPPPPPPPPK....',
      '....KPPPPpKPPPPK....',
      '.....KFFK.KFFK......',
      '.....KGGK.KGGK......',
      '.....KGGK.KGGK......',
      '.....KBBBKKBBBK.....',
      '.....KKKKKKKKKK.....',
    ],
    reach: [
      '....KPPPPPPPPPPK....',
      '...KPPPPKKKPPPPK....',
      '...KFFKK..KKFFFK....',
      '..KGGK......KGGK....',
      '.KBGK........KGGK...',
      '.KBBK........KBBBK..',
      '..KK.........KKKKK..',
    ],
    pass: [
      '....KPPPPPPPPPPK....',
      '.....KPPPPPPPPK.....',
      '......KFFKFFK.......',
      '......KGGKGGK.......',
      '.....KKGGKBBK.......',
      '....KBKBBBKK........',
      '.....KKKKKK.........',
    ],
    pass2: [
      '....KPPPPPPPPPPK....',
      '.....KPPPPPPPPK.....',
      '.......KFFKFFK......',
      '.......KGGKGGK......',
      '.......KBBKGGK......',
      '........KKKBBBK.....',
      '..........KKKKK.....',
    ],
  },
};
/** The near arm in the side view: rows, x, y per phase of a step. @type {Record<string, [string[], number, number]>} */
const ARM = {
  down: [['KKK.', 'K11K', 'K11K', 'KccK', 'KFFK', 'KNNK', 'KNNK', '.KK.'], 3, 1],
  forward: [['KKK....', 'K11KK..', 'K111KK.', '.KcFFNK', '..KKNNK', '....KK.'], 5, 2],
  back: [['....KKK', '..KK11K', '.K1111K', 'KNFcKK.', 'KNNK...', '.KK....'], -1, 2],
  middle: [['KKK.', 'K11K', 'K11K', 'KccK', 'KFFK', 'KNNK', '.KK.'], 5, 1],
};

const SPRITE_W = 20;
const SPRITE_H = 30;

// ---- Shirts. Each one paints a little cloth: 10 × 8 for the sprite, 20 × 18 for the portrait ----

/** Legend of the special shirts' little pictures. @type {Record<string, string>} */
const CLOTH = {
  k: 'k1',
  K: 'k0',
  n: 'n0',
  r: 'r2',
  R: 'r0',
  o: 'o1',
  y: 'y1',
  Y: 'y2',
  w: 'w',
  g: 'g3',
  b: 'b1',
  B: 'b4',
  p: 'p1',
  m: 'q1',
  c: 'c2',
  d: 'c1d',
};
/** Four mirrored halves of the same idea at two sizes are drawn by hand: a shrunken picture would be mud. */
const isBig = (/** @type {Pixels} */ cloth) => cloth.width > 10;

/**
 * draw: what lies on the first colour; base: the cloth's own colour (default c1); trim: collar and cuffs (default c2);
 * sleeve: colour of the sleeves (default: the base); long: sleeves down to the gloves; lined: stripes down the sleeves;
 * cuffs (default: like the collar), shorts (and their shade), socks: club shirts only.
 * @type {Record<string, { draw?: (cloth: Pixels, kit: KFKit) => void, base?: string, trim?: string | ((kit: KFKit) => string), sleeve?: string, long?: boolean, lined?: boolean, cuffs?: string, shorts?: [string, string], socks?: string }>}
 */
const SHIRTS = {
  plain: {},
  stripes: {
    draw(cloth) {
      const w = cloth.width / 5;
      for (const i of [1, 3]) cloth.rect(i * w, 0, w, cloth.height, 'c2');
    },
  },
  hoops: {
    draw(cloth) {
      const h = isBig(cloth) ? 4 : 2;
      for (let y = h; y < cloth.height; y += h * 2) cloth.rect(0, y, cloth.width, h, 'c2');
    },
  },
  halves: { draw: (cloth) => cloth.rect(cloth.width / 2, 0, cloth.width / 2, cloth.height, 'c2') },
  sash: {
    draw(cloth) {
      const half = isBig(cloth) ? 3 : 1;
      for (let y = 0; y < cloth.height; y++) cloth.row(Math.round((y * cloth.width) / cloth.height) - half, y, half * 2 + 1, 'c2');
    },
  },
  checker: {
    draw(cloth) {
      const size = isBig(cloth) ? 4 : 2;
      for (let y = 0; y < cloth.height; y += size)
        for (let x = ((y / size) & 1) * size; x < cloth.width; x += size * 2) cloth.rect(x, y, size, size, 'c2');
    },
  },
  fire: {
    base: 'n0',
    trim: 'o1',
    draw(cloth) {
      if (isBig(cloth)) {
        cloth.poly(
          [
            [0, 18],
            [0, 10],
            [3, 4],
            [5, 9],
            [8, 6],
            [10, 10],
            [13, 5],
            [15, 9],
            [18, 3],
            [20, 10],
            [20, 18],
          ],
          'r2',
        );
        cloth.poly(
          [
            [0, 18],
            [1, 12],
            [4, 9],
            [6, 13],
            [9, 10],
            [11, 13],
            [14, 10],
            [17, 12],
            [19, 9],
            [20, 18],
          ],
          'o1',
        );
        cloth.poly(
          [
            [1, 18],
            [4, 13],
            [6, 16],
            [9, 14],
            [12, 16],
            [15, 14],
            [18, 18],
          ],
          'y1',
        );
        return;
      }
      cloth.sprite(
        ['..........', '.r......r.', '.r..r..rr.', 'rr.rrr.rrr', 'rorroorror', 'oorooroooo', 'oyooyyooyo', 'yyyoyyyyyy'],
        0,
        0,
        CLOTH,
      );
    },
  },
  retro: {
    lined: true,
    draw(cloth) {
      if (isBig(cloth)) {
        // two collar wings and the laces
        cloth
          .poly(
            [
              [3, 0],
              [9, 0],
              [9, 6],
            ],
            'c2',
          )
          .poly(
            [
              [16, 0],
              [10, 0],
              [10, 6],
            ],
            'c2',
          );
        for (const y of [7, 10]) cloth.sprite(['w..w', '.ww.', 'w..w'], 8, y, CLOTH);
        return;
      }
      cloth.sprite(['.ccc..ccc.', '...cddc...', '....ww....', '....dd....', '....ww....'], 0, 0, CLOTH);
    },
  },
  keeper: {
    long: true,
    trim: (kit) => neonFor(kit),
    draw(cloth, kit) {
      // «the wall»: bricks over the chest, neon down the sides
      const [w, h] = isBig(cloth) ? [8, 5] : [5, 3];
      for (let y = 0; y < cloth.height; y += h) {
        cloth.row(0, y + h - 1, cloth.width, 'c1d');
        for (let x = (y / h) & 1 ? w / 2 : 0; x < cloth.width; x += w) cloth.col(Math.floor(x), y, h, 'c1d');
      }
      const edge = isBig(cloth) ? 2 : 1;
      for (const x of [0, cloth.width - edge]) cloth.rect(x, 0, edge, cloth.height, neonFor(kit));
    },
  },
  lightning: {
    base: 'k1',
    trim: 'y1',
    draw(cloth) {
      if (isBig(cloth)) {
        cloth
          .poly(
            [
              [12, 0],
              [4, 9],
              [9, 9],
              [6, 18],
              [16, 7],
              [11, 7],
              [15, 0],
            ],
            'y1',
            'o1',
          )
          .line(12, 1, 7, 8, 'y2');
        return;
      }
      cloth.sprite(
        ['.....yyy..', '....yyy...', '...yyy....', '..yyyyyy..', '....yyy...', '...yyy....', '...yy.....', '..y.......'],
        0,
        0,
        CLOTH,
      );
    },
  },
  abc: {
    base: 'b0',
    trim: 'w',
    draw(cloth) {
      if (isBig(cloth)) {
        cloth.text('A', 1, 1, 'y1').text('B', 14, 0, 'w').text('C', 1, 10, 'b3').text('D', 14, 10, 'r2');
        return;
      }
      cloth.sprite(
        ['..........', '.y...www..', 'y.y..w.w..', 'yyy..ww...', 'y.y..w.w..', 'y.y..www..', '..........', '..........'],
        0,
        0,
        CLOTH,
      );
    },
  },
  math: {
    base: 'w',
    trim: 'b1',
    draw(cloth) {
      const cell = isBig(cloth) ? 4 : 3;
      for (let x = cell - 1; x < cloth.width; x += cell) cloth.col(x, 0, cloth.height, 'b4');
      for (let y = cell - 1; y < cloth.height; y += cell) cloth.row(0, y, cloth.width, 'b4');
      if (isBig(cloth)) {
        cloth.text('+', 0, 1, 'r1').text('5', 14, 0, 'b1').text('7', 1, 10, 'b1').text('=', 14, 10, 'r1');
        return;
      }
      cloth.sprite(['..........', '..........', '..r...bbb.', '.rrr......', '..r...bbb.'], 0, 0, CLOTH);
    },
  },
  world: {
    base: 'b2',
    trim: 'y1',
    draw(cloth) {
      if (isBig(cloth)) {
        cloth.sprite(
          [
            '..ggggg.....ggggg...',
            '.gggggg....ggggggggg',
            '.ggggg....gggggggggg',
            '..ggg.....ggggggggg.',
            '...g......gggggggg..',
            '...gg....ggggg.ggg..',
            '....ggg..ggggg..gg..',
            '....gggg..ggg....g..',
            '....gggg..ggg.......',
            '....ggg...gg....ggg.',
            '....gg....gg...gggg.',
            '....gg....g.....ggg.',
            '....g...............',
          ],
          0,
          2,
          CLOTH,
        );
        return;
      }
      cloth.sprite(
        ['..........', '.ggg..ggg.', '.gg..ggggg', '..g..gggg.', '..gg..gg..', '..gg..gg.g', '..g....g..', '..........'],
        0,
        0,
        CLOTH,
      );
    },
  },
  galaxy: {
    base: 'e0',
    trim: 'y1',
    draw(cloth) {
      if (isBig(cloth)) {
        cloth.dither(1, 9, 9, 8, 'p1', 9).dither(3, 10, 5, 5, 'q1', 6).dither(11, 1, 8, 6, 'b1', 7);
        cloth.ellipse(15, 13, 3, 3, 'o1').line(10, 15, 19, 11, 'y2');
        for (const [x, y] of [
          [2, 2],
          [8, 1],
          [5, 6],
          [17, 3],
          [12, 9],
          [1, 15],
          [9, 16],
        ])
          cloth.dot(x, y, 'w');
        cloth.sprite(['.Y.', 'YYY', '.Y.'], 13, 3, CLOTH);
        return;
      }
      cloth.sprite(
        ['.Y......p.', '.....ppp..', '...ppmp..Y', '..pmmp....', 'Y.ppp..oo.', '......oooo', '.Y..Y..oo.', '..........'],
        0,
        0,
        CLOTH,
      );
    },
  },
  champion: {
    base: 'w',
    trim: 'y1',
    draw(cloth) {
      if (isBig(cloth)) {
        cloth
          .poly(
            [
              [0, 0],
              [10, 8],
              [20, 0],
              [20, 5],
              [10, 13],
              [0, 5],
            ],
            'y1',
          )
          .line(0, 5, 10, 13, 'o1')
          .line(20, 5, 10, 13, 'o1');
        return;
      }
      cloth.sprite(
        ['y........y', 'yy......yy', '.yyy..yyy.', '..yyyyyy..', '....yy....', '..........', '...yyyy...', '....yy....'],
        0,
        0,
        CLOTH,
      );
    },
  },
};

/** The neon that stands out from the keeper's shirt. */
const neonFor = (/** @type {KFKit} */ kit) => (['green', 'teal', 'yellow', 'white'].includes(kit.c1) ? 'q1' : 'g4');

// ---- Pictures on the chest: 5 × 5 on the sprite, 9 × 9 on the portrait ----

/** @type {Record<string, string>} */
const PAINT = {
  K: 'k0',
  W: 'w',
  S: 's2',
  D: 's1',
  Y: 'y1',
  y: 'y2',
  O: 'o1',
  R: 'r2',
  N: 'n2',
  n: 'n1',
  G: 'g3',
  g: 'g2',
  B: 'b2',
  C: 'b3',
  P: 'q1',
};
/** @type {Record<string, [string[], string[]]>} */
const MARKS = {
  '⚽': [
    ['.KKK.', 'KWWWK', 'KWKWK', 'KWWWK', '.KKK.'],
    ['..KKKKK..', '.KWWKWWK.', 'KWWWWWWWK', 'KWWKKKWWK', 'KKWKKKWKK', 'KWWKKKWWK', 'KWWWWWWWK', '.KWKWKWK.', '..KKKKK..'],
  ],
  '🧤': [
    ['Y.Y.Y', 'YYYYY', 'YYYYY', '.YYY.', '.RRR.'],
    ['.KK.KK.K.', 'KYYKYYKYK', 'KYYKYYKYK', 'KYYYYYYYK', 'KYYYYYYYK', '.KYYYYYK.', '.KYYYYYK.', '.KRRRRRK.', '.KKKKKKK.'],
  ],
  '🥅': [
    ['WWWWW', 'WKSKW', 'WSKSW', 'WKSKW', 'WSKSW'],
    ['WWWWWWWWW', 'WWWWWWWWW', 'WWKSKSKWW', 'WWSKSKSWW', 'WWKSKSKWW', 'WWSKSKSWW', 'WWKSKSKWW', 'WWSKSKSWW', 'WWKSKSKWW'],
  ],
  '🏆': [
    ['YYYYY', 'YYyYY', '.YYY.', '..O..', '.OOO.'],
    ['KKKKKKKKK', 'KYyYYYYOK', 'KYyYYYYOK', '.KYyYYOK.', '.KYYYYOK.', '..KYYOK..', '...KOK...', '..KOOOK..', '..KKKKK..'],
  ],
  '⭐': [
    ['..Y..', 'YYYYY', '.YYY.', '.YYY.', 'Y...Y'],
    ['....K....', '...KYK...', 'KKKYYYKKK', 'KYYyYYYYK', '.KYYYYYK.', '.KYYYYYK.', 'KYYYKYYYK', 'KYKK.KKYK', '.K.....K.'],
  ],
  '🔥': [
    ['..R..', '.RR..', 'RRORR', 'ROYOR', '.OYO.'],
    ['...KK....', '...KRK...', '..KRRK.K.', '.KRRRKKRK', 'KRROORRRK', 'KROOYORRK', 'KROYYOORK', '.KOYYYOK.', '..KKKKK..'],
  ],
  '🦁': [
    ['NNNNN', 'NYYYN', 'NKYKN', 'NYYYN', '.NNN.'],
    ['.NNNNNNN.', 'NNNYYYNNN', 'NNYYYYYNN', 'NYKYYYKYN', 'NYYYYYYYN', 'NYYYKYYYN', 'NNYKKKYNN', 'NNNYYYNNN', '.NNNNNNN.'],
  ],
  '🐯': [
    ['O.K.O', 'OOKOO', 'OKOKO', 'KOOOK', '.WWW.'],
    ['OO.....OO', 'OPOOKOOPO', '.OOKKKOO.', 'KOOOKOOOK', 'OOKOOOKOO', 'KOOOOOOOK', 'OOWWKWWOO', 'KOWWWWWOK', '..OWWWO..'],
  ],
  '🦊': [
    ['O...O', 'OO.OO', 'OKOKO', 'WOOOW', '..K..'],
    ['O.......O', 'OO.....OO', 'OOOOOOOOO', 'OOOOOOOOO', 'OKKOOOKKO', 'WOOOOOOOW', 'WWWOOOWWW', '.WWWKWWW.', '...WWW...'],
  ],
  '🐼': [
    ['K...K', '.WWW.', 'WKWKW', 'WWKWW', '.WWW.'],
    ['KK.....KK', 'KKKWWWKKK', '.WWWWWWW.', 'WWKKWKKWW', 'WKKWWWKKW', 'WWWWKWWWW', 'WWWWWWWWW', '.WWKKKWW.', '..WWWWW..'],
  ],
  '🚀': [
    ['..R..', '.WWW.', '.WBW.', 'RWWWR', 'R.O.R'],
    ['....K....', '...KRK...', '..KRRRK..', '..KWWWK..', '..KWBWK..', '.KKWBWKK.', 'KRKWWWKRK', 'KRKKKKKRK', 'KK.OYO.KK'],
  ],
  '⚡': [
    ['..YY.', '.YY..', 'YYYY.', '..YY.', '.YY..'],
    ['....KKKK.', '...KYYK..', '..KYYK...', '.KYYYKKK.', 'KYYYYYYK.', '.KKKYYK..', '...KYK...', '..KYK....', '..KK.....'],
  ],
  '🦅': [
    ['.WWW.', 'WWKWY', 'WWWYY', 'NWW..', 'NNN..'],
    ['..KKKK...', '.KWWWWK..', 'KWWWWWWKK', 'KWWKWWYYK', 'KWWWWYYYK', 'KWWWWKKYK', 'KNWWNK.K.', 'KNNNNNK..', 'KKKKKKK..'],
  ],
  '🐺': [
    ['S...S', 'SS.SS', 'SYSYS', 'DSSSD', '..K..'],
    ['S.......S', 'SS.....SS', 'SDSSSSSDS', 'SSSSSSSSS', 'SYKSSSKYS', 'DSSSSSSSD', 'DDSWWWSDD', '.DWWKWWD.', '...WWW...'],
  ],
  '🦈': [
    ['...S.', '..SS.', 'SSSSS', 'KSSSS', '.WWW.'],
    ['.....KK..', '....KSK..', '...KSSK.K', '.KKSSSKKS', 'KSSSSSSSS', 'KSKSSSSSS', 'KSSSSSSKS', '.KWWWWK.K', '..KKKK...'],
  ],
  '🐉': [
    ['G.G..', 'GGGG.', 'GYGGG', 'GGGRR', '.gGg.'],
    ['.G..G....', 'KGKKGKK..', 'KGGGGGGK.', 'KGYKGGGGK', 'KGGGGGKGK', 'KGGGGGGGK', '.KgWKWKK.', '.KGGGKRRR', '..KKKK...'],
  ],
  '👑': [
    ['Y.Y.Y', 'YYYYY', 'YRYRY', 'YYYYY', '.....'],
    ['K...K...K', 'YK.KYK.KY', 'YYKYYYKYY', 'YYYYYYYYY', 'YYYYYYYYY', 'YRYYBYYRY', 'YYYYYYYYY', 'OOOOOOOOO', 'KKKKKKKKK'],
  ],
  '💎': [
    ['.CWC.', 'CCCCC', '.CCC.', '..C..', '.....'],
    ['..KKKKK..', '.KCWCCCK.', 'KCWCCCCCK', 'KWCCCCCBK', '.KCCCCBK.', '..KCCBK..', '...KBK...', '....K....', '.........'],
  ],
};

/** A picture on the cloth; where it would melt into the shirt, a thin rim of the opposite tone holds it. */
const paintMark = (/** @type {Pixels} */ cloth, /** @type {string[]} */ rows, /** @type {number} */ x, /** @type {number} */ y, colors) => {
  const names = Object.keys(INDEX);
  const tone = (/** @type {number} */ index) => brightness(colors[names[index - 1]] || names[index - 1]);
  const filled = (/** @type {number} */ i, /** @type {number} */ j) => !!PAINT[rows[j]?.[i]];
  for (let j = -1; j <= rows.length; j++)
    for (let i = -1; i <= rows[0].length; i++) {
      if (filled(i, j)) continue;
      const beside = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].find(([a, b]) => filled(i + a, j + b));
      const under = cloth.get(x + i, y + j);
      if (!beside || !under) continue;
      const mark = brightness(PAINT[rows[j + beside[1]][i + beside[0]]]);
      if (Math.abs(tone(under) - mark) < 42) cloth.dot(x + i, y + j, mark > 110 ? 'k1' : 'w');
    }
  cloth.sprite(rows, x, y, PAINT);
};

/** Letters of CLUB_SHIRTS → palette names, and the darker one of each for shorts. @type {Record<string, [string, string]>} */
const CLUB_INK = { a: ['c1', 'c1d'], b: ['c2', 'c2d'], t: ['t2', 't1'], w: ['w', 's3'], k: ['k1', 'k0'] };
/** @type {Map<string, (typeof SHIRTS)[string]>} */
const clubShirts = new Map();
/** The shirt of a kit: one of SHIRTS or a club's. */
const shirtOf = (/** @type {KFKit} */ kit) => {
  if (kit.pattern !== 'club') return SHIRTS[kit.pattern];
  const ready = clubShirts.get(kit.club);
  if (ready) return ready;
  const { small, big, hoops, sleeves, collar, cuffs, shorts, socks } = CLUB_SHIRTS[kit.club];
  const ink = (/** @type {string} */ letter) => CLUB_INK[letter][0];
  /** @type {(typeof SHIRTS)[string]} */
  const shirt = {
    draw(cloth) {
      [...(isBig(cloth) ? big : small)].forEach((letter, i) => {
        if (hoops) cloth.row(0, i, cloth.width, ink(letter));
        else cloth.col(i, 0, cloth.height, ink(letter));
      });
    },
    sleeve: ink(sleeves[0]),
    lined: sleeves.length > 1,
    trim: ink(collar),
    cuffs: ink(cuffs),
    shorts: CLUB_INK[shorts],
    socks: ink(socks),
  };
  clubShirts.set(kit.club, shirt);
  return shirt;
};

/** The shirt's cloth: pattern, picture, the shaded right side. @param {KFKit} kit @param {number} w @param {number} h */
const makeCloth = (kit, w, h) => {
  const shirt = shirtOf(kit);
  const cloth = new Pixels(w, h);
  cloth.rect(0, 0, w, h, shirt.base || 'c1');
  shirt.draw?.(cloth, kit);
  cloth.darken(w - w / 5, 0, w / 5, h);
  const mark = Object.hasOwn(MARKS, kit.mark) ? MARKS[kit.mark] : null;
  const colors = shirtColors(kit);
  if (mark && isBig(cloth)) paintMark(cloth, mark[1], 6, 6, colors);
  else if (mark) paintMark(cloth, mark[0], 3, 2, colors);
  return cloth;
};

/** Collar and cuffs. */
const trimOf = (/** @type {KFKit} */ kit) => {
  const { trim } = shirtOf(kit);
  return typeof trim === 'function' ? trim(kit) : trim || (kit.c1 === kit.c2 ? contrastOf(kit) : 'c2');
};
/** A one-colour shirt gets a white or a dark collar. */
const contrastOf = (/** @type {KFKit} */ kit) => (brightness(KIT_COLORS[kit.c1]) > 170 ? 'k1' : 'w');

// ---- Hair ----

/** Hair that lies behind the body (long hair, a tail, braids). Mirrored by `m`. */
const hairBehind = (g, m, y, dir, l) => {
  const b = (x, yy, w, h, c) => g.rect(m(x, w), y + yy, w, h, c);
  const lock = (x, yy, w, h) => {
    b(x, yy, w, h, 'k0');
    b(x + 1, yy, w - 2, h - 1, 'ha');
  };
  if (l.hair === 'long' && dir !== 'back') {
    if (dir === 'front') {
      lock(1, 6, 18, 15);
      b(2, 19, 16, 1, 'hd');
    } else {
      lock(1, 5, 11, 16);
      b(2, 19, 9, 1, 'hd');
      b(3, 8, 1, 9, 'hb');
    }
  }
  if (l.hair === 'tail' && dir === 'side') {
    lock(-3, 5, 6, 12);
    b(-2, 6, 1, 7, 'hb');
    b(-2, 15, 4, 1, 'hd');
  }
  if (l.hair === 'tail' && dir === 'front') {
    lock(15, 1, 6, 11);
    b(16, 9, 4, 2, 'hd');
  }
  if (l.hair === 'braids' && dir === 'front')
    for (const x of [0, 15]) {
      lock(x, 9, 5, 11);
      for (let j = 11; j < 18; j += 3) b(x + 1, j, 3, 1, 'hd');
    }
};
/** Hair and glasses over the head. */
const hairOver = (g, m, y, dir, l) => {
  const b = (x, yy, w, h, c) => g.rect(m(x, w), y + yy, w, h, c);
  const lock = (x, yy, w, h) => {
    b(x, yy, w, h, 'k0');
    b(x + 1, yy, w - 2, h - 1, 'ha');
  };
  if (l.hair === 'spiky') {
    for (const [x, h] of [
      [4, 3],
      [7, 4],
      [10, 4],
      [13, 3],
    ]) {
      b(x, -h + 1, 1, 1, 'k0');
      for (let j = 1; j < h; j++) {
        b(x - j, -h + 1 + j, 1, 1, 'k0');
        b(x + j, -h + 1 + j, 1, 1, 'k0');
        b(x - j + 1, -h + 1 + j, 2 * j - 1, 1, j < 2 ? 'hb' : 'ha');
      }
    }
    b(5, 0, 10, 1, 'ha');
  }
  if (l.hair === 'curly') {
    const P = [[4, 2], [8, 0], [12, 0], [16, 2], [2, 6], [17, 6], ...(dir === 'side' ? [[3, 10]] : [])];
    for (const [x, yy] of P) {
      b(x - 2, yy - 2, 4, 5, 'k0');
      b(x - 3, yy - 1, 6, 3, 'k0');
    }
    for (const [x, yy] of P) {
      b(x - 2, yy - 1, 4, 3, 'ha');
      b(x - 1, yy - 1, 1, 1, 'hb');
    }
    b(4, 2, 12, 2, 'ha');
    for (const [x, yy] of [
      [6, 3],
      [10, 2],
      [13, 4],
      [5, 5],
    ])
      b(x, yy, 2, 1, x & 1 ? 'hd' : 'hb');
  }
  if (l.hair === 'bob' || l.hair === 'long') {
    if (dir === 'front') {
      for (const x of [1, 15]) {
        b(x, 7, 4, 6, 'k0');
        b(x + 1, 6, 2, 6, 'ha');
      }
      b(2, 11, 2, 1, 'hd');
      b(16, 11, 2, 1, 'hd');
      b(5, 6, 10, 1, 'ha');
    } else if (dir === 'side') {
      b(2, 6, 7, 8, 'k0');
      b(3, 5, 5, 8, 'ha');
      b(4, 7, 1, 4, 'hb');
      b(3, 12, 5, 1, 'hd');
    } else {
      const h = l.hair === 'long' ? 21 : 15;
      b(1, 8, 18, h - 8, 'k0');
      b(2, 7, 16, h - 8, 'ha');
      b(2, h - 2, 16, 1, 'hd');
      for (const x of [5, 10, 14]) b(x, 9, 1, h - 12, 'hd');
    }
  }
  if (l.hair === 'tail') {
    if (dir === 'side') {
      b(2, 5, 2, 3, 'r2');
    } else if (dir === 'back') {
      lock(7, 4, 6, 14);
      b(7, 4, 6, 2, 'r2');
      b(9, 8, 1, 7, 'hb');
    } else b(15, 2, 2, 3, 'r2');
  }
  if (l.hair === 'braids') {
    if (dir === 'side') {
      lock(4, 9, 5, 12);
      for (let j = 11; j < 19; j += 3) b(5, j, 3, 1, 'hd');
      b(5, 18, 3, 1, 'r2');
    } else if (dir === 'back')
      for (const x of [1, 14]) {
        lock(x, 9, 5, 12);
        for (let j = 11; j < 18; j += 3) b(x + 1, j, 3, 1, 'hd');
        b(x + 1, 18, 3, 1, 'r2');
      }
    else for (const x of [0, 15]) b(x + 1, 17, 3, 1, 'r2');
  }
  if (l.glasses && dir !== 'back') {
    const ring = (x, w) => {
      b(x, 7, w, 1, 'gf');
      b(x, 11, w, 1, 'gf');
      b(x, 8, 1, 3, 'gf');
      b(x + w - 1, 8, 1, 3, 'gf');
    };
    if (dir === 'front') {
      ring(4, 5);
      ring(11, 5);
      b(9, 9, 2, 1, 'gf');
      b(2, 9, 2, 1, 'gf');
      b(16, 9, 2, 1, 'gf');
    } else {
      b(8, 7, 9, 1, 'gf');
      b(8, 8, 1, 3, 'gf');
      b(12, 8, 1, 2, 'gf');
      b(8, 11, 5, 1, 'gf');
      b(13, 11, 4, 1, 'gf');
      b(4, 8, 4, 1, 'gf');
    }
  }
};
/** A shaved head: skin where the hair would hang, a soft edge under the rest. */
const shaved = (/** @type {string[]} */ rows, /** @type {string} */ dir) =>
  rows.map((row, y) => {
    if (dir === 'back') return y > 10 ? row.replace(/[Hhj]/g, 'F') : row.replace(/h/g, 'H');
    if (y < 5) return row.replace(/h/g, 'H');
    return row.replace(/[Hhj]/g, (_, x) => (y < 8 && (x < 4 || x > 15 || y === 5) ? 'j' : 'F'));
  });

const drawHead = (g, x, y, dir, flip, look) => {
  const mirror = (/** @type {number} */ a, /** @type {number} */ w) => x + (flip ? SPRITE_W - a - w : a);
  g.sprite(look.hair === 'buzz' ? shaved(HEAD[dir], dir) : HEAD[dir], x, y, LEGEND, flip);
  hairOver(g, mirror, y, dir, look);
};

// ---- The whole pupil ----

/** Phases of a step: which legs and which arm. */
const STEPS = {
  stand: ['stand', 'down', 0],
  step1: ['reach', 'forward', 1],
  step2: ['pass', 'middle', 0],
  step3: ['reach', 'back', 1],
  step4: ['pass2', 'middle', 0],
};

/**
 * Draws the pupil; (x, y) = the point between his feet.
 * @param {Pixels} g @param {number} x @param {number} y @param {KFKit} kit @param {SchoolLook} look
 * @param {'side' | 'front' | 'back'} dir @param {number} phase 0 = stands, 1–4 = a step
 * @param {boolean} [flip] looks to the left
 */
export const drawPupil = (g, x, y, kit, look, dir, phase, flip = false) => {
  const left = x - SPRITE_W / 2;
  const top = y - SPRITE_H;
  const shirt = shirtOf(kit);
  const cloth = makeCloth(kit, 10, 8);
  const sleeve = shirt.sleeve || shirt.base || 'c1';
  const shadow = { c1: 'c1d', c2: 'c2d' };
  const trim = trimOf(kit);
  const legend = shirt.shorts ? { ...LEGEND, P: shirt.shorts[0], p: shirt.shorts[1], G: shirt.socks } : LEGEND;
  const [legs, arm, bob] = dir === 'side' ? STEPS[phase ? `step${phase}` : 'stand'] : [phase, '', 0];

  /** Colour of a sleeve pixel: the pattern goes on where it runs around the body. */
  const sleeveColor = (/** @type {number} */ column, /** @type {number} */ row, /** @type {boolean} */ far) => {
    if (kit.pattern === 'hoops') return row % 4 >= 2 ? 'c2' : 'c1';
    if (kit.pattern === 'halves') return far ? 'c2' : 'c1';
    if (shirt.lined && column % 2) return 'c2';
    return sleeve;
  };
  /** One part of the body; the shirt's pixels take their colour from the cloth. */
  const part = (/** @type {string[]} */ rows, /** @type {number} */ ox, /** @type {number} */ oy, /** @type {boolean} */ isTorso) =>
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        const u = i - 5;
        const onBody = isTorso && u >= 0 && u < 10;
        let color = legend[ch];
        if (ch === '1' && onBody && j < 8) color = '';
        else if (ch === '1') color = sleeveColor(i, j, isTorso && i > 10);
        else if (ch === 'c') color = isTorso && j < 3 ? trim : shirt.cuffs || trim;
        else if (shirt.long && (ch === 'F' || ch === 'f') && !(onBody && j < 3)) color = ch === 'f' ? shadow[sleeve] || sleeve : sleeve;
        const px = left + (flip ? SPRITE_W - 1 - (ox + i) : ox + i);
        if (color === '') copyDot(g, px, top + oy + j, cloth, flip ? 9 - u : u, j);
        else if (color) g.dot(px, top + oy + j, color);
      }
    });

  const mirror = (/** @type {number} */ a, /** @type {number} */ w) => left + (flip ? SPRITE_W - a - w : a);
  hairBehind(g, mirror, top + bob, dir, look);
  part(LEGS[dir === 'side' ? 'side' : 'front'][legs], 0, 23, false);
  part(TORSO[dir], 0, 14 + bob, true);
  if (dir === 'side') {
    if (arm === 'forward') g.sprite(['.KK.', 'KNNK', shirt.long ? 'KNNK' : 'KNFK', '.KK.'], left + (flip ? 15 : 1), top + 20, LEGEND, flip);
    const [rows, ax, ay] = ARM[arm];
    part(rows, ax, 14 + ay + bob, false);
  }
  drawHead(g, left, top + bob, dir, flip, look);
};

/** Copies one pixel of the cloth onto the picture. */
const copyDot = (/** @type {Pixels} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {Pixels} */ cloth, u, v) => {
  const i = g.at(x, y);
  if (i < 0) return;
  g.ink[i] = cloth.get(u, v);
  if (g.lighting) g.lamp[i] = 1;
};

/**
 * The portrait for the header and the profile: 34 × 34, the head and the front of the shirt with its number or picture.
 * @param {Pixels} g @param {number} x @param {number} y @param {KFKit} kit @param {SchoolLook} look
 */
export const drawPortrait = (g, x, y, kit, look) => {
  const shirt = shirtOf(kit);
  const cloth = makeCloth(kit, 20, 18);
  const sleeve = shirt.sleeve || shirt.base || 'c1';
  const trim = trimOf(kit);
  g.box(x, y, 34, 34, 'b3', 'k0', true).dither(x + 1, y + 1, 32, 14, 'b4', 5);
  g.clip(x + 1, y + 1, 32, 32, () => {
    const headX = x + 7;
    const shirtY = y + 15;
    const mirror = (/** @type {number} */ a) => headX + a;
    hairBehind(g, mirror, y + 2, 'front', look);
    for (let j = 0; j < 19; j++) {
      const cut = [7, 4, 2, 2, 1, 1][j] || 0; // round shoulders
      for (let i = cut; i < 30 - cut; i++) {
        const px = x + 2 + i;
        if (i === cut || i === 29 - cut || !j) g.dot(px, shirtY + j, 'k0');
        else if (i >= 5 && i < 25) copyDot(g, px, shirtY + j, cloth, i - 5, Math.min(17, j));
        else if (kit.pattern === 'hoops') g.dot(px, shirtY + j, j % 8 >= 4 ? 'c2' : 'c1');
        else if (kit.pattern === 'halves') g.dot(px, shirtY + j, i > 15 ? 'c2' : 'c1');
        else g.dot(px, shirtY + j, shirt.lined && i % 2 ? 'c2' : sleeve);
      }
    }
    g.col(x + 6, shirtY + 6, 13, 'k0').col(x + 27, shirtY + 6, 13, 'k0');
    g.rect(x + 12, shirtY, 10, 3, 'k0').rect(x + 13, shirtY, 8, 2, trim);
    if (look.hair === 'braids') hairBehind(g, mirror, y + 2, 'front', look);
    if (look.hair === 'long')
      for (const lock of [headX + 1, headX + 14])
        g.rect(lock, y + 10, 5, 16, 'k0')
          .rect(lock + 1, y + 10, 3, 15, 'ha')
          .col(lock + 1, y + 14, 8, 'hb');
    drawHead(g, headX, y + 2, 'front', false, look);
    if (/^\d{1,2}$/.test(kit.mark)) drawNumber(g, x + 17, y + 23, kit);
  });
};

/** The number on the chest: light on dark shirts, dark on light ones, with a rim of the other tone. */
const drawNumber = (/** @type {Pixels} */ g, /** @type {number} */ cx, /** @type {number} */ y, /** @type {KFKit} */ kit) => {
  const isClub = kit.pattern === 'club';
  const base = isClub ? CLUB_COLORS[kit.club].a : shirtOf(kit).base || KIT_COLORS[kit.c1];
  const dark = brightness(base) > (isClub ? 170 : 190) && kit.pattern !== 'stripes';
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
  ])
    g.textCenter(kit.mark, cx + dx, y + dy, dark ? 'w' : 'k0');
  g.textCenter(kit.mark, cx, y, dark ? 'k0' : 'w');
};
