// The town: families and their wishes, rewards for a round, how big the island is. Pure: no DOM, no clock, no Math.random —
// what looks random comes from an id (the same on every device) or from `rnd`. Types: types/island.d.ts

import { inSeason, KINDS, kindOf, kindsOf } from './kinds.js';
import { gapTo } from './model.js';

/** A building serves the houses up to this far (straight line between the cells). */
export const REACH = 4;
/** Buildings a UTC day; later rounds give a decoration. */
export const DAY_LIMIT = 5;
/** Decorations a child can own, bought and given: more would only slow the island down. */
export const DECOR_LIMIT = 80;
/** Buildings owned: far more than the land holds. The save is part of the whole progress (256 KB), so it must not grow for ever. */
export const CITY_LIMIT = 300;
/** Roads of a round; none while the bag has plenty. */
const [ROADS, ROADS_PLENTY] = [4, 12];
/** Buildings owned that open each level. */
const LEVELS = [0, 8, 20, 40];
/** @type {IslandNeed[]} after the road, in an order of the house's own */
const NEEDS = ['water', 'light', 'food', 'fun', 'books', 'school'];
/** @type {IslandNeed[]} then these, from a village on */
const VILLAGE = ['health', 'mail', 'safety'];
/** @type {IslandNeed[]} then these, from a town on */
const TOWN = ['pets', 'travel'];

/** The starter gift is never written: these lie in the bag until the child puts them down. So a device that has not synced yet
 * cannot push a house that stands on another one back into the bag. */
const STARTER = Object.fromEntries([['start-house', 'house'], ...[1, 2, 3, 4].map((n) => [`start-road-${n}`, 'road'])]);

/** The things of a save with the starter gift: read these, not `save.things`. @returns {Record<string, string>} */
export const thingsOf = (/** @type {IslandSave} */ save) => ({ ...STARTER, ...save.things });

/** How many decorations the island has, standing or in the bag. */
export const decorOwned = (/** @type {IslandSave} */ save) =>
  Object.values(save.things).filter((value) => kindOf(value.split(':')[0])?.group === 'decor').length;

/** How many roads a finished round gives. */
export const roadsFor = (/** @type {IslandSave} */ save) =>
  Object.values(thingsOf(save)).filter((value) => value === 'road').length < ROADS_PLENTY ? ROADS : 0;

/** A steady scramble of a text. */
const hash = (/** @type {string} */ text) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
};

const byText = (/** @type {string} */ a, /** @type {string} */ b) => (a < b ? -1 : a > b ? 1 : 0);

const buildings = () => kindsOf('building');

/** The kinds the island has, standing or in the bag. */
export const ownedKinds = (/** @type {IslandSave} */ save) =>
  new Set(
    Object.values(thingsOf(save))
      .map((value) => value.split(':')[0])
      .filter((name) => kindOf(name)),
  );

/** Buildings owned, standing or in the bag; a one-of-a-kind counts once. */
const owned = (/** @type {IslandSave} */ save) => {
  const names = Object.values(thingsOf(save))
    .map((value) => value.split(':')[0])
    .filter((name) => kindOf(name)?.group === 'building');
  return names.filter((name, i) => !kindOf(name).one || names.indexOf(name) === i).length;
};

const levelFor = (/** @type {number} */ count) => /** @type {IslandLevel} */ (LEVELS.filter((from) => count >= from).length - 1);

/** 0 … 3 by the buildings owned. */
export const level = (/** @type {IslandSave} */ save) => levelFor(owned(save));

/** The level and how far the next one is. @returns {IslandProgress} */
export const progress = (/** @type {IslandSave} */ save) => {
  const count = owned(save);
  const now = levelFor(count);
  return { level: now, owned: count, from: LEVELS[now], to: LEVELS[now + 1] ?? null };
};

/** A level to celebrate: the one the town has, when neither it nor a higher one was celebrated yet; else null. */
export const newLevel = (/** @type {IslandSave} */ save) => {
  const now = level(save);
  return now > 0 && !Object.keys(save.levels).some((done) => Number(done) >= now) ? now : null;
};

/** The buildings that a level adds. */
export const unlockedAt = (/** @type {number} */ townLevel) => buildings().filter((name) => KINDS[name].level === townLevel);

/** Side of the grid; always odd, so that the middle cell stays the middle. */
export const sizeOf = (/** @type {number} */ townLevel) => 15 + 4 * townLevel;

/** The town level a grid was made for: the other way round of sizeOf. */
export const townLevelOf = (/** @type {IslandModel} */ model) => Math.max(0, Math.min(3, Math.floor((model.size - 15) / 4)));

/** What the family of a house wants, one after another. A bigger town adds wishes at the end. @returns {IslandNeed[]} */
export const needsOf = (/** @type {string} */ houseId, townLevel = 0) => {
  const rest = [...NEEDS];
  for (let i = rest.length - 1; i > 0; i--) {
    const j = hash(`${houseId} ${i}`) % (i + 1);
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return ['road', ...rest, ...(townLevel >= 1 ? VILLAGE : []), ...(townLevel >= 2 ? TOWN : [])];
};

/** A road (or a bridge) must touch a side of the house; everything else only has to stand near. */
export const isMet = (/** @type {IslandModel} */ model, /** @type {IslandPlaced} */ house, /** @type {IslandNeed} */ need) =>
  model.placed.some((item) => {
    if (kindOf(item.thing)?.gives !== need) return false;
    const far = gapTo(item, house);
    return need === 'road' ? far === 1 : far <= REACH;
  });

/** The things a family lives in. */
export const homes = (/** @type {IslandModel} */ model) => model.placed.filter((item) => kindOf(item.thing)?.home);

/**
 * The first unmet need of every house, those of a subject with something to repeat first, then roads.
 * Without `roads` it looks behind a missing road.
 * @param {IslandModel} model @param {MixSubject[]} dueSubjects @param {number} townLevel
 */
const wanted = (model, dueSubjects, townLevel, roads = true) => {
  // the buildings that could come now; a one-of-a-kind that stands will not come again
  const givers = buildings().filter(
    (name) => KINDS[name].level <= townLevel && !(KINDS[name].one && model.placed.some((item) => item.thing === name)),
  );
  return homes(model)
    .flatMap((house) => {
      const need = needsOf(house.id, townLevel).find((n) => (roads || n !== 'road') && !isMet(model, house, n));
      if (!need) return [];
      // a road is given by every round
      const from = need === 'road' ? [] : givers.filter((name) => KINDS[name].gives === need);
      const subjects = [...new Set(from.flatMap((name) => KINDS[name].subject ?? []))];
      const due = subjects.filter((s) => dueSubjects.includes(s));
      const list = due.length ? due : subjects;
      return [{ house, need, subject: list.length ? list[hash(house.id) % list.length] : null, due: due.length > 0 }];
    })
    .sort(
      (a, b) => Number(b.due) - Number(a.due) || Number(b.need === 'road') - Number(a.need === 'road') || byText(a.house.id, b.house.id),
    );
};

/**
 * What the families ask for now: one wish a house, and all the shown ones differ, so that the child has a choice.
 * @param {IslandModel} model @param {MixSubject[]} [dueSubjects] @returns {IslandWish[]}
 */
export const wishes = (model, dueSubjects = [], max = 3, townLevel = townLevelOf(model)) => {
  /** @type {Set<IslandNeed>} */
  const asked = new Set();
  return wanted(model, dueSubjects, townLevel)
    .filter(({ need }) => !asked.has(need) && asked.add(need))
    .slice(0, max)
    .map(({ house, need, subject }) => ({ house, need, subject }));
};

/** Every need that is met now; those not in `save.thanked` are new. @returns {IslandMet[]} */
export const met = (/** @type {IslandModel} */ model, townLevel = townLevelOf(model)) =>
  homes(model).flatMap((house) =>
    needsOf(house.id, townLevel)
      .filter((need) => isMet(model, house, need))
      .map((need) => ({ house, need })),
  );

/**
 * What a finished round gives, besides the roads. The caller gives it (store.js) and counts a building with countRound().
 * @param {{ save: IslandSave, model: IslandModel, day: string, score: number, max: number,
 *   subjects: MixSubject[], dueSubjects: MixSubject[], rnd: () => number, date?: Date }} round `subjects` = those of the round;
 *   `date` = the day of the device (for the season), else `day`
 * @returns {IslandReward}
 */
export const rewardOf = ({ save, model, day, score, max, subjects, dueSubjects, rnd, date = new Date(`${day}T12:00`) }) => {
  const pick = (/** @type {IslandThing[]} */ list) => list[Math.floor(rnd() * list.length)];
  const shuffled = (/** @type {IslandThing[]} */ list) =>
    list
      .map((name) => ({ name, at: rnd() }))
      .sort((a, b) => a.at - b.at)
      .map(({ name }) => name);
  const passed = max > 0 && score >= Math.ceil((max * 5) / 8);
  if (progress(save).owned >= CITY_LIMIT) return { nothing: true };
  if (!passed || Object.keys(save.days[day] ?? {}).length >= DAY_LIMIT)
    return decorOwned(save) < DECOR_LIMIT ? { gift: pick(kindsOf('decor').filter((name) => inSeason(name, date))) } : { nothing: true };

  const townLevel = level(save);
  const has = ownedKinds(save);
  const all = buildings().filter((name) => KINDS[name].level <= townLevel && !(KINDS[name].one && has.has(name)));
  /** Those the child has never had, if there are any. */
  const newest = (/** @type {IslandThing[]} */ list) => {
    const fresh = list.filter((name) => !has.has(name));
    return fresh.length ? fresh : list;
  };
  const ofRound = (/** @type {IslandThing} */ name) => subjects.includes(KINDS[name].subject);
  const fitting = (/** @type {IslandWish} */ wish) => all.filter((name) => KINDS[name].gives === wish.need);
  const bubbles = wishes(model, dueSubjects, 3, townLevel);
  const shown = (/** @type {IslandWish} */ wish) => bubbles.some((b) => b.house.id === wish.house.id && b.need === wish.need);
  const fitsRound = (/** @type {IslandWish} */ wish) => fitting(wish).some(ofRound);
  // Behind a missing road too: a building can stand there before the road does.
  const open = wanted(model, dueSubjects, townLevel, false);
  const wish = open.find((w) => shown(w) && fitsRound(w)) ?? open.find(shown) ?? open.find(fitsRound) ?? open[0];
  // A house for one more family: a house, a terrace or flats.
  const families = newest(all.filter((name) => KINDS[name].home));
  const home = families.length > 1 ? pick(families) : families[0];
  // No house yet, or every family has all that a building can give: a home.
  let first = home;
  if (wish) {
    const own = fitting(wish).filter(ofRound);
    const from = own.length ? own : fitting(wish);
    const same = from.filter((name) => KINDS[name].subject === wish.subject);
    const list = newest(same.length ? same : from);
    first = list.length > 1 ? pick(list) : list[0];
  }
  // New to the child: of the round, or of no subject at all (no round would ever bring those).
  const fresh = all.filter((name) => {
    const { subject, level: from, one } = KINDS[name];
    return !has.has(name) && (ofRound(name) || (!subject && from > 0 && !one));
  });
  const order = [
    first,
    ...all.filter((name) => name === 'stadium'), // THE prize: offered until it is taken
    ...shuffled(fresh),
    ...shuffled(all.filter(ofRound)),
    home,
    'school',
    ...shuffled(all),
  ];
  return { offer: /** @type {IslandThing[]} */ ([...new Set(order)].slice(0, 3)) };
};
