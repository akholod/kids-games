// Everything that can stand on the island. Pure. A name is stored for ever (store.js): it never changes its meaning.
// Types: types/island.d.ts

/** @typedef {Partial<Pick<IslandKind, 'one' | 'span' | 'ground' | 'home' | 'price' | 'season'>>} More */

const building = (
  /** @type {IslandLevel} */ level,
  /** @type {MixSubject | null} */ subject = null,
  /** @type {IslandNeed | null} */ gives = null,
  /** @type {More} */ more = {},
) => /** @type {IslandKind} */ ({ group: 'building', subject, gives, level, ...more });

const decor = (/** @type {number} */ price, /** @type {More} */ more = {}) =>
  /** @type {IslandKind} */ ({ group: 'decor', subject: null, gives: null, level: 0, price, ...more });

/** The order is the order of the bag and of the lists. @type {Record<IslandThing, IslandKind>} */
export const KINDS = {
  house: building(0, null, null, { home: true }),
  school: building(0, null, 'school'),
  shop: building(0, 'math', 'food'),
  watertower: building(0, 'naturales', 'water'),
  park: building(0, 'naturales', 'fun'),
  solar: building(0, 'sociales', 'light'),
  library: building(0, 'lengua', 'books'),
  cafe: building(0, 'english', 'food'),
  horreo: building(0, 'cultura', 'food'),
  church: building(0, 'religion'),
  road: { group: 'road', subject: null, gives: 'road', level: 0 },

  terrace: building(1, null, null, { home: true }),
  doctor: building(1, null, 'health'),
  bank: building(1, 'math'),
  bridge: building(1, 'math', 'road'),
  farm: building(1, 'naturales', 'food'),
  windmill: building(1, 'naturales', 'light'),
  townhall: building(1, 'sociales', null, { one: true }),
  firestation: building(1, 'sociales', 'safety'),
  post: building(1, 'lengua', 'mail'),
  cinema: building(1, 'english', 'fun'),
  mill: building(1, 'cultura', 'food'),
  ark: building(1, 'religion', null, { one: true, ground: 'sand' }),

  flats: building(2, null, null, { home: true }),
  pool: building(2, null, 'fun'),
  market: building(2, 'math', 'food'),
  vet: building(2, 'naturales', 'pets'),
  greenhouse: building(2, 'naturales', 'food'),
  station: building(2, 'sociales', 'travel'),
  theatre: building(2, 'lengua', 'fun'),
  hotel: building(2, 'english'),
  stage: building(2, 'cultura', 'fun'),

  stadium: building(3, null, 'fun', { one: true, span: 2 }),
  clocktower: building(3, 'math'),
  observatory: building(3, 'naturales', null, { one: true }),
  lighthouse: building(3, 'sociales', 'travel', { one: true, ground: 'sand' }),
  newspaper: building(3, 'lengua', 'books'),
  airport: building(3, 'english', 'travel', { one: true, span: 2 }),

  tree: decor(5),
  bench: decor(5),
  lantern: decor(5),
  flag: decor(5),
  flowers: decor(5),
  fountain: decor(15),
  statue: decor(15),
  pitch: decor(15),
  xmastree: decor(10, { season: 'xmas' }),
};

/** null = a name this page does not know (from a newer version, or broken). */
export const kindOf = (/** @type {string} */ name) =>
  Object.hasOwn(KINDS, name) ? KINDS[/** @type {IslandThing} */ (name)] : /** @type {IslandKind | null} */ (null);

/** All kinds of a group. */
export const kindsOf = (/** @type {IslandGroup} */ group) =>
  /** @type {IslandThing[]} */ (Object.keys(KINDS)).filter((name) => KINDS[name].group === group);

/** Can it be had on this day of the device? The New Year tree 6 December – 7 January, as in the school (home/places.js). */
export const inSeason = (/** @type {IslandThing} */ name, /** @type {Date} */ date) => {
  if (!KINDS[name].season) return true;
  const day = (date.getMonth() + 1) * 100 + date.getDate(); // 6 December = 1206
  return day >= 1206 || day <= 107;
};

/** What the shop sells on this day. */
export const forSale = (/** @type {Date} */ date) => kindsOf('decor').filter((name) => KINDS[name].price && inSeason(name, date));
