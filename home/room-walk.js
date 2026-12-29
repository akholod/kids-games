// How the pupil moves inside an open room: along a floor of games, by the ladder to the other floor, from one part (page) of the room to
// the next. Pure: no DOM, no clock. One part = floors from the lowest up, each at y from x0 to x1 with the games standing along it; the
// first games are on the lowest one. Positions are scene px of the room, not of the screen. The walker is changed in place.

/** Walking speed, scene px per second. */
export const ROOM_SPEED = 150;
/** The same on the ladder. */
export const LADDER_SPEED = 170;

const between = (/** @type {number} */ value, /** @type {number} */ low, /** @type {number} */ high) =>
  Math.max(low, Math.min(high, value));

const nearest = (/** @type {SchoolRoomStop[]} */ stops, /** @type {number} */ x) =>
  stops.length ? stops.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)) : null;

/** The game he is at: always the nearest one of his floor, on the ladder the one he climbs to; null = there are no games. @returns {SchoolRoomStop | null} */
export const stopAt = (/** @type {SchoolRoomWalker} */ walker) =>
  nearest(walker.part.rows[walker.row].stops, walker.climb ? walker.climb.x : walker.x);

/** Puts him at a game of a part; an unknown one = the first game. */
export const standAt = (
  /** @type {SchoolRoomWalker} */ walker,
  /** @type {SchoolRoomPart} */ part,
  /** @type {string | null} */ id = null,
) => {
  const found = part.rows.findIndex((row) => row.stops.some((stop) => stop.id === id));
  const row = Math.max(0, found);
  const { stops, x0, y } = part.rows[row];
  walker.part = part;
  walker.row = row;
  walker.y = y;
  walker.climb = null;
  walker.x = (stops.find((stop) => stop.id === id) ?? stops[0])?.x ?? x0;
  walker.control = 'play';
};

/** @param {SchoolRoomPart} part @param {string | null} [id] the game he stands at @returns {SchoolRoomWalker} */
export const createRoomWalker = (part, id = null) => {
  /** @type {SchoolRoomWalker} */
  const walker = { part, row: 0, x: 0, y: 0, flip: false, control: 'play', climb: null };
  standAt(walker, part, id);
  return walker;
};

/** He comes into another part on the same floor: with → from its left end, with ← from its right end. `hop` = at once at the first game there. */
export const enterPart = (
  /** @type {SchoolRoomWalker} */ walker,
  /** @type {SchoolRoomPart} */ part,
  /** @type {'left' | 'right'} */ key,
  hop = false,
) => {
  const row = Math.min(walker.row, part.rows.length - 1);
  const { x0, x1, y, stops } = part.rows[row];
  const end = key === 'right' ? x0 : x1;
  walker.part = part;
  walker.row = row;
  walker.x = hop ? (stops.at(key === 'right' ? 0 : -1)?.x ?? end) : end;
  walker.y = y;
  walker.climb = null;
  walker.control = 'play';
};

/** Over the end of a floor: the next part (the caller brings it), else a wall. @returns {SchoolRoomStep} */
const overEnd = (/** @type {SchoolRoomPart} */ part, /** @type {'left' | 'right'} */ key) => {
  if (key === 'right') return part.hasNext ? 'next' : 'wall';
  return part.hasPrevious ? 'previous' : 'wall';
};

/**
 * ← or → held for `seconds`.
 * @param {SchoolRoomWalker} walker @param {'left' | 'right'} key @param {number} seconds @returns {SchoolRoomStep}
 */
export const stepInRoom = (walker, key, seconds) => {
  if (isOffHisFloor(walker)) return climbOn(walker, seconds);
  walker.climb = null;
  const { x0, x1 } = walker.part.rows[walker.row];
  walker.flip = key === 'left';
  const x = between(walker.x + (key === 'right' ? 1 : -1) * ROOM_SPEED * seconds, x0, x1);
  if (x === walker.x) return seconds > 0 ? overEnd(walker.part, key) : 'moved';
  walker.x = x;
  walker.control = 'play';
  return 'moved';
};

/**
 * Where he comes to rest after ← or → was let go: a press leads at least to the next game after `base` (where it began), a longer one to
 * the game he has come to. null = over the end of the floor.
 * @param {SchoolRoomWalker} walker @param {'left' | 'right'} key @param {string | null} base @returns {SchoolRoomStop | null}
 */
export const restStop = (walker, key, base) => {
  const { part, row } = walker;
  const { stops } = part.rows[row];
  const here = stopAt(walker);
  const from = stops.findIndex((stop) => stop.id === base);
  const way = key === 'right' ? 1 : -1;
  if (from < 0 || (stops.indexOf(here) - from) * way > 0) return here;
  const isLast = key === 'right' ? !part.hasNext : !part.hasPrevious;
  return stops[from + way] ?? (isLast ? stops[from] : null);
};

/** He goes on there by himself for `seconds`; 'wall' = he has arrived. @returns {SchoolRoomStep} */
export const restInRoom = (
  /** @type {SchoolRoomWalker} */ walker,
  /** @type {'left' | 'right'} */ key,
  /** @type {string | null} */ base,
  /** @type {number} */ seconds,
) => {
  if (isOffHisFloor(walker)) return climbOn(walker, seconds);
  walker.climb = null;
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
  endClimb(walker);
  const { stops } = walker.part.rows[walker.row];
  walker.flip = key === 'left';
  const here = stops.indexOf(stopAt(walker));
  const next = here < 0 ? null : stops[here + (key === 'right' ? 1 : -1)];
  if (!next) return overEnd(walker.part, key);
  walker.x = next.x;
  walker.control = 'play';
  return 'moved';
};

/**
 * One press of ↑ or ↓: the ladder to the other floor, ↓ from the lowest one = out of the room. A game with `review`: first from «play» up to
 * 🔁 and back. climb = he is on his way to the game over or under him (advanceClimb, endClimb), which is the selected one at once.
 * @param {SchoolRoomWalker} walker @param {'up' | 'down'} key @returns {'moved' | 'wall' | 'exit' | 'climb'}
 */
export const climbInRoom = (walker, key) => {
  const isReview = walker.control === 'review';
  if (stopAt(walker)?.review && isReview === (key === 'down')) {
    walker.control = isReview ? 'play' : 'review';
    return 'moved';
  }
  const { part, x, y } = walker;
  const row = walker.row + (key === 'up' ? 1 : -1);
  const floor = part.rows[row];
  if (!floor) return key === 'down' && !isOffHisFloor(walker) ? 'exit' : 'wall'; // two quick ↓ upstairs do not lead out
  // turned around on the way: back to the game he has come from
  const goal = walker.climb?.from ?? nearest(floor.stops, x)?.x ?? between(x, floor.x0, floor.x1);
  const from = stopAt(walker)?.x ?? x;
  walker.row = row;
  walker.control = 'play';
  walker.climb = { x: goal, from, points: [[goal, floor.y]] };
  if (y !== floor.y) walker.climb.points.unshift([part.ladder, y], [part.ladder, floor.y]);
  return 'climb';
};

/** He has not come to the floor of the game yet: the arrows ← → have to wait. */
const isOffHisFloor = (/** @type {SchoolRoomWalker} */ walker) => !!walker.climb && walker.y !== walker.part.rows[walker.row].y;

const climbOn = (/** @type {SchoolRoomWalker} */ walker, /** @type {number} */ seconds) => {
  advanceClimb(walker, seconds);
  return /** @type {const} */ ('moved');
};

/**
 * He goes on by the ladder to his game for `seconds`. ladder = his feet are on it, walk = on a floor, null = he stands at the game.
 * An arrow ← or → turns him away as soon as he is on the floor (stepInRoom, restInRoom).
 * @param {SchoolRoomWalker} walker @param {number} seconds @returns {'walk' | 'ladder' | null}
 */
export const advanceClimb = (walker, seconds) => {
  const { climb } = walker;
  if (!climb) return null;
  let left = seconds;
  while (climb.points.length) {
    const [x, y] = climb.points[0];
    const isUp = y !== walker.y;
    const speed = isUp ? LADDER_SPEED : ROOM_SPEED;
    const way = isUp ? y - walker.y : x - walker.x;
    if (!isUp && way) walker.flip = way < 0;
    if (Math.abs(way) > left * speed) {
      if (isUp) walker.y += Math.sign(way) * left * speed;
      else walker.x += Math.sign(way) * left * speed;
      return isUp ? 'ladder' : 'walk';
    }
    left -= Math.abs(way) / speed;
    walker.x = x;
    walker.y = y;
    climb.points.shift();
  }
  walker.climb = null;
  return null;
};

/** Something interrupts him, or no motion is wanted: he is there. */
export const endClimb = (/** @type {SchoolRoomWalker} */ walker) => {
  if (!walker.climb) return;
  walker.x = walker.climb.x;
  walker.y = walker.part.rows[walker.row].y;
  walker.climb = null;
};
