// Coins and gifts on the map of the school: where they lie on a plan, and which of them he walks through.
// Pure: no DOM, no clock; all numbers are scene pixels. What a day hides and what is paid: KF.finds() in shared/kf.js.

/**
 * Their pictures (home/finds-art.js), with the shadow of a coin on the ground. Not higher: between the floor and the red tag of the lowest
 * room there is no more.
 */
export const FIND_SIZE = { coin: { w: 13, h: 18 }, gift: { w: 17, h: 19 } };
/** They stand a little nearer than the pupil and the furniture: so many px below his soles. */
const NEARER = 3;
/** He takes it from this near. */
const REACH = 8;

/** How far across a place it lies: never where he stops (the middle) or where the resident lives (the left third). */
const ACROSS = 0.84;
/** Half of the widest picture; how near to the middle of a place it may begin; to its edge. */
const HALF = 9;
const FROM_MIDDLE = 12;
const FROM_EDGE = 1;
/** Free stretches of the yard: the number in plan.meadows, px from its beginning (playground.js: what stands there). @type {Record<string, [number, number]>} */
const MEADOWS = { swings: [0, 60], pond: [1, 38] };
/**
 * Places without room at their right: a board with the name, a red tag or a path is there. Px from the left edge of the place, by the
 * arrangement of the yard: lying, standing.
 * @type {Record<string, [number, number]>}
 */
const BESIDE = { horreo: [-7, -7], ark: [2, 88] };

/** The ground a place offers for it. @returns {{ line: string, x: number } | null} */
const spotOf = (/** @type {SchoolPlan} */ plan, /** @type {string} */ place) => {
  if (Object.hasOwn(MEADOWS, place)) {
    const [number, from] = MEADOWS[place];
    const meadow = plan.meadows[number];
    const line = meadow && plan.lines.find(({ y, x0, x1 }) => y === meadow.y && x0 <= meadow.x0 && x1 >= meadow.x1);
    return line ? { line: line.id, x: meadow.x0 + from } : null;
  }
  if (!Object.hasOwn(plan.places, place)) return null;
  const { line, x, w, stand } = plan.places[place];
  if (Object.hasOwn(BESIDE, place)) return { line, x: x + BESIDE[place][plan.shape === 'tall' ? 1 : 0] };
  // the narrowest rooms have 18 px between him and the wall
  const right = Math.min(Math.round(x + w * ACROSS), x + w - HALF - FROM_EDGE);
  return { line, x: Math.max(right, stand + FROM_MIDDLE + HALF - 1) };
};

/**
 * The finds on a plan, by id; one whose place is not there is left out.
 * @param {SchoolPlan} plan @param {SchoolFind[]} finds @returns {Record<string, SchoolFindSpot>}
 */
export const placeFinds = (plan, finds) => {
  /** @type {Record<string, SchoolFindSpot>} */
  const spots = {};
  for (const find of finds) {
    const spot = spotOf(plan, find.place);
    if (!spot) continue;
    const { x0, x1, y } = plan.lines.find(({ id }) => id === spot.line);
    const { w, h } = FIND_SIZE[find.kind];
    const stand = Math.max(x0, Math.min(x1, spot.x));
    spots[find.id] = { ...find, line: spot.line, stand, x0: stand, x1: stand, x: spot.x - (w >> 1), y: y + NEARER - h, w, h };
  }
  return spots;
};

/**
 * Their tap area: `min` scene px wide and high where the room has them, never over the middle of a place (that is its door).
 * @param {SchoolPlan} plan @param {SchoolFindSpot} find @param {number} min
 */
export const findTapBox = ({ places }, { place, x, y, w, h }, min) => {
  const width = Math.max(w, min);
  const height = Math.max(h, min);
  const spot = places[place];
  const middle = x + w / 2;
  let left = middle - width / 2;
  if (spot?.kind === 'room') left = Math.max(Math.min(left, spot.x + spot.w - width), Math.min(x, spot.stand + 2));
  return { x: left, y: y + h - height, w: width, h: height };
};

/**
 * What he has walked through on his way, the first one first.
 * @param {SchoolPlan} plan @param {[number, number][]} way the points he went through, straight between them @returns {string[]}
 */
export const findsOnWay = (plan, way) => {
  /** @type {string[]} */
  const taken = [];
  for (let i = 1; i < way.length; i++) {
    const [[ax, ay], [bx, by]] = [way[i - 1], way[i]];
    const here = Object.values(plan.finds).filter(({ id, line, stand }) => {
      const { y } = plan.lines.find((one) => one.id === line);
      const isAlong = Math.abs(ay - y) < 1 && Math.abs(by - y) < 1;
      return isAlong && !taken.includes(id) && stand >= Math.min(ax, bx) - REACH && stand <= Math.max(ax, bx) + REACH;
    });
    here.sort((a, b) => Math.abs(a.stand - ax) - Math.abs(b.stand - ax));
    taken.push(...here.map(({ id }) => id));
  }
  return taken;
};
