// The pointers at the edges of the map and the small map (home/pointers.js, home/map.js), the pure parts, on every usual screen.
// Expected values: .pi/plan-big-map.md («Pointers» 5, «Map» 6) and the decisions of 2026-12-29, not the code. The real buttons:
// tests/e2e/school-map.spec.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { runs, sample } from './amount.mjs';

// SCHOOL_HOME = a directory with a scratch (broken) copy of home/*.js
const home = process.env.SCHOOL_HOME ? pathToFileURL(`${process.env.SCHOOL_HOME}/`) : new URL('../../home/', import.meta.url);
const load = (file) => import(new URL(file, home).href);
const { layout, PLACES } = await load('places.js');
const { createCamera } = await load('camera.js');
const { drawSchool } = await load('scene.js');
const { pointersFor } = await load('pointers.js');
const { mapLayout, placeBeside } = await load('map.js');

const SCREENS = [
  [1366, 657],
  [1280, 650],
  [1280, 800],
  [1920, 1080],
  [1180, 820],
  [820, 1180],
  [768, 1024],
  [800, 1280],
  [390, 844],
  [360, 640],
  [360, 740],
  [844, 390],
  [740, 360],
];
const ROOMS = ['english', 'math', 'lab', 'library', 'globe', 'art', 'music', 'computer'];
const INSIDE = [...ROOMS, 'hall'];
const titleOf = (id) => PLACES[id].title.uk.toLocaleUpperCase('uk');

const allScreens = SCREENS.flatMap(([width, height]) =>
  [1, 1.5, 2].flatMap((dpr) =>
    [5, 6, 7, 8].flatMap((count) =>
      [false, true].map((pad) => ({
        name: `${width}x${height} @${dpr}, ${count} rooms${pad ? ', pad' : ''}`,
        width,
        height,
        plan: layout({ width, height, dpr, rooms: ROOMS.slice(0, count), pad }),
      })),
    ),
  ),
);
const screens = sample(allScreens, 80);

const overlap = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
const say = ({ x, y, w, h }) => `${[x, y].map(Math.round)} ${Math.round(w)} × ${Math.round(h)}`;

/** The buttons over the view with their outlines, CSS px, about as home/school.css puts them. */
const hudOf = ({ width, height, plan: { compact, pad, shape } }) => {
  const [edge, row, gap, who, continueW] = compact ? [5, 52, 4, 156, 234] : [10, 66, 8, 218, 362];
  const places = !compact && width >= 800 ? 456 : row * 3 + gap * 2;
  const low = height - edge - row;
  const boxes = [
    { x: edge, y: edge, w: who, h: row },
    compact && shape === 'tall'
      ? { x: edge, y: edge + row + 3, w: 80, h: 24 }
      : { x: edge + who + gap, y: edge + (row - 36) / 2, w: 90, h: 36 },
    { x: width - edge - places, y: edge, w: places, h: row },
  ];
  if (!pad) return [...boxes, { x: edge, y: low, w: row, h: row }, { x: width - edge - continueW, y: low, w: continueW, h: row }];
  const right = edge * 2 + pad.width;
  boxes.push({ x: edge, y: height - pad.margin - pad.height, w: pad.width, h: pad.height });
  if (compact && shape === 'tall') return [...boxes, { x: right, y: height - edge - pad.height, w: width - right - edge, h: pad.height }];
  return [...boxes, { x: width - edge - continueW - gap - 176, y: low, w: continueW + gap + 176, h: row }];
};

/** What is on the screen when he stands at a place: everything in CSS px of the screen. */
const standAt = (screen, id) => {
  const { plan, width, height } = screen;
  const { scale, places, lines } = plan;
  screen.signs ??= drawSchool(plan, { titleOf, winter: false, tree: false, pierOpen: true }).signs;
  const y = lines.find((line) => line.id === places[id].line).y;
  const x = places[id].stand;
  const camera = createCamera(plan, [x, y]);
  const onScreen = (box) => ({ x: (box.x - camera.x) * scale, y: (box.y - camera.y) * scale, w: box.w * scale, h: box.h * scale });
  const pupil = onScreen({ x: x - 12, y: y - 34, w: 24, h: 36 });
  const covered = hudOf(screen);
  const size = { w: plan.compact ? 126 : 154, h: plan.compact ? 52 : 54 };
  const view = { w: width, h: plan.view.h === plan.height || !plan.pad?.deck || !plan.compact ? height : plan.view.h * scale };
  const look = { plan, camera, signs: screen.signs, screen: view, covered, here: id, keep: [pupil] };
  const pointers = pointersFor(look);
  return { look, plan, view, pointers: pointers.map((pointer) => ({ ...pointer, ...size })), covered, pupil, onScreen };
};

/** Every place he can stand at on every screen; all that is wrong once, with the first screen where it is so. */
const everywhere = (problemsOf) => {
  const bad = new Map();
  for (const screen of screens)
    for (const id of Object.keys(screen.plan.places))
      for (const [what, detail] of problemsOf(standAt(screen, id), id)) {
        const key = `${screen.plan.shape}${screen.plan.compact ? ' phone' : ''}: ${what}`;
        const known = bad.get(key) || { count: 0, first: `${screen.name}, he is at ${id}${detail ? `: ${detail}` : ''}` };
        known.count++;
        bad.set(key, known);
      }
  assert.deepEqual(
    [...bad].map(([what, { count, first }]) => `${what}, ${count} times, first ${first}`),
    [],
  );
};
const buildingOf = ({ plan: { building }, onScreen }) =>
  onScreen({ x: building.x, y: building.top, w: building.width, h: building.ground - building.top });
const boxOf = (look, to) => (to === 'school' ? buildingOf(look) : look.onScreen(look.plan.places[to]));

// ---- The pointers ----

test('a pointer is for a place that is not wholly seen, never for the one he is at; one each; the rooms are one: «school»', () => {
  everywhere((look, id) => {
    const { pointers, covered, view } = look;
    const bad = [];
    if (new Set(pointers.map(({ to }) => to)).size < pointers.length) bad.push(['two pointers to one place', '']);
    for (const { to } of pointers) {
      if (to === id) bad.push(['a pointer to where he is', to]);
      if (INSIDE.includes(to)) bad.push(['a pointer to a room', to]);
      if (to === 'school' && INSIDE.includes(id)) bad.push(['«school» while he is in it', '']);
      const box = boxOf(look, to);
      const isWhole = box.x >= 0 && box.y >= 0 && box.x + box.w <= view.w && box.y + box.h <= view.h;
      if (isWhole && !covered.some((other) => overlap(other, box))) bad.push([`a pointer to ${to}, which is seen`, say(box)]);
    }
    return bad;
  });
});

test('at most 3 at an edge, 2 on a phone; inside the screen, at the edge behind which the place is', () => {
  everywhere((look) => {
    const { plan, pointers, view } = look;
    const bad = [];
    for (const edge of ['left', 'right', 'up', 'down']) {
      const count = pointers.filter((pointer) => pointer.edge === edge).length;
      if (count > (plan.compact ? 2 : 3)) bad.push([`${count} pointers at one edge`, edge]);
    }
    for (const pointer of pointers) {
      const { to, edge, x, y, w, h } = pointer;
      if (x < 0 || y < 0 || x + w > view.w || y + h > view.h) bad.push([`${to} is outside the screen`, say(pointer)]);
      const box = boxOf(look, to);
      // the free part begins right of the strip of the walking buttons, under and over the rows of the others
      const { left, top, bottom } = plan.margin;
      const isBehind = {
        left: box.x < (plan.shape === 'tall' ? 0 : left * plan.scale),
        right: box.x + box.w > view.w,
        up: box.y < top * plan.scale,
        down: box.y + box.h > view.h - bottom * plan.scale,
      };
      if (!isBehind[edge]) bad.push([`${to} is not behind the ${edge} edge`, say(box)]);
      const isAtEdge = { left: x < view.w / 2 - w / 2, right: x + w > view.w - 20, up: y < view.h / 2, down: y + h > view.h / 2 };
      if (!isAtEdge[edge]) bad.push([`${to} is not at its edge ${edge}`, say(pointer)]);
    }
    return bad;
  });
});

test('a pointer covers no other one, no button and not him', () => {
  everywhere(({ pointers, covered, pupil }) =>
    pointers.flatMap((pointer, i) => [
      ...pointers
        .slice(i + 1)
        .filter((other) => overlap(pointer, other))
        .map((other) => [`${pointer.to} covers ${other.to}`, `${say(pointer)} and ${say(other)}`]),
      ...covered.filter((box) => overlap(pointer, box)).map((box) => [`${pointer.to} covers a button`, `${say(pointer)} and ${say(box)}`]),
      ...(overlap(pointer, pupil) ? [[`${pointer.to} covers him`, `${say(pointer)} and ${say(pupil)}`]] : []),
    ]),
  );
});

test('from the far end of the yard «school» leads back, on every screen; only a wide tablet still sees the school from there', () => {
  const without = new Set();
  for (const screen of screens) {
    const { plan, view, pointers, ...look } = standAt(screen, 'pier');
    if (pointers.some(({ to }) => to === 'school')) continue;
    // the decision: no pointer while the middle of the hall or half of the building is seen
    const hall = look.onScreen(plan.places.hall);
    const house = buildingOf({ plan, ...look });
    const isSeen = hall.x + hall.w / 2 > 0 || Math.min(house.x + house.w, view.w) - Math.max(house.x, 0) >= house.w / 2;
    assert.ok(isSeen, `${screen.name}: only ${pointers.map(({ to }) => to)}`);
    without.add(`${screen.width}x${screen.height}`);
  }
  assert.deepEqual([...without], ['768x1024']);
});

test('from every place there is a pointer when something is outside: nobody stands before an empty edge', () => {
  everywhere((look) => {
    const isOut = ({ x, y, w, h }) => x + w <= 0 || x >= look.view.w || y + h <= 0 || y >= look.view.h;
    const outside = Object.values(look.plan.places).filter(
      (spot) => spot.kind !== 'room' && spot.kind !== 'hall' && isOut(look.onScreen(spot)),
    );
    return outside.length && !look.pointers.length ? [['no pointer at all', `${outside.map(({ id }) => id)} are outside`]] : [];
  });
});

test('laptops and tablets: every place outside has a pointer, or there are 3 at its edge already', () => {
  everywhere((look, id) => {
    const { plan, view, pointers, onScreen } = look;
    if (plan.compact) return [];
    const bad = [];
    for (const spot of Object.values(plan.places)) {
      if (spot.kind === 'room' || spot.kind === 'hall' || spot.id === id || pointers.some(({ to }) => to === spot.id)) continue;
      const { x, y, w, h } = onScreen(spot);
      const edge = x + w / 2 < 0 ? 'left' : x + w / 2 > view.w ? 'right' : y + h / 2 < 0 ? 'up' : y + h / 2 > view.h ? 'down' : null;
      if (edge && pointers.filter((pointer) => pointer.edge === edge).length < 3)
        bad.push([`no pointer to ${spot.id}`, `behind the ${edge} edge`]);
    }
    return bad;
  });
});

test('what is left out for the limit is farther away than what is shown', () => {
  const bad = [];
  let times = 0;
  for (const screen of screens) {
    const { plan } = screen;
    for (const id of Object.keys(plan.places)) {
      const { look, pointers, onScreen } = standAt(screen, id);
      const outside = Object.keys(plan.places).filter((other) => ['yard', 'quay'].includes(plan.places[other].kind) && other !== id);
      /** The edge of a pointer when it is alone: nothing competes with it. */
      const edgeOf = (to) =>
        pointersFor({ ...look, covered: [], keep: [], skip: outside.filter((other) => other !== to) }).find((p) => p.to === to)?.edge;
      /** How far its near side is behind the edge, up to the same number for all places of an edge. */
      const wayTo = (to, edge) => {
        const { x, y, w, h } = onScreen(plan.places[to]);
        return { left: -x - w, right: x, up: -y - h, down: y }[edge];
      };
      for (const edge of ['left', 'right', 'up', 'down']) {
        const shown = pointers.filter((pointer) => pointer.edge === edge && pointer.to !== 'school').map(({ to }) => to);
        const all = outside.filter((to) => edgeOf(to) === edge);
        const limit = (plan.compact ? 2 : 3) - (pointers.some((pointer) => pointer.edge === edge && pointer.to === 'school') ? 1 : 0);
        if (all.length > limit && shown.length) times++;
        for (const to of shown) {
          const nearer = all.filter((other) => wayTo(other, edge) < wayTo(to, edge) - 1);
          if (nearer.length >= limit) bad.push(`${screen.name}, he is at ${id}, ${edge}: ${to} is shown, nearer are ${nearer}`);
        }
      }
    }
  }
  assert.deepEqual(bad.slice(0, 5), []);
  assert.ok(times > runs(30, 5), `the limit counts ${times} times`);
});

test('no pointer to a place that is not open yet, and what must stay visible is not covered', () => {
  for (const { plan, width, height, name } of screens.filter(({ plan: { compact } }) => !compact)) {
    const camera = createCamera(plan, [plan.places.hall.stand, plan.places.hall.y + 40]);
    const options = { plan, camera, signs: {}, screen: { w: width, h: height }, covered: [] };
    const before = pointersFor(options);
    const pier = before.find(({ to }) => to === 'pier');
    if (!pier) continue;
    assert.ok(!pointersFor({ ...options, skip: ['pier'] }).some(({ to }) => to === 'pier'), name);
    const bubble = { x: pier.x, y: pier.y, w: 154, h: 54 };
    for (const pointer of pointersFor({ ...options, keep: [bubble] }))
      assert.ok(!overlap({ ...pointer, w: 154, h: 54 }, bubble), `${name}: ${pointer.to}`);
  }
});

test('a finger has moved the picture away from him: still no pointer to the place he is at', () => {
  let times = 0;
  for (const { plan, width, height, name } of screens) {
    const options = { plan, camera: { x: 0, y: 0 }, signs: {}, screen: { w: width, h: height }, covered: [] };
    const to = (here) => pointersFor({ ...options, here }).map((pointer) => pointer.to);
    for (const id of to(null).filter((other) => other !== 'school')) {
      times++;
      assert.ok(!to(id).includes(id), `${name}: ${id}`);
    }
  }
  assert.ok(times > runs(100, 20));
});

// ---- The map ----

test('the map: every place once, at least 48 px, inside the sheet; nothing overlaps; the sheet fits on the screen', () => {
  const kinds = new Set();
  for (const { plan, width, height, name } of screens)
    for (const tiles of [false, true]) {
      const { kind, w, h, places } = mapLayout({ plan, width, height, tiles });
      kinds.add(kind);
      const why = `${name}, ${kind}`;
      if (tiles) assert.equal(kind, 'tiles', why);
      assert.deepEqual(Object.keys(places).sort(), Object.keys(plan.places).sort(), why);
      assert.ok(w <= width && h <= height - 48, `${why}: the sheet is ${w} × ${h}`); // and a button to go back
      const all = Object.entries(places);
      all.forEach(([id, box], i) => {
        assert.ok(box.w >= 48 && box.h >= 48, `${why}: ${id} is ${say(box)}`);
        assert.ok(
          box.x >= -0.5 && box.y >= -0.5 && box.x + box.w <= w + 0.5 && box.y + box.h <= h + 0.5,
          `${why}: ${id} ${say(box)} of ${w} × ${h}`,
        );
        for (const [other, its] of all.slice(i + 1)) assert.ok(!overlap(box, its), `${why}: ${id} ${say(box)} over ${other} ${say(its)}`);
      });
    }
  assert.deepEqual([...kinds].sort(), ['picture', 'tiles']);
});

test('the map: the arrows lead from every place to every other one, and each goes its own way', () => {
  for (const { plan, width, height, name } of screens)
    for (const tiles of [false, true]) {
      const { places } = mapLayout({ plan, width, height, tiles });
      const middle = ({ x, y, w, h }) => [x + w / 2, y + h / 2];
      const next = {};
      for (const from of Object.keys(places)) {
        next[from] = [];
        for (const [key, axis, sign] of [
          ['left', 0, -1],
          ['right', 0, 1],
          ['up', 1, -1],
          ['down', 1, 1],
        ]) {
          const to = placeBeside(places, from, key);
          if (!to) continue;
          assert.ok((middle(places[to])[axis] - middle(places[from])[axis]) * sign > 0, `${name}: ${key} from ${from} to ${to}`);
          next[from].push(to);
        }
      }
      for (const from of Object.keys(places)) {
        const reached = new Set([from]);
        for (const id of reached) for (const to of next[id]) reached.add(to);
        assert.equal(reached.size, Object.keys(places).length, `${name}: from ${from} only ${[...reached]}`);
      }
    }
});
