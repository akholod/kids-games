// The camera of the big map: which part of the scene the screen shows. Pure: no DOM, no clock; all numbers are scene pixels.
// Inside the school it shows the school; in the yard it goes with the pupil and lets him walk a little before it moves. When it changes
// from one to the other (or a finger has moved the picture) it glides there; following, it keeps exactly to his steps, or he would shake.

/** In the yard he may be between these shares of the free width. */
const FREE_FROM = 0.36;
const FREE_TO = 0.64;
/** Above his feet: he and the board over him. */
const ABOVE = 62;
const BELOW = 8;
/** In a yard below the school a board hangs under his feet. */
const BELOW_BOARD = 22;
/** Half of his picture. */
const HALF = 10;
/** The way that is left gets e times shorter this many times a second. */
const EASE = 6;
/** Nearer than this it is there. */
const NEAR = 0.75;

const between = (/** @type {number} */ value, /** @type {number} */ low, /** @type {number} */ high) =>
  Math.max(low, Math.min(high, value));
/** The nearest value at which `at` is between two edges of the view; the lower edge wins when there is no room. */
const follow = (/** @type {number} */ goal, /** @type {number} */ at, /** @type {number} */ from, /** @type {number} */ to) =>
  Math.min(Math.max(goal, at - to), Math.max(at - from, at - to));

/** Where he is: in the school (on the steps in front of it too), or outside. */
const isInside = (/** @type {SchoolPlan} */ { shape, building }, /** @type {[number, number]} */ [x, y]) =>
  shape === 'tall' ? y <= building.ground : x <= building.x + building.width;

/** @returns {[number, number]} */
const aim = (
  /** @type {SchoolPlan} */ plan,
  /** @type {[number, number]} */ [x, y],
  /** @type {boolean} */ inside,
  /** @type {[number, number]} */ [goalX, goalY],
) => {
  const { width, height, view, margin, pad, shape, building } = plan;
  const free = view.w - margin.left;
  // a standing tablet has the walking buttons over its lower left corner: no room of the school may be under them
  const underRooms = inside && shape === 'tall' && pad?.side ? Math.ceil((pad.height + pad.margin) / plan.scale) : 0;
  const nextX = inside
    ? 0
    : follow(goalX, Math.round(x), margin.left + Math.round(free * FREE_FROM), margin.left + Math.round(free * FREE_TO));
  const bottom = view.h - Math.max(margin.bottom, underRooms);
  let nextY = follow(goalY, Math.round(y), margin.top + ABOVE, bottom - (inside || shape !== 'tall' ? BELOW : BELOW_BOARD));
  if (inside) {
    // all floors at once when they fit; if one of them would be under the buttons at the top, only as long as it is not his
    const low = Math.max(0, building.ground - bottom);
    const high = building.top - margin.top;
    if (high >= low) nextY = between(nextY, low, high);
    else if (building.top >= low) nextY = Math.min(Math.max(nextY, low), building.top, Math.max(0, Math.round(y) - margin.top - ABOVE));
  }
  return [between(nextX, 0, width - view.w), between(nextY, 0, height - view.h)];
};

/** A camera that looks at him already. @returns {SchoolCamera} */
export const createCamera = (/** @type {SchoolPlan} */ plan, /** @type {[number, number]} */ at) => {
  const inside = isInside(plan, at);
  // he sees the ground of a school that is higher than the screen, unless he is upstairs
  const goal = aim(plan, at, inside, [0, plan.shape === 'tall' ? 0 : plan.height]);
  return { x: goal[0], y: goal[1], goal, rest: [0, 0], inside, held: [true, true] };
};

/** Somebody else has moved the picture there: from now on it glides back. */
export const startFrom = (/** @type {SchoolCamera} */ camera, /** @type {number} */ x, /** @type {number} */ y) => {
  camera.rest = [x - camera.goal[0], y - camera.goal[1]];
  camera.held = [false, false];
  [camera.x, camera.y] = [Math.round(x), Math.round(y)];
};

/**
 * The next `seconds` with the pupil at `at`; Infinity = it is there at once. True = it has not come to rest yet.
 * @param {SchoolCamera} camera @param {SchoolPlan} plan @param {[number, number]} at @param {number} seconds
 */
export const moveCamera = (camera, plan, at, seconds) => {
  const inside = isInside(plan, at);
  const goal = aim(plan, at, inside, camera.goal);
  if (inside !== camera.inside) camera.rest = [camera.rest[0] + camera.goal[0] - goal[0], camera.rest[1] + camera.goal[1] - goal[1]];
  camera.inside = inside;
  camera.goal = goal;
  const left = Math.exp(-EASE * seconds);
  const { view, margin } = plan;
  const [x, y] = at.map(Math.round);
  // once he is on the screen he stays there, however fast he runs
  const ends = [
    [x + HALF - view.w, x - HALF - margin.left],
    [y + 3 - view.h + margin.bottom, y - 43],
  ];
  camera.rest = /** @type {[number, number]} */ (
    camera.rest.map((far, i) => {
      const next = Math.abs(far * left) < NEAR ? 0 : far * left;
      const [low, high] = ends[i].map((end) => end - goal[i]);
      if (next >= low && next <= high) camera.held[i] = true;
      return camera.held[i] ? between(next, Math.min(low, 0), Math.max(high, 0)) : next;
    })
  );
  camera.x = between(Math.round(goal[0] + camera.rest[0]), 0, plan.width - view.w);
  camera.y = between(Math.round(goal[1] + camera.rest[1]), 0, plan.height - view.h);
  return camera.rest.some(Boolean);
};
