// The town of the island: kinds, levels, wishes, rewards — the pure modules games/island/kinds.js and town.js.
// Expected values: the tables and rules of .pi/plan-island-1.md and .pi/plan-island-2.md «Kinds», «town.js» (KG-9), not the modules' output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// ISLAND_ROOT = a directory with a scratch (broken) copy of games/island/
const root = process.env.ISLAND_ROOT ? pathToFileURL(`${process.env.ISLAND_ROOT}/`) : new URL('../../', import.meta.url);
const { KINDS, forSale, inSeason, kindsOf } = await import(new URL('games/island/kinds.js', root).href);
const {
  CITY_LIMIT,
  DAY_LIMIT,
  DECOR_LIMIT,
  REACH,
  isMet,
  level,
  met,
  needsOf,
  newLevel,
  progress,
  rewardOf,
  roadsFor,
  sizeOf,
  unlockedAt,
  wishes,
} = await import(new URL('games/island/town.js', root).href);
const { celebrate, countRound, give, islandOf, offer, putThing, readSave, takeOffer, thank } = await import(
  new URL('games/island/store.js', root).href
);
const { canPlace } = await import(new URL('games/island/model.js', root).href);
const { goodCell } = await import(new URL('games/island/places.js', root).href);

const DAY = '2026-12-28';
const NOW = ['house', 'school', 'shop', 'watertower', 'park', 'solar', 'library', 'cafe', 'horreo', 'church'];
const VILLAGE = ['terrace', 'doctor', 'bank', 'bridge', 'farm', 'windmill', 'townhall', 'firestation', 'post', 'cinema', 'mill', 'ark'];
const TOWN = ['flats', 'pool', 'market', 'vet', 'greenhouse', 'station', 'theatre', 'hotel', 'stage'];
const CITY = ['stadium', 'clocktower', 'observatory', 'lighthouse', 'newspaper', 'airport'];
const ALL = [...NOW, ...VILLAGE, ...TOWN, ...CITY];
const ONE = ['townhall', 'ark', 'stadium', 'observatory', 'lighthouse', 'airport'];
const DECOR = ['tree', 'bench', 'lantern', 'flag', 'flowers', 'fountain', 'statue', 'pitch', 'xmastree'];

const deepFreeze = (value) => {
  if (value && typeof value === 'object') Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
};
const saveOf = (parts = {}) => deepFreeze({ v: 1, things: {}, offers: {}, thanked: {}, levels: {}, days: {}, ...parts });
/** A big lawn (by its size a city: say the town level where it matters). things: [kind, x, y, id?] */
const lawn = (...things) =>
  deepFreeze({
    size: 41,
    next: 1,
    land: Array(41 * 41).fill('grass'),
    placed: things.map(([thing, x, y, id = `${thing}-${x}-${y}`]) => ({ id, thing, x, y, turn: 0 })),
  });
const own = (n, kind) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${kind}${i}`, i % 2 ? kind : `${kind}:${i}:0:0`]));
/** An id of a house whose second need (the first after the road) is `need`. */
const houseWanting = (need, prefix = 'h') => {
  for (let i = 0; i < 2000; i++) if (needsOf(`${prefix}${i}`)[1] === need) return `${prefix}${i}`;
  return assert.fail(`no house wants ${need} after the road`);
};
/** Seeded generator (mulberry32). */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---------- kinds ----------

test('kinds: the table of the plan (stored for ever)', () => {
  const building = (level, subject, gives, more = {}) => ({ group: 'building', subject, gives, level, ...more });
  const decor = (price, more = {}) => ({ group: 'decor', subject: null, gives: null, level: 0, price, ...more });
  assert.deepEqual(KINDS, {
    house: building(0, null, null, { home: true }),
    school: building(0, null, 'school'),
    shop: building(0, 'math', 'food'),
    watertower: building(0, 'naturales', 'water'),
    park: building(0, 'naturales', 'fun'),
    solar: building(0, 'sociales', 'light'),
    library: building(0, 'lengua', 'books'),
    cafe: building(0, 'english', 'food'),
    horreo: building(0, 'cultura', 'food'),
    church: building(0, 'religion', null),
    road: { group: 'road', subject: null, gives: 'road', level: 0 },
    terrace: building(1, null, null, { home: true }),
    doctor: building(1, null, 'health'),
    bank: building(1, 'math', null),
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
    hotel: building(2, 'english', null),
    stage: building(2, 'cultura', 'fun'),
    stadium: building(3, null, 'fun', { one: true, span: 2 }),
    clocktower: building(3, 'math', null),
    observatory: building(3, 'naturales', null, { one: true }),
    lighthouse: building(3, 'sociales', 'travel', { one: true, ground: 'sand' }),
    newspaper: building(3, 'lengua', 'books'),
    airport: building(3, 'english', 'travel', { one: true, span: 2 }),
    tree: decor(5),
    flowers: decor(5),
    bench: decor(5),
    lantern: decor(5),
    flag: decor(5),
    fountain: decor(15),
    statue: decor(15),
    pitch: decor(15),
    xmastree: decor(10, { season: 'xmas' }),
  });
  assert.deepEqual(kindsOf('road'), ['road']);
  assert.deepEqual(kindsOf('decor').sort(), [...DECOR].sort());
  assert.deepEqual(kindsOf('building').sort(), [...ALL].sort());
  assert.equal(ALL.length, 37);
});

test('ground: buildings on grass only, roads and decor also on sand', () => {
  const land = ['sea', 'sand', 'grass', 'grass'];
  const model = deepFreeze({ size: 2, next: 1, land, placed: [] });
  const where = (thing) => [0, 1, 2].map((i) => canPlace(model, thing, { x: i % 2, y: Math.floor(i / 2) }));
  for (const thing of NOW) assert.deepEqual(where(thing), [false, false, true], thing);
  for (const thing of ['road', ...DECOR]) assert.deepEqual(where(thing), [false, true, true], thing);
});

// ---------- levels ----------

// The house of the starter gift is in the bag of everyone, so a child always owns one building more than was given.
test('level: at 8, 20 and 40 buildings, standing or in the bag, the gift included', () => {
  for (const [n, expected] of [
    [1, 0],
    [7, 0],
    [8, 1],
    [19, 1],
    [20, 2],
    [39, 2],
    [40, 3],
    [90, 3],
  ]) {
    assert.equal(level(saveOf({ things: own(n - 1, 'house') })), expected, `${n} buildings`);
    assert.equal(level(saveOf({ things: { ...own(n - 1, 'house'), 'start-house': 'house:0:9:0' } })), expected, `${n}, the gift stands`);
  }
});

test('level: every building counts; roads, decor and unknown kinds do not', () => {
  const six = own(6, 'house'); // + the gift = 7
  for (const kind of ALL) assert.equal(level(saveOf({ things: { ...six, x: `${kind}:0:3:0` } })), 1, kind);
  const others = { ...own(30, 'road'), ...own(30, 'tree'), ...own(30, 'pitch'), ...own(30, 'castle') };
  assert.equal(level(saveOf({ things: { ...six, ...others } })), 0);
});

test('sizeOf: 15, 19, 23, 27', () => assert.deepEqual([0, 1, 2, 3].map(sizeOf), [15, 19, 23, 27]));

// ---------- needs ----------

test('needsOf: road first, then each of the others once, in an order of the house', () => {
  const orders = new Set();
  const second = new Set();
  for (let i = 0; i < 300; i++) {
    const needs = needsOf(`round-${i}-b`);
    assert.equal(needs[0], 'road');
    assert.deepEqual([...needs].sort(), ['books', 'food', 'fun', 'light', 'road', 'school', 'water']);
    assert.deepEqual(needsOf(`round-${i}-b`), needs);
    orders.add(needs.join());
    second.add(needs[1]);
  }
  assert.ok(orders.size > 50, `${orders.size} orders`);
  assert.equal(second.size, 6, 'each need can be the first after the road');
});

test('isMet: near = at most 4 cells in a straight line', () => {
  assert.equal(REACH, 4);
  const house = { id: 'h', thing: 'house', x: 20, y: 20, turn: 0 };
  const near = (dx, dy) => isMet(lawn(['house', 20, 20, 'h'], ['watertower', 20 + dx, 20 + dy]), house, 'water');
  for (const [dx, dy] of [
    [4, 0],
    [-4, 0],
    [0, 4],
    [0, -4],
    [2, 3], // √13
    [1, 1],
  ])
    assert.equal(near(dx, dy), true, `${dx},${dy}`);
  for (const [dx, dy] of [
    [4, 1], // √17 = 4.12
    [-1, -4],
    [3, 3], // √18 = 4.24: inside a square, outside the circle
    [5, 0],
  ])
    assert.equal(near(dx, dy), false, `${dx},${dy}`);
});

test('isMet: a road only at one of the four sides', () => {
  const house = { id: 'h', thing: 'house', x: 20, y: 20, turn: 0 };
  const beside = (dx, dy, thing = 'road') => isMet(lawn(['house', 20, 20, 'h'], [thing, 20 + dx, 20 + dy]), house, 'road');
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    assert.equal(beside(dx, dy), true, `${dx},${dy}`);
  assert.equal(beside(1, 1), false);
  assert.equal(beside(-1, 1), false);
  assert.equal(beside(2, 0), false);
  assert.equal(beside(1, 0, 'flowers'), false);
});

test('isMet: what each building gives', () => {
  const house = { id: 'h', thing: 'house', x: 20, y: 20, turn: 0 };
  const gives = {};
  for (const thing of [...ALL, ...DECOR]) {
    const model = lawn(['house', 20, 20, 'h'], [thing, 21, 20]);
    gives[thing] = needsOf('h', 3).filter((need) => isMet(model, house, need));
  }
  assert.deepEqual(gives, {
    ...Object.fromEntries([...ALL, ...DECOR].map((thing) => [thing, []])),
    school: ['school'],
    shop: ['food'],
    cafe: ['food'],
    horreo: ['food'],
    watertower: ['water'],
    park: ['fun'],
    solar: ['light'],
    library: ['books'],
    doctor: ['health'],
    bridge: ['road'],
    farm: ['food'],
    windmill: ['light'],
    firestation: ['safety'],
    post: ['mail'],
    cinema: ['fun'],
    mill: ['food'],
    pool: ['fun'],
    market: ['food'],
    vet: ['pets'],
    greenhouse: ['food'],
    station: ['travel'],
    theatre: ['fun'],
    stage: ['fun'],
    stadium: ['fun'],
    lighthouse: ['travel'],
    newspaper: ['books'],
    airport: ['travel'],
  });
});

// ---------- wishes ----------

/** The wishes in a hamlet (level 0), as in stage 1. */
const hamlet = (model, due, max = 3) => wishes(model, due, max, 0);
const brief = (list) => list.map(({ house, need, subject }) => `${house.id} ${need} ${subject}`);
/** A house with a road, far from everything else. */
const row = (id, y) => [
  ['house', 5, y, id],
  ['road', 6, y],
];

test('wishes: one for a house, the first of its needs that is not met', () => {
  const [, second, third] = needsOf('h');
  const giver = { water: 'watertower', light: 'solar', food: 'shop', fun: 'park', books: 'library', school: 'school' };
  const wish = (...things) => hamlet(lawn(['house', 20, 20, 'h'], ...things), []).map((w) => w.need);
  assert.deepEqual(wish(), ['road']);
  assert.deepEqual(wish([giver[second], 21, 20]), ['road'], 'a later need does not matter yet');
  assert.deepEqual(wish(['road', 19, 20]), [second]);
  assert.deepEqual(wish(['road', 19, 20], [giver[second], 21, 20]), [third]);
  assert.deepEqual(wish(['road', 19, 20], ...Object.values(giver).map((thing, i) => [thing, 21, 18 + (i % 4), `${thing}`])), []);
});

test('wishes: the subject to play for each need', () => {
  const expected = { water: 'naturales', light: 'sociales', fun: 'naturales', books: 'lengua', school: null };
  for (const [need, subject] of Object.entries(expected)) {
    const id = houseWanting(need);
    assert.deepEqual(brief(hamlet(lawn(...row(id, 20)), [])), [`${id} ${need} ${subject}`]);
  }
  assert.deepEqual(brief(hamlet(lawn(['house', 5, 5, 'h']), ['math'])), ['h road null']);
});

test('wishes: food is given by three subjects: by the house, or the one with something to repeat', () => {
  const eaters = Array.from({ length: 3000 }, (_, i) => `f${i}`).filter((id) => needsOf(id)[1] === 'food');
  const subject = (id, due) => hamlet(lawn(...row(id, 20)), due)[0].subject;
  assert.deepEqual([...new Set(eaters.map((id) => subject(id, [])))].sort(), ['cultura', 'english', 'math']);
  for (const id of eaters.slice(0, 20)) {
    assert.equal(subject(id, []), subject(id, []));
    for (const due of ['cultura', 'english', 'math']) assert.equal(subject(id, ['religion', due]), due);
    assert.ok(['cultura', 'math'].includes(subject(id, ['math', 'cultura'])));
  }
});

test('wishes: due subjects first, then roads, then by the id of the house; three at most', () => {
  const [books, water, light] = [houseWanting('books', 'a'), houseWanting('water', 'c'), houseWanting('light', 'b')];
  const model = lawn(...row(water, 5), ...row(light, 15), ...row(books, 25), ['house', 5, 35, 'z']);
  const names = { [books]: 'books', [water]: 'water', [light]: 'light', z: 'road' };
  const order = (due, max) => hamlet(model, due, max).map((w) => names[w.house.id]);
  assert.deepEqual(order([], 9), ['road', 'books', 'light', 'water']);
  assert.deepEqual(order([]), ['road', 'books', 'light']);
  assert.deepEqual(order(['naturales'], 9), ['water', 'road', 'books', 'light']);
  assert.deepEqual(order(['naturales', 'sociales'], 9), ['light', 'water', 'road', 'books']);
  assert.deepEqual(order(['religion', 'math'], 9), ['road', 'books', 'light', 'water']);
  assert.deepEqual(order(['naturales'], 1), ['water']);
  assert.deepEqual(hamlet(lawn(['shop', 5, 5], ['road', 5, 6]), ['math']), []);
});

test('wishes: at most one of the shown ones is a road', () => {
  const [books, water] = [houseWanting('books', 'x'), houseWanting('water', 'y')];
  const model = lawn(['house', 5, 5, 'b'], ['house', 15, 5, 'a'], ['house', 25, 5, 'c'], ...row(books, 20), ...row(water, 30));
  const order = (due, max) => brief(hamlet(model, due, max));
  assert.deepEqual(order([], 3), ['a road null', `${books} books lengua`, `${water} water naturales`]);
  assert.deepEqual(order(['naturales'], 3), [`${water} water naturales`, 'a road null', `${books} books lengua`]);
  assert.deepEqual(
    order([], 9).filter((wish) => wish.includes(' road ')),
    ['a road null'],
  );
});

test('wishes: the shown ones are all different; families with the same wish are asked for once, by the first of them', () => {
  const [w1, w2, light] = [houseWanting('water', 'a'), houseWanting('water', 'b'), houseWanting('light', 'c')];
  const model = lawn(...row(w1, 5), ...row(w2, 20), ...row(light, 35));
  assert.deepEqual(brief(hamlet(model, [], 9)), [`${w1} water naturales`, `${light} light sociales`]);
  assert.deepEqual(brief(hamlet(lawn(...row(w1, 5), ...row(w2, 20)), [])), [`${w1} water naturales`]);
});

test('met: every met need of every house; those already thanked are not new', () => {
  const model = lawn(
    ['house', 5, 5, 'a'],
    ['road', 5, 6],
    ['park', 7, 5],
    ['house', 30, 30, 'b'],
    ['library', 30, 33],
    ['house', 15, 35, 'c'],
  );
  const list = met(model).map(({ house, need }) => `${house.id}:${need}`);
  assert.deepEqual([...list].sort(), ['a:fun', 'a:road', 'b:books']);
  const save = thank(saveOf(), 'a', 'road');
  assert.deepEqual(list.filter((key) => !(key in save.thanked)).sort(), ['a:fun', 'b:books']);
});

// ---------- rewardOf ----------

/** The reward of many rounds that differ only by chance. */
const rewards = (options = {}, times = 300) =>
  Array.from({ length: times }, (_, seed) =>
    rewardOf({
      save: saveOf(),
      model: lawn(),
      day: DAY,
      score: 8,
      max: 8,
      subjects: ['math'],
      dueSubjects: [],
      rnd: seeded(seed),
      ...options,
    }),
  );
const isOffer = (reward) => Array.isArray(reward.offer) && !('gift' in reward && reward.gift);
const isGift = (reward) => DECOR.includes(reward.gift) && !('offer' in reward && reward.offer);
/** What is offered in every round / in some round. */
const always = (list) => NOW.filter((kind) => list.every(({ offer }) => offer.includes(kind)));
const ever = (list) => [...new Set(list.flatMap(({ offer }) => offer))].sort();

test('reward: a building from 5 of 8 on; in other rounds from 5/8 rounded up', () => {
  for (const [max, enough] of [
    [8, 5],
    [7, 5], // 4.375
    [6, 4], // 3.75
    [5, 4], // 3.125
    [4, 3], // 2.5
    [3, 2], // 1.875
    [2, 2], // 1.25
    [1, 1],
  ]) {
    for (let score = 0; score <= max; score++) {
      const [reward] = rewards({ score, max }, 1);
      assert.ok(score >= enough ? isOffer(reward) : isGift(reward), `${score} of ${max}: ${JSON.stringify(reward)}`);
    }
  }
});

test('reward: at most 5 buildings a day; other days do not count', () => {
  assert.equal(DAY_LIMIT, 5);
  const rounds = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`r${i}`, 1]));
  const after = (days) => rewards({ save: saveOf({ days }) }, 1)[0];
  assert.ok(isOffer(after({ [DAY]: rounds(4) })), 'the fifth');
  assert.ok(isGift(after({ [DAY]: rounds(5) })), 'the sixth');
  assert.ok(isGift(after({ [DAY]: rounds(9) })));
  assert.ok(isOffer(after({ '2026-12-27': rounds(9) })), 'yesterday');
});

test('reward: a gift is any of the decorations of the season', () => {
  assert.deepEqual([...new Set(rewards({ score: 0 }).map((r) => r.gift))].sort(), [...DECOR].sort());
  for (const rnd of [() => 0, () => 1 - 2 ** -32]) assert.ok(isGift(rewards({ score: 0, rnd }, 1)[0]));
});

test('reward: no house on the island → a house and buildings of the subjects of the round', () => {
  const cases = [
    [
      ['math', 'english'],
      ['cafe', 'house', 'shop'],
    ],
    [['naturales'], ['house', 'park', 'watertower']],
    [['religion'], ['church', 'house', 'school']], // filled up with house, school
    [
      ['lengua', 'sociales'],
      ['house', 'library', 'solar'],
    ],
  ];
  for (const [subjects, expected] of cases)
    for (const { offer } of rewards({ subjects }, 100)) assert.deepEqual([...offer].sort(), expected, String(subjects));
  // nothing of a subject: house, school, then any other one that can be given
  const none = rewards({ subjects: [] });
  assert.deepEqual(always(none), ['house', 'school']);
  assert.deepEqual(ever(none), [...NOW].sort());
});

test('reward: more buildings of the subjects than places → chance decides, all of them come', () => {
  const list = rewards({ subjects: ['math', 'english', 'cultura', 'lengua'] });
  assert.deepEqual(always(list), ['house']);
  assert.deepEqual(ever(list), ['cafe', 'horreo', 'house', 'library', 'shop']);
});

test('reward: with a wish one of the three fulfils it, also when its subject was not in the round', () => {
  const books = lawn(...row(houseWanting('books'), 20));
  assert.ok(always(rewards({ model: books, subjects: ['lengua', 'math'] })).includes('library'));
  assert.ok(always(rewards({ model: books, subjects: ['math'] })).includes('library'));
  const school = lawn(...row(houseWanting('school'), 20));
  assert.ok(always(rewards({ model: school, subjects: ['naturales'] })).includes('school'));
});

test('reward: of several wishes the one of a subject of the round', () => {
  const model = lawn(...row(houseWanting('water', 'a'), 5), ...row(houseWanting('light', 'b'), 15), ...row(houseWanting('books', 'c'), 25));
  assert.ok(always(rewards({ model, subjects: ['lengua'] })).includes('library'));
  assert.ok(always(rewards({ model, subjects: ['sociales'] })).includes('solar'));
  // food: the building of the subject that was played
  const food = lawn(...row(houseWanting('food'), 20));
  for (const [subject, kind] of [
    ['math', 'shop'],
    ['english', 'cafe'],
    ['cultura', 'horreo'],
  ])
    assert.ok(always(rewards({ model: food, subjects: [subject] })).includes(kind), subject);
  const eaten = rewards({ model: food, subjects: ['religion'] });
  assert.ok(eaten.every(({ offer }) => offer.some((kind) => ['shop', 'cafe', 'horreo'].includes(kind))));
});

test('reward: a wish that is shown and fits the round wins over the others', () => {
  // four families; the three shown are water, light, fun
  const [w, l, f] = [houseWanting('water', 'a'), houseWanting('light', 'b'), houseWanting('fun', 'c')];
  const model = lawn(...row(w, 5), ...row(l, 12), ...row(f, 19), ...row(houseWanting('books', 'z'), 30));
  assert.ok(always(rewards({ model, subjects: ['sociales', 'lengua'] })).includes('solar'));
  // nothing fits the round: any need
  for (const { offer } of rewards({ model, subjects: ['religion'] }))
    assert.ok(
      offer.some((kind) => ['watertower', 'solar', 'park', 'library'].includes(kind)),
      offer.join(),
    );
  // due: books is shown now, first of all
  assert.ok(always(rewards({ model, subjects: ['lengua'], dueSubjects: ['lengua'] })).includes('library'));
});

test('reward: the need behind a missing road counts too', () => {
  const model = lawn(['house', 20, 20, houseWanting('books')]);
  assert.deepEqual(brief(hamlet(model, [])).length, 1);
  assert.equal(hamlet(model, [])[0].need, 'road');
  assert.ok(always(rewards({ model, subjects: ['math', 'english', 'cultura', 'naturales'] })).includes('library'));
});

test('reward: a house when every house is content, and when only roads are missing', () => {
  const givers = ['road', 'watertower', 'solar', 'shop', 'park', 'library', 'school'];
  const spots = [
    [19, 20],
    [21, 20],
    [21, 21],
    [21, 19],
    [20, 22],
    [20, 18],
    [22, 20],
  ];
  const content = lawn(['house', 20, 20, 'h'], ...givers.map((thing, i) => [thing, ...spots[i]]));
  assert.deepEqual(hamlet(content, []), []);
  const noRoad = deepFreeze({ ...content, placed: content.placed.filter((item) => item.thing !== 'road') });
  assert.deepEqual(brief(hamlet(noRoad, [])), ['h road null']);
  for (const model of [content, noRoad]) {
    const list = rewards({ model, subjects: ['math', 'english', 'cultura', 'lengua'] });
    assert.deepEqual(always(list), ['house']);
  }
});

test('reward: always three different buildings that can be given, whatever the town, the round and the chance', () => {
  const ALL = ['math', 'english', 'lengua', 'naturales', 'sociales', 'cultura', 'religion'];
  for (let seed = 1; seed <= 2000; seed++) {
    const rnd = seeded(seed);
    const some = () => ALL.filter(() => rnd() < 0.35);
    const things = Array.from({ length: Math.floor(rnd() * 25) }, (_, i) => {
      const kind = [...NOW, 'house', 'house', 'road', 'road', 'tree', 'observatory', 'greenhouse', 'lighthouse'][Math.floor(rnd() * 18)];
      return [kind, 10 + (i % 5) * 2 + Math.floor(rnd() * 2), 10 + Math.floor(i / 5), `t${seed}-${i}`];
    });
    const model = lawn(...things);
    const [subjects, dueSubjects] = [some(), some()];
    const { offer } = rewardOf({ save: saveOf(), model, day: DAY, score: 5, max: 8, subjects, dueSubjects, rnd });
    assert.equal(offer.length, 3, `seed ${seed}`);
    assert.equal(new Set(offer).size, 3, `seed ${seed}: ${offer}`);
    for (const kind of offer) assert.ok(NOW.includes(kind), `seed ${seed}: ${kind}`);
    const gives = (needs, kinds = offer) => kinds.some((kind) => needs.includes(KINDS[kind].gives));
    // the first need of every house besides the road
    const open = model.placed
      .filter((item) => item.thing === 'house')
      .flatMap((house) => needsOf(house.id).find((need) => need !== 'road' && !isMet(model, house, need)) ?? []);
    if (open.length) assert.ok(gives(open), `seed ${seed}: nobody needs any of ${offer}`);
    else assert.ok(offer.includes('house'), `seed ${seed}: nobody needs anything and no house in ${offer}`);
    const ofRound = (kinds) => kinds.filter((kind) => subjects.includes(KINDS[kind].subject));
    const shown = hamlet(model, dueSubjects)
      .map((w) => w.need)
      .filter((need) => need !== 'road' && gives([need], ofRound(NOW)));
    if (shown.length) assert.ok(gives(shown, ofRound(offer)), `seed ${seed}: a shown wish fits the round, not ${offer}`);
  }
});

// ---------- stage 2: the town grows (.pi/plan-island-2.md) ----------

const SUBJECTS = ['math', 'english', 'lengua', 'naturales', 'sociales', 'cultura', 'religion'];
/** A save with exactly n buildings, the house of the gift included; `kinds` are some of them, the rest are houses. */
const townOf = (n, kinds = [], parts = {}) => {
  const things = Object.fromEntries(kinds.map((kind, i) => [`k${i}`, kind]));
  for (let i = kinds.length + 1; i < n; i++) things[`z${i}`] = 'house';
  return saveOf({ things, ...parts });
};
const FROM = [1, 8, 20, 40]; // buildings of the smallest town of each level

test('season: the New Year tree only 6 December – 7 January, everything else always', () => {
  const day = (month, date) => new Date(2026, month - 1, date, 12);
  for (const [month, date, expected] of [
    [12, 5, false],
    [12, 6, true],
    [12, 31, true],
    [1, 1, true],
    [1, 7, true],
    [1, 8, false],
    [2, 6, false],
    [7, 6, false],
    [11, 30, false],
  ]) {
    assert.equal(inSeason('xmastree', day(month, date)), expected, `${date}.${month}`);
    assert.equal(forSale(day(month, date)).includes('xmastree'), expected, `${date}.${month} in the shop`);
    assert.deepEqual(
      forSale(day(month, date))
        .filter((kind) => kind !== 'xmastree')
        .sort(),
      DECOR.filter((kind) => kind !== 'xmastree').sort(),
    );
  }
  assert.equal(inSeason('xmastree', new Date(2026, 11, 6, 0, 0)), true, 'from midnight');
  assert.equal(inSeason('xmastree', new Date(2027, 0, 7, 23, 59)), true, 'to midnight');
});

test('season: the New Year tree is a gift only in its days', () => {
  const gifts = (options) => [...new Set(rewards({ score: 0, ...options }, 400).map((r) => r.gift))].sort();
  const rest = DECOR.filter((kind) => kind !== 'xmastree').sort();
  assert.deepEqual(gifts({ day: '2026-12-05' }), rest);
  assert.deepEqual(gifts({ day: '2026-12-06' }), [...DECOR].sort());
  assert.deepEqual(gifts({ day: '2027-01-07' }), [...DECOR].sort());
  assert.deepEqual(gifts({ day: '2027-01-08' }), rest);
});

test('progress: the level, the buildings owned and the borders of the level', () => {
  for (const [n, expected] of [
    [1, { level: 0, owned: 1, from: 0, to: 8 }],
    [7, { level: 0, owned: 7, from: 0, to: 8 }],
    [8, { level: 1, owned: 8, from: 8, to: 20 }],
    [19, { level: 1, owned: 19, from: 8, to: 20 }],
    [20, { level: 2, owned: 20, from: 20, to: 40 }],
    [39, { level: 2, owned: 39, from: 20, to: 40 }],
    [40, { level: 3, owned: 40, from: 40, to: null }],
    [95, { level: 3, owned: 95, from: 40, to: null }],
  ])
    assert.deepEqual(progress(townOf(n)), expected, `${n} buildings`);
  const more = townOf(7, [], { things: { ...townOf(7).things, r: 'road:0:1:0', t: 'fountain', c: 'castle:3:3:0' } });
  assert.deepEqual(progress(more), { level: 0, owned: 7, from: 0, to: 8 }, 'roads, decor and unknown kinds are no buildings');
});

test('newLevel: reached and not celebrated; never in a hamlet', () => {
  assert.equal(newLevel(townOf(1)), null);
  assert.equal(newLevel(townOf(7)), null);
  assert.equal(newLevel(townOf(8)), 1);
  assert.equal(newLevel(townOf(19)), 1);
  assert.equal(newLevel(townOf(8, [], { levels: { 1: 1 } })), null);
  assert.equal(newLevel(townOf(20, [], { levels: { 1: 1 } })), 2);
  assert.equal(newLevel(townOf(40, [], { levels: { 1: 1, 2: 1 } })), 3);
  assert.equal(newLevel(townOf(40, [], { levels: { 1: 1, 2: 1, 3: 1 } })), null);
});

test('newLevel after a jump over a level: only the highest, and the one jumped over never comes later', () => {
  const jumped = townOf(20);
  assert.equal(newLevel(jumped), 2);
  assert.equal(newLevel(celebrate(jumped, 2)), null);
  assert.equal(newLevel(townOf(45)), 3);
  assert.equal(newLevel(celebrate(townOf(45), 3)), null);
});

test('unlockedAt: the buildings a level adds', () => {
  for (const [townLevel, kinds] of [NOW, VILLAGE, TOWN, CITY].entries())
    assert.deepEqual([...unlockedAt(townLevel)].sort(), [...kinds].sort(), `level ${townLevel}`);
  assert.deepEqual(unlockedAt(4), []);
});

// The orders were read off the accepted stage 1 build (28 Dec 2026): `thanked` and the wishes of saved towns hang on them.
test('needsOf: the order of stage 1 stays exactly, for ever', () => {
  const before = {
    'start-house': 'road,school,light,books,food,water,fun',
    'r1-b-house': 'road,light,fun,school,food,water,books',
    'k3x9-b-house': 'road,light,food,school,fun,books,water',
  };
  for (const [id, order] of Object.entries(before)) {
    assert.equal(needsOf(id, 0).join(), order);
    assert.equal(needsOf(id).join(), order, 'without a level: a hamlet');
  }
});

test('needsOf: a village adds health, mail, safety at the end, a town pets and travel', () => {
  for (const id of ['start-house', 'r1-b-house', 'r7-b-terrace', 'x']) {
    const first = needsOf(id, 0);
    assert.equal(first.length, 7);
    assert.deepEqual(needsOf(id, 1), [...first, 'health', 'mail', 'safety']);
    assert.deepEqual(needsOf(id, 2), [...first, 'health', 'mail', 'safety', 'pets', 'travel']);
    assert.deepEqual(needsOf(id, 3), [...first, 'health', 'mail', 'safety', 'pets', 'travel']);
  }
});

test('isMet: the distance counts from the nearest cell of a 2 × 2 building', () => {
  const house = { id: 'h', thing: 'house', x: 20, y: 20, turn: 0 };
  const near = (x, y, thing, need) => isMet(lawn(['house', 20, 20, 'h'], [thing, x, y]), house, need);
  for (const [thing, need] of [
    ['stadium', 'fun'],
    ['airport', 'travel'],
  ]) {
    for (const [x, y] of [
      [15, 20], // its right column is 4 away, its x, y 5
      [24, 20],
      [20, 15],
      [20, 24],
      [17, 16], // nearest cell 18,17: √13
      [19, 21],
    ])
      assert.equal(near(x, y, thing, need), true, `${thing} ${x},${y}`);
    for (const [x, y] of [
      [14, 20],
      [25, 20],
      [20, 14],
      [20, 25],
      [16, 16], // nearest cell 17,17: √18
      [23, 23], // √18
    ])
      assert.equal(near(x, y, thing, need), false, `${thing} ${x},${y}`);
  }
});

test('isMet: a bridge at a side of the house is a road, at a corner or further it is not', () => {
  const house = { id: 'h', thing: 'house', x: 20, y: 20, turn: 0 };
  const by = (dx, dy) => isMet(lawn(['house', 20, 20, 'h'], ['bridge', 20 + dx, 20 + dy]), house, 'road');
  assert.deepEqual([by(1, 0), by(-1, 0), by(0, 1), by(0, -1)], [true, true, true, true]);
  assert.deepEqual([by(1, 1), by(2, 0), by(0, -3)], [false, false, false]);
});

/** A house at 20,20 with a road and everything a hamlet can give, and more. */
const settled = (...more) =>
  lawn(
    ['house', 20, 20, 'h'],
    ['road', 19, 20],
    ['watertower', 21, 20],
    ['solar', 21, 21],
    ['shop', 21, 19],
    ['park', 20, 22],
    ['library', 20, 18],
    ['school', 22, 20],
    ...more,
  );

test('wishes: the new needs come after the old ones, by the level that is given or by the size of the grid', () => {
  const clinic = ['doctor', 18, 20];
  const post = ['post', 18, 19];
  const fire = ['firestation', 18, 21];
  const vet = ['vet', 18, 18];
  const wish = (townLevel, ...more) => brief(wishes(settled(...more), [], 3, townLevel));
  assert.deepEqual(wish(0), []);
  assert.deepEqual(wish(1), ['h health null']);
  assert.deepEqual(wish(1, clinic), ['h mail lengua']);
  assert.deepEqual(wish(1, clinic, post), ['h safety sociales']);
  assert.deepEqual(wish(1, clinic, post, fire), []);
  assert.deepEqual(wish(2, clinic, post, fire), ['h pets naturales']);
  assert.deepEqual(wish(2, clinic, post, fire, vet), ['h travel sociales'], 'only the station gives it in a town');
  assert.deepEqual(wish(3, clinic, post, fire, vet, ['airport', 23, 21]), []);
  for (const [size, expected] of [
    [15, []],
    [19, ['h health null']],
    [23, ['h health null']],
    [27, ['h health null']],
  ]) {
    const all = settled();
    const model = {
      size,
      next: 1,
      land: Array(size * size).fill('grass'),
      placed: all.placed.map((p) => ({ ...p, x: p.x - 12, y: p.y - 12 })),
    };
    assert.deepEqual(brief(wishes(deepFreeze(model))), expected, `${size} × ${size}`);
  }
});

test('wishes and met: families of a terrace and of flats too, and of no other building', () => {
  for (const [kind, isHome] of [...ALL, 'road', 'tree'].map((name) => [name, ['house', 'terrace', 'flats'].includes(name)])) {
    const model = lawn([kind, 20, 20, 'x'], ['watertower', 22, 20]);
    assert.deepEqual(brief(wishes(model, [], 3, 0)), isHome ? ['x road null'] : [], kind);
    assert.deepEqual(
      met(model, 0).map(({ house, need }) => `${house.id} ${need}`),
      isHome ? ['x water'] : [],
      kind,
    );
  }
});

test('met: a need of a higher level is met only in a town that has it', () => {
  const model = lawn(['house', 20, 20, 'h'], ['doctor', 21, 20], ['vet', 20, 21], ['bridge', 19, 20]);
  const list = (townLevel) =>
    met(model, townLevel)
      .map(({ need }) => need)
      .sort();
  assert.deepEqual(list(0), ['road']);
  assert.deepEqual(list(1), ['health', 'road']);
  assert.deepEqual(list(2), ['health', 'pets', 'road']);
});

// ---------- rewardOf in a bigger town ----------

test('reward: only buildings up to the level of the town, and in time each of them', () => {
  for (const [townLevel, allowed] of [NOW, [...NOW, ...VILLAGE], [...NOW, ...VILLAGE, ...TOWN], ALL].entries())
    for (const n of [FROM[townLevel], (FROM[townLevel + 1] ?? 61) - 1]) {
      // rounds of every subject; the school comes only for a wish or to fill up: a round of none, the kinds without a subject owned
      const plainKinds = ['terrace', 'doctor', 'flats', 'pool'].filter((kind) => n >= 8 && allowed.includes(kind));
      const list = [
        ...rewards({ save: townOf(n), subjects: SUBJECTS }, 1500),
        ...rewards({ save: townOf(n, plainKinds), subjects: [] }, 50),
      ];
      const kinds = ever(list);
      assert.deepEqual(
        kinds.filter((kind) => !allowed.includes(kind)),
        [],
        `${n} buildings: too early`,
      );
      assert.deepEqual(
        allowed.filter((kind) => kind !== 'house' && !kinds.includes(kind)),
        [],
        `${n} buildings: never offered`,
      );
    }
});

test('reward: a one-of-a-kind is not offered again, whether it stands or lies in the bag', () => {
  for (const value of [(kind) => kind, (kind, i) => `${kind}:${i * 3 - 8}:0:0`]) {
    const things = Object.fromEntries(ONE.map((kind, i) => [`one${i}`, value(kind, i)]));
    const save = saveOf({ things: { ...townOf(50).things, ...things } });
    for (const subjects of [SUBJECTS, ['sociales'], ['religion'], []])
      for (const { offer: kinds } of rewards({ save, subjects })) {
        assert.equal(new Set(kinds).size, 3);
        assert.deepEqual(
          kinds.filter((kind) => ONE.includes(kind)),
          [],
        );
      }
  }
});

test('reward: kinds of the round the child has never had come before the others', () => {
  // math in a village: shop, bank, bridge. No family without a wish: the first card is a home.
  const save = townOf(10, ['shop', 'terrace', 'doctor']);
  for (const { offer: kinds } of rewards({ save, subjects: ['math'] }))
    assert.deepEqual(kinds.filter((kind) => ['bank', 'bridge', 'shop'].includes(kind)).sort(), ['bank', 'bridge']);
  // all of them owned: they come again
  const all = townOf(12, ['shop', 'bank', 'bridge', 'terrace', 'doctor']);
  const again = rewards({ save: all, subjects: ['math'] });
  for (const { offer: kinds } of again) assert.equal(kinds.filter((kind) => ['bank', 'bridge', 'shop'].includes(kind)).length, 2);
  for (const kind of ['shop', 'bank', 'bridge']) assert.ok(ever(again).includes(kind), kind);
});

test('reward: of the buildings that fulfil a wish and fit the round, one never owned wins', () => {
  const model = lawn(...row(houseWanting('food'), 20));
  const given = (kinds) => rewards({ model, save: townOf(25, kinds), subjects: ['math'] });
  assert.ok(always2(given(['shop']), 'market'));
  assert.ok(always2(given(['market']), 'shop'));
});
const always2 = (list, kind) => list.every(({ offer: kinds }) => kinds.includes(kind));

test('reward: each new need brings a building that fulfils it, whatever the round', () => {
  const doctor = ['doctor', 18, 20];
  const post = ['post', 18, 19];
  const fire = ['firestation', 18, 21];
  for (const [n, more, kinds] of [
    [8, [], ['doctor']],
    [8, [doctor], ['post']],
    [8, [doctor, post], ['firestation']],
    [20, [doctor, post, fire], ['vet']],
    [20, [doctor, post, fire, ['vet', 18, 18]], ['station']],
    [40, [doctor, post, fire, ['vet', 18, 18]], ['station', 'lighthouse', 'airport']],
  ])
    for (const subject of SUBJECTS)
      for (const { offer: three } of rewards({ model: settled(...more), save: townOf(n), subjects: [subject] }, 60))
        assert.ok(
          three.some((kind) => kinds.includes(kind)),
          `${n} buildings, ${subject}: ${three} for ${kinds}`,
        );
});

test('reward: terrace, flats, doctor and pool come in rounds of any subject until the child has them', () => {
  for (const [n, kinds] of [
    [8, ['terrace', 'doctor']],
    [20, ['terrace', 'flats', 'doctor', 'pool']],
    [40, ['terrace', 'flats', 'doctor', 'pool']],
  ])
    for (const subject of SUBJECTS) {
      const seen = ever(rewards({ save: townOf(n), subjects: [subject] }, 400));
      assert.deepEqual(
        kinds.filter((kind) => !seen.includes(kind)),
        [],
        `${n} buildings, ${subject}`,
      );
    }
  // naturales has enough of its own: a doctor or a pool the child has does not take their place
  const has = townOf(25, ['terrace', 'flats', 'doctor', 'pool']);
  const seen = ever(rewards({ save: has, subjects: ['naturales'] }, 400));
  assert.deepEqual(
    seen.filter((kind) => ['doctor', 'pool'].includes(kind)),
    [],
  );
});

test('reward: the stadium is one of the three in every round of a city until it is taken', () => {
  const wants = lawn(...row(houseWanting('books'), 20));
  for (const model of [lawn(), wants, settled()])
    for (const subjects of [SUBJECTS, ['math'], ['religion'], []]) {
      const round = (save) => rewards({ save, model, subjects }, 80);
      assert.ok(round(townOf(39)).every(({ offer: kinds }) => !kinds.includes('stadium')));
      assert.ok(always2(round(townOf(40)), 'stadium'), `40 buildings, ${subjects}`);
      assert.ok(
        always2(
          round(
            townOf(
              70,
              ALL.filter((kind) => kind !== 'stadium'),
            ),
          ),
          'stadium',
        ),
        'everything else is there',
      );
      assert.ok(
        round(townOf(41, ['stadium'])).every(({ offer: kinds }) => !kinds.includes('stadium')),
        'it is in the bag',
      );
    }
});

test('reward: every family content in a bigger town → one more home', () => {
  for (const n of FROM.slice(1))
    for (const { offer: kinds } of rewards({ save: townOf(n), subjects: SUBJECTS }))
      assert.ok(
        kinds.some((kind) => ['house', 'terrace', 'flats'].includes(kind)),
        `${n}: ${kinds}`,
      );
});

test('reward: the rules hold in any town of any level', () => {
  const HOMES = ['house', 'terrace', 'flats'];
  const seen = [0, 0, 0, 0];
  for (let seed = 1; seed <= 1200; seed++) {
    const rnd = seeded(seed);
    const one = (list) => list[Math.floor(rnd() * list.length)];
    const things = {};
    for (let i = Math.floor(rnd() * 60); i > 0; i--) {
      const kind = one([...ALL, 'house', 'terrace', 'road', 'road', 'tree']);
      const spot = `${kind}:${Math.floor(rnd() * 11) - 5}:${Math.floor(rnd() * 11) - 5}:0`;
      things[`t${i}`] = rnd() < 0.4 ? kind : spot;
    }
    const save = saveOf({ things });
    const { model } = islandOf(save);
    const townLevel = level(save);
    seen[townLevel]++;
    const owned = new Set(['house', ...Object.values(things).map((value) => value.split(':')[0])]);
    const subjects = SUBJECTS.filter(() => rnd() < 0.35);
    const dueSubjects = SUBJECTS.filter(() => rnd() < 0.2);
    const { offer: kinds } = rewardOf({ save, model, day: DAY, score: 8, max: 8, subjects, dueSubjects, rnd });
    const note = `seed ${seed}, level ${townLevel}, ${subjects}: ${kinds}`;
    assert.equal(kinds.length, 3, note);
    assert.equal(new Set(kinds).size, 3, note);
    const levelOf = (kind) => [NOW, VILLAGE, TOWN, CITY].findIndex((list) => list.includes(kind));
    for (const kind of kinds) {
      assert.ok(levelOf(kind) >= 0 && levelOf(kind) <= townLevel, note);
      assert.ok(!(ONE.includes(kind) && owned.has(kind)), note);
    }
    const open = model.placed
      .filter((item) => HOMES.includes(item.thing))
      .flatMap((house) => needsOf(house.id, townLevel).find((need) => need !== 'road' && !isMet(model, house, need)) ?? []);
    if (open.length)
      assert.ok(
        kinds.some((kind) => open.includes(KINDS[kind].gives)),
        `${note} for ${open}`,
      );
    else
      assert.ok(
        kinds.some((kind) => HOMES.includes(kind)),
        `${note}: no home`,
      );
    if (townLevel === 3 && !owned.has('stadium')) assert.ok(kinds.includes('stadium'), note);
    // never owned first: at least two of the three cards, when there are so many
    const news = ALL.filter(
      (kind) =>
        levelOf(kind) <= townLevel &&
        !owned.has(kind) &&
        (subjects.includes(KINDS[kind].subject) || ['terrace', 'flats', 'doctor', 'pool', 'stadium'].includes(kind)),
    );
    const got = kinds.filter((kind) => !owned.has(kind)).length;
    assert.ok(got >= Math.min(2, news.length), `${note}: ${got} new, could be ${news}`);
  }
  assert.ok(Math.min(...seen) >= 50, `towns by level: ${seen}`);
});

/** A child plays, takes a building, puts it down. How many rounds until every kind is there. */
const childPlays = (seed, isCurious) => {
  const rnd = seeded(seed);
  let save = readSave(undefined);
  for (let round = 1; round <= 600; round++) {
    const day = new Date(Date.UTC(2027, 1, 1 + Math.floor((round - 1) / 5))).toISOString().slice(0, 10);
    const subjects = SUBJECTS.map((name) => ({ name, at: rnd() }))
      .sort((a, b) => a.at - b.at)
      .slice(0, 3)
      .map(({ name }) => name);
    const { offer: kinds } = rewardOf({ save, model: islandOf(save).model, day, score: 6, max: 8, subjects, dueSubjects: [], rnd });
    assert.ok(kinds, `round ${round} of ${day} gave no building`);
    const owned = new Set(Object.values(save.things).map((value) => value.split(':')[0]));
    const kind = (isCurious && kinds.find((name) => !owned.has(name))) || kinds[Math.floor(rnd() * 3)];
    save = takeOffer(countRound(offer(save, `r${round}`, kinds), day, `r${round}`), `r${round}`, kind);
    for (let i = 1; i <= 4; i++) save = give(save, `r${round}-r${i}`, 'road');
    for (const [id, thing] of [
      [`r${round}-b-${kind}`, kind],
      [`r${round}-r1`, 'road'],
    ]) {
      const { model } = islandOf(save);
      const cell = goodCell(model, thing);
      if (!cell) continue; // the land is full: it waits in the bag
      assert.ok(canPlace(model, thing, cell), `round ${round}: ${thing} on ${cell.x},${cell.y}`);
      save = putThing(save, id, cell, 0);
    }
    save = readSave(JSON.parse(JSON.stringify(save)));
    const has = new Set(Object.values(save.things).map((value) => value.split(':')[0]));
    if (ALL.every((name) => has.has(name))) return { round, save };
  }
  return assert.fail(`seed ${seed}: not all 37 kinds after 600 rounds`);
};

test('a child gets all 37 kinds: one who takes what is new, and one who takes anything', () => {
  for (let seed = 1; seed <= 6; seed++)
    for (const isCurious of [true, false]) {
      const { round, save } = childPlays(seed, isCurious);
      // the last ones need a city, and a round gives one building
      assert.ok(round >= 39, `seed ${seed}: ${round} rounds`);
      for (const kind of ONE) assert.equal(Object.values(save.things).filter((value) => value.split(':')[0] === kind).length, 1, kind);
    }
});

test('goodCell: room for all four cells of a big thing; null when there is none', () => {
  const model = settled();
  const cell = goodCell(model, 'stadium');
  assert.equal(canPlace(model, 'stadium', cell), true);
  // free grass only in single cells
  const land = Array.from({ length: 25 }, (_, i) => (((i % 5) + Math.floor(i / 5)) % 2 ? 'grass' : 'sand'));
  const spots = deepFreeze({ size: 5, next: 1, land, placed: [] });
  assert.equal(goodCell(spots, 'stadium'), null);
  assert.equal(canPlace(spots, 'house', goodCell(spots, 'house')), true);
});

// ---------- the limits: a saved island cannot grow for ever (review of 28 Dec 2026, F1) ----------

const many = (n, kind, prefix = kind) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${prefix}${i}`, kind]));

test('roads: 4 a round while fewer than 12 lie in the bag, those of the gift too; roads that stand do not count', () => {
  // the four of the starter gift lie in the bag of everyone until they are put down
  assert.equal(roadsFor(saveOf()), 4);
  assert.equal(roadsFor(saveOf({ things: many(7, 'road') })), 4, '11 in the bag');
  assert.equal(roadsFor(saveOf({ things: many(8, 'road') })), 0, '12 in the bag');
  assert.equal(roadsFor(saveOf({ things: many(60, 'road') })), 0);
  const placed = Object.fromEntries([1, 2, 3, 4].map((n) => [`start-road-${n}`, `road:${n}:0:0`]));
  assert.equal(roadsFor(saveOf({ things: { ...placed, ...many(11, 'road') } })), 4, 'the gift stands, 11 in the bag');
  assert.equal(roadsFor(saveOf({ things: { ...placed, ...many(12, 'road') } })), 0);
  const long = Object.fromEntries(Array.from({ length: 90 }, (_, i) => [`s${i}`, `road:${(i % 9) - 4}:${Math.floor(i / 9)}:0`]));
  assert.equal(roadsFor(saveOf({ things: { ...long, ...many(7, 'road') } })), 4, '90 stand');
  assert.equal(roadsFor(saveOf({ things: { ...many(7, 'road'), ...many(30, 'bridge'), ...many(30, 'tree') } })), 4, 'only roads are roads');
});

test('reward: a gift only up to the eightieth decoration, bought and given ones together', () => {
  assert.equal(DECOR_LIMIT, 80);
  const decor = (n) =>
    Object.fromEntries(Array.from({ length: n }, (_, i) => [i % 2 ? `d${i}` : `r${i}-g`, i % 3 ? DECOR[i % 9] : `${DECOR[i % 9]}:1:1:0`]));
  const days = { [DAY]: { a: 1, b: 1, c: 1, d: 1, e: 1 } };
  for (const [why, more] of [
    ['a weak round', { score: 4 }],
    ['five buildings today', { score: 8 }],
  ]) {
    const after = (n) => rewards({ save: saveOf({ things: decor(n), ...(more.score === 8 && { days }) }), ...more }, 20);
    for (const reward of after(79)) assert.ok(isGift(reward), `${why}, 79: ${JSON.stringify(reward)}`);
    for (const reward of after(80)) assert.deepEqual(reward, { nothing: true }, `${why}, 80`);
    for (const reward of after(95)) assert.deepEqual(reward, { nothing: true }, `${why}, 95`);
  }
  for (const reward of rewards({ save: saveOf({ things: decor(80) }) }, 20)) assert.ok(isOffer(reward), 'a building still comes');
});

test('reward: from 300 buildings on a round brings neither a building nor a gift', () => {
  assert.equal(CITY_LIMIT, 300);
  for (const reward of rewards({ save: townOf(299) }, 20)) assert.ok(isOffer(reward), JSON.stringify(reward));
  for (const reward of rewards({ save: townOf(299), score: 0 }, 20)) assert.ok(isGift(reward), JSON.stringify(reward));
  for (const n of [300, 340])
    for (const score of [8, 5, 4, 0])
      for (const reward of rewards({ save: townOf(n), score }, 5)) assert.deepEqual(reward, { nothing: true }, `${n}, ${score} of 8`);
});

test('a child who plays 1000 rounds and puts nothing down: the save stops growing at the limits', () => {
  const rnd = seeded(3);
  let save = readSave(undefined);
  let size = 0;
  for (let round = 1; round <= 1000; round++) {
    const day = new Date(Date.UTC(2027, 1, 1 + Math.floor(round / 6))).toISOString().slice(0, 10);
    const score = round % 3 ? 8 : 2;
    const got = rewardOf({ save, model: lawn(), day, score, max: 8, subjects: ['math', 'english'], dueSubjects: [], rnd });
    for (let i = roadsFor(save); i > 0; i--) save = give(save, `r${round}-r${i}`, 'road');
    if (got.offer) save = takeOffer(countRound(offer(save, `r${round}`, got.offer), day, `r${round}`), `r${round}`, got.offer[0]);
    if (got.gift) save = give(save, `r${round}-g`, got.gift);
    if (round === 900) size = Object.keys(save.things).length;
  }
  const count = (kinds) => Object.values(save.things).filter((kind) => kinds.includes(kind)).length;
  assert.equal(count(DECOR), 80);
  assert.equal(progress(save).owned, 300);
  assert.equal(count(['road']) + 4, 12);
  assert.equal(Object.keys(save.things).length, size, 'nothing new in the last hundred rounds');
});
