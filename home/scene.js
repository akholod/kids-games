// The picture of the school, drawn from its plan (home/places.js). It is painted once per screen size, language and season;
// what moves by itself comes back as small patches. Room interiors use the same furniture, spread wider.
import { clearOf, FURNITURE, spreadProps } from './furniture.js';
import { farShore, glitter, sunX, valley } from './landscape.js';
import { drawPier, farIsland, ISLAND } from './pier.js';
import { noise, Pixels } from './pixel.js';
import { beach, beachDepth, besideSchool, kite, playground, pondside, quayside, yardEnd } from './playground.js';
import {
  ark,
  boat,
  bush,
  clock,
  earth,
  fir,
  fog,
  grass,
  groundTiles,
  horreo,
  island,
  snowcap,
  snowman,
  stadium,
  tree,
  water,
} from './yard.js';

/** The floor strip of a room in the school. */
const FLOOR = 6;
const WALL = 3;
const LIGHTS = ['l1', 'r2', 'l3', 't2', 'q1'];

// ---- Rooms ----

/**
 * wall, dot: wallpaper and its pattern; panel: the lower wall and its boards; floor: colour, joints, front edge;
 * hang: [prop, place 0–1 across the room, lower by px, only in rooms at least … and at most … high];
 * stand: [prop, place 0–1]. The left third belongs to the resident (home/residents-art.js); BY_RESIDENT = right behind him;
 * inside: furniture of the opened room, left to right.
 * @typedef {object} RoomStyle
 * @property {string} wall
 * @property {string} dot
 * @property {[string, string]} [panel]
 * @property {[string, string, string]} floor
 * @property {boolean} [tiles]
 * @property {boolean} [bunting]
 * @property {[string, number, number, number?, number?][]} [hang]
 * @property {[string, number][]} [stand]
 * @property {{ hang: string[], stand: string[] }} inside
 */

/** @see RoomStyle */
const BY_RESIDENT = -1;

/** @type {Record<string, RoomStyle>} */
const STYLES = {
  lab: {
    wall: 't2',
    dot: 't1',
    panel: ['t1', 't0'],
    floor: ['s3', 's2', 'w'],
    tiles: true,
    hang: [
      ['flower', 0.03, 1, 70],
      ['labshelf', 0.46, 2],
    ],
    stand: [['terrarium', 1]],
    inside: { hang: ['window', 'flasks', 'flower', 'flasks', 'window'], stand: ['skeleton', 'micro', 'terrarium', 'skeleton'] },
  },
  library: {
    wall: 'n4',
    dot: 'n3',
    floor: ['r1', 'r0', 'r2'],
    hang: [['abc', 0.4, 1, 70]],
    stand: [
      ['shelfA', 1],
      ['armchair', BY_RESIDENT],
    ],
    inside: { hang: ['window', 'abc', 'clockp', 'abc', 'window'], stand: ['shelfA', 'armchair', 'shelfB', 'shelfA'] },
  },
  globe: {
    wall: 'b1',
    dot: 'b2',
    panel: ['b0', 'k0'],
    floor: ['n3', 'n2', 'n4'],
    hang: [
      ['map', 0.05, 1],
      ['balloon', 0.97, 0],
    ],
    stand: [['bigglobe', 0.75]],
    inside: { hang: ['balloon', 'map', 'window', 'map', 'balloon'], stand: ['bigglobe', 'compass', 'lowshelf', 'bigglobe'] },
  },
  english: {
    wall: 'q2',
    dot: 'w',
    panel: ['q1', 'r2'],
    floor: ['b2', 'b1', 'b3'],
    bunting: true,
    hang: [['greeting', 0.5, 9, 60]],
    stand: [['phonebox', 0.97]],
    inside: { hang: ['abc', 'hi', 'window', 'abc', 'hi'], stand: ['phonebox', 'bus', 'lowshelf', 'phonebox'] },
  },
  math: {
    wall: 'y2',
    dot: 'w',
    panel: ['o1', 'y1'],
    floor: ['n3', 'n2', 'n4'],
    hang: [
      ['board', 0.05, 1, 70],
      ['smallboard', 0.53, 1, 56, 69],
      ['tinyboard', 0.53, 1, 0, 55],
    ],
    stand: [['blocks', 0.97]],
    inside: { hang: ['window', 'board', 'abacus', 'board', 'window'], stand: ['blocks', 'pencils', 'lowshelf', 'blocks'] },
  },
  art: {
    wall: 'n5',
    dot: 'n4',
    panel: ['t2', 't1'],
    floor: ['s3', 's2', 'w'],
    hang: [
      ['painting', 0.1, 1],
      ['hands', 0.85, 2],
    ],
    stand: [
      ['easel', 0.08],
      ['paints', 0.95],
    ],
    inside: { hang: ['painting', 'hands', 'window', 'painting', 'hands'], stand: ['easel', 'paints', 'lowshelf', 'easel'] },
  },
  music: {
    wall: 'p2',
    dot: 'q2',
    panel: ['p1', 'p0'],
    floor: ['n3', 'n2', 'n4'],
    hang: [['notes', 0.3, 1]],
    stand: [
      ['piano', 0.03],
      ['guitar', 0.97],
    ],
    inside: { hang: ['notes', 'window', 'clockp', 'window', 'notes'], stand: ['piano', 'drum', 'guitar', 'piano'] },
  },
  computer: {
    wall: 's3',
    dot: 's2',
    panel: ['b2', 'b1'],
    floor: ['s2', 's1', 's3'],
    hang: [['code', 0.12, 2]],
    stand: [
      ['robot', 0.06],
      ['screens', 0.96],
    ],
    inside: { hang: ['code', 'window', 'clockp', 'window', 'code'], stand: ['robot', 'screens', 'lowshelf', 'screens'] },
  },
  hall: {
    wall: 'w',
    dot: 's3',
    panel: ['g2', 'g1'],
    floor: ['s3', 's2', 'w'],
    inside: { hang: ['window', 'notice', 'clockp', 'notice', 'window'], stand: ['cups', 'lowshelf', 'cups', 'lowshelf'] },
  },
  stadium: {
    wall: 'b1',
    dot: 'b2',
    panel: ['b2', 'b0'],
    floor: ['g2', 'g1', 'g3'],
    inside: { hang: ['shirts', 'tactics', 'shirts'], stand: ['goalp', 'ballbag', 'cups', 'goalp'] },
  },
  horreo: {
    wall: 'n3',
    dot: 'n2',
    panel: ['n2', 'n1'],
    floor: ['s2', 's1', 's3'],
    inside: { hang: ['corn', 'window', 'corn', 'window', 'corn'], stand: ['gaita', 'cheese', 'hay', 'gaita'] },
  },
  ark: {
    wall: 'n2',
    dot: 'n1',
    panel: ['n1', 'n0'],
    floor: ['n3', 'n2', 'n4'],
    inside: { hang: ['porthole', 'porthole', 'porthole', 'porthole', 'porthole'], stand: ['elephant', 'hay', 'cheese', 'hay'] },
  },
};
/** The hall's cabinet and board: the front door is at its right (lying screens) or at its left (standing ones). */
const HALL_BY_DOOR = {
  side: { hang: [['notice', 0.72, -4]], stand: [['cups', 0.05]] },
  front: { hang: [['notice', 0.45, -6]], stand: [['cups', 0.97]] },
};
const styleOf = (/** @type {string} */ id) => STYLES[id] || STYLES.library;

/** Wallpaper, lower panel, skirting board and floor: the shell of every room. */
const drawShell = (/** @type {Pixels} */ g, x, y, w, h, /** @type {RoomStyle} */ style, floorH) => {
  const f = y + h - floorH;
  g.rect(x, y, w, h, style.wall);
  for (let j = 5; j < h - floorH - 8; j += 9) for (let i = (j / 9) & 1 ? 3 : 9; i < w; i += 12) g.row(x + i, y + j, 2, style.dot);
  if (style.panel) drawPanel(g, x, f - 16, w, 14, style.panel);
  g.rect(x, f - 3, w, 3, 'n1').row(x, f - 3, w, 'n3');
  const [color, joint, edge] = style.floor;
  g.rect(x, f, w, floorH, color);
  if (style.tiles && floorH > 8) {
    for (let j = 0; j < floorH; j += 12)
      for (let i = (j / 12) & 1 ? 12 : 0; i < w; i += 24) g.rect(x + i, f + j, Math.min(12, w - i), Math.min(12, floorH - j), edge);
  } else {
    for (let j = 0; j < floorH; j += 12)
      for (let i = (j / 12) & 1 ? 6 : 1; i < w; i += 13) g.col(x + i, f + j + 1, Math.min(11, floorH - j - 1), joint);
  }
  g.row(x, f, w, edge);
};

/** Boards on the lower wall. */
const drawPanel = (/** @type {Pixels} */ g, x, y, w, h, [color, gap]) => {
  g.rect(x, y, w, h, color);
  for (let i = 3; i < w; i += 7) g.col(x + i, y + 1, h - 1, gap);
  g.row(x, y, w, 'w');
};

/** Flags on a string. */
const drawBunting = (/** @type {Pixels} */ g, x, y, w) => {
  for (let i = 0; i < w; i += 8) {
    const top = y + Math.round(Math.sin(i / 14) * 2);
    g.row(x + i, top, 8, 'k1');
    g.poly(
      [
        [x + i + 1, top + 1],
        [x + i + 6, top + 1],
        [x + i + 3, top + 6],
      ],
      ['r1', 'w', 'b1'][(i / 8) % 3],
    );
  }
};

/** Coloured lights along a ledge. */
const drawGarland = (/** @type {Pixels} */ g, x, y, w) => {
  for (let i = 0; i < w; i += 5) {
    const top = y + 1 + ((i / 5) & 1);
    g.row(x + i, y, Math.min(5, w - i), 'g1');
    g.rect(x + i, top, 2, 2, LIGHTS[(i / 5) % 5]).light(x + i, top, 2, 2);
  }
};

/** A room of the school seen from the side, lit inside. */
const drawRoom = (
  /** @type {Pixels} */ g,
  /** @type {SchoolPlan} */ plan,
  /** @type {SchoolSpot} */ spot,
  /** @type {boolean} */ festive,
) => {
  const { x, y, w, h } = spot;
  const style = styleOf(spot.id);
  const { hang, stand } = spot.id === 'hall' ? HALL_BY_DOOR[plan.door.side ? 'side' : 'front'] : style;
  const under = y + 17 + (h > 66 ? 3 : 0); // under the sign
  g.clip(x, y, w, h, () => {
    drawShell(g, x, y, w, h, style, FLOOR);
    if (style.bunting) drawBunting(g, x + 2, y + 17, w - 4);
    for (const [name, share, lower, minH = 0, maxH = 99] of /** @type {RoomStyle['hang']} */ (hang)) {
      const [propW, , draw] = FURNITURE[name];
      if (h >= minH && h <= maxH) draw(g, x + 2 + Math.round((w - 4 - propW) * share), under + lower);
    }
    for (const [name, share] of /** @type {RoomStyle['stand']} */ (stand)) {
      const [propW, , draw] = FURNITURE[name];
      const left = share === BY_RESIDENT ? Math.floor(w / 4 - 14) : 1 + Math.round((w - 2 - propW) * share);
      draw(g, x + left, y + h - FLOOR);
    }
    if (festive) drawGarland(g, x + 1, y, w - 2);
    // walls and ceiling throw a soft shadow into the room
    g.darken(x, y, w, 3, 12)
      .darken(x, y + 3, 3, h - 3, 9)
      .darken(x + w - 2, y + 3, 2, h - 3, 7);
  });
  g.light(x, y, w, h);
};

/** A cell that waits for its room: a loft with boxes and a round window. */
const drawLoft = (/** @type {Pixels} */ g, { x, y, w, h }) => {
  const f = y + h - FLOOR;
  g.clip(x, y, w, h, () => {
    g.rect(x, y, w, h, 'n2');
    for (let i = 5; i < w; i += 9) g.col(x + i, y, h - FLOOR, 'n1');
    g.rect(x, f, w, FLOOR, 'n3').row(x, f, w, 'n4');
    FURNITURE.porthole[2](g, x + (w >> 1) - 9, y + 12);
    for (const [left, up, size] of [
      [6, 0, 14],
      [20, 0, 11],
      [9, 14, 11],
      [w - 22, 0, 15],
    ])
      g.box(x + left, f - up - size, size, size, 'n4').row(x + left + 1, f - up - (size >> 1), size - 2, 'n5');
    g.darken(x, y, w, h, 5);
  });
  g.light(x, y, w, h);
};

// ---- The building ----

/** One flight of stairs between two points, with a handrail. */
const drawFlight = (/** @type {Pixels} */ g, [x0, y0], [x1, y1], /** @type {boolean} */ behind) => {
  const steps = Math.abs(y1 - y0) / 4;
  for (let k = 0; k <= steps; k++) {
    const x = Math.round(x0 + ((x1 - x0) * k) / steps);
    const y = Math.round(y0 + ((y1 - y0) * k) / steps);
    g.box(x - 5, y, 11, 5, behind ? 'n2' : 'n3').row(x - 4, y + 1, 9, behind ? 'n3' : 'n5');
  }
  g.line(x0 + Math.sign(x1 - x0) * 2, y0 - 13, x1, y1 - 12, behind ? 'r0' : 'r1', 2);
};

const drawStairwell = (/** @type {Pixels} */ g, /** @type {SchoolPlan} */ plan) => {
  const { x, w } = plan.stairs;
  const top = plan.building.top + WALL;
  const bottom = plan.building.ground - WALL;
  g.rect(x, top, w, bottom - top, 'n5');
  for (let y = top + 4; y < bottom; y += 8) for (let i = (y >> 3) & 1 ? 2 : 8; i < w; i += 12) g.row(x + i, y, 4, 'n4');
  for (let floor = 1; floor < plan.floors; floor++) {
    const { y } = plan.lines[floor];
    g.rect(x, y, w, 4, 'n2')
      .row(x, y, w, 'n4')
      .darken(x, y + 4, w, 3, 9);
    // no room for the tower on the roof: the school clock hangs over the upper stairs
    if (floor === plan.floors - 1 && !hasClockTower(plan)) clock(g, x + (w >> 1), y - 29, 6);
    else g.box(x + (w >> 1) - 6, y - 34, 13, 11, 'sk1', 'n1').rect(x + (w >> 1) - 5, y - 27, 11, 3, g.winter ? 'sn' : 'g3');
  }
  for (const { kind, points } of plan.links) {
    if (kind !== 'stairs') continue;
    drawFlight(g, points[1], points[2], true);
    drawFlight(g, points[0], points[1], false);
  }
  for (let floor = 1; floor < plan.floors; floor++) g.rect(x, plan.lines[floor].y, 13, 3, 'n3').row(x, plan.lines[floor].y, 13, 'n5');
  g.rect(x, plan.lines[0].y, w, FLOOR, 's3').row(x, plan.lines[0].y, w, 'w');
  g.darken(x, top, w, 3, 12)
    .darken(x, top, 3, bottom - top, 7)
    .light(x, top, w, bottom - top);
};

/** The tiled roof; a low school has a plain ledge instead. */
const drawRoof = (/** @type {Pixels} */ g, /** @type {SchoolPlan} */ plan) => {
  const { x: left, width, top } = plan.building;
  const tall = plan.shape === 'tall';
  const h = Math.min(20, top - (tall ? plan.bar : 2)) - 3;
  if (h < 6) {
    g.box(left - 2, top - 4, width + 4, 5, 'n4').row(left - 1, top - 3, width + 2, 'n5');
    if (g.winter) drawSnow(g, left - 2, top - 6, width + 4, 2);
    return;
  }
  const x = left - 2;
  const w = width + 4;
  const y = top - h - 3;
  const slope = (/** @type {number} */ j) => 18 - Math.round((18 * j) / h);
  g.poly(
    [
      [x, y + h],
      [x + 18, y],
      [x + w - 19, y],
      [x + w - 1, y + h],
    ],
    'r1',
    'k0',
  );
  for (let j = 1; j < h; j++) {
    const from = x + slope(j) + 1;
    const to = x + w - slope(j) - 2;
    if (j % 4 === 0) g.row(from, y + j, to - from + 1, 'r0');
    else
      for (let i = from; i <= to; i++) {
        if ((i + ((j >> 2) & 1) * 3) % 6 === 0) g.dot(i, y + j, 'r0');
        else if (j % 4 === 1) g.dot(i, y + j, 'r2');
      }
  }
  g.box(x - 2, y + h, w + 4, 4, 'n4');
  if (g.winter) drawSnow(g, x + 16, y, w - 32, h * 0.45);
  if (hasClockTower(plan)) drawClockTower(g, left + Math.round(width * (tall ? 0.5 : 0.36)), top, tall);
};

/** The tower must stay below the buttons at the top edge. */
const hasClockTower = (/** @type {SchoolPlan} */ { shape, building, bar }) => building.top - bar >= (shape === 'tall' ? 40 : 30);

const drawClockTower = (/** @type {Pixels} */ g, /** @type {number} */ x, /** @type {number} */ top, /** @type {boolean} */ tall) => {
  if (tall) {
    const y = top - 3;
    g.box(x - 12, y - 22, 24, 23, 'n5').darken(x + 6, y - 21, 5, 21, 10);
    clock(g, x, y - 11, 7);
    g.poly(
      [
        [x - 16, y - 22],
        [x, y - 36],
        [x + 16, y - 22],
      ],
      'r2',
      'k0',
    ).row(x - 9, y - 27, 19, 'r1');
    snowcap(g, x - 8, y - 28, 17);
  } else {
    const y = top - 3;
    g.box(x - 10, y - 17, 21, 17, 'n5');
    clock(g, x, y - 9, 6);
    g.poly(
      [
        [x - 14, y - 16],
        [x, y - 27],
        [x + 14, y - 16],
      ],
      'r2',
      'k0',
    ).row(x - 7, y - 20, 15, 'r1');
    snowcap(g, x - 7, y - 21, 15);
  }
};

/** Snow on a roof: a ragged blanket. */
const drawSnow = (/** @type {Pixels} */ g, x, y, w, depth) => {
  for (let i = 0; i < w; i++) {
    const d = Math.max(1, Math.round(depth + Math.sin((i + x) / 7) * 1.6 + noise(i, x) * 2));
    g.col(x + i, y, d, 'w').dot(x + i, y + d - 1, 'sn');
    if (noise(i, 3) > 0.93) g.col(x + i, y + d, 2, 'sn');
  }
};

/** An open doorway in every inner wall. */
const drawDoorways = (/** @type {Pixels} */ g, /** @type {SchoolPlan} */ plan) => {
  const { building, room, stairs } = plan;
  for (const { id, y } of plan.lines) {
    if (!id.startsWith('floor')) continue;
    let x = building.x + WALL;
    while (x < building.x + building.width - WALL) {
      x += x === stairs.x ? stairs.w : room.w;
      if (x >= building.x + building.width - WALL - 1) break;
      g.rect(x - 1, y - 37, WALL + 2, 37, 'k0')
        .rect(x, y - 36, WALL, 36, 'n1')
        .col(x + 1, y - 36, 36, 'n0');
      g.row(x - 1, y, WALL + 2, 'n4').light(x - 1, y - 37, WALL + 2, 38);
      x += WALL;
    }
  }
};

/** The front door: in the side wall next to the yard, or in the middle of the hall above the steps. */
const drawFrontDoor = (/** @type {Pixels} */ g, /** @type {SchoolPlan} */ plan) => {
  const { x, y, side } = plan.door;
  const { hall } = plan.places;
  if (side) {
    g.rect(x - 1, y - 42, WALL + 3, 42, 'k0')
      .rect(x, y - 41, WALL + 2, 41, 'b4')
      .light(x, y - 41, WALL + 2, 41);
    g.box(x - 1, y - 47, 15, 5, 'r2').row(x, y - 46, 13, 'o1');
    snowcap(g, x, y - 47, 13);
    const leaf = hall.x + hall.w - 13;
    g.box(leaf, y - 41, 12, 42, 'r1')
      .box(leaf + 2, y - 37, 8, 13, 'gl', 'r0')
      .box(leaf + 2, y - 20, 8, 16, null, 'r0');
    g.rect(leaf + 2, y - 22, 2, 2, 'y1').light(leaf, y - 41, 12, 42);
    return;
  }
  g.box(x - 12, y - 38, 24, 39, 'n1')
    .rect(x - 10, y - 36, 20, 36, g.winter ? 'sn' : 'g3')
    .rect(x - 10, y - 36, 20, 16, 'sk3');
  g.box(x - 14, y - 37, 5, 38, 'r1').box(x + 9, y - 37, 5, 38, 'r1');
  g.rect(x - 9, y, 18, plan.building.ground - y + 4, 's3')
    .row(x - 9, y + 3, 18, 'w')
    .row(x - 9, y + 6, 18, 's2');
};

/** Where the New Year tree stands: clear of the cups and of the door. */
const treeX = (/** @type {SchoolPlan} */ plan) => {
  const { hall } = plan.places;
  return plan.door.side ? hall.x + Math.round(hall.w * 0.56) : Math.round((plan.door.x + 12 + hall.x + hall.w - 28) / 2);
};

// ---- The yard ----

/** A trodden way: steps from the hall or a path to the quay. */
const drawPath = (/** @type {Pixels} */ g, /** @type {SchoolPlan} */ plan, /** @type {SchoolLink} */ link) => {
  const [color, line] = g.winter ? ['s2', 's1'] : ['n5', 'n4'];
  const { dk } = groundTiles(g);
  const highest = link.kind === 'steps' ? plan.building.ground : 0;
  for (let k = 0; k + 1 < link.points.length; k++) {
    const [[ax, ay], [bx, by]] = [link.points[k], link.points[k + 1]].sort((a, b) => a[1] - b[1]);
    for (let y = Math.max(ay, highest); y <= by + 2; y++) {
      const x = Math.round(ax + ((bx - ax) * (y - ay)) / (by - ay || 1));
      g.row(x - 8, y, 17, color).dot(x - 9, y, dk);
      g.dot(x + 9, y, dk);
      if ((y & 3) === 0) g.row(x - 7, y, 15, line);
    }
    if (by - ay < 2) g.rect(Math.min(ax, bx) - 8, ay - 3, Math.abs(bx - ax) + 17, 7, color);
  }
};

const drawQuay = (/** @type {Pixels} */ g, /** @type {SchoolPlan} */ plan) => {
  const { y, x0 } = plan.lines.at(-1);
  const x = Math.max(0, x0 - 12);
  ark(g, plan.places.ark.stand, y - 1);
  g.box(x, y, plan.width - x + 2, 6, 'n3').row(x + 1, y + 1, plan.width - x, 'n4');
  for (let i = x + 5; i < plan.width; i += 6) g.col(i, y + 1, 4, 'n1');
  const post = plan.shape === 'tall' ? 9 : 5;
  for (let i = x + 8; i < plan.width; i += 20) g.rect(i, y + 6, 4, post, 'k0').rect(i + 1, y + 6, 2, post - 1, 'n2');
  snowcap(g, x + 1, y, plan.width - x - 1);
};

/** @typedef {{ x: number, y: number, size: 'tiny' | 'small' }} Isle */

/**
 * Where the island of the pier's game shows on the sea: between the ark and the pier, on standing screens left of the path to the pier,
 * where the beach ends; null = no room. Until there is a game a misty one lies behind the sign.
 * @param {SchoolPlan} plan @param {number} signW @returns {Isle | null}
 */
const isleOf = ({ shape, width, places, yard, meadows }, signW) => {
  const { ark: ship, pier } = places;
  const between = (/** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ y, /** @type {Isle['size']} */ size) =>
    to - from >= ISLAND[size].half * 2 ? { x: Math.round((from + to) / 2), y, size } : null;
  if (shape === 'tall') return { x: meadows[1].x1 + 64 - ISLAND.small.half, y: yard.sea + 7, size: 'small' };
  const from = ship.x + ship.w;
  // the small one is as high as the sign, the tiny one lies lower, beside the boat
  const sign = Math.min(width - signW - 3, pier.stand - (signW >> 1));
  return between(from, sign - 4, yard.sea + 10, 'small') ?? between(from - 1, pier.x + 14, yard.sea + 11, 'tiny');
};

/** The yard at the side of the school: a meadow, behind it the quay and the sea. */
const drawYardBeside = (/** @type {Pixels} */ g, /** @type {SchoolPlan} */ plan, /** @type {Isle | null} */ isle) => {
  const { width } = plan;
  // the meadow goes on at the left of a school that makes room for the walking buttons
  const yard = plan.building.x > 8 ? { ...plan.yard, x: 0, w: width } : plan.yard;
  const ground = plan.lines[0].y;
  const { top, hi, mid } = groundTiles(g);
  if (!isle) island(g, width - 26, yard.sea + 4, 0.8);
  water(g, yard.x, yard.sea, yard.w, yard.y - yard.sea + 12);
  glitter(g, sunX(plan), yard.sea + 2, yard.y - yard.sea - 3);
  if (isle) farIsland(g, isle.x, isle.y, isle.size);
  else fog(g, width - 62, yard.sea - 18, 64, 22);
  grass(g, yard.x, yard.y + 10, yard.w, ground - yard.y);
  g.dither(yard.x, ground - 20, yard.w, 22, mid, 4);
  for (let x = yard.x; x < width; x++) {
    const bump = Math.round(Math.sin(x / 15));
    g.col(x, yard.y + 9 + bump, 3, top).dot(x, yard.y + 9 + bump, hi);
  }
};

/** The yard below the school: a meadow, a beach, the sea. */
const drawYardBelow = (/** @type {Pixels} */ g, /** @type {SchoolPlan} */ plan, /** @type {Isle | null} */ isle) => {
  const { width, height, yard, building } = plan;
  const line = plan.lines.find(({ id }) => id === 'yard').y;
  const shore = line + 22;
  grass(g, 0, yard.y, width, line - yard.y + 20);
  g.dither(0, line - 22, width, 26, groundTiles(g).mid, 4);
  water(g, 0, shore, width, height - shore);
  const cove = beachDepth(...coveOf(plan));
  for (let x = 0; x < width; x++) {
    const wave = Math.round(Math.sin(x / 9));
    const deep = cove(x);
    const sand = 3 + deep + Math.min(deep, 8);
    g.col(x, shore + deep + wave - sand, sand, g.winter ? 'sn' : 'n5').dot(x, shore + deep + wave, 'w');
    if (deep) g.dither(x, shore + deep + wave - 3, 1, 3, g.winter ? 'sm' : 'n4', 6).dot(x, shore + deep + wave + 2, 'b4');
  }
  if (isle) farIsland(g, isle.x, isle.y, isle.size);
  else {
    island(g, width - 24, shore + 14, 0.7);
    fog(g, width - 66, shore + 1, 68, 20);
  }
  bush(g, 9, building.ground + 12, 12);
  if (width > 250) {
    tree(g, 14, building.ground + 50, 0.9);
  }
  if (g.winter) snowman(g, width > 250 ? 30 : width - 12, building.ground + (width > 250 ? 60 : 72));
};

/** The beach of a standing screen: from the first path to the island. @returns {[number, number]} */
const coveOf = (/** @type {SchoolPlan} */ { meadows }) => [meadows[0].x0 - 2, meadows[1].x1 - 14];

const drawOutside = (
  /** @type {Pixels} */ g,
  /** @type {SchoolPlan} */ plan,
  /** @type {Isle | null} */ isle,
  /** @type {import('./landscape.js').Animate} */ animate,
) => {
  const { width, height, building, yard, meadows } = plan;
  const { ground } = building;
  const tall = plan.shape === 'tall';
  if (tall) {
    valley(g, plan, ground, animate);
    drawYardBelow(g, plan, isle);
  } else {
    farShore(g, plan, animate);
    drawYardBeside(g, plan, isle);
  }
  drawQuay(g, plan);
  for (const link of plan.links) if (link.kind !== 'stairs') drawPath(g, plan, link);
  const [first, second] = meadows;
  const quay = plan.lines.at(-1).y;
  playground(g, first, animate);
  pondside(g, second, animate);
  if (tall) {
    beach(g, first.x0, first.y + 22);
    quayside(g, quay, { buoy: first.x0 + 14, rod: first.x0 + 46, crates: first.x0 + 174 });
    kite(g, Math.max(first.x1 + 14, building.x + building.width + 30), ground - 74, [second.x0 + 58, first.y - 43], animate);
  } else {
    quayside(g, quay, { buoy: first.x1 - 12, rod: first.x1 + 16, crates: second.x1 + 22 });
    kite(g, first.x1 + 14, Math.max(plan.margin.top + 14, yard.sea - 44), [first.x1 - 12, quay - 18], animate);
  }
  yardEnd(g, width, first.y);
  if (!tall && building.x > 60) besideSchool(g, building.x, first.y);
  drawLandmark(g, plan, 'stadium');
  drawLandmark(g, plan, 'horreo');
  if (tall) return;
  earth(g, yard.x + 2, plan.lines[0].y, width - yard.x, height - plan.lines[0].y);
  earth(g, 0, ground, building.x + building.width + 4, height - ground);
  g.rect(0, ground, building.x + building.width + 4, 3, 's2').row(0, ground, building.x + building.width + 4, g.winter ? 'w' : 's3');
};

const drawLandmark = (/** @type {Pixels} */ g, /** @type {SchoolPlan} */ plan, /** @type {string} */ id) => {
  const { stand, line, w } = plan.places[id];
  const y = plan.lines.find((l) => l.id === line).y + 1;
  if (id === 'stadium') stadium(g, stand, y, w);
  else horreo(g, stand, y);
};

// ---- Signs ----

/** Where the board with the name hangs: its middle and top. @returns {[number, number]} */
const signPoint = (/** @type {SchoolPlan} */ plan, /** @type {SchoolSpot} */ spot) => {
  const ground = plan.lines.find(({ id }) => id === spot.line).y;
  const tall = plan.shape === 'tall';
  if (spot.id === 'stadium') return [spot.stand, ground - 57];
  if (spot.id === 'horreo') return [spot.stand, ground + (tall ? 4 : -15)];
  if (spot.id === 'ark') return [spot.stand, ground - 17];
  if (spot.id === 'pier') return [spot.stand, ground - (tall ? 37 : 42)];
  return [spot.stand, spot.y + 1];
};

const SIGN_H = 14;
/** Capitals with an accent need one row more above. */
const ACCENTED = /[ÁÉÍÓÚ]/;

/**
 * The wooden board with the name of a place. Kept inside the scene, not inside the canvas it is drawn on: that may be a small patch.
 * @param {Pixels} g @param {SchoolPlan} plan @param {SchoolSpot} spot @param {string} text @param {'plain' | 'chosen' | 'soon'} tone
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
const drawSign = (g, plan, spot, text, tone) => {
  const [cx, y] = signPoint(plan, spot);
  const w = g.textWidth(text) + 9;
  const x = Math.max(3, Math.min(plan.width - w - 3, Math.round(cx - w / 2)));
  const [board, light, dark] = { plain: ['n5', 'w', 'n4'], chosen: ['y1', 'y2', 'o1'], soon: ['s3', 'w', 's2'] }[tone];
  g.box(x, y, w, SIGN_H, board, 'k0', true)
    .row(x + 2, y + 1, w - 4, light)
    .row(x + 1, y + 12, w - 2, dark);
  g.text(text, x + 5, y + (ACCENTED.test(text) ? 5 : 4), 'k0').light(x, y, w, SIGN_H);
  return { x, y, w, h: SIGN_H };
};

const LOOP = ['..###..#', '.#...#.#', '#.....##', '#....###', '#.......', '#.....#.', '.#...#..', '..###...'];

/** The red tag «🔁 3»: tasks to review. */
export const drawBadge = (/** @type {number} */ due) => {
  const text = due > 99 ? '99+' : String(due);
  const w = 16 + new Pixels(1, 1).textWidth(text);
  const g = new Pixels(w, 13);
  g.box(0, 0, w, 13, 'r2', 'k0', true)
    .row(2, 1, w - 4, 'o1')
    .row(1, 11, w - 2, 'r1');
  g.sprite(LOOP, 3, 3, { '#': 'w' }).text(text, 13, 3, 'w').light(0, 0, w, 13);
  return g;
};

/** Where the tag of a place hangs: under the sign of a room, on the upper corner of a sign outside. @returns {[number, number]} */
export const badgePoint = (/** @type {SchoolPlan} */ plan, /** @type {SchoolSpot} */ spot, /** @type {number} */ w) => {
  const [, y] = signPoint(plan, spot);
  const outside = spot.kind === 'yard' || spot.kind === 'quay';
  return [Math.min(plan.width - w - 2, spot.x + spot.w - w - 1), outside ? y - 11 : y + SIGN_H];
};

/** The place the pupil is at: corner brackets and a yellow sign. Returns the patch and its place on the scene. */
export const drawChoice = (/** @type {SchoolPlan} */ plan, /** @type {string} */ id, /** @type {string} */ title) => {
  const spot = plan.places[id];
  const outside = spot.kind === 'yard' || spot.kind === 'quay';
  const box = outside
    ? { x: spot.x - 4, y: spot.y - 2, w: spot.w + 8, h: spot.h + 4 }
    : { x: spot.x - 1, y: spot.y - 1, w: spot.w + 2, h: spot.h + 2 };
  const g = new Pixels(box.w, box.h);
  g.lighting = true;
  g.moved(-box.x, -box.y, () => {
    if (outside) drawBrackets(g, spot.x - 1, spot.y, spot.w + 2, spot.h);
    else drawBrackets(g, spot.x + 1, spot.y + 1, spot.w - 2, spot.h - 2);
    if (title && id !== 'hall') drawSign(g, plan, spot, title, 'chosen');
  });
  return { ...box, pixels: g };
};

const drawBrackets = (/** @type {Pixels} */ g, x, y, w, h) => {
  for (const [cx, cy, right, down] of [
    [x, y, 1, 1],
    [x + w - 1, y, -1, 1],
    [x, y + h - 1, 1, -1],
    [x + w - 1, y + h - 1, -1, -1],
  ])
    for (let i = 0; i < 8; i++) {
      g.dot(cx + right * i, cy, 'l3');
      g.dot(cx + right * i, cy - down, 'k0');
      g.dot(cx + right * i, cy + down, 'l1');
      g.dot(cx, cy + down * i, 'l3');
      g.dot(cx - right, cy + down * i, 'k0');
      if (i) g.dot(cx + right, cy + down * i, 'l1');
    }
};

/** Things that stand in front of the path to the quay (lying screens): drawn again over the pupil. */
export const drawInFront = (
  /** @type {SchoolPlan} */ plan,
  /** @type {(id: string) => string} */ titleOf,
  /** @type {boolean} */ winter,
) =>
  plan.shape === 'tall'
    ? []
    : ['stadium', 'horreo'].map((id) => {
        const spot = plan.places[id];
        const base = plan.lines.find((line) => line.id === spot.line).y;
        const box = { x: spot.x - 12, y: base - 68, w: spot.w + 24, h: 72 };
        const g = new Pixels(box.w, box.h, winter);
        g.moved(-box.x, -box.y, () => {
          drawLandmark(g, plan, id);
          if (id === 'stadium') drawSign(g, plan, spot, titleOf(id), 'plain');
        });
        return { ...box, pixels: g };
      });

// ---- The whole picture ----

/**
 * A patch of the scene that moves by itself: `count` pictures, a new one every `every` ticks.
 * @typedef {{ x: number, y: number, w: number, h: number, count: number, every: number, picture: (k: number) => Pixels }} Mover
 */

/** A mover drawn over what the scene shows there now. @returns {Mover} */
const makeMover = (/** @type {Pixels} */ g, { x, y, w, h, count, every }, /** @type {(g: Pixels, k: number) => void} */ draw) => {
  const left = Math.max(0, Math.round(x));
  const top = Math.max(0, Math.round(y));
  // one that is outside of the scene has nothing to show, and must not break the school
  const box = { x: left, y: top, w: Math.max(0, Math.min(w, g.width - left)), h: Math.max(0, Math.min(h, g.height - top)) };
  const behind = g.cut(box.x, box.y, box.w, box.h);
  const picture = (/** @type {number} */ k) => {
    const patch = behind.cut(0, 0, box.w, box.h);
    patch.moved(-box.x, -box.y, () => draw(patch, k));
    return patch;
  };
  return { ...box, count, every, picture };
};

/**
 * Draws the school.
 * @param {SchoolPlan} plan
 * @param {{ titleOf: (id: string) => string, winter: boolean, tree: boolean, pierOpen: boolean }} options titleOf: capitals for the
 *   signs; pierOpen: the pier has a game
 * @returns {{ pixels: Pixels, movers: Mover[], signs: Record<string, { x: number, y: number, w: number, h: number }> }}
 */
export const drawSchool = (plan, { titleOf, winter, tree: festive, pierOpen }) => {
  const g = new Pixels(plan.width, plan.height, winter);
  const { building, places } = plan;
  const rooms = Object.values(places).filter(({ kind }) => kind === 'room' || kind === 'hall');
  const isle = pierOpen ? isleOf(plan, g.textWidth(titleOf('pier')) + 9) : null;
  /** @type {Mover[]} */
  const movers = [];
  drawOutside(g, plan, isle, (box, draw) => {
    movers.push(makeMover(g, box, draw));
    draw(g, 0);
  });

  drawRoof(g, plan);
  const wallH = building.ground - building.top;
  g.rect(building.x - 1, building.top, building.width + 2, wallH, 'k0').rect(building.x, building.top, building.width, wallH, 'n4');
  g.darken(building.x, building.top, building.width, wallH, 5);
  if (plan.door.side) g.darken(building.x + building.width + 1, building.top + 6, 4, wallH - 6, 10);
  for (const box of [...rooms, ...plan.empty]) g.box(box.x - 1, box.y - 1, box.w + 2, box.h + 2, null);
  for (const spot of rooms) drawRoom(g, plan, spot, festive);
  for (const box of plan.empty) drawLoft(g, box);
  drawStairwell(g, plan);
  drawDoorways(g, plan);
  drawFrontDoor(g, plan);
  if (festive) {
    fir(g, treeX(plan), plan.lines[0].y, 0.8);
    drawGarland(g, building.x + 2, building.top - 1, building.width - 4);
  }

  // the boat lies behind its sign, so it is drawn first
  const { pier } = places;
  const pierY = plan.lines.at(-1).y;
  const tone = pierOpen ? 'plain' : 'soon';
  const boatAt = { x: pier.x + 24, y: pierY - 3 };
  const boatMover = makeMover(g, { x: boatAt.x - 15, y: boatAt.y - 26, w: 34, h: 29, count: 2, every: 5 }, (patch, k) => {
    boat(patch, boatAt.x, boatAt.y + k);
    drawSign(patch, plan, pier, titleOf('pier'), tone);
  });
  boat(g, boatAt.x, boatAt.y);

  /** @type {Record<string, { x: number, y: number, w: number, h: number }>} */
  const signs = {};
  for (const spot of Object.values(places))
    if (spot.id !== 'hall') signs[spot.id] = drawSign(g, plan, spot, titleOf(spot.id), spot.id === 'pier' ? tone : 'plain');
  return { pixels: g, movers: [boatMover, ...movers, ...moversOf(g, plan, festive, !!isle)], signs };
};

/** The crowd, the lizard in the lab, the sea, the lights of the tree. @returns {Mover[]} */
const moversOf = (
  /** @type {Pixels} */ g,
  /** @type {SchoolPlan} */ plan,
  /** @type {boolean} */ festive,
  /** @type {boolean} */ hasIsle,
) => {
  const { stadium: stand, lab, ark: ship, pier } = plan.places;
  const groundOf = (/** @type {SchoolSpot} */ spot) => plan.lines.find(({ id }) => id === spot.line).y;
  const movers = [];

  const rows = groundOf(stand) - 42;
  movers.push(
    makeMover(g, { x: stand.x + 9, y: rows - 1, w: stand.w - 18, h: 22, count: 2, every: 3 }, (patch, k) => {
      if (k)
        for (let i = 0; i < stand.w - 24; i += 10)
          for (const arm of [0, 3]) patch.rect(stand.x + 11 + i + arm, rows + ((i / 10) % 3) * 7, 1, 2, 'f2');
    }),
  );
  if (lab) {
    const x = lab.x + lab.w - 24;
    const y = lab.y + lab.h - 25;
    movers.push(
      makeMover(g, { x: x - 1, y: y - 1, w: 10, h: 5, count: 2, every: 6 }, (patch, k) => {
        if (k) patch.rect(x, y, 7, 3, 'b4').sprite(['....GG', 'GGGGGK', 'G.GG.G'], x + 2, y, { G: 'g3', K: 'k0' });
      }),
    );
  }
  const seaX = plan.shape === 'tall' ? pier.x + 44 : ship.x + ship.w + 1;
  const seaY = plan.shape === 'tall' ? groundOf(pier) - 12 : plan.yard.sea + (hasIsle ? 14 : 2);
  movers.push(
    makeMover(g, { x: seaX, y: seaY, w: 14, h: 9, count: 3, every: 4 }, (patch, k) => {
      patch.row(seaX + 1 + k * 2, seaY + 2, 5, 'w').row(seaX + 7 - k, seaY + 6, 4, 'b4');
    }),
  );
  if (festive) {
    const x = treeX(plan);
    const y = plan.lines[0].y;
    movers.push(
      makeMover(g, { x: x - 11, y: y - 42, w: 23, h: 40, count: 2, every: 4 }, (patch, k) => {
        if (k) for (let i = 0; i < 12; i++) patch.dot(x - 8 + Math.floor(noise(i, 4) * 16), y - 34 + Math.floor(noise(4, i) * 28), 'l3');
      }),
    );
  }
  return movers;
};

// ---- An opened room ----

/**
 * The inside of an opened room, behind its games. `walk` = where the pupil walks, measured from the cards (home/room.js):
 *   lines   the ground under his feet, one per row of games, from top to bottom
 *   shelf   phones: he walks on wooden shelves the pictures stand on; else on floors: the lowest is the room's own, the others are
 *           upper floors
 *   stops   where he stands at the games of the lowest row: no furniture there
 *   left    where a shelf begins; top, bottom = the games; head = the end of the header; foot = height of the strip of the buttons at the bottom edge
 *   from, to = the left and the right edge of the games
 * @typedef {{
 *   lines: number[], stops: number[], shelf: boolean, left: number, from: number, to: number, head: number, top: number, bottom: number,
 *   foot: number,
 * }} RoomGround
 * @param {string} id @param {number} width @param {number} height
 * @param {{ compact: boolean, winter: boolean, tree: boolean, evening: boolean, walk: RoomGround }} options
 */
export const drawInterior = (id, width, height, { compact, winter, tree: festive, evening, walk }) => {
  const g = new Pixels(width, height, winter);
  if (id === 'pier') return drawPier(g, { compact, festive, evening, walk });
  const style = styleOf(id);
  const { hang, stand } = style.inside;
  const { lines, stops, shelf, left, head, top, bottom, foot } = walk;
  // the wall ends a little behind his heels
  const f = shelf ? Math.max(bottom + 6, height - Math.max(foot + 4, 12)) : lines.at(-1) - 6;
  drawShell(g, 0, 0, width, height, style, height - f);
  if (style.panel && f - bottom < 60) drawPanel(g, 0, f - 52, width, 50, style.panel);
  if (style.bunting) drawBunting(g, 0, 27, width);

  const hangY = Math.max(compact ? 32 : 29 + (style.bunting ? 6 : 0), head + 3);
  if (top > hangY + 24) {
    const margin = width > 320 ? 14 : 8;
    const row = (/** @type {string[]} */ names, from, y) => spreadProps(names, from, width - from, (draw, x) => draw(g, x, y));
    row(hang.slice(0, width > 320 ? 5 : 3), margin, hangY);
    // a high empty wall gets a second row
    if (top > hangY + 110) row(hang.slice(1, 3), Math.round(width * 0.24), Math.round((hangY + top) / 2));
  }
  if (festive) drawGarland(g, 0, compact ? 29 : 25, width);

  // the furniture stands along the back wall, he walks in front of it; it leaves the places where he stops
  if (!shelf || f - bottom > 40)
    spreadProps(width > 250 ? stand : stand.slice(0, 3), (shelf ? left : 0) + 12, width - 12, (draw, from, w) => {
      const x = shelf ? from : clearOf(stops, from, w, width);
      g.shadow(Math.round(x + w / 2) + 2, f + 2, w >> 1, 2);
      draw(g, x, f + 2);
    });
  g.darken(0, f, width, 3, 5);

  if (shelf) for (const y of lines) drawPlank(g, left, y, width - left);
  else for (const y of lines.slice(0, -1)) drawUpperFloor(g, y, width, style);

  g.darken(0, 0, width, 24, 8).darken(0, 24, width, 3, 4);
  return g.light(0, 0, width, height);
};

/** A shelf 4 px thick with its shadow on the wall. */
const drawPlank = (/** @type {Pixels} */ g, x, y, w) => {
  g.darken(x, y + 5, w, 3, 8);
  g.rect(x, y, w, 5, 'k0')
    .rect(x, y, w, 4, 'n3')
    .row(x, y, w, 'n5')
    .row(x, y + 3, w, 'n1');
  for (let i = x + 9; i < x + w; i += 26) g.col(i, y + 1, 2, 'n2');
};

/** The floor between two storeys: boards, a beam under them, a shadow on the wall below. */
const drawUpperFloor = (/** @type {Pixels} */ g, y, w, /** @type {RoomStyle} */ style) => {
  const [color, joint, edge] = style.floor;
  g.rect(0, y - 6, w, 9, color).row(0, y - 6, w, edge);
  for (let i = 1; i < w; i += 13) g.col(i, y - 5, 7, joint);
  g.rect(0, y + 3, w, 4, 'n1')
    .row(0, y + 3, w, 'n3')
    .row(0, y + 7, w, 'k0');
  g.darken(0, y + 8, w, 4, 7);
};
