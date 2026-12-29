// What lies behind the school and its yard: sun, clouds, mountains, hills with a village, a balloon. The world is wider than a screen,
// so everything has its own place across it; nothing is stretched. Two pictures: a sea with a far shore behind the yard (lying screens)
// and a valley behind the meadow (standing ones).
import { house, roundTree } from './pier.js';
import { noise } from './pixel.js';
import { cloud, peaks, sky, sunMoon } from './yard.js';

/** @typedef {import('./pixel.js').Pixels} Pixels */
/**
 * Draws a thing that moves by itself: `draw(g, k)` = its picture number k; the first one belongs to the baked scene.
 * @typedef {(box: { x: number, y: number, w: number, h: number, count: number, every: number }, draw: (g: Pixels, k: number) => void) => void} Animate
 */

const clamp = (/** @type {number} */ v, /** @type {number} */ low, /** @type {number} */ high) => Math.min(high, Math.max(low, v));

/** The crest of a row of hills at x. @param {number} y0 @param {number} amp @param {number} seed */
const crest = (y0, amp, seed) => (/** @type {number} */ x) =>
  Math.round(y0 + Math.sin(x / 37 + seed) * amp + Math.sin(x / 17 + seed * 2.3) * amp * 0.4);

/** One row of hills from `x0` to `x1`, down to `foot`. @param {Pixels} g @param {(x: number) => number} at its crest */
const ridge = (g, x0, x1, foot, at, color, edge) => {
  for (let x = x0; x < x1; x++) {
    const y = at(x);
    g.col(x, y, foot - y, color).dot(x, y, edge);
    if (x & 1) g.dot(x, y + 1, edge);
  }
};

/** A wood on a crest: round tops close together. */
const wood = (/** @type {Pixels} */ g, x0, x1, at) => {
  for (let x = x0; x < x1; x += 4) {
    const r = 2 + Math.round(noise(x, 21) * 1.4);
    const y = at(x) - r + 2;
    g.ellipse(x, y, r, r, 'g1');
    g.ellipse(x - 1, y - 1, r - 1, r - 1, g.winter ? 'w' : 'g2');
  }
};

/** Houses far away, each `[dx, width, height, roof, wall]`. */
const village = (/** @type {Pixels} */ g, x, at, /** @type {[number, number, number, string, string?][]} */ houses) => {
  for (const [dx, w, h, roof, wall] of houses) house(g, x + dx, at(x + dx + (w >> 1)) + 2, w, h, roof, wall);
};

/** A church with a pointed tower. */
const church = (/** @type {Pixels} */ g, x, at) => {
  const y = at(x) + 2;
  house(g, x + 3, y, 9, 6, 'r1', 'w');
  g.rect(x - 1, y - 12, 5, 12, 'w').darken(x + 3, y - 12, 1, 12);
  g.poly(
    [
      [x - 2, y - 12],
      [x + 1, y - 18],
      [x + 4, y - 12],
    ],
    g.winter ? 'sn' : 'r1',
  );
  g.rect(x, y - 9, 2, 3, 'gl').glow(x + 1, y - 8, 4);
};

/** A strip of a field on a hill, lying along its slope. */
const field = (/** @type {Pixels} */ g, x, w, down, h, at, color, line) => {
  for (let i = 0; i < w; i++) {
    const y = at(x + i) + down + Math.round(i * 0.08);
    g.col(x + i + (down >> 1), y, h, (i >> 1) % 3 ? color : line);
  }
};

/** Sheep on a far meadow. */
const sheep = (/** @type {Pixels} */ g, at, /** @type {number[]} */ xs) => {
  if (g.winter) return;
  for (const x of xs) {
    const y = at(x) + 5 + (x % 4);
    g.rect(x, y - 2, 4, 2, 'w')
      .dot(x + (x & 1 ? 4 : -1), y - 2, 'k0')
      .dot(x, y, 'k0')
      .dot(x + 3, y, 'k0');
  }
};

/** A hot-air balloon, 19 × 27; (x, y) = the middle of its ball. */
const balloon = (/** @type {Pixels} */ g, x, y) => {
  g.line(x - 5, y + 7, x - 2, y + 14, 'n1').line(x + 5, y + 7, x + 2, y + 14, 'n1');
  g.ellipse(x, y, 9, 9, 'k0');
  g.poly(
    [
      [x - 7, y + 6],
      [x + 7, y + 6],
      [x + 3, y + 11],
      [x - 3, y + 11],
    ],
    'k0',
  );
  g.ellipse(x, y, 8, 8, 'r2');
  g.ellipse(x, y, 5, 8, 'y1');
  g.ellipse(x, y, 2, 8, 'r2');
  g.poly(
    [
      [x - 5, y + 7],
      [x + 5, y + 7],
      [x + 2, y + 10],
      [x - 2, y + 10],
    ],
    'o1',
  );
  g.row(x - 7, y + 1, 15, 'w').row(x - 7, y + 2, 15, 'b2');
  g.darken(x + 4, y - 7, 5, 15, 9);
  g.row(x - 4, y - 5, 2, 'y2');
  g.box(x - 3, y + 13, 7, 5, 'n3').row(x - 2, y + 14, 5, 'n5');
  if (g.winter) g.row(x - 3, y - 9, 7, 'w').row(x - 5, y - 8, 10, 'w');
  g.glow(x, y + 7, 8, 8);
};

/** The light of the sun (in the evening of the moon) on the water. */
export const glitter = (/** @type {Pixels} */ g, x, y, h) => {
  for (let j = 0; j < h; j += 2) {
    const w = 3 + Math.round(noise(j, 5) * 5 + j / 4);
    g.row(x - (w >> 1) + Math.round(noise(5, j) * 4 - 2), y + j, w, 'su');
  }
};

/** Where the sun stands: in the first view, beside the school. */
export const sunX = (/** @type {SchoolPlan} */ { building, view, shape }) => {
  const right = building.x + building.width;
  return right + (shape === 'tall' ? 118 : clamp(Math.round((view.w - right) * 0.72), 22, 88));
};

/** Lying screens: the sky, the mountains and the far shore over the sea. */
export const farShore = (/** @type {Pixels} */ g, /** @type {SchoolPlan} */ plan, /** @type {Animate} */ animate) => {
  const { width, yard, margin } = plan;
  const { x, sea } = yard;
  sky(g, width, sea);
  sunMoon(g, sunX(plan), clamp(margin.top + 16, 42, 48));

  // how much room there is between the buttons and the sea
  const free = sea - margin.top - 4;
  const k = clamp(free / 60, 0.72, 1.5);
  for (const [dx, up, size] of [
    [118, 0.86, 0.55],
    [206, 0.66, 0.8],
    [388, 0.8, 0.6],
    [452, 0.95, 0.45],
  ])
    cloud(g, x + dx, Math.round(sea - free * up) + 3, size);

  const mountain = (/** @type {number} */ dx, /** @type {number} */ h, /** @type {number} */ l, /** @type {number} */ r) => [
    x + dx,
    Math.round(sea - h * k),
    Math.round(l * k),
    Math.round(r * k),
  ];
  peaks(
    g,
    [
      ...(plan.building.x > 60
        ? [
            [26, Math.round(sea - 30 * k), 26, 28],
            [52, Math.round(sea - 21 * k), 20, 24],
          ]
        : []), // left of the school
      mountain(4, 40, 34, 32),
      mountain(36, 27, 24, 30),
      mountain(238, 32, 32, 30),
      mountain(300, 30, 30, 34),
      mountain(268, 48, 36, 34),
      mountain(408, 34, 34, 30),
      mountain(476, 38, 30, 30),
      mountain(442, 52, 40, 36),
    ],
    sea,
  );
  const far = crest(sea - 11, 4, 1.2);
  const near = crest(sea - 6, 2.4, 2);
  ridge(g, 0, width, sea + 1, far, g.winter ? 'h3' : 'h1', g.winter ? 'w' : 'h1');
  wood(g, x + 88, x + 132, near);
  wood(g, x + 226, x + 262, near);
  wood(g, x + 352, x + 392, near);
  ridge(g, 0, width, sea + 1, near, g.winter ? 'sm' : 'g1', g.winter ? 'w' : 'g2');
  village(g, x, near, [
    [44, 5, 4, 'r2', 'w'],
    [51, 6, 5, 'o1'],
    [59, 5, 4, 'r1', 'w'],
    [70, 5, 3, 'b2', 'w'],
    [214, 5, 4, 'r1', 'w'],
    [221, 6, 4, 'r2'],
  ]);
  roundTree(g, x + 66, near(x + 66) + 1, 2);

  const [bx, by] = [x + 356, Math.round(sea - Math.max(free * 0.62, 27))];
  animate({ x: bx - 10, y: by - 11, w: 21, h: 32, count: 2, every: 9 }, (at, n) => balloon(at, bx, by + n));
};

/** Standing screens: a valley with mountains at the right of the school and behind it; `foot` = where the meadow begins. */
export const valley = (/** @type {Pixels} */ g, /** @type {SchoolPlan} */ plan, foot, /** @type {Animate} */ animate) => {
  const { width, building } = plan;
  const x = building.x + building.width;
  sky(g, width, foot - 20);
  sunMoon(g, sunX(plan), 58);
  const free = foot - 60;
  const k = clamp(free / 170, 0.85, 1.35);
  const height = (/** @type {number} */ up) => Math.round(foot - free * up);
  cloud(g, x + 34, height(0.86), 0.9);
  cloud(g, x + 196, height(0.93), 0.75);
  cloud(g, x + 254, height(0.66), 0.55);

  const base = foot - 24;
  const mountain = (/** @type {number} */ dx, /** @type {number} */ h, /** @type {number} */ l, /** @type {number} */ r) => [
    x + dx,
    Math.round(base - h * k),
    Math.round(l * k),
    Math.round(r * k),
  ];
  peaks(
    g,
    [mountain(6, 58, 44, 40), mountain(104, 50, 38, 42), mountain(58, 88, 54, 52), mountain(206, 44, 40, 40), mountain(262, 70, 50, 50)],
    base,
  );
  cloud(g, x + 118, height(0.5), 0.7); // before the mountains

  const [far, middle, near] = [crest(foot - 46, 7, 0.6), crest(foot - 32, 6, 3.1), crest(foot - 17, 5, 5.2)];
  const snow = g.winter;
  ridge(g, 0, width, foot + 4, far, snow ? 'h3' : 'h1', snow ? 'w' : 'h1');
  wood(g, x + 20, x + 66, middle);
  wood(g, x + 206, x + 268, middle);
  ridge(g, 0, width, foot + 4, middle, snow ? 'sm' : 'h2', snow ? 'w' : 'g3');
  if (!snow) {
    field(g, x + 92, 26, 4, 7, middle, 'y1', 'o1');
    field(g, x + 122, 22, 5, 6, middle, 'g3', 'g2');
  }
  village(g, x + 150, middle, [
    [0, 6, 5, 'r2', 'w'],
    [9, 7, 5, 'o1'],
    [34, 6, 5, 'r1', 'w'],
    [43, 7, 4, 'b2', 'w'],
  ]);
  church(g, x + 170, middle);
  wood(g, x + 2, x + 30, near);
  wood(g, x + 118, x + 150, near);
  ridge(g, 0, width, foot + 4, near, snow ? 'sn' : 'g2', snow ? 'w' : 'g4');
  village(g, x + 62, near, [
    [0, 8, 6, 'r2', 'w'],
    [12, 9, 7, 'r1'],
  ]);
  roundTree(g, x + 57, near(x + 57) + 1, 3);
  roundTree(g, x + 88, near(x + 88) + 1, 3);
  roundTree(g, x + 236, near(x + 236) + 1, 3);
  roundTree(g, x + 243, near(x + 243) + 1, 2);
  sheep(g, near, [x + 175, x + 184, x + 197, x + 262]);

  // a window as wide as the yard has the school in its middle: there is less sky at the right
  const [bx, by] = [Math.min(x + 158, width - 16), height(0.68)];
  animate({ x: bx - 10, y: by - 11, w: 21, h: 32, count: 2, every: 9 }, (at, n) => balloon(at, bx, by + n));
};
