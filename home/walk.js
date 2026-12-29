// How the pupil moves on a plan (home/places.js): along lines, over stairs and paths, alone after a tap.
// Pure: no DOM, no clock; the caller passes seconds. A walker is a plain object changed in place.

/** Walking speed with the arrow keys, scene px per second. */
export const WALK_SPEED = 118;
/** A run after a tap is never slower than this and never longer than RUN_TIME seconds. */
const RUN_SPEED = 170;
const RUN_TIME = 1.3;

/** @returns {SchoolLine} */
export const lineOf = (/** @type {SchoolPlan} */ plan, /** @type {string} */ id) => plan.lines.find((line) => line.id === id);

const between = (/** @type {number} */ value, /** @type {number} */ low, /** @type {number} */ high) =>
  Math.max(low, Math.min(high, value));

/** Length of a list of points. */
const lengthOf = (/** @type {[number, number][]} */ points) =>
  points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]), 0);

/** Length of stairs or a path. */
export const linkLength = (/** @type {SchoolLink} */ link) => lengthOf(link.points);

/** The point `along` pixels from the first point of a link. @returns {[number, number]} */
export const pointOnLink = (/** @type {SchoolLink} */ link, /** @type {number} */ along) => {
  let left = Math.max(0, along);
  for (let i = 0; i + 1 < link.points.length; i++) {
    const [ax, ay] = link.points[i];
    const [bx, by] = link.points[i + 1];
    const part = Math.hypot(bx - ax, by - ay);
    if (left <= part || i + 2 === link.points.length) {
      const share = part ? Math.min(1, left / part) : 1;
      return [ax + (bx - ax) * share, ay + (by - ay) * share];
    }
    left -= part;
  }
  return link.points[0];
};

/** Where the pupil's feet are. @returns {[number, number]} */
export const positionOf = (/** @type {SchoolWalker} */ walker) => {
  if (walker.run) return [walker.run.x, walker.run.y];
  return walker.link ? pointOnLink(walker.link, walker.along) : [walker.x, lineOf(walker.plan, walker.line).y];
};

/** The link under his feet, also during a run. */
export const linkUnder = (/** @type {SchoolWalker} */ walker) => (walker.run ? walker.run.link : walker.link);

/** The place he stands at, or null on stairs and between places. @returns {string | null} */
export const placeAt = (/** @type {SchoolWalker} */ walker) => {
  if (walker.link || walker.run) return null;
  const spot = Object.values(walker.plan.places).find((p) => p.line === walker.line && walker.x >= p.x0 && walker.x <= p.x1);
  return spot ? spot.id : null;
};

/** Where he can be sent: a place, or something that lies on the map (home/finds.js). @returns {SchoolSpot | SchoolFindSpot | undefined} */
const targetOf = (/** @type {SchoolPlan} */ { places, finds }, /** @type {string} */ id) =>
  Object.hasOwn(places, id) ? places[id] : Object.hasOwn(finds, id) ? finds[id] : undefined;

/** Both ends of every link that touches a line: `end` 0 = its first point is here, 1 = its last one. */
const linksAt = (/** @type {SchoolPlan} */ plan, /** @type {string} */ line) =>
  plan.links.flatMap((link) => [
    ...(link.a === line ? [{ link, end: 0, foot: link.points[0], far: link.points.at(-1), to: link.b }] : []),
    ...(link.b === line ? [{ link, end: 1, foot: link.points.at(-1), far: link.points[0], to: link.a }] : []),
  ]);

/**
 * The shortest way from a point of a line to a place.
 * @param {SchoolPlan} plan @param {string} line @param {number} x @param {string} id
 * @returns {{ points: SchoolRun['points'], length: number } | null}
 */
const wayFrom = (plan, line, x, id) => {
  const goal = targetOf(plan, id);
  const search = (/** @type {string} */ here, /** @type {number} */ from, /** @type {SchoolLink[]} */ used) => {
    if (here === goal.line) {
      return { points: [{ x: goal.stand, y: lineOf(plan, here).y, link: null }], length: Math.abs(goal.stand - from) };
    }
    let best = null;
    for (const { link, end, foot, far, to } of linksAt(plan, here)) {
      if (used.includes(link)) continue;
      const rest = search(to, far[0], [...used, link]);
      if (!rest) continue;
      const length = Math.abs(foot[0] - from) + linkLength(link) + rest.length;
      if (best && best.length <= length) continue;
      const over = (end ? [...link.points].reverse() : link.points).map(([px, py]) => ({ x: px, y: py, link }));
      best = { points: [...over, ...rest.points], length };
    }
    return best;
  };
  return goal ? search(line, x, []) : null;
};

/** The rest of a link towards one of its ends: 0 = back to the first point, 1 = on to the last. */
const restOfLink = (/** @type {SchoolWalker} */ walker, /** @type {0 | 1} */ end) => {
  const { link, along } = walker;
  let passed = 0;
  const ahead = [];
  link.points.forEach(([x, y], i) => {
    if (i) passed += Math.hypot(x - link.points[i - 1][0], y - link.points[i - 1][1]);
    if (end ? passed > along : passed < along) ahead.push({ x, y, link });
  });
  return end ? ahead : ahead.reverse();
};

/**
 * The way from where he is to a place; null when there is no such place.
 * @param {SchoolWalker} walker @param {string} id
 * @returns {{ points: SchoolRun['points'], length: number } | null}
 */
export const routeTo = (walker, id) => {
  const { plan, link, along } = walker;
  if (!link) return wayFrom(plan, walker.line, walker.x, id);
  const back = wayFrom(plan, link.a, link.points[0][0], id);
  const on = wayFrom(plan, link.b, link.points.at(-1)[0], id);
  if (!back || !on) return null;
  const ahead = linkLength(link) - along;
  return along + back.length < ahead + on.length
    ? { points: [...restOfLink(walker, 0), ...back.points], length: along + back.length }
    : { points: [...restOfLink(walker, 1), ...on.points], length: ahead + on.length };
};

/** Speed of a run of this length: longer ways are run faster. */
export const runSpeed = (/** @type {number} */ length) => Math.max(RUN_SPEED, length / RUN_TIME);
/** Seconds a run of this length takes. */
export const runTime = (/** @type {number} */ length) => length / runSpeed(length);

/** Every place that can be reached from the hall. @returns {string[]} */
export const reachablePlaces = (/** @type {SchoolPlan} */ plan) => {
  const { hall } = plan.places;
  return Object.keys(plan.places).filter((id) => wayFrom(plan, hall.line, hall.stand, id));
};

/** @returns {SchoolWalker} */
export const createWalker = (/** @type {SchoolPlan} */ plan, /** @type {SchoolKeep} */ keep = { place: 'hall', across: 0.62 }) => {
  /** @type {SchoolWalker} */
  const walker = {
    plan,
    line: 'floor0',
    x: 0,
    link: null,
    along: 0,
    run: null,
    goal: null,
    face: 'side',
    flip: keep.place === 'hall',
  };
  settle(walker, plan, keep);
  return walker;
};

/** Where he is, in words that survive another layout: the place (or the nearest one) and how far across it. @returns {SchoolKeep} */
export const keepPlace = (/** @type {SchoolWalker} */ walker) => {
  if (Object.hasOwn(walker.plan.places, walker.goal ?? '')) return { place: walker.goal, across: 0.5 };
  const id = placeAt(walker);
  if (id) {
    const spot = walker.plan.places[id];
    return { place: id, across: (walker.x - spot.x0) / (spot.x1 - spot.x0) };
  }
  const [x, y] = positionOf(walker);
  const far = (/** @type {SchoolSpot} */ spot) => Math.hypot(spot.stand - x, lineOf(walker.plan, spot.line).y - y);
  const nearest = Object.values(walker.plan.places).reduce((a, b) => (far(b) < far(a) ? b : a));
  return { place: nearest.id, across: 0.5 };
};

/** Puts him on a plan at a kept spot; an unknown place = the hall. */
export const settle = (/** @type {SchoolWalker} */ walker, /** @type {SchoolPlan} */ plan, /** @type {SchoolKeep} */ keep) => {
  const spot = plan.places[keep.place] || plan.places.hall;
  const across = Number.isFinite(keep.across) ? between(keep.across, 0, 1) : 0.5;
  const line = lineOf(plan, spot.line);
  walker.plan = plan;
  walker.line = spot.line;
  walker.x = between(spot.x0 + across * (spot.x1 - spot.x0), line.x0, line.x1);
  walker.link = walker.run = walker.goal = null;
};

/** Turns him to where he goes. */
const turn = (/** @type {SchoolWalker} */ walker, /** @type {number} */ dx, /** @type {number} */ dy) => {
  if (Math.abs(dx) > 0.01) {
    walker.face = 'side';
    walker.flip = dx < 0;
  } else if (dy) walker.face = dy < 0 ? 'back' : 'front';
};

/** Steps off a link onto the line at its end. */
const stepOff = (/** @type {SchoolWalker} */ walker, /** @type {number} */ end) => {
  const { link } = walker;
  walker.line = end ? link.b : link.a;
  walker.x = (end ? link.points.at(-1) : link.points[0])[0];
  walker.link = null;
};

/** The nearest stairs or path that leads up (or down) from this line, and how far its foot is. */
const nearestLink = (/** @type {SchoolWalker} */ walker, /** @type {boolean} */ up) => {
  const { plan } = walker;
  let best = null;
  for (const way of linksAt(plan, walker.line)) {
    if (up !== way.far[1] < way.foot[1]) continue;
    const isStairs = way.link.kind === 'stairs';
    const middle = isStairs ? plan.stairs.x + plan.stairs.w / 2 : way.foot[0];
    const distance = Math.abs(middle - walker.x);
    if (!best || distance < best.distance) best = { ...way, distance, reach: isStairs ? plan.stairs.w : 17 };
  }
  return best;
};
/** The one to take with a held ↑ or ↓. Anywhere near its foot counts: nobody has to aim. */
const linkFrom = (/** @type {SchoolWalker} */ walker, /** @type {boolean} */ up) => {
  const next = nearestLink(walker, up);
  return next && next.distance < next.reach ? next : null;
};

/** Moves along a link; at its end he is on the line again. */
const ride = (/** @type {SchoolWalker} */ walker, /** @type {number} */ way, /** @type {number} */ distance) => {
  const [x, y] = positionOf(walker);
  walker.along += way * distance;
  if (walker.along <= 0 || walker.along >= linkLength(walker.link)) {
    stepOff(walker, walker.along > 0 ? 1 : 0);
    return;
  }
  const [nextX, nextY] = positionOf(walker);
  turn(walker, nextX - x, nextY - y);
};

/**
 * ← and → on stairs, steps and paths lead off at the nearest end, whichever way the flight turns: nobody has to think which way
 * is out. ↑ and ↓ go the whole way.
 */
const wayOut = (/** @type {SchoolWalker} */ walker) => (walker.along > linkLength(walker.link) / 2 ? 1 : -1);

/**
 * One step with an arrow key held for `seconds`. False = the key leads nowhere from here.
 * @param {SchoolWalker} walker @param {SchoolKey} key @param {number} seconds
 */
export const stepWithKey = (walker, key, seconds) => {
  const distance = WALK_SPEED * seconds;
  if (walker.link) {
    const { points } = walker.link;
    const upwards = points.at(-1)[1] < points[0][1] ? 1 : -1;
    if (key === 'up') ride(walker, upwards, distance);
    else if (key === 'down') ride(walker, -upwards, distance);
    else ride(walker, wayOut(walker), distance);
    return true;
  }
  if (key === 'left' || key === 'right') {
    const line = lineOf(walker.plan, walker.line);
    const way = key === 'right' ? 1 : -1;
    const x = between(walker.x + way * distance, line.x0, line.x1);
    turn(walker, way, 0);
    if (x === walker.x) return false;
    walker.x = x;
    return true;
  }
  const next = linkFrom(walker, key === 'up');
  if (!next) return false;
  const gap = next.foot[0] - walker.x;
  if (Math.abs(gap) <= distance) {
    walker.link = next.link;
    walker.along = next.end ? linkLength(next.link) : 0;
  } else {
    walker.x += Math.sign(gap) * distance;
    turn(walker, gap, 0);
  }
  return true;
};

/** Reduced motion: one press = the next place, or the other end of the nearest stairs or path. False = nowhere to go. */
export const hopWithKey = (/** @type {SchoolWalker} */ walker, /** @type {SchoolKey} */ key) => {
  if (key === 'up' || key === 'down') {
    const next = nearestLink(walker, key === 'up');
    if (!next) return false;
    walker.link = next.link;
    stepOff(walker, next.end ? 0 : 1);
    return true;
  }
  const stops = Object.values(walker.plan.places)
    .filter((spot) => spot.line === walker.line)
    .map((spot) => spot.stand)
    .sort((a, b) => a - b);
  const next = key === 'right' ? stops.find((x) => x > walker.x + 1) : stops.filter((x) => x < walker.x - 1).at(-1);
  turn(walker, key === 'right' ? 1 : -1, 0);
  if (next === undefined) return false;
  walker.x = next;
  return true;
};

/** Sends him to a place. False when there is no way. */
export const startRun = (/** @type {SchoolWalker} */ walker, /** @type {string} */ id) => {
  const [x, y] = positionOf(walker);
  if (walker.run) stopRun(walker);
  const route = routeTo(walker, id);
  if (!route) return false;
  walker.goal = id;
  walker.run = { points: route.points, x, y, link: walker.link, speed: runSpeed(route.length) };
  return true;
};

/** Puts him at a place, or at a coin, at once; an unknown one changes nothing. */
export const arriveAt = (/** @type {SchoolWalker} */ walker, /** @type {string} */ id) => {
  const target = targetOf(walker.plan, id);
  if (!target) return;
  walker.line = target.line;
  walker.x = target.stand;
  walker.link = walker.run = walker.goal = null;
};

/** The run goes on for `seconds`; returns the place when he has arrived. @returns {string | null} */
export const advanceRun = (/** @type {SchoolWalker} */ walker, /** @type {number} */ seconds) => {
  const { run, goal } = walker;
  if (!run) return null;
  let left = run.speed * seconds;
  while (run.points.length && left > 0) {
    const next = run.points[0];
    const dx = next.x - run.x;
    const dy = next.y - run.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 0.01) turn(walker, Math.abs(dx) < 1 ? 0 : dx, dy);
    if (distance <= left) {
      run.x = next.x;
      run.y = next.y;
      run.link = next.link;
      run.points.shift();
      left -= distance;
    } else {
      run.x += (dx / distance) * left;
      run.y += (dy / distance) * left;
      left = 0;
    }
  }
  if (run.points.length) return null;
  arriveAt(walker, goal);
  return goal;
};

/** An arrow key interrupts a run: he stops right where he is, on a floor or on stairs. */
export const stopRun = (/** @type {SchoolWalker} */ walker) => {
  const { run, plan } = walker;
  if (!run) return;
  const link = run.points[0]?.link;
  walker.run = walker.goal = null;
  if (link && run.link === link) {
    let nearest = Number.POSITIVE_INFINITY;
    for (let along = 0; along <= linkLength(link); along++) {
      const [x, y] = pointOnLink(link, along);
      const distance = Math.hypot(x - run.x, y - run.y);
      if (distance < nearest) {
        nearest = distance;
        walker.along = along;
      }
    }
    walker.link = link;
    return;
  }
  // the quay may be as high as a floor of the school: the line he is on is the nearest across, too
  const far = (/** @type {SchoolLine} */ { x0, x1, y }) => Math.hypot(y - run.y, run.x - between(run.x, x0, x1));
  const line = plan.lines.reduce((a, b) => (far(b) < far(a) ? b : a));
  walker.link = null;
  walker.line = line.id;
  walker.x = between(run.x, line.x0, line.x1);
};
