// The plan of the school: ONE list of places, and layout() that arranges them for the screen it gets.
// Pure: no DOM, no globals; sizes are passed in. All numbers of a plan are scene pixels.
import { padBox } from '../shared/pad.js';
import { TEXT } from './text.js';

/** The pixel size of a wall and of the floor under a room. */
const WALL = 3;
const FLOOR = 6;
/** Rooms: the sign, the furniture and the pupil need this much. */
const ROOM_MIN_H = 50;
const ROOM_GOOD_H = 57;
const ROOM_MAX_H = 74;
const ROOM_MAX_W = 100;
/** The strip of ground under a school with a yard at its side. */
const GROUND_H = 28;
/** The ark and the boat on the quay behind the yard (lying screens): this much above the quay, which is 66 px above the yard. */
const QUAY_UP = 49;
/** The yard is wider than a screen: the camera (home/camera.js) goes with the pupil. */
const YARD_W = 480;
/** Where things stand in the yard, from its left end. `ark` on lying screens, where it is right of the stadium; else under it. */
const YARD = {
  stadium: 2,
  path: 117,
  ark: 132,
  arkBelow: 8,
  meadows: [
    [130, 232],
    [236, 338],
  ],
  horreo: 344,
  pathBack: 419,
  pier: 416,
};
/** This much of the yard is seen beside the school at once. */
const PEEK = { regular: 60, compact: 40 };

const place = (/** @type {string} */ id, /** @type {SchoolSpot['kind']} */ kind) => ({
  id,
  kind,
  title: { uk: TEXT.uk.places[id], es: TEXT.es.places[id] },
});

/** Every place of the school. `kind`: a room, the hall, something in the yard, something on the quay. */
export const PLACES = {
  english: place('english', 'room'),
  math: place('math', 'room'),
  lab: place('lab', 'room'),
  library: place('library', 'room'),
  globe: place('globe', 'room'),
  art: place('art', 'room'),
  music: place('music', 'room'),
  computer: place('computer', 'room'),
  hall: place('hall', 'hall'),
  stadium: place('stadium', 'yard'),
  horreo: place('horreo', 'yard'),
  ark: place('ark', 'quay'),
  pier: place('pier', 'quay'),
};

/** Rooms in the order they were opened. A new room goes to the END: the older ones never change their door. */
export const ROOM_ORDER = ['english', 'math', 'lab', 'library', 'globe', 'art', 'music', 'computer'];
/** These rooms are always there, even without games. */
export const BASE_ROOMS = ROOM_ORDER.slice(0, 5);

/** The rooms to build for this data: the base ones and every extra room that has a key. @param {Record<string, unknown>} places */
export const roomsFor = (places) => ROOM_ORDER.filter((id) => BASE_ROOMS.includes(id) || Object.hasOwn(places, id));

/**
 * Three ways to arrange the same places.
 * wide: a laptop, a phone lying on its side; mid: a tablet lying on its side; tall: a phone or a tablet standing.
 */
export const SHAPES = {
  wide: { columns: 3, stairsAfter: 2, minWidth: 420 },
  mid: { columns: 2, stairsAfter: 1, minWidth: 380 },
  tall: { columns: 2, stairsAfter: 1, minWidth: 178 },
};

/** Which arrangement suits a screen. @returns {SchoolShape} */
export const chooseShape = (/** @type {number} */ width, /** @type {number} */ height) => {
  const ratio = width / height;
  if (ratio >= 1.7) return 'wide';
  return ratio >= 1.12 ? 'mid' : 'tall';
};

/**
 * The walking buttons and the room they need. `deck`: the free strip at the bottom, `side`: the free strip on the left; CSS px.
 *   a tablet standing: in the corner, the yard moves to the right of it
 *   a tablet lying:    in the ground under the school
 *   a phone standing:  under the scene
 *   a phone lying:     in a strip at the left, the player above it
 * Two rows like the arrow keys of a keyboard on every screen: a cross needs a third more height, which would be empty ground beside it.
 * @param {SchoolShape} shape @param {boolean} compact @returns {SchoolPad}
 */
const padFor = (shape, compact) => {
  const tall = shape === 'tall';
  const size = /** @type {KFPadSize} */ ({
    shape: 'keys',
    arrow: compact ? (tall ? 50 : 48) : 60,
    line: compact ? 2 : 3,
  });
  const { width, height } = padBox(size);
  const margin = compact ? HUD.compact.edge : HUD.regular.edge;
  const inDeck = tall === compact; // a phone standing, a tablet lying
  return {
    ...size,
    width,
    height,
    margin,
    deck: inDeck ? height + margin * 2 : 0,
    side: inDeck ? 0 : width + margin * 2,
  };
};

/**
 * The buttons and plates around the scene (home/hud.js, home/school.css), CSS px. They are fixed to the edges of the screen; the plan
 * only keeps rooms and signs out of their rows. edge: from the screen to the outline; row: a button with its outline.
 */
const HUD = {
  regular: { edge: 10, row: 66 },
  compact: { edge: 5, row: 52 },
};
/** A phone has the coins under the player's button, not beside it. */
const COINS_ROW = 26;

/** CSS px the row at the top takes from the school, and from the sky over the yard; and the row at the bottom. */
const rowsFor = (/** @type {SchoolShape} */ shape, /** @type {boolean} */ compact) => {
  const { edge, row } = compact ? HUD.compact : HUD.regular;
  const top = edge + row + (compact ? 0 : 2);
  // a standing phone has the coins there too
  const overSchool = shape === 'tall' && compact ? top + COINS_ROW : top;
  return { overSchool, overYard: top, bottom: edge + row + (compact ? 0 : 4) };
};

/** A lying phone with the walking buttons in a strip at its left: the smallest width beside them. The boards need rooms of 60 px. */
const BESIDE_MIN_WIDTH = 270;

/**
 * Widths of the building: columns of rooms and the stairwell between them.
 * @param {number} room free width for the building @param {number} columns @param {number} stairs width of the stairwell
 */
const roomWidth = (room, columns, stairs) => Math.min(ROOM_MAX_W, Math.floor((room - stairs - WALL * (columns + 2)) / columns));

/**
 * The plan for one pixel scale.
 * @param {SchoolShape} shape @param {number} scale @param {number} width @param {number} height of the screen, scene px
 * @param {string[]} rooms @param {boolean} compact @param {SchoolPad | null} pad
 * @returns {SchoolPlan}
 */
const arrange = (shape, scale, width, height, rooms, compact, pad) => {
  const tall = shape === 'tall';
  // the number of columns never depends on the number of rooms: another column would move the older rooms to other doors
  const { columns, stairsAfter } = SHAPES[shape];
  const floors = Math.ceil((rooms.length + 1) / columns);
  const stairsW = width < 200 ? 27 : 30;

  // Across: a lying screen shows the school and the beginning of the yard; a standing one has the yard below the school.
  // The strip of the walking buttons is left of the school (lying) or of the yard (standing).
  const side = pad ? Math.ceil(pad.side / scale) : 0;
  const deck = pad ? Math.ceil(pad.deck / scale) : 0;
  const peek = compact ? PEEK.compact : PEEK.regular;
  const w = roomWidth(tall ? width - (width < 200 ? 0 : 6) : width - side - peek - 2, columns, stairsW);
  const buildingW = w * columns + stairsW + WALL * (columns + 2);
  // a wide window that counts as standing: the door stays near the path in the yard, the sky is at the right
  const buildingX = tall ? Math.min(14, (width - buildingW) >> 1) : side + 2;
  const worldW = Math.max(width, (tall ? side : buildingX + buildingW + 2) + YARD_W);

  // Down: header, roof, floors, then the ground (lying) or yard + quay + buttons (standing).
  const rows = rowsFor(shape, compact);
  const bar = Math.ceil(rows.overSchool / scale);
  const roof = 12;
  const yardAndQuay = 122;
  // a standing screen: the pad and the other buttons are below the boards of the quay
  const buttons = (deck || Math.ceil(rows.bottom / scale)) + 8;
  let h;
  let top;
  let ground;
  let sceneH = height;
  let isHigher = false;
  if (tall) {
    const rest = height - bar - roof - buttons - yardAndQuay - WALL;
    // a tablet and a phone with walking buttons have lower rooms before the camera has to go down
    h = Math.max(compact && !pad ? ROOM_GOOD_H : ROOM_MIN_H, Math.min(ROOM_MAX_H - 2, Math.floor(rest / floors) - WALL));
    top = bar + roof;
    ground = top + floors * (h + WALL) + WALL;
    isHigher = ground + yardAndQuay + buttons > height;
    if (isHigher) sceneH = ground + yardAndQuay + buttons - deck; // it ends above the walking buttons
  } else {
    ground = height - Math.max(GROUND_H, deck, Math.ceil(rows.bottom / scale));
    // when there is little room, the roof goes behind the buttons, the rooms never
    const highest = Math.max(4, bar + 1);
    h = Math.max(ROOM_MIN_H, Math.min(ROOM_MAX_H, Math.floor((ground - highest - WALL) / floors) - WALL));
    // more floors, or an ark under the buttons at the top: the scene grows upwards
    const missing = Math.max(
      0,
      highest + floors * (h + WALL) + WALL - ground,
      Math.ceil(rows.overYard / scale) + QUAY_UP + 66 + WALL + FLOOR - ground,
    );
    ground += missing;
    sceneH += missing;
    isHigher = missing > 0;
    top = ground - floors * (h + WALL) - WALL;
  }

  const stairsX = buildingX + WALL + stairsAfter * (w + WALL);
  const columnX = (/** @type {number} */ i) => buildingX + WALL + i * (w + WALL) + (i >= stairsAfter ? stairsW + WALL : 0);
  /** @type {SchoolPlan} */
  const plan = {
    shape,
    scale,
    width: worldW,
    height: sceneH,
    view: { w: width, h: isHigher && tall ? height - deck : height },
    margin: {
      left: side,
      top: Math.ceil(rows.overYard / scale),
      bottom: isHigher && tall && deck ? 0 : Math.max(deck, Math.ceil(rows.bottom / scale)),
    },
    compact,
    bar,
    scrolls: isHigher,
    columns,
    floors,
    building: { x: buildingX, top, width: buildingW, ground },
    room: { w, h },
    stairs: { x: stairsX, w: stairsW },
    door: { x: 0, y: 0, side: !tall },
    yard: { x: 0, y: 0, w: 0, sea: 0 },
    pad,
    places: {},
    empty: [],
    lines: [],
    links: [],
    meadows: [],
    finds: {},
  };

  // Rooms fill the floors from the ground up; the hall is the last cell of the ground floor, next to the way out.
  let next = 0;
  for (let floor = 0; floor < floors; floor++) {
    const y = top + WALL + (floors - 1 - floor) * (h + WALL);
    const line = `floor${floor}`;
    plan.lines.push({ id: line, y: y + h - FLOOR, x0: buildingX + WALL + 9, x1: buildingX + buildingW - WALL - 9 });
    for (let i = 0; i < columns; i++) {
      const isHall = floor === 0 && i === columns - 1;
      const id = isHall ? 'hall' : rooms[next++];
      const box = { x: columnX(i), y, w, h };
      if (id) plan.places[id] = { id, kind: isHall ? 'hall' : 'room', ...box, line, x0: box.x, x1: box.x + w, stand: box.x + (w >> 1) };
      else plan.empty.push(box);
    }
    if (floor) plan.links.push(stairsBetween(plan.lines[floor - 1], plan.lines[floor], stairsX, stairsW));
  }
  if (tall) yardBelow(plan, side);
  else yardBeside(plan);
  return plan;
};

/** A flight up to the landing and back: both ends are at the left, so holding ↑ climbs floor after floor. @returns {SchoolLink} */
const stairsBetween = (
  /** @type {SchoolLine} */ lower,
  /** @type {SchoolLine} */ upper,
  /** @type {number} */ x,
  /** @type {number} */ w,
) => ({
  a: lower.id,
  b: upper.id,
  kind: 'stairs',
  points: [
    [x + 6, lower.y],
    [x + w - 6, Math.round((lower.y + upper.y) / 2)],
    [x + 6, upper.y],
  ],
});

/**
 * Something in the yard or on the quay, standing on a line. Its box is the tap area: from `up` px above the line to `down` px below it,
 * together with its board; the boxes of the yard and of the quay must not touch.
 * @param {SchoolPlan} plan @param {string} id @param {{ x: number, w: number, up: number, down: number }} box @param {SchoolLine} line
 */
const putOutside = (plan, id, { x, w, up, down }, line) => {
  const { kind } = PLACES[id];
  plan.places[id] = { id, kind, x, y: line.y - up, w, h: up + down, line: line.id, x0: x + 4, x1: x + w - 4, stand: x + (w >> 1) };
};

/** The landmarks of the yard and of the quay, the same on every screen. */
const furnishYard = (
  /** @type {SchoolPlan} */ plan,
  /** @type {number} */ left,
  /** @type {SchoolLine} */ yard,
  /** @type {SchoolLine} */ quay,
) => {
  const tall = plan.shape === 'tall';
  const [up, down] = tall ? [58, 19] : [60, 6];
  putOutside(plan, 'stadium', { x: left + YARD.stadium, w: 98, up, down: 6 }, yard);
  // standing screens: the board of the hórreo hangs between the yard and the quay
  putOutside(plan, 'horreo', { x: left + YARD.horreo, w: 62, up, down }, yard);
  putOutside(plan, 'ark', { x: left + (tall ? YARD.arkBelow : YARD.ark), w: 74, up: QUAY_UP, down: 6 }, quay);
  putOutside(plan, 'pier', { x: left + YARD.pier, w: 58, up: tall ? 38 : QUAY_UP, down: 6 }, quay);
  for (const x of [left + YARD.path, left + YARD.pathBack])
    plan.links.push({
      a: yard.id,
      b: quay.id,
      kind: 'path',
      points: [
        [x, yard.y],
        [x, quay.y],
      ],
    });
  plan.meadows = YARD.meadows.map(([from, to]) => ({ x0: left + from, x1: left + to, y: yard.y }));
};

/** Lying screens: the yard goes on from the ground floor; the quay lies behind it. */
const yardBeside = (/** @type {SchoolPlan} */ plan) => {
  const { building, width } = plan;
  const x = building.x + building.width + 2;
  const ground = plan.lines[0];
  ground.x1 = width - 10;
  /** @type {SchoolLine} */
  const quay = { id: 'quay', y: ground.y - 66, x0: x + 12, x1: width - 10 };
  plan.lines.push(quay);
  furnishYard(plan, x, ground, quay);
  plan.yard = { x: x - 2, y: quay.y, w: width - x + 2, sea: quay.y - 26 };
  plan.door = { x: building.x + building.width - WALL, y: ground.y, side: true };
};

/** Standing screens: steps lead from the hall down to the yard, paths go on to the quay. */
const yardBelow = (/** @type {SchoolPlan} */ plan, /** @type {number} */ left) => {
  const { building } = plan;
  const { hall } = plan.places;
  /** @type {SchoolLine} */
  const yard = { id: 'yard', y: building.ground + 65, x0: left + 12, x1: plan.width - 12 };
  /** @type {SchoolLine} */
  const quay = { id: 'quay', y: yard.y + 57, x0: left + 12, x1: plan.width - 12 };
  plan.lines.push(yard, quay);
  furnishYard(plan, left, yard, quay);
  const pathX = left + YARD.path;
  const doorX = Math.min(hall.x + hall.w - 12, Math.max(hall.x + 12, pathX));
  const porch = building.ground + 3;
  plan.links.push({
    a: plan.lines[0].id,
    b: 'yard',
    kind: 'steps',
    points: [
      [doorX, plan.lines[0].y],
      [doorX, porch],
      [pathX, porch + Math.min(20, Math.abs(pathX - doorX))],
      [pathX, yard.y],
    ],
  });
  plan.yard = { x: 0, y: building.ground, w: plan.width, sea: quay.y - 12 };
  plan.door = { x: doorX, y: plan.lines[0].y, side: false };
};

/**
 * The plan of the school for a screen.
 * One scene pixel is a whole number of device pixels, so the picture stays crisp at 125 % and 150 % too. Its size is chosen for the
 * first rooms and for ever: with more rooms the scene grows and the camera moves, the picture never gets smaller.
 * @param {{ width: number, height: number, dpr?: number, rooms?: string[], pad?: boolean }} screen CSS px of the school's box; rooms
 *   without the hall; pad = keep room for the walking buttons
 * @returns {SchoolPlan}
 */
export const layout = ({ width, height, dpr = 1, rooms = BASE_ROOMS, pad: withPad = false }) => {
  const compact = Math.min(width, height) < 560;
  const shape = chooseShape(width, height);
  const pad = withPad ? padFor(shape, compact) : null;
  const screen = { width, height, dpr, compact, pad };
  return planAt(shape, scaleFor(shape, screen), screen, rooms);
};

/** @typedef {{ width: number, height: number, dpr: number, compact: boolean, pad: SchoolPad | null }} SchoolScreen CSS px */

/** @returns {SchoolPlan} */
const planAt = (
  /** @type {SchoolShape} */ shape,
  /** @type {number} */ k,
  /** @type {SchoolScreen} */ { width, height, dpr, compact, pad },
  /** @type {string[]} */ rooms,
) => arrange(shape, k / dpr, Math.ceil((width * dpr) / k), Math.ceil((height * dpr) / k), rooms, compact, pad);

/**
 * Device pixels per scene pixel: the most with which the first rooms and the height of the yard fit, but never so few that the names
 * cannot be read; then the camera has more to do.
 * @param {SchoolShape} shape @param {SchoolScreen} screen
 */
const scaleFor = (shape, screen) => {
  const { width, dpr, compact, pad } = screen;
  const side = shape === 'tall' ? 0 : pad?.side || 0;
  const minWidth = side ? BESIDE_MIN_WIDTH : SHAPES[shape].minWidth;
  let smallest = Math.ceil((compact ? (shape === 'tall' ? 1.9 : 1.5) : 1.2) * dpr - 1e-9);
  // whole device pixels may be too big a step on a narrow phone: its two rooms side by side come first
  if (shape === 'tall' && smallest > 1 && (width * dpr) / smallest < minWidth) smallest -= 1;
  for (let k = Math.floor(6 * dpr); k > smallest; k--) {
    if (Math.ceil((width * dpr) / k) - Math.ceil((side * dpr) / k) < minWidth) continue;
    if (!planAt(shape, k, screen, BASE_ROOMS).scrolls) return k;
  }
  return smallest;
};

/** From this hour it is evening, until the morning hour (not included). */
const EVENING_FROM = 20;
const MORNING_FROM = 7;

/**
 * What the school looks like at a moment of the device's local time: evening 20:00–7:00, snow 1 December – 15 February,
 * the New Year tree 6 December – 7 January (first and last days included). Ready for mountSchool() and update().
 * @param {Date} date
 * @returns {Pick<SchoolData, 'season' | 'tree' | 'evening'>}
 */
export const ambience = (date) => {
  const hour = date.getHours();
  const day = (date.getMonth() + 1) * 100 + date.getDate(); // 6 December = 1206
  return {
    season: day >= 1201 || day <= 215 ? 'winter' : 'none',
    tree: day >= 1206 || day <= 107,
    evening: hour >= EVENING_FROM || hour < MORNING_FROM,
  };
};
