// How the pupil moves inside an open room: along the rows of games, from one part (page) of the room to the next.
// Pure: no DOM, no clock. One part = rows from top to bottom, each a floor from x0 to x1 with the games standing along it. Positions
// are scene px of the room, not of the screen: a room longer than the screen only needs a camera. The walker is changed in place.

/** Walking speed, scene px per second. */
export const ROOM_SPEED = 150;

const between = (/** @type {number} */ value, /** @type {number} */ low, /** @type {number} */ high) =>
  Math.max(low, Math.min(high, value));

const nearest = (/** @type {SchoolRoomStop[]} */ stops, /** @type {number} */ x) =>
  stops.length ? stops.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)) : null;

/** The game he is at: always the nearest one of his row; null = there are no games. @returns {SchoolRoomStop | null} */
export const stopAt = (/** @type {SchoolRoomWalker} */ walker) => nearest(walker.part.rows[walker.row].stops, walker.x);

/** Puts him at a game of a part; an unknown one = the first game. */
export const standAt = (
  /** @type {SchoolRoomWalker} */ walker,
  /** @type {SchoolRoomPart} */ part,
  /** @type {string | null} */ id = null,
) => {
  const found = part.rows.findIndex((row) => row.stops.some((stop) => stop.id === id));
  const row = Math.max(0, found);
  const { stops, x0 } = part.rows[row];
  walker.part = part;
  walker.row = row;
  walker.x = (stops.find((stop) => stop.id === id) ?? stops[0])?.x ?? x0;
  walker.control = 'play';
};

/** @param {SchoolRoomPart} part @param {string | null} [id] the game he stands at @returns {SchoolRoomWalker} */
export const createRoomWalker = (part, id = null) => {
  /** @type {SchoolRoomWalker} */
  const walker = { part, row: 0, x: 0, flip: false, control: 'play' };
  standAt(walker, part, id);
  return walker;
};

/** He comes into another part: with → from its left end, with ← from its right end. `hop` = at once at the first game there. */
export const enterPart = (
  /** @type {SchoolRoomWalker} */ walker,
  /** @type {SchoolRoomPart} */ part,
  /** @type {'left' | 'right'} */ key,
  hop = false,
) => {
  walker.part = part;
  enterRow(walker, key === 'right' ? 0 : part.rows.length - 1, key, hop);
};

const enterRow = (/** @type {SchoolRoomWalker} */ walker, /** @type {number} */ row, /** @type {'left' | 'right'} */ key, hop = false) => {
  const { x0, x1, stops } = walker.part.rows[row];
  walker.row = row;
  walker.x = key === 'right' ? x0 : x1;
  if (hop) walker.x = stops.at(key === 'right' ? 0 : -1)?.x ?? walker.x;
  walker.control = 'play';
};

/** Over the end of a row: the next row, else the next part (the caller brings it), else a wall. @returns {SchoolRoomStep} */
const overEnd = (/** @type {SchoolRoomWalker} */ walker, /** @type {'left' | 'right'} */ key, hop = false) => {
  const { part } = walker;
  const row = walker.row + (key === 'right' ? 1 : -1);
  if (part.rows[row]) {
    enterRow(walker, row, key, hop);
    return 'moved';
  }
  if (key === 'right') return part.hasNext ? 'next' : 'wall';
  return part.hasPrevious ? 'previous' : 'wall';
};

/**
 * ← or → held for `seconds`.
 * @param {SchoolRoomWalker} walker @param {'left' | 'right'} key @param {number} seconds @returns {SchoolRoomStep}
 */
export const stepInRoom = (walker, key, seconds) => {
  const { x0, x1 } = walker.part.rows[walker.row];
  walker.flip = key === 'left';
  const x = between(walker.x + (key === 'right' ? 1 : -1) * ROOM_SPEED * seconds, x0, x1);
  if (x === walker.x) return seconds > 0 ? overEnd(walker, key) : 'moved';
  walker.x = x;
  walker.control = 'play';
  return 'moved';
};

/**
 * Where he comes to rest after ← or → was let go: a press leads at least to the next game after `base` (where it began), a longer one to
 * the game he has come to. null = over the end of the row.
 * @param {SchoolRoomWalker} walker @param {'left' | 'right'} key @param {string | null} base @returns {SchoolRoomStop | null}
 */
export const restStop = (walker, key, base) => {
  const { part, row } = walker;
  const { stops } = part.rows[row];
  const here = stopAt(walker);
  const from = stops.findIndex((stop) => stop.id === base);
  const way = key === 'right' ? 1 : -1;
  if (from < 0 || (stops.indexOf(here) - from) * way > 0) return here;
  const isLast = key === 'right' ? !part.rows[row + 1] && !part.hasNext : !row && !part.hasPrevious;
  return stops[from + way] ?? (isLast ? stops[from] : null);
};

/** He goes on there by himself for `seconds`; 'wall' = he has arrived. @returns {SchoolRoomStep} */
export const restInRoom = (
  /** @type {SchoolRoomWalker} */ walker,
  /** @type {'left' | 'right'} */ key,
  /** @type {string | null} */ base,
  /** @type {number} */ seconds,
) => {
  const { stops } = walker.part.rows[walker.row];
  const goal = restStop(walker, key, base);
  if (!goal) return stops.length ? stepInRoom(walker, key, seconds) : 'wall';
  const distance = goal.x - walker.x;
  if (!distance) return 'wall';
  walker.flip = distance < 0;
  walker.x += Math.sign(distance) * Math.min(Math.abs(distance), ROOM_SPEED * seconds);
  walker.control = 'play';
  return 'moved';
};

/** Reduced motion: one press of ← or → = the next game. @param {SchoolRoomWalker} walker @param {'left' | 'right'} key @returns {SchoolRoomStep} */
export const hopInRoom = (walker, key) => {
  const { stops } = walker.part.rows[walker.row];
  walker.flip = key === 'left';
  const here = stops.indexOf(stopAt(walker));
  const next = here < 0 ? null : stops[here + (key === 'right' ? 1 : -1)];
  if (!next) return overEnd(walker, key, true);
  walker.x = next.x;
  walker.control = 'play';
  return 'moved';
};

/**
 * One press of ↑ or ↓: from «play» up to 🔁 of the same game and back, between the rows, and ↓ from the lowest row = out of the room.
 * @param {SchoolRoomWalker} walker @param {'up' | 'down'} key @returns {'moved' | 'wall' | 'exit'}
 */
export const climbInRoom = (walker, key) => {
  if (key === 'up' && walker.control === 'play' && stopAt(walker)?.review) {
    walker.control = 'review';
    return 'moved';
  }
  if (key === 'down' && walker.control === 'review') {
    walker.control = 'play';
    return 'moved';
  }
  const row = walker.row + (key === 'down' ? 1 : -1);
  const next = walker.part.rows[row];
  if (!next) return key === 'down' ? 'exit' : 'wall';
  walker.row = row;
  walker.x = between(walker.x, next.x0, next.x1);
  walker.control = 'play';
  return 'moved';
};
