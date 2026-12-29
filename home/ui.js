// Small DOM helpers of the school: elements, pixel icons, the player's portrait and game pictures.
import { PICTURES } from './pictures.js';
import { Pixels } from './pixel.js';
import { drawPortrait, playerColors } from './pupil.js';

/** An element with a class and children; null children are skipped. @returns {HTMLElement} */
export const el = (/** @type {string} */ tag, /** @type {string} */ className, /** @type {(Node | string | null)[]} */ ...children) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children.filter((child) => child !== null && child !== ''));
  return element;
};

/** A canvas shown at `scale` CSS px per pixel. */
export const pixelImage = (
  /** @type {Pixels} */ pixels,
  /** @type {number} */ scale,
  /** @type {{ evening?: boolean, colors?: Record<string, string> }} */ options = {},
) => {
  const canvas = pixels.toCanvas(options);
  canvas.className = 'school-px';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.width = `${pixels.width * scale}px`;
  canvas.style.height = `${pixels.height * scale}px`;
  return canvas;
};

/** A sound of the site (shared/sfx.js); without that file the school is silent. @param {KFSfxName} name @param {KFSfxOptions} [options] */
export const playSound = (name, options) => window.KFSfx?.play(name, options);

const W = { K: 'k0', W: 'w' };
/** @type {Record<string, [string[], Record<string, string>]>} */
const ICONS = {
  coin: [
    [
      '..KKKKKK..',
      '.KYYYYYYK.',
      'KYYWYYYYYK',
      'KYWYOOYYYK',
      'KYWYOYYYOK',
      'KYYYOYYYOK',
      'KYYYOOYYOK',
      'KYYYYYYYOK',
      '.KYYYYOOK.',
      '..KKKKKK..',
    ],
    { ...W, Y: 'y1', O: 'o1' },
  ],
  album: [
    [
      '....KKKKKKK..',
      '....KBBBBBK..',
      '.KKKKKKKBBK..',
      '.KRRRRRKBBKK.',
      '.KRWWWRKBBYK.',
      '.KRWWWRKBBYK.',
      '.KRRWRRKBBYK.',
      '.KRWWWRKBBYK.',
      '.KRRRRRKKKYK.',
      '.KKKKKKKYYYK.',
      '......KKKKKK.',
    ],
    { ...W, R: 'r2', B: 'b2', Y: 'y1' },
  ],
  awards: [
    [
      '..KKKKKKKKK..',
      'KKKYYYYYYYKKK',
      'K.KYWYYYYOK.K',
      'K.KYWYYYYOK.K',
      'KKKYWYYYOOKKK',
      '..KYYYYYOOK..',
      '...KYYYOOK...',
      '....KKOKK....',
      '.....KYK.....',
      '...KKKKKKK...',
      '...KNNNNNK...',
      '...KKKKKKK...',
    ],
    { ...W, Y: 'y1', O: 'o1', N: 'n2' },
  ],
  soundOn: [
    [
      '.....KK......',
      '....KWK...K..',
      '...KWWK....K.',
      'KKKWWWK.K..K.',
      'KWWWWWK..K..K',
      'KWWWWWK..K..K',
      'KWWWWWK..K..K',
      'KKKWWWK.K..K.',
      '...KWWK....K.',
      '....KWK...K..',
      '.....KK......',
    ],
    { K: 'k0', W: 'b2' },
  ],
  soundOff: [
    [
      '.....KK......',
      '....KWK......',
      '...KWWK......',
      'KKKWWWK.R...R',
      'KWWWWWK..R.R.',
      'KWWWWWK...R..',
      'KWWWWWK..R.R.',
      'KKKWWWK.R...R',
      '...KWWK......',
      '....KWK......',
      '.....KK......',
    ],
    { K: 'k0', W: 's2', R: 'r1' },
  ],
  /** Opens something under the button. */
  open: [['KKKKKKKKK', '.KKKKKKK.', '..KKKKK..', '...KKK...', '....K....'], W],
  door: [
    [
      '.KKKKKKKKK.',
      '.KBBBBBBBK.',
      '.KBRRRRRBK.',
      '.KBRYYYRBK.',
      '.KBRYYYRBK.',
      '.KBRYYYRBK.',
      '.KBRRRRRBK.',
      '.KBRRRWRBK.',
      '.KBRRRRRBK.',
      '.KBRRRRRBK.',
      '.KBRRRRRBK.',
      'KKKKKKKKKKK',
    ],
    { ...W, B: 'n3', R: 'r2', Y: 'y1' },
  ],
  play: [['KK.......', 'KWKK.....', 'KWWWKK...', 'KWWWWWKK.', 'KWWWWWWWK', 'KWWWWWKK.', 'KWWWKK...', 'KWKK.....', 'KK.......'], W],
  back: [
    [
      '....KK......',
      '...KWK......',
      '..KWWKKKKKK.',
      '.KWWWWWWWWWK',
      'KWWWWWWWWWWK',
      '.KWWWWWWWWWK',
      '..KWWKKKKKK.',
      '...KWK......',
      '....KK......',
    ],
    W,
  ],
  // ---- the pointers and the map: the places outside, the school, arrows, a folded map ----
  school: [
    [
      '.......K.......',
      '......KRK......',
      '....KKRRRKK....',
      '..KKRRRRRRRKK..',
      'KKRRRRRRRRRRRKK',
      '.KNNNNNNNNNNNK.',
      '.KNBBNKKKNBBNK.',
      '.KNBBNKWKNBBNK.',
      '.KNNNNKKKNNNNK.',
      '.KNBBNNNNNBBNK.',
      '.KNBBNKKKNBBNK.',
      '.KNNNNKDKNNNNK.',
      '.KKKKKKKKKKKKK.',
    ],
    { ...W, R: 'r1', N: 'n5', B: 'b2', D: 'r2' },
  ],
  stadium: [
    [
      'KKKKKKKKKKKKKKK',
      'KWRRWWRRWWRRWWK',
      'KWKKKKKKKKKKKWK',
      'KRKGSGSGSGSGKRK',
      'KRKSGSGSGSGSKRK',
      'KWKGSGSGSGSGKWK',
      'KWKSGSKKKSGSKWK',
      'KRKGSKWWWKSGKRK',
      'KRKSKWWKWWKSKRK',
      'KWKGKWKKKWKGKWK',
      'KWKSKWWKWWKSKWK',
      'KKKGGKWWWKGGKKK',
      'GGGGGGKKKGGGGGG',
    ],
    { ...W, R: 'r2', G: 'g2', S: 's3' },
  ],
  ark: [
    [
      '......KKK......',
      '.....KRRRK.....',
      '....KRRRRRK....',
      '...KKKKKKKKK...',
      '....KNBNNNK....',
      '....KNBNNNK....',
      'KK..KNNNNNK..KK',
      'KHKKKKKKKKKKKHK',
      'KHNNNNNNNNNNNHK',
      '.KHHBHHBHHBHHK.',
      '..KHHHHHHHHHK..',
      '.WWKKKKKKKKKWW.',
      'W.WWW..WW..WWW.',
    ],
    { ...W, R: 'r1', N: 'n4', H: 'n2', B: 'b3' },
  ],
  horreo: [
    [
      '....KKKKKKK....',
      '...KRRRRRRRK...',
      '..KRRRRRRRRRK..',
      '.KRRRRRRRRRRRK.',
      'KKKKKKKKKKKKKKK',
      '..KYNYNYNYNYK..',
      '..KNBNKKKNBNK..',
      '..KNBNKHKNBNK..',
      '..KNNNKHKNNNK..',
      '.KKKKKKKKKKKKK.',
      '..KSK.....KSK..',
      '..KSK.....KSK..',
      '..KKK.....KKK..',
    ],
    { ...W, R: 'r1', N: 'n3', H: 'n1', B: 'b3', Y: 'y1', S: 's3' },
  ],
  pier: [
    [
      '.......KK......',
      '......KHKK.....',
      '.....KKHKWK....',
      '....KRKHKWWK...',
      '...KRRKHKWWWK..',
      '..KRRRKHKWWWWK.',
      '.KKKKKKHKKKKKK.',
      '......KHK......',
      'KKKKKKKKKKKKKKK',
      'KNNNNNNNNNNNNNK',
      '.KHHHHHHHHHHHK.',
      '..KKKKKKKKKKK..',
      'WWW..WWWW..WWW.',
    ],
    { ...W, R: 'r2', N: 'n4', H: 'n2' },
  ],
  map: [
    [
      'KKK....KKKK....',
      'KGGKKKKYYYYKKKK',
      'KGGGYYKYYYYKGGK',
      'KGGYYYKYRYRKGGK',
      'KGYYYYKYYRYKYGK',
      'KYYYBBKYRYRKYYK',
      'KYBBBBKBYYYKYYK',
      'KBBYYYKBBBYKYYK',
      'KBYYGGKYYBBKBYK',
      'KYYGGGKYYYBKBBK',
      'KKKKGGKYYYYKBBK',
      '....KKKKKKKKKKK',
    ],
    { ...W, G: 'g3', Y: 'n5', B: 'b2', R: 'r1' },
  ],
  'to-up': [['...K...', '..KKK..', '.KKKKK.', 'KKKKKKK'], W],
  'to-down': [['KKKKKKK', '.KKKKK.', '..KKK..', '...K...'], W],
  'to-right': [['K...', 'KK..', 'KKK.', 'KKKK', 'KKK.', 'KK..', 'K...'], W],
  'to-left': [['...K', '..KK', '.KKK', 'KKKK', '.KKK', '..KK', '...K'], W],
  star: [
    ['....K....', '...KYK...', 'KKKYYYKKK', 'KYYYYYYYK', '.KYYYYYK.', '.KYYYYYK.', 'KYYYKYYYK', 'KYK.K.KYK', '.K.....K.'],
    { K: 'k0', Y: 'y1' },
  ],
  starEmpty: [
    ['....K....', '...KSK...', 'KKKSSSKKK', 'KSSSSSSSK', '.KSSSSSK.', '.KSSSSSK.', 'KSSSKSSSK', 'KSK.K.KSK', '.K.....K.'],
    { K: 's1', S: 's3' },
  ],
  review: [['..WWW..W', '.W...W.W', 'W.....WW', 'W....WWW', 'W.......', 'W.....W.', '.W...W..', '..WWW...'], W],
};

/** CSS px per pixel of a picture: a whole number of device pixels, whatever the scene has. */
export const crisp = (/** @type {number} */ px) => Math.max(1, Math.floor(px * devicePixelRatio)) / devicePixelRatio;

/** An icon at the pixel size of the scene. */
export const icon = (/** @type {string} */ name, /** @type {number} */ scale) => {
  const [rows, legend] = ICONS[name];
  return pixelImage(new Pixels(Math.max(...rows.map((row) => row.length)), rows.length).sprite(rows, 0, 0, legend), scale);
};

/** The player's portrait: a square of `side` pixels, head and shoulders. */
export const portrait = (
  /** @type {KFKit} */ kit,
  /** @type {SchoolLook} */ look,
  /** @type {number} */ scale,
  /** @type {number} */ side,
) => {
  // the picture's own frame is one pixel: the button around it has one already
  const g = new Pixels(34, 34);
  drawPortrait(g, 0, 0, kit, look);
  const size = Math.min(32, side);
  const left = 1 + ((32 - size) >> 1);
  return pixelImage(g.cut(left, 1, size, size), scale, { colors: playerColors(kit, look) });
};

/** A game that has no picture yet: a ball on the grass. */
const plainPicture = (/** @type {Pixels} */ g, /** @type {number} */ x, /** @type {number} */ y) => {
  g.fade(x, y, 48, 24, 'b3', 'b4');
  g.rect(x, y + 24, 48, 12, 'g3')
    .dither(x, y + 28, 48, 8, 'g2', 6)
    .row(x, y + 24, 48, 'g4');
  g.ellipse(x + 24, y + 19, 9, 9, 'w', 'k0').ellipse(x + 24, y + 19, 3, 3, 'k0');
  for (const [dx, dy] of [
    [-7, -3],
    [7, -3],
    [-4, 6],
    [4, 6],
    [0, -8],
  ])
    g.rect(x + 23 + dx, y + 18 + dy, 2, 2, 'k0');
};
/** A game that is only announced: something under a cloth. */
const coveredPicture = (/** @type {Pixels} */ g, /** @type {number} */ x, /** @type {number} */ y) => {
  g.rect(x, y, 48, 36, 's2').dither(x, y, 48, 36, 's1', 5);
  g.poly(
    [
      [x + 6, y + 35],
      [x + 8, y + 7],
      [x + 24, y + 2],
      [x + 40, y + 7],
      [x + 42, y + 35],
    ],
    'p1',
    'k0',
  );
  for (const [top, bottom] of [
    [14, 12],
    [21, 20],
    [30, 29],
    [36, 36],
  ])
    g.line(x + top, y + 8, x + bottom, y + 33, 'p0');
  g.textCenter('?', x + 24, y + 15, 'y1').row(x + 7, y + 33, 35, 'p2');
};

/** The picture of a game in a wooden frame, 50 × 38. */
export const gamePicture = (/** @type {SchoolGame | null} */ game, /** @type {number} */ scale) => {
  const g = new Pixels(50, 38);
  const draw = !game?.playable ? coveredPicture : PICTURES[game.slug]?.draw || plainPicture;
  g.clip(1, 1, 48, 36, () => draw(g, 1, 1));
  g.box(0, 0, 50, 38, null, 'n2');
  return pixelImage(g, scale);
};

/** The part of a game's picture that says what it is, `width` × `height` pixels around its `middle`. */
export const smallPicture = (
  /** @type {SchoolGame} */ game,
  /** @type {number} */ scale,
  /** @type {number} */ width,
  /** @type {number} */ height,
) => {
  const g = new Pixels(48, 36);
  const picture = PICTURES[game.slug];
  (picture?.draw || plainPicture)(g, 0, 0);
  const [w, h] = [Math.min(48, width), Math.min(36, height)];
  const [x, y] = picture?.middle || [24, 19];
  const inside = (/** @type {number} */ from, /** @type {number} */ room) => Math.max(0, Math.min(room, Math.round(from)));
  return pixelImage(g.cut(inside(x - w / 2, 48 - w), inside(y - h / 2, 36 - h), w, h), scale);
};

/** One short line about a game; games without one show their own description. */
export const shortText = (/** @type {SchoolGame} */ game, /** @type {SchoolLang} */ lang) =>
  PICTURES[game.slug]?.short[lang] || game.desc || '';
