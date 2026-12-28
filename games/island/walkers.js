// People in the streets. Pure: no DOM, no clock, no Math.random — the same seed and the same steps give the same walk.
// They walk along road cells (bridges too) on the right side, turn by chance at crossings, turn back at ends and stop now and then.
// step() allocates nothing. Types: types/island.d.ts

import { kindOf } from './kinds.js';
import { homes, met } from './town.js';

/** Never more people than this. */
export const MAX_PEOPLE = 24;
/** Kinds of clothes of the others: `look` 1 … LOOKS; 0 is the player. */
export const LOOKS = 6;
/** Cells from the middle of the street to where one walks. */
const LANE = 0.2;
const PAUSES = 0.12; // chance of a stop at the end of a stretch
// The directions, numbered like `turn`: 0 = +y, 1 = +x, 2 = -y, 3 = -x. The right hand of direction d points to (d + 3) % 4.
const DX = [0, 1, 0, -1];
const DY = [1, 0, -1, 0];
const QUARTER = Math.PI / 2;

/** How many people there are: one for every need of a family that is met, at most 24. */
export const populationOf = (/** @type {IslandModel} */ model, /** @type {number | undefined} */ townLevel = undefined) =>
  Math.min(MAX_PEOPLE, met(model, townLevel).length);

/**
 * One walker. `cell` = the road cell walked to, `dir` = the direction of that stretch, `next` = the one after it (-1 = none);
 * from (sx, sy) to (ex, ey), `done` of `length` cells are walked; `pause` in seconds.
 * @typedef {{ random: number, standing: boolean, cell: number, dir: number, next: number,
 *   sx: number, sy: number, ex: number, ey: number, length: number, done: number, pause: number, speed: number }} Walker
 */

/** 0 … 1, from the walker's own stream. */
const chance = (/** @type {Walker} */ w) => {
  w.random = (w.random + 0x6d2b79f5) | 0;
  let t = Math.imul(w.random ^ (w.random >>> 15), 1 | w.random);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** @returns {IslandWalkers} */
export const createWalkers = (
  /** @type {{ model: IslandModel, count: number, seed: number }} */ { model: firstModel, count: firstCount, seed },
) => {
  let size = firstModel.size;
  let road = new Uint8Array(0);
  /** Road cells with a road beside them: a single one leads nowhere. @type {number[]} */
  let streets = [];
  /** @type {Walker[]} */
  const walkers = [];
  /** @type {IslandPerson[]} */
  const people = [];

  /** The road cell beside `cell` in direction `d`, else -1. */
  const beside = (/** @type {number} */ cell, /** @type {number} */ d) => {
    const x = (cell % size) + DX[d];
    const y = Math.floor(cell / size) + DY[d];
    return x >= 0 && y >= 0 && x < size && y < size && road[y * size + x] ? y * size + x : -1;
  };

  /** Where to go on from `cell`, reached walking `dir`: any road but back; back at an end; -1 = no road at all. */
  const choose = (/** @type {Walker} */ w, /** @type {number} */ cell, /** @type {number} */ dir) => {
    const back = (dir + 2) % 4;
    let ways = 0;
    for (let d = 0; d < 4; d++) if (d !== back && beside(cell, d) >= 0) ways++;
    if (!ways) return beside(cell, back) >= 0 ? back : -1;
    let nth = Math.floor(chance(w) * ways);
    for (let d = 0; d < 4; d++) if (d !== back && beside(cell, d) >= 0 && !nth--) return d;
    return -1;
  };

  /** The stretch from where one is now to the lane point of the next cell. false = no road leads on. */
  const depart = (/** @type {Walker} */ w, /** @type {IslandPerson} */ p) => {
    let dir = w.next;
    if (dir < 0 || beside(w.cell, dir) < 0) dir = choose(w, w.cell, w.dir); // the road ahead is gone
    if (dir < 0) return false;
    w.cell = beside(w.cell, dir);
    w.dir = dir;
    w.next = choose(w, w.cell, dir);
    const right = (dir + 3) % 4;
    w.ex = (w.cell % size) + LANE * DX[right];
    w.ey = Math.floor(w.cell / size) + LANE * DY[right];
    // before a bend: the corner of the two lanes, so the walk stays on its side
    if (w.next >= 0 && (w.next + dir) % 2) {
      const then = (w.next + 3) % 4;
      w.ex += LANE * DX[then];
      w.ey += LANE * DY[then];
    }
    w.length = Math.hypot(w.ex - w.sx, w.ey - w.sy);
    w.done = 0;
    p.angle = Math.atan2(w.ex - w.sx, w.ey - w.sy);
    return true;
  };

  const show = (/** @type {Walker} */ w, /** @type {IslandPerson} */ p) => {
    const part = w.length ? w.done / w.length : 0;
    p.x = w.sx + (w.ex - w.sx) * part;
    p.y = w.sy + (w.ey - w.sy) * part;
  };

  /** Onto a street: the one nearest to `near`, else any. */
  const enter = (/** @type {Walker} */ w, /** @type {IslandPerson} */ p, /** @type {IslandCell | null} */ near) => {
    let cell = streets[Math.floor(chance(w) * streets.length)];
    if (near) {
      let best = Infinity;
      for (const i of streets) {
        const far = ((i % size) - near.x) ** 2 + (Math.floor(i / size) - near.y) ** 2;
        if (far < best) {
          best = far;
          cell = i;
        }
      }
    }
    w.cell = cell;
    w.dir = Math.floor(chance(w) * 4);
    w.next = -1;
    w.dir = (choose(w, cell, w.dir) + 4) % 4; // a direction that has a road
    w.next = w.dir;
    const right = (w.dir + 3) % 4;
    w.sx = (cell % size) + LANE * DX[right];
    w.sy = Math.floor(cell / size) + LANE * DY[right];
    w.standing = false;
    w.pause = 0;
    depart(w, p);
    show(w, p);
  };

  /** No streets: in front of a home (of the one nearest to `near`), a few side by side; with no home, in the middle. */
  const stand = (
    /** @type {Walker} */ w,
    /** @type {IslandPerson} */ p,
    /** @type {number} */ i,
    /** @type {IslandPlaced[]} */ houses,
    /** @type {IslandCell | null} */ near,
  ) => {
    const middle = (size - 1) / 2;
    let home = houses[i % (houses.length || 1)] ?? { x: middle, y: middle, turn: 0 };
    if (near)
      for (const other of houses)
        if (Math.hypot(other.x - near.x, other.y - near.y) < Math.hypot(home.x - near.x, home.y - near.y)) home = other;
    const front = home.turn;
    const right = (front + 3) % 4;
    const aside = ((i % 3) - 1) * 0.27;
    const out = 0.55 + (Math.floor(i / 3) % 3) * 0.2;
    w.standing = true;
    p.x = home.x + DX[front] * out + DX[right] * aside;
    p.y = home.y + DY[front] * out + DY[right] * aside;
    p.angle = front * QUARTER;
  };

  const update = (/** @type {IslandModel} */ model, /** @type {number} */ count, /** @type {IslandCell | null} */ near = null) => {
    // a bigger land grows on all sides: everybody keeps their place
    const shift = (model.size - size) / 2;
    const wide = size;
    size = model.size;
    road = new Uint8Array(size * size);
    for (const item of model.placed) if (kindOf(item.thing)?.gives === 'road') road[item.y * size + item.x] = 1;
    streets = [];
    for (let cell = 0; cell < size * size; cell++)
      if (road[cell] && (beside(cell, 0) >= 0 || beside(cell, 1) >= 0 || beside(cell, 2) >= 0 || beside(cell, 3) >= 0)) streets.push(cell);
    const houses = homes(model);
    const wanted = Math.max(0, Math.min(MAX_PEOPLE, Math.floor(count) || 0));
    walkers.length = Math.min(walkers.length, wanted);
    people.length = walkers.length;
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      const p = people[i];
      p.x += shift;
      p.y += shift;
      w.sx += shift;
      w.sy += shift;
      w.ex += shift;
      w.ey += shift;
      w.cell = (Math.floor(w.cell / wide) + shift) * size + (w.cell % wide) + shift;
      if (!streets.length) stand(w, p, i, houses, null);
      // still on a street: the cell walked to and the one come from are roads
      else if (w.standing || !road[w.cell] || beside(w.cell, (w.dir + 2) % 4) < 0) enter(w, p, p);
    }
    for (let i = walkers.length; i < wanted; i++) {
      /** @type {Walker} */
      const w = {
        random: (seed ^ Math.imul(i + 1, 0x9e3779b1)) | 0,
        standing: true,
        cell: 0,
        dir: 0,
        next: -1,
        sx: 0,
        sy: 0,
        ex: 0,
        ey: 0,
        length: 0,
        done: 0,
        pause: 0,
        speed: 0,
      };
      w.speed = 0.5 + chance(w) * 0.3; // cells a second
      const p = { x: 0, y: 0, angle: 0, look: i ? 1 + Math.floor(chance(w) * LOOKS) : 0, at: 0 };
      walkers.push(w);
      people.push(p);
      if (streets.length) enter(w, p, near);
      else stand(w, p, i, houses, near);
    }
  };

  const step = (/** @type {number} */ ms) => {
    // after a sleeping tab nobody runs across the island
    const seconds = Math.max(0, Math.min(1000, ms)) / 1000;
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      if (w.standing) continue;
      const p = people[i];
      let left = seconds;
      while (left > 0) {
        if (w.pause > 0) {
          const rest = Math.min(w.pause, left);
          w.pause -= rest;
          left -= rest;
          continue;
        }
        const go = w.speed * left;
        const ahead = w.length - w.done;
        if (go < ahead) {
          w.done += go;
          p.at += go;
          break;
        }
        p.at += ahead;
        left -= ahead / w.speed;
        w.done = w.length;
        w.sx = w.ex;
        w.sy = w.ey;
        if (chance(w) < PAUSES) w.pause = 0.8 + chance(w) * 1.7;
        if (!depart(w, p)) {
          show(w, p);
          w.standing = true;
          break;
        }
      }
      if (!w.standing) show(w, p);
    }
  };

  update(firstModel, firstCount);
  return { step, people, update };
};
