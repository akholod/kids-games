// The way to «Острів знань» / «La isla del saber»: the island far away on the sea, and the room «pier» — the end of a wooden jetty with
// a sailing boat at it. No walls here: the cards of the games hang over the sea, the pupil walks on the boards.
import { clearOf, FURNITURE, spreadProps } from './furniture.js';
import { noise } from './pixel.js';
import { cloud, groundTiles, sky, snowcap, sunMoon, water } from './yard.js';

/** @typedef {import('./pixel.js').Pixels} Pixels */

const LIGHTS = ['l1', 'r2', 'l3', 't2', 'q1'];

// ---- The island ----

/** Sizes of the island: half of its width and its height over the water. */
export const ISLAND = {
  tiny: { half: 10, h: 13 },
  small: { half: 32, h: 27 },
  big: { half: 58, h: 45 },
};

/** A small house without an outline (it is far away); (x, y) = the left end of its foot. */
export const house = (/** @type {Pixels} */ g, x, y, w, h, roof, wall = 'n5') => {
  const top = y - h;
  const rise = Math.ceil(w / 2) + 1;
  g.rect(x, top, w, h, wall).darken(x + w - 1, top, 1, h);
  for (let j = 0; j < rise; j++) {
    const half = Math.round(((w + 2) / 2) * ((j + 1) / rise));
    const left = x + Math.floor(w / 2) - half;
    g.row(left, top - rise + j, half * 2 + (w & 1), g.winter && j < rise / 2 ? 'w' : roof);
  }
  g.darken(x - 1, top, w + 2, 1);
  if (h < 3) return;
  const middle = y - h + (h > 5 ? 2 : 1);
  if (w < 7) g.rect(x + ((w - 2) >> 1), middle, 2, 2, 'gl');
  else {
    g.rect(x + 1, middle, 2, 2, 'gl').rect(x + w - 3, middle, 2, 2, 'gl');
    g.rect(x + (w >> 1), y - 3, 2, 3, 'n1');
  }
  g.glow(x + (w >> 1), middle, w - 1, 4);
};

export const roundTree = (/** @type {Pixels} */ g, x, y, r) => {
  g.rect(x, y - 2, 1, 2, 'n1');
  g.ellipse(x, y - 2 - r, r, r, 'g1');
  g.ellipse(x - (r > 2 ? 1 : 0), y - 3 - r, r - 1, r - 1, g.winter ? 'w' : 'g2');
};

/** Red and white; its lamp shines in the evening. */
const lighthouse = (/** @type {Pixels} */ g, x, y, h, w) => {
  for (let j = 0; j < h; j++) {
    const wide = w + (j > h * 0.6 ? 1 : 0);
    g.row(x - (wide >> 1), y - h + j, wide, ((j / Math.max(2, Math.round(h / 5))) | 0) & 1 ? 'w' : 'r2');
    g.darken(x - (wide >> 1) + wide - 1, y - h + j, 1, 1);
  }
  const lamp = Math.max(2, w - 1);
  g.rect(x - (lamp >> 1), y - h - 3, lamp, 3, 'l2').row(x - (w >> 1), y - h, w, 'k2');
  g.row(x - (w >> 1), y - h - 4, w, 'r1').dot(x, y - h - 5, 'r1');
  g.light(x - 2, y - h - 3, 4, 3).glow(x, y - h - 1, h >> 1, (h >> 1) - 1);
};

/** The stadium: a striped roof, people, a goal, floodlights. */
const farStadium = (/** @type {Pixels} */ g, x, y, w, h) => {
  const masts = h + 5;
  for (const at of [x, x + w - 1]) {
    g.col(at, y - masts, masts, 's1');
    g.rect(at - 1, y - masts - 1, 3, w > 20 ? 3 : 2, 'k1').row(at - 1, y - masts, 3, 'l3');
    g.light(at - 1, y - masts - 1, 3, 3).glow(at, y - masts, w > 20 ? 7 : 4);
  }
  g.rect(x + 1, y - h, w - 2, h, 'b1');
  const crowd = ['r2', 'y1', 'w', 'g4', 'q1', 'f2', 'o1'];
  const field = w > 20 ? 4 : 2;
  for (let j = 3; j < h - field; j += 2)
    for (let i = 2 + ((j >> 1) & 1); i < w - 2; i += 2)
      if (noise(i, j) > 0.15) g.dot(x + i, y - h + j, crowd[Math.floor(noise(i + 5, j) * crowd.length)]);
  for (let i = 0; i < w; i++) g.col(x + i, y - h - 1, 3, ((i / 3) | 0) & 1 ? 'r2' : 'w');
  if (g.winter) g.row(x, y - h - 1, w, 'w');
  g.darken(x + 1, y - h + 2, w - 2, 1);
  g.rect(x, y - field, w, field, 'g3').row(x, y - field, w, 'g4');
  g.light(x, y - h - 1, w, h + 1);
  const goal = w > 20 ? 7 : 3;
  const left = x + ((w - goal) >> 1);
  g.rect(left, y - goal + 1, goal, goal - 1, 'k2')
    .row(left, y - goal + 1, goal, 'w')
    .col(left, y - goal + 1, goal - 1, 'w');
  g.col(left + goal - 1, y - goal + 1, goal - 1, 'w');
};

/** A wind wheel on the hill. */
const windWheel = (/** @type {Pixels} */ g, x, y, h) => {
  g.col(x, y - h, h, 'w');
  for (const [dx, dy] of [
    [0, -6],
    [5, 3],
    [-5, 3],
  ])
    g.line(x, y - h, x + dx, y - h + dy, 'w');
  g.dot(x, y - h, 'r2');
};

/**
 * The island, seen from the side; (x, y) = its middle on the water.
 * @param {Pixels} g @param {number} x @param {number} y @param {keyof typeof ISLAND} size
 */
export const farIsland = (g, x, y, size) => {
  const { half } = ISLAND[size];
  const tiles = groundTiles(g);
  const hill = { tiny: 3, small: 6, big: 11 }[size];
  const low = { tiny: 3, small: 5, big: 7 }[size];
  /** The height of the grass at `dx` from the middle. */
  const grassAt = (/** @type {number} */ dx) => {
    const edge = 1 - Math.min(1, Math.abs(dx) / (half - 2)) ** 6;
    return Math.round((low + hill * Math.exp(-(((dx + half * 0.12) / (half * 0.34)) ** 2))) * edge);
  };
  // light water around it, the beach, the grass
  g.dither(x - half - 4, y, half * 2 + 9, size === 'tiny' ? 2 : 4, 'b4', 6);
  for (let dx = -half; dx <= half; dx++) {
    const beach = Math.round((size === 'tiny' ? 2 : 3) * Math.sqrt(1 - (dx / (half + 1)) ** 2));
    g.col(x + dx, y - beach, beach + 1, g.winter && size !== 'tiny' ? 'sn' : 'n5').dot(x + dx, y, 'n4');
    const top = grassAt(dx);
    if (top <= beach) continue;
    g.col(x + dx, y - top, top - beach + 1, tiles.top).dot(x + dx, y - top, tiles.hi);
    if (size !== 'tiny' && dx > 0) g.dither(x + dx, y - top + 2, 1, Math.max(0, top - beach - 1), tiles.mid, 5);
  }
  for (let i = -half - 2; i < half; i += 9) g.row(x + i, y + 1 + ((i / 9) & 1), 6, 'w');

  const on = (/** @type {number} */ dx) => y - grassAt(dx) + 1;
  if (size === 'tiny') {
    lighthouse(g, x - 7, on(-6), 6, 2);
    house(g, x - 4, on(-2), 4, 3, 'r2', 'w');
    house(g, x + 2, on(4), 5, 3, 'b2');
    g.light(x - 4, y - 8, 11, 5);
    return;
  }
  if (size === 'small') {
    lighthouse(g, x - 26, on(-25), 13, 3);
    house(g, x - 13, on(-10), 5, 4, 'b2', 'w');
    house(g, x - 6, on(-5), 7, 5, 'r2');
    roundTree(g, x + 4, on(4), 2);
    house(g, x - 20, y - 4, 5, 4, 'y1', 'w');
    house(g, x - 12, y - 3, 5, 4, 'p1');
    house(g, x - 1, y - 4, 5, 4, 'g1', 'w');
    farStadium(g, x + 9, y - 3, 17, 9);
    return;
  }
  // the back row stands on the hill, the front one near the beach
  windWheel(g, x + 7, on(7), 17);
  lighthouse(g, x - 47, on(-45), 21, 4);
  house(g, x - 31, on(-28), 7, 6, 'b2', 'w');
  roundTree(g, x - 20, on(-20), 3);
  house(g, x - 15, on(-12), 7, 6, 'p1');
  // the school with its clock
  house(g, x - 7, on(-3), 9, 7, 'r2', 'y2');
  g.rect(x - 4, on(-3) - 11, 3, 3, 'w').dot(x - 3, on(-3) - 10, 'k0');
  roundTree(g, x + 13, on(13), 3);
  house(g, x - 39, y - 6, 8, 6, 'y1', 'w');
  house(g, x - 27, y - 4, 7, 6, 'r2');
  roundTree(g, x - 17, y - 4, 2);
  house(g, x - 13, y - 4, 8, 6, 'g1', 'w');
  house(g, x - 2, y - 5, 7, 6, 'o1');
  roundTree(g, x + 9, y - 5, 2);
  farStadium(g, x + 15, y - 5, 29, 14);
  roundTree(g, x + 49, y - 5, 2);
  // its own small jetty
  g.row(x + 1, y - 1, 9, 'n2')
    .col(x + 3, y, 2, 'n1')
    .col(x + 8, y, 2, 'n1');
};

// ---- The boat ----

/** The sailing boat of the yard, `k` times as big, with everything that can be seen from near; y = the waterline. */
const sailBoat = (/** @type {Pixels} */ g, x, y, k, /** @type {boolean} */ festive) => {
  const at = (/** @type {number[][]} */ points) => points.map(([px, py]) => [Math.round(x + px * k), Math.round(y + py * k)]);
  const mast = Math.round(y - 27 * k);
  g.rect(x, mast, k > 1.5 ? 3 : 2, Math.round(23 * k), 'n1').col(x, mast, Math.round(23 * k), 'n2');
  // sails
  g.poly(
    at([
      [2.4, -25],
      [2.4, -7],
      [15, -7],
    ]),
    'w',
    'k0',
  );
  g.poly(
    at([
      [-1.6, -22],
      [-1.6, -7],
      [-11, -7],
    ]),
    'r2',
    'k0',
  );
  if (k > 1.4) {
    // two blue bands follow the edge of the sail; seams
    for (const share of [0.62, 0.72]) {
      const row = Math.round(y - 25 * k + 18 * k * share);
      g.rect(x + 2.4 * k + 1, row, 12.6 * k * share - 2, Math.max(1, Math.round(k * 0.8)), 'b2');
    }
    for (let j = Math.round(4 * k); j < 15 * k; j += 5)
      g.darken(x - 1.6 * k - (j / (15 * k)) * 9 * k + 2, y - 22 * k + j, (j / (15 * k)) * 9 * k - 2, 1);
    g.rect(x + 1, y - 6.4 * k, 15 * k, 2, 'n1'); // the boom
  }
  // a pennant
  g.poly(
    [
      [x + 1, mast],
      [x + 1, mast + 4],
      [x - Math.round(5 * k), mast + 2],
    ],
    'y1',
    'k0',
  );
  g.poly(
    at([
      [-14, -5.5],
      [18, -6],
      [12, 2],
      [-9.5, 2],
    ]),
    'n3',
    'k0',
  );
  const deck = Math.round(y - 5.5 * k);
  g.row(x - 14 * k + 2, deck + 1, 31 * k - 3, 'n5');
  if (k > 1.4) {
    g.row(x - 13 * k + 2, deck + 4, 29.5 * k - 4, 'r1').row(x - 13 * k + 3, deck + 5, 29 * k - 5, 'r1');
    g.row(x - 11 * k + 1, deck + 8, 26 * k - 4, 'n2');
    for (const i of [-6, 1, 8]) g.ellipse(x + i * k, deck + 6, 1, 1, 'gl', 'k0').light(x + i * k - 1, deck + 5, 3, 3);
  }
  if (festive) {
    // lights from the top of the mast to both ends
    for (const [ex, ey] of [
      [-13, -6],
      [17, -6.5],
    ])
      for (let i = 1; i < 9; i++) {
        const [lx, ly] = [x + 1 + ((ex * k) / 9) * i, mast + 3 + ((y + ey * k - mast - 3) / 9) * i];
        g.rect(lx, ly, 2, 2, LIGHTS[i % 5]).light(lx, ly, 2, 2);
      }
  }
  if (g.winter) {
    snowcap(g, Math.round(x - 13 * k), deck, Math.round(8 * k));
    snowcap(g, Math.round(x + 7 * k), deck, Math.round(9 * k));
  }
};

/** White water along a hull. */
const foam = (/** @type {Pixels} */ g, from, to, y) => {
  for (let i = from; i < to; i += 9) g.row(i, y + ((i / 9) & 1), 6, 'w').row(i + 2, y + 2, 5, 'b3');
};

// ---- The jetty ----

const everyPost = (/** @type {number} */ from, /** @type {number} */ to) =>
  Array.from({ length: Math.ceil((to - from) / 38) }, (_, i) => from + i * 38);
/** Posts under a jetty; those of the lowest one stand in the water. */
const posts = (/** @type {Pixels} */ g, /** @type {number[]} */ xs, y, h, inWater = true) => {
  for (const i of xs) {
    g.rect(i, y, 5, h, 'k0')
      .rect(i + 1, y, 3, h - 1, 'n2')
      .col(i + 3, y, h - 1, 'n1');
    if (inWater) g.row(i - 2, y + h - 1, 9, 'w').row(i - 1, y + h + 1, 7, 'b3');
  }
};

/** A narrow walkway on posts: phones, and the upper rows of a tablet; its surface is at y. */
const drawWalkway = (/** @type {Pixels} */ g, x, y, w) => {
  g.box(x - 1, y - 1, w + 2, 7, 'n3').row(x, y, w, 'n5');
  for (let i = x + 7; i < x + w; i += 9) g.col(i, y + 1, 4, 'n1');
  g.row(x, y + 4, w, 'n2');
  if (g.winter) snowcap(g, x, y, w);
};

/** The end of the jetty: broad boards, a beam in front, posts and water below when there is room. */
const drawDeck = (/** @type {Pixels} */ g, y, width, height) => {
  const room = height - y;
  const depth = room > 34 ? 24 : room - 5;
  if (room > 34) posts(g, everyPost(14, width), y + depth + 5, Math.min(13, room - depth - 7));
  g.rect(0, y, width, depth, 'n3');
  for (let i = -6; i < width; i += 15) {
    const tone = noise(i, 6);
    if (tone > 0.66) g.rect(i + 1, y, 14, depth, 'n4').dither(i + 1, y, 14, depth, 'n3', 9);
    else if (tone < 0.25) g.dither(i + 1, y, 14, depth, 'n2', 5);
    g.col(i, y, depth, 'n1');
    for (const j of [3, depth - 4]) g.rect(i + 3, y + j, 1, 1, 'n1').rect(i + 12, y + j, 1, 1, 'n1');
  }
  g.row(0, y - 1, width, 'k0').row(0, y, width, 'n5');
  if (g.winter) {
    g.rect(0, y, width, 3, 'w');
    for (let i = 0; i < width; i++) g.col(i, y + 2, 1 + Math.round(noise(i, 12) * 2 + Math.sin(i / 11)), 'sn');
  }
  g.rect(0, y + depth, width, 5, 'n1').row(0, y + depth, width, 'k0');
  g.row(0, y + depth + 1, width, 'n2').row(0, y + depth + 4, width, 'k0');
};

/** Ropes between the bollards at the edge of the jetty. */
const drawRopes = (/** @type {Pixels} */ g, /** @type {number[]} */ xs, y) => {
  for (let k = 0; k + 1 < xs.length; k++)
    for (let i = xs[k]; i <= xs[k + 1]; i++) {
      const share = (i - xs[k]) / (xs[k + 1] - xs[k]);
      const sag = Math.round(5 * 4 * share * (1 - share));
      g.rect(i, y - 11 + sag, 1, 1, (i >> 1) & 1 ? 'n5' : 'n3').rect(i, y - 10 + sag, 1, 1, 'n1');
    }
  for (const x of xs) {
    g.box(x - 2, y - 13, 5, 14, 'n2').col(x - 1, y - 12, 12, 'n4');
    snowcap(g, x - 2, y - 13, 5);
  }
};

// ---- The room ----

/** A sea bird. */
const gull = (/** @type {Pixels} */ g, x, y, flip = false) =>
  g.sprite(['WW....WW.', '..WWWW...', '...WWO...'], x, y, { W: 'w', O: 'o1' }, flip);

/**
 * The end of the jetty, behind the cards of its games. `walk`: see drawInterior in home/scene.js.
 * @param {Pixels} g @param {{ compact: boolean, festive: boolean, evening: boolean, walk: import('./scene.js').RoomGround }} options
 */
export const drawPier = (g, { compact, festive, evening, walk }) => {
  const { width, height } = g;
  const { lines, stops, left, head, top, bottom, foot, from, to } = walk;
  const deck = compact ? height : lines.at(-1) - 6;
  /** The sea must begin above this. */
  const base = compact ? lines[0] - 12 : deck - 34;
  const above = top - head;
  const beside = width - to;

  // The island goes to the biggest free place: over the cards, else at their left, else behind the pictures.
  const fits = (/** @type {keyof typeof ISLAND} */ size, w, h) => w >= ISLAND[size].half * 2 + 6 && h >= ISLAND[size].h + 2;
  const isOver = above >= 100 || !fits('small', from, base - head);
  let horizon = isOver ? Math.min(base, head + Math.max(ISLAND.big.h, Math.round(above * 0.78)), Math.max(top - 6, head + 20)) : base;
  if (!isOver && !compact) horizon = Math.min(base, Math.round(head + (deck - head) * 0.56));
  const place = isOver ? width - 8 : from - 4;
  const size = fits('big', place, horizon - head + 4) ? 'big' : 'small';
  const islandX = isOver ? (fits('small', width, above + 4) ? Math.round(width * (compact ? 0.5 : 0.44)) : stops[0]) : Math.round(from / 2);

  // the boat lies at the right of the cards; a small one sails near the island when there is no room
  const boatX = Math.round((to + width) / 2) - (compact ? 0 : 4);
  const boatSize = compact
    ? Math.min(2, (beside - 8) / 32, (lines[0] - head - 2) / 28)
    : Math.min(2.4, (beside - 24) / 33, (deck - head - 6) / 29);

  sky(g, width, horizon);
  const sunX = isOver ? width - 26 : beside > 60 ? Math.round(compact ? to + 18 : boatX + beside * 0.22) : from - 18;
  if (above > 24 || !isOver) sunMoon(g, sunX, head + (compact && !isOver ? 12 : 20), !evening);
  const freeSky = horizon - ISLAND[size].h - head;
  if (compact ? isOver && above > 60 : true) cloud(g, Math.round(width * 0.16), head + 12, 0.6);
  if (isOver && freeSky > 40) cloud(g, Math.round(width * 0.62), head + Math.min(44, freeSky - 6), 0.8);
  water(g, 0, horizon, width, height - horizon, 13);
  g.row(0, horizon, width, 'b4').dither(0, horizon + 1, width, 2, 'b3', 8);
  // the sun or the moon on the water
  if (above > 24 || !isOver)
    for (let j = 3; j < 40 && horizon + j < height; j += 3)
      g.row(sunX - 5 + Math.round(noise(j, 2) * 8) - (j >> 3), horizon + j, 4 + (j >> 2), 'su');
  farIsland(g, islandX, horizon + 4, size);
  if (!evening && (above > 24 || !isOver)) {
    if (!compact) gull(g, islandX + ISLAND[size].half + 5, horizon - 30);
    gull(g, islandX - ISLAND[size].half - 6, horizon - 20, true);
  }

  if (compact) {
    const under = height - foot - bottom;
    if (under > 44) {
      const k = Math.min(2.2, (under - 12) / 28);
      const y = height - foot - 8;
      sailBoat(g, width >> 1, y, k, festive);
      foam(g, (width >> 1) - Math.round(15 * k), (width >> 1) + Math.round(16 * k), y + Math.round(2 * k));
    } else if (boatSize >= 1) sailBoat(g, boatX, lines[0] - Math.round(3 * boatSize), boatSize, festive); // behind the walkway
    for (const y of lines) {
      posts(g, everyPost(left + 10, width), y + 5, 14);
      drawWalkway(g, left, y, width - left);
    }
    if (from - left > 22 && (isOver || beside > 60)) FURNITURE.lowLantern[2](g, from - 21, lines[0]);
    return g;
  }

  if (boatSize >= 1.3) {
    sailBoat(g, boatX, deck - 4, boatSize, festive);
    foam(g, boatX - Math.round(14 * boatSize), boatX + Math.round(15 * boatSize), deck - 4 + Math.round(1.4 * boatSize));
  } else sailBoat(g, Math.min(width - 20, islandX + ISLAND[size].half + 34), horizon + 4, 1, festive);
  // the upper rows of a tablet
  for (const y of lines.slice(0, -1)) {
    posts(g, [8, (width >> 1) - 2, width - 13], y + 5, deck - y - 5, false);
    drawWalkway(g, 0, y, width);
  }
  drawDeck(g, deck, width, height);
  const step = width / Math.max(3, Math.round(width / 90));
  const ends = Array.from({ length: Math.round(width / step) + 1 }, (_, i) => clearOf(stops, Math.round(i * step) - 2, 5, width) + 2);
  drawRopes(g, ends, deck);
  const lamp = Math.min(from, beside) < 26 ? 'lowLantern' : 'lantern';
  spreadProps(width > 250 ? [lamp, 'bricks', 'rod', lamp] : [lamp, 'bricks', lamp], 8, width - 8, (draw, x, w) => {
    const free = clearOf(stops, x, w, width);
    g.shadow(Math.round(free + w / 2) + 2, deck + 2, w >> 1, 2);
    draw(g, free, deck + 2);
  });
  return g;
};
