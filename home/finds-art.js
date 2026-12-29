// The pictures of the coins and gifts on the map: a golden coin with a star that turns now and then, a present with a bow, the same
// present when it can be opened: the lid dances over the light inside. They are lit like the pupil: seen in the evening, too. Everything has a dark outline: snow, grass and
// furniture lie behind it.
import { FIND_SIZE } from './finds.js';
import { Pixels } from './pixel.js';

/** The coin: [half of its width, up by px, glint 0–2] of every picture. It rests, shines, turns once around. */
const COIN = [
  [6, 0, 0],
  [6, 0, 0],
  [6, 0, 0],
  [6, 0, 0],
  [6, 0, 1],
  [6, 0, 2],
  [5, 1, 0],
  [3, 1, 0],
  [1, 1, 0],
  [3, 1, 0],
  [5, 1, 0],
];
/** The open present: [the lid is up by px, its left end is lower (or higher) by px, which sparks]. */
const READY = [
  [2, 1, 0],
  [3, 0, 1],
  [2, -1, 2],
  [1, 0, 3],
];
/** How many pictures each of them has. */
export const FIND_PICTURES = { coin: COIN.length, gift: 1, ready: READY.length };

/** The star on the coin by half of its width. @type {Record<number, string[]>} */
const STARS = {
  6: ['...W...', '..WWW..', 'WWWWWWW', '.WWWWW.', '.WWWWW.', '.WW.WW.', '.W...W.'],
  5: ['..W..', '..W..', 'WWWWW', '.WWW.', '.WWW.', 'WW.WW', 'W...W'],
  3: ['.', 'W', 'W', 'W', 'W', 'W', '.'],
};

const LID = [
  '..KKKK...KKKK..',
  '.KYYYYK.KYYYYK.',
  '.KYOOYYKYYOOYK.',
  '..KYYYYOYYYYK..',
  'KKKKKKYYYKKKKKK',
  'KLLLLLYYYLLLLPK',
  'KPPPPPOOOPPPPDK',
  'KKKKKKKKKKKKKKK',
];
const BOX = [
  'KKKKKKKKKKKKK',
  'KDDDDOOODDDDK',
  'KPLPPYYYPPPDK',
  'KPLPPYYYPPPDK',
  'KPLPPYYYPPPDK',
  'KPPPPYYYPPPDK',
  'KPPPPYYYPPPDK',
  'KDDDDOOODDDDK',
  'KKKKKKKKKKKKK',
];
const COLORS = { K: 'k0', W: 'w', Y: 'y1', O: 'o1', L: 'p2', P: 'p1', D: 'p0' };
/** Sparks around the open present, one place per picture. */
const SPARKS = [
  [1, 2],
  [15, 1],
  [1, 11],
  [15, 10],
];

/** Dots on the ground under it. */
const shadow = (/** @type {Pixels} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ half) => {
  for (let i = -half; i <= half; i += 2) g.dot(x + i, y, 'k0');
};

const drawCoin = (/** @type {Pixels} */ g, /** @type {number} */ picture) => {
  const [half, up, glint] = COIN[picture];
  const y = 7 - up;
  shadow(g, 6, g.height - 2, Math.min(4, half));
  if (half === 1) {
    // its edge
    g.rect(5, y - 6, 3, 13, 'k0')
      .rect(4, y - 5, 5, 11, 'k0')
      .rect(5, y - 5, 3, 11, 'o1')
      .col(5, y - 4, 9, 'y2');
    return;
  }
  g.ellipse(6, y, half, 6, 'o1', 'k0').ellipse(6, y, half - 1, 5, 'y1', 'o1');
  // light from the upper left
  for (let j = -4; j <= 1; j++) {
    const x = 6 - Math.round((half - 1) * Math.sqrt(1 - (j * j) / 27));
    g.dot(x, y + j, 'y2');
  }
  g.row(6 - Math.max(1, half - 4), y - 5, Math.max(2, half - 2), 'y2');
  const star = STARS[half];
  const left = 6 - (star[0].length >> 1);
  g.sprite(star, left + (half > 3 ? 1 : 0), y - 2, { W: 'o1' }).sprite(star, left, y - 3, { W: 'w' });
  // a white stripe runs over it
  if (glint)
    for (let j = -4; j <= 4; j++) {
      const x = (glint === 1 ? 5 : 10) - Math.round(j / 2);
      if (Math.hypot(x - 6, j) < 5) g.dot(x, y + j, 'w');
      if (Math.hypot(x - 5, j) < 5) g.dot(x + 1, y + j, 'w');
    }
};

/** The parts of a present for its small show when it is opened (home/show.js). @param {Pixels} g @param {number} x @param {number} y */
export const drawBox = (g, x, y) => {
  g.sprite(BOX, x, y, COLORS);
};
/** @param {Pixels} g @param {number} x @param {number} y @param {number} [tilt] its left end is lower by so many px */
export const drawLid = (g, x, y, tilt = 0) => {
  for (let i = 0; i < LID[0].length; i++)
    g.sprite(
      LID.map((row) => row[i]),
      x + i,
      y - Math.round(((i - 7) * tilt) / 7),
      COLORS,
    );
};

const drawGift = (/** @type {Pixels} */ g, /** @type {number[] | null} */ open) => {
  const top = g.height - BOX.length;
  drawBox(g, 2, top);
  if (!open) {
    drawLid(g, 1, top - LID.length + 1);
    return;
  }
  const [up, tilt, sparks] = open;
  // light comes out of it
  g.rect(2, top - up - 1, 13, up + 2, 'k0').rect(3, top - up - 1, 11, up + 2, 'l2');
  g.rect(5, top - up - 1, 7, up + 2, 'l3').row(3, top + 1, 11, 'l1');
  drawLid(g, 1, top - LID.length + 1 - up, tilt);
  for (const [i, [x, y]] of SPARKS.entries()) {
    const near = (i + sparks) % 4;
    if (near === 0) g.row(x - 1, y, 3, 'l3').col(x, y - 1, 3, 'l3');
    else if (near === 1) g.dot(x, y, 'l2');
  }
};

/** @param {'coin' | 'gift'} kind @param {number} picture 0 … FIND_PICTURES - 1 @param {boolean} isReady a gift that can be opened */
export const drawFind = (kind, picture, isReady) => {
  const { w, h } = FIND_SIZE[kind];
  const g = new Pixels(w, h);
  g.lighting = true;
  if (kind === 'coin') drawCoin(g, picture);
  else drawGift(g, isReady ? READY[picture] : null);
  return g;
};

/** The same present with a white edge, a sticker for the game that opens it: 17 × 18. */
export const drawGiftMark = () => {
  const g = new Pixels(17, 18);
  const edge = Object.fromEntries(Object.keys(COLORS).map((letter) => [letter, 'w']));
  const draw = (/** @type {number} */ x, /** @type {number} */ y, /** @type {Record<string, string>} */ colors) =>
    g.sprite(BOX, x + 1, y + LID.length - 1, colors).sprite(LID, x, y, colors);
  for (const [x, y] of [
    [0, 1],
    [2, 1],
    [1, 0],
    [1, 2],
  ])
    draw(x, y, edge);
  draw(1, 1, COLORS);
  return g;
};
