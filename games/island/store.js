// The saved island: KF.gameData('island') ↔ the grid, and every change of the saved data. Pure. Types: types/island.d.ts
// A change gives a new save, one that is not allowed gives the same object back; the input is never changed.
// Kinds this page does not know (from a newer version) are never drawn and never lost.
// The page: read gameData anew → readSave → one function from here → write.

import { KINDS, kindOf } from './kinds.js';
import { canPlace, remove, roundLand } from './model.js';
import { DECOR_LIMIT, decorOwned, level, sizeOf, thingsOf } from './town.js';

export { DECOR_LIMIT, decorOwned };

/** 'kind' (in the bag) or 'kind:x:y:turn'; a newer version may add more after the turn: it is kept, not read. */
const THING = /^[^:]+(:-?\d+:-?\d+:[0-3](:.*)?)?$/;

const record = (/** @type {unknown} */ raw) =>
  /** @type {Record<string, any>} */ (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {});

const entries = (/** @type {unknown} */ raw, /** @type {(value: any) => boolean} */ keep) =>
  Object.fromEntries(Object.entries(record(raw)).filter(([key, value]) => key !== '__proto__' && keep(value)));

/** Marks. The sync merge adds numbers up (two devices give 2), so any number counts as the mark. */
const marks = (/** @type {unknown} */ raw) =>
  /** @type {Record<string, 1>} */ (Object.fromEntries(Object.keys(entries(raw, Number.isFinite)).map((key) => [key, 1])));

/** The kind in a thing's string, when this page knows it. */
const handled = (/** @type {string} */ value) => {
  const name = value.split(':')[0];
  return kindOf(name) ? /** @type {IslandThing} */ (name) : null;
};

/** A kind we handle must be written our way; what a newer version writes is kept as it is. */
const sound = (/** @type {unknown} */ value) => typeof value === 'string' && /^[^:]/.test(value) && (!handled(value) || THING.test(value));

/** The building of a round. Its kind is in the id: two devices that answered the same offer make two entries, not one that is overwritten. */
export const prizeId = (/** @type {string} */ roundId, /** @type {string} */ kind) => `${roundId}-b-${kind}`;
const PRIZE = /^(.+)-b-[^-]+$/;

/** One building a round: of two answers the one that stands stays, else the smaller id. Then the offer is over too. */
const oneEach = (/** @type {Record<string, string>} */ things, /** @type {Record<string, string>} */ offers) => {
  /** @type {Map<string, string>} */
  const kept = new Map();
  for (const id of Object.keys(things).sort()) {
    const round = PRIZE.exec(id)?.[1];
    if (!round) continue;
    delete offers[round]; // a merge can bring back an offer that was answered
    const other = kept.get(round);
    const isBetter = other && things[id].includes(':') && !things[other].includes(':');
    if (other) delete things[isBetter ? other : id];
    if (!other || isBetter) kept.set(round, id);
  }
};

/** A one-of-a-kind that the island has already is no choice in an offer that still waits (two offers may both show it). */
const noSecond = (/** @type {Record<string, string>} */ things, /** @type {Record<string, string>} */ offers) => {
  const owned = new Set(Object.values(things).map((value) => value.split(':')[0]));
  for (const [round, kinds] of Object.entries(offers)) {
    const left = kinds.split(',').filter((name) => !(kindOf(name)?.one && owned.has(name)));
    // nothing left to choose: the round is still worth a building
    offers[round] = left.length ? left.join(',') : 'house';
  }
};

/** Anything → a valid save. `v` is not read: the merge may have added it up too. @returns {IslandSave} */
export const readSave = (/** @type {unknown} */ raw) => {
  const save = record(raw);
  const things = entries(save.things, sound);
  const offers = entries(save.offers, (value) => typeof value === 'string' && value !== '');
  oneEach(things, offers);
  noSecond(things, offers);
  return {
    ...save,
    v: 1,
    things,
    offers,
    thanked: marks(save.thanked),
    levels: marks(save.levels),
    days: Object.fromEntries(
      Object.entries(record(save.days))
        .map(([day, rounds]) => [day, marks(rounds)])
        .filter(([, rounds]) => Object.keys(rounds).length),
    ),
  };
};

const withThing = (/** @type {IslandSave} */ save, /** @type {string} */ id, /** @type {string} */ value) => ({
  ...save,
  things: { ...save.things, [id]: value },
});

/** A new thing into the bag; an id that is there already stays as it is. @returns {IslandSave} */
export const give = (/** @type {IslandSave} */ save, /** @type {string} */ id, /** @type {string} */ kind) =>
  Object.hasOwn(thingsOf(save), id) ? save : withThing(save, id, kind);

/**
 * Of a one-of-a-kind that two devices got (a merge) one is shown: a standing one, else the smallest id. The others are kept
 * in the save and not shown.
 * @param {Record<string, string>} things @returns {Set<string>} the ids that are not shown
 */
const seconds = (things) => {
  const ids = Object.keys(things)
    .sort()
    .filter((id) => kindOf(things[id].split(':')[0])?.one)
    .sort((a, b) => Number(things[b].includes(':')) - Number(things[a].includes(':')));
  const seen = new Set();
  return new Set(ids.filter((id) => seen.size === seen.add(things[id].split(':')[0]).size));
};

/**
 * What the save looks like. Things on one cell (a merge of two devices) or where they may not stand (outside the land; on the
 * sand of a shore that has moved away as the land grew): the first by id stays, the others stand on the nearest place that has
 * room for all their cells, else wait in the bag. The same on every device; the save is not changed.
 * @param {IslandSave} save @returns {{ model: IslandModel, bag: IslandBag }}
 */
export const islandOf = (save) => {
  const size = sizeOf(level(save));
  const middle = (size - 1) / 2;
  /** @type {IslandModel} */
  const model = { size, next: 1, land: roundLand(size), placed: [] };
  const bag = /** @type {IslandBag} */ (Object.fromEntries(Object.keys(KINDS).map((name) => [name, []])));
  /** @type {IslandPlaced[]} */
  const homeless = [];
  const things = thingsOf(save);
  const hidden = seconds(things);
  for (const id of Object.keys(things).sort()) {
    const thing = handled(things[id]);
    if (!thing || hidden.has(id)) continue;
    const [, x, y, turn] = things[id].split(':');
    if (x === undefined) {
      bag[thing].push(id);
      continue;
    }
    const item = {
      id,
      thing,
      x: Number(x) + middle,
      y: Number(y) + middle,
      turn: /** @type {IslandPlaced['turn']} */ (Number(turn)),
    };
    (canPlace(model, thing, item) ? model.placed : homeless).push(item);
  }
  // only now: nobody is pushed off its own cell by one that has to look for a new one
  for (const item of homeless) {
    let best = null;
    let near = Infinity;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const far = (x - item.x) ** 2 + (y - item.y) ** 2;
        if (far < near && canPlace(model, item.thing, { x, y })) {
          best = { x, y };
          near = far;
        }
      }
    if (best) model.placed.push({ ...item, ...best });
    else bag[item.thing].push(item.id);
  }
  model.placed.sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const ids of Object.values(bag)) ids.sort();
  return { model, bag };
};

/**
 * From the bag or from another place onto a cell of the current grid; without `turn` it keeps the one it has.
 * @param {IslandSave} save @param {string} id @param {IslandCell} cell @param {IslandPlaced['turn']} [turn]
 * @returns {IslandSave}
 */
export const putThing = (save, id, cell, turn) => {
  const things = thingsOf(save);
  const thing = Object.hasOwn(things, id) ? handled(things[id]) : null;
  if (!thing) return save;
  const { model } = islandOf(save);
  if (!canPlace(remove(model, id), thing, cell)) return save;
  const middle = (model.size - 1) / 2;
  const [, , , before, ...more] = things[id].split(':');
  const value = [thing, cell.x - middle, cell.y - middle, turn ?? (Number(before) || 0), ...more].join(':');
  return value === things[id] ? save : withThing(save, id, value);
};

/** Back into the bag; a one-of-a-kind with its hidden seconds, so that none of them turns up in its place. @returns {IslandSave} */
export const bagThing = (/** @type {IslandSave} */ save, /** @type {string} */ id) => {
  const things = thingsOf(save);
  const thing = Object.hasOwn(things, id) ? handled(things[id]) : null;
  if (!thing) return save;
  const same = KINDS[thing].one ? Object.keys(things).filter((other) => handled(things[other]) === thing) : [id];
  return same.filter((other) => things[other] !== thing).reduce((next, other) => withThing(next, other, thing), save);
};

/** The three buildings of a round, saved before they are shown. @returns {IslandSave} */
export const offer = (/** @type {IslandSave} */ save, /** @type {string} */ roundId, /** @type {IslandThing[]} */ kinds) =>
  !kinds.length || Object.hasOwn(save.offers, roundId) || Object.keys(save.things).some((id) => PRIZE.exec(id)?.[1] === roundId)
    ? save
    : { ...save, offers: { ...save.offers, [roundId]: kinds.join(',') } };

/** One of the offered buildings into the bag, the offer is gone. @returns {IslandSave} */
export const takeOffer = (/** @type {IslandSave} */ save, /** @type {string} */ roundId, /** @type {IslandThing} */ kind) => {
  if (!Object.hasOwn(save.offers, roundId) || !save.offers[roundId].split(',').includes(kind)) return save;
  const { [roundId]: _, ...offers } = save.offers;
  return give({ ...save, offers }, prizeId(roundId, kind), kind);
};

/** A decoration bought for coins, into the bag (the caller spends the coins only when the save changes). @returns {IslandSave} */
export const buy = (/** @type {IslandSave} */ save, /** @type {string} */ id, /** @type {IslandThing} */ kind) => {
  const item = kindOf(kind);
  return item?.group === 'decor' && item.price && decorOwned(save) < DECOR_LIMIT ? give(save, id, kind) : save;
};

/** The sheet of a new level was shown. @returns {IslandSave} */
export const celebrate = (/** @type {IslandSave} */ save, /** @type {number} */ townLevel) =>
  Object.hasOwn(save.levels, townLevel) ? save : { ...save, levels: { ...save.levels, [townLevel]: /** @type {const} */ (1) } };

/** A round that gave a building, on UTC day `day`; other days are dropped. @returns {IslandSave} */
export const countRound = (/** @type {IslandSave} */ save, /** @type {string} */ day, /** @type {string} */ roundId) => {
  const rounds = save.days[day] ?? {};
  if (Object.hasOwn(rounds, roundId) && Object.keys(save.days).length === 1) return save;
  return { ...save, days: { [day]: { ...rounds, [roundId]: /** @type {const} */ (1) } } };
};

/** The hearts for this need of this house were shown. @returns {IslandSave} */
export const thank = (/** @type {IslandSave} */ save, /** @type {string} */ houseId, /** @type {IslandNeed} */ need) => {
  const key = `${houseId}:${need}`;
  return Object.hasOwn(save.thanked, key) ? save : { ...save, thanked: { ...save.thanked, [key]: /** @type {const} */ (1) } };
};
