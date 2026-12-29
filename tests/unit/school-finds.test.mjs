// Where the coins and gifts of a day lie on the map of the school and which of them he walks through (home/finds.js).
// Expected values: .pi/plan-finds.md («School»), not the code; how they look is not tested. What a day hides and pays: finds.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// SCHOOL_HOME = a directory with a scratch (broken) copy of home/*.js
const home = process.env.SCHOOL_HOME ? pathToFileURL(`${process.env.SCHOOL_HOME}/`) : new URL('../../home/', import.meta.url);
const load = (file) => import(new URL(file, home).href);
const { layout, PLACES } = await load('places.js');
const { findsOnWay, placeFinds } = await load('finds.js');
const { residentBox } = await load('residents-art.js');
const { badgePoint, drawBadge, drawSchool } = await load('scene.js');
const { advanceRun, arriveAt, createWalker, startRun } = await load('walk.js');

const SCREENS = [
  [1366, 657],
  [1280, 650],
  [1280, 800],
  [1920, 1080],
  [1180, 820],
  [820, 1180],
  [768, 1024],
  [960, 950],
  [390, 844],
  [360, 640],
  [360, 740],
  [844, 390],
  [740, 360],
];
const ROOMS = ['english', 'math', 'lab', 'library', 'globe', 'art', 'music', 'computer'];
const MEADOWS = ['swings', 'pond'];
const plans = (() => {
  const known = new Map();
  for (const [width, height] of SCREENS)
    for (const dpr of [1, 1.25, 1.5, 2])
      for (const count of [5, 6, 7, 8])
        for (const pad of [false, true]) {
          const plan = layout({ width, height, dpr, rooms: ROOMS.slice(0, count), pad });
          const key = JSON.stringify(plan);
          if (!known.has(key)) known.set(key, { plan, name: `${width}x${height} @${dpr}, ${count} rooms${pad ? ', pad' : ''}` });
        }
  return [...known.values()];
})();
const find = (place, kind = 'coin', id = place) => ({ id, kind, place, slug: '', title: '', ready: false });
const placesOf = (plan) => [...Object.keys(plan.places).filter((id) => id !== 'hall'), ...MEADOWS];
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const lineOf = (plan, id) => plan.lines.find((line) => line.id === id);

/** Every coin and gift that can lie on any plan; all that is wrong once, with the first screen where it is so. */
const everySpot = (problemsOf) => {
  const bad = new Map();
  for (const { plan, name } of plans)
    for (const kind of ['coin', 'gift']) {
      const spots = placeFinds(
        plan,
        placesOf(plan).map((place) => find(place, kind)),
      );
      for (const place of placesOf(plan))
        for (const what of problemsOf(spots[place], plan, place)) {
          const key = `${kind} at ${place} (${plan.shape}): ${what}`;
          const known = bad.get(key) || { count: 0, name, spot: JSON.stringify(spots[place]) };
          known.count++;
          bad.set(key, known);
        }
    }
  assert.deepEqual(
    [...bad].map(([key, { count, name, spot }]) => `${key}, ${count} times, first ${name}: ${spot}`),
    [],
  );
};

test('every place with games and both meadows have a spot on their own ground, inside the world', () => {
  everySpot((spot, plan, place) => {
    if (!spot) return ['no spot'];
    const bad = [];
    const { line, stand, x, y, w, h } = spot;
    const ground = lineOf(plan, line);
    if (!(stand >= ground.x0 && stand <= ground.x1)) bad.push(`he cannot stand there, the ground is ${ground.x0}–${ground.x1}`);
    if (Math.abs(x + w / 2 - stand) > w) bad.push('he takes it from too far');
    // like his own picture: 3 px of shadow under the ground
    if (y + h > ground.y + 3 || y + h < ground.y - 43) bad.push('it is not within his height');
    if (x < 0 || x + w > plan.width || y < 0) bad.push('it leaves the world');
    if (MEADOWS.includes(place)) {
      const { x0, x1, y: at } = plan.meadows[MEADOWS.indexOf(place)];
      if (ground.y !== at || stand < x0 || stand > x1) bad.push('it is not on its meadow');
    } else {
      const own = plan.places[place];
      const beside = own.kind === 'room' ? 0 : 16; // in the yard also right beside it
      if (line !== own.line || stand < own.x - beside || stand > own.x + own.w + beside) bad.push('it is not in its place');
      const other = Object.values(plan.places).find((one) => one !== own && one.line === line && stand >= one.x0 && stand <= one.x1);
      if (other) bad.push(`it is in ${other.id}`);
    }
    return bad;
  });
});

test('it lies on nobody and on no sign, tag, path or stairs, and not where he stops', () => {
  const tag = drawBadge(100);
  const signs = new Map();
  const titleOf = (id) => PLACES[id].title.uk.toLocaleUpperCase('uk');
  everySpot((spot, plan) => {
    if (!signs.has(plan)) signs.set(plan, drawSchool(plan, { titleOf, winter: false, tree: false, pierOpen: true }).signs);
    const bad = [];
    for (const [id, place] of Object.entries(plan.places)) {
      const him = residentBox(plan, id);
      if (him && overlap(spot, him)) bad.push(`on the resident of ${id}`);
      const sign = signs.get(plan)[id];
      if (sign && overlap(spot, sign)) bad.push(`on the sign ${id}`);
      const [x, y] = badgePoint(plan, place, tag.width);
      if (overlap(spot, { x, y, w: tag.width, h: tag.height })) bad.push(`on the tag of ${id}`);
      // a tap on a door must not pay
      if (findsOnWay({ ...plan, finds: { it: { ...spot, id: 'it' } } }, Array(2).fill([place.stand, lineOf(plan, place.line).y])).length)
        bad.push(`taken by standing in ${id}`);
    }
    for (const { kind, a, b, points } of plan.links)
      for (const [end, id] of [
        [points[0], a],
        [points.at(-1), b],
      ])
        if (id === spot.line && Math.abs(end[0] - spot.stand) < spot.w / 2) bad.push(`on the ${kind} ${a}–${b}`);
    return bad;
  });
});

test('a place that is not there is left out', () => {
  const { plan } = plans[0];
  assert.deepEqual(Object.keys(placeFinds(plan, [find('music'), find('nowhere'), find('constructor'), find('lab')])), ['lab']);
  assert.deepEqual(placeFinds(plan, []), {});
  assert.deepEqual(Object.keys(placeFinds({ ...plan, meadows: [] }, [find('pond'), find('ark')])), ['ark']);
});

test('what it is stays with it: the id, the kind, the game, ready', () => {
  const { plan } = plans[0];
  const gift = { id: '2026-12-03/2', kind: 'gift', place: 'lab', slug: 'naturales-animales', title: 'Тварини', ready: true };
  const spot = placeFinds(plan, [gift])[gift.id];
  for (const [key, value] of Object.entries(gift)) assert.equal(spot[key], value, key);
});

// ---- His way ----

/** A plan with finds at these spots: { id: [line, x] }. */
const withFinds = (plan, spots) => ({
  ...plan,
  finds: Object.fromEntries(
    Object.entries(spots).map(([id, [line, x]]) => [
      id,
      { ...find('ark'), id, line, stand: x, x0: x, x1: x, x: x - 5, y: 0, w: 11, h: 11 },
    ]),
  ),
});

test('on his way he takes what he passes, in order, in both directions, also in one long step', () => {
  for (const { plan, name } of plans) {
    const quay = lineOf(plan, 'quay');
    const at = (share) => Math.round(quay.x0 + (quay.x1 - quay.x0) * share);
    const lying = withFinds(plan, { a: ['quay', at(0.2)], b: ['quay', at(0.5)], c: ['quay', at(0.8)] });
    const go = (...shares) =>
      findsOnWay(
        lying,
        shares.map((share) => [at(share), quay.y]),
      ).join('');
    assert.equal(go(0, 1), 'abc', name);
    assert.equal(go(1, 0), 'cba', name);
    assert.equal(go(0.4, 0.6), 'b', name);
    assert.equal(go(0.3, 0.4), '', name);
    assert.equal(go(0.3, 1, 0), 'bca', `${name}: there and back, each once`);
    // in small steps the same
    const steps = Array.from({ length: 101 }, (_, i) => [at(1 - i / 100), quay.y]);
    assert.deepEqual(findsOnWay(lying, steps), ['c', 'b', 'a'], name);
  }
});

test('nothing is taken on another floor at the same place across, nor on the stairs, the steps and the paths', () => {
  for (const { plan, name } of plans) {
    const [ground, upper] = [lineOf(plan, 'floor0'), lineOf(plan, 'floor1')];
    const x = Math.round((upper.x0 + upper.x1) / 2);
    const floors = withFinds(plan, { up: ['floor1', x] });
    assert.deepEqual(
      findsOnWay(
        floors,
        [ground, ground].map(({ y }, i) => [x + (i ? 40 : -40), y]),
      ),
      [],
      name,
    );
    assert.deepEqual(
      findsOnWay(
        floors,
        [upper, upper].map(({ y }, i) => [x + (i ? 40 : -40), y]),
      ),
      ['up'],
      name,
    );
    for (const { a, b, points } of plan.links) {
      const feet = withFinds(plan, { a: [a, points[0][0]], b: [b, points.at(-1)[0]] });
      assert.deepEqual(findsOnWay(feet, points), [], `${name}: ${a}–${b}`);
    }
  }
});

test('he can be sent to every find, and then he stands where he takes it', () => {
  for (const { plan: bare, name } of plans) {
    const plan = { ...bare };
    plan.finds = placeFinds(
      plan,
      placesOf(plan).map((place) => find(place, 'coin', `2026-12-03/${place}`)),
    );
    for (const { id, line, stand } of Object.values(plan.finds)) {
      const walker = createWalker(plan);
      assert.equal(startRun(walker, id), true, `${name}: ${id}`);
      let time = 0;
      while (advanceRun(walker, 0.05) !== id) assert.ok((time += 0.05) < 1.5, `${name}: ${id} is too far`);
      assert.deepEqual([walker.line, walker.x, walker.goal, walker.run], [line, stand, null, null], `${name}: ${id}`);
      const at = lineOf(plan, line).y;
      assert.ok(findsOnWay(plan, Array(2).fill([walker.x, at])).includes(id), `${name}: ${id} is not taken there`);
      arriveAt(walker, 'nowhere');
      assert.equal(walker.x, stand);
    }
  }
});
