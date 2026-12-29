// The walking buttons without a page: the pure parts of shared/pad.js and the room layout() of home/places.js keeps for them.
// Expected values: backlog KG-16 (four buttons, at least 48 px, they cover no room and no sign, no block without a touch screen), KG-17 and
// .pi/plan-big-map.md (the size of a pixel does not depend on the rooms; the camera keeps him and his place clear of the buttons),
// types/pad.d.ts (cross = three rows, keys = two rows like on a keyboard).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// PAD_ROOT = a directory with scratch (broken) copies of home/ and shared/
const root = process.env.PAD_ROOT ? pathToFileURL(`${process.env.PAD_ROOT}/`) : new URL('../../', import.meta.url);
const { padBox, wantsPad } = await import(new URL('shared/pad.js', root).href);
const { layout } = await import(new URL('home/places.js', root).href);
const { arriveAt, createWalker, positionOf, reachablePlaces } = await import(new URL('home/walk.js', root).href);
const { createCamera } = await import(new URL('home/camera.js', root).href);

test('padBox: three arrows across with a line around each; the cross has three rows, the keys two', () => {
  assert.deepEqual(padBox({ shape: 'cross', arrow: 60, line: 3 }), { width: 192, height: 192 }); // 3 × 60 + 4 × 3
  assert.deepEqual(padBox({ shape: 'keys', arrow: 50, line: 2 }), { width: 158, height: 106 }); // 3 × 50 + 4 × 2, 2 × 50 + 3 × 2
  assert.deepEqual(padBox({ shape: 'cross', arrow: 48, line: 0 }), { width: 144, height: 144 });
});

test('padBox: missing sizes have defaults, a cross of at least 48 px arrows', () => {
  const { width, height } = padBox({});
  assert.equal(width, height);
  assert.ok(width >= 3 * 48, `${width}`);
  assert.deepEqual(padBox({ shape: 'keys' }).width, width);
});

test('wantsPad: asks for the main pointer, so a laptop that also has a touch screen gets no pad', (t) => {
  t.after(() => delete globalThis.matchMedia);
  // what the browsers answer; an iPad also says yes to any-hover, a touch laptop to any-pointer: coarse
  const devices = {
    tablet: { '(pointer: coarse)': true, '(any-pointer: coarse)': true, '(any-hover: hover)': true },
    touchLaptop: { '(pointer: fine)': true, '(hover: hover)': true, '(any-pointer: coarse)': true, '(any-hover: hover)': true },
    laptop: { '(pointer: fine)': true, '(hover: hover)': true, '(any-hover: hover)': true },
  };
  const answer = (device) => {
    globalThis.matchMedia = (query) => ({ matches: !!devices[device][query] });
    return wantsPad().matches;
  };
  assert.deepEqual([answer('tablet'), answer('touchLaptop'), answer('laptop')], [true, false, false]);
});

// ---- The layout with the walking buttons ----

const SCREENS = [
  [360, 640],
  [360, 740],
  [390, 844],
  [844, 390],
  [740, 360],
  [768, 1024],
  [820, 1180],
  [1180, 820],
  [800, 1280],
  [1280, 800],
];
const ROOMS = ['english', 'math', 'lab', 'library', 'globe', 'art', 'music', 'computer'];
const OUTSIDE = ['hall', 'stadium', 'horreo', 'ark', 'pier'];
const cases = SCREENS.flatMap(([width, height]) =>
  [1, 1.25, 1.5, 2, 3].flatMap((dpr) =>
    [5, 6, 7, 8].map((count) => {
      const rooms = ROOMS.slice(0, count);
      const plan = layout({ width, height, dpr, rooms, pad: true });
      return { name: `${width}x${height} @${dpr}, ${count} rooms`, width, height, dpr, count, rooms, plan };
    }),
  ),
);
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('layout: every touch screen of the list gets the buttons, at least 48 px each; without `pad` there is none', () => {
  for (const { name, width, height, dpr, rooms, plan } of cases) {
    assert.ok(plan.pad, name);
    assert.ok(plan.pad.arrow >= 48, `${name}: ${plan.pad.arrow}`);
    const { width: w, height: h } = padBox(plan.pad);
    assert.deepEqual([plan.pad.width, plan.pad.height], [w, h], name);
    assert.equal(layout({ width, height, dpr, rooms }).pad, null, name);
    assert.equal(layout({ width, height, dpr, rooms, pad: false }).pad, null, name);
  }
});

/** A list of what is wrong, each thing once with the first screen where it is so. */
const collect = () => {
  const bad = new Map();
  return {
    add(what, where) {
      const known = bad.get(what) || { count: 0, where };
      known.count++;
      bad.set(what, known);
    },
    expectNone: () =>
      assert.deepEqual(
        [...bad].map(([what, { count, where }]) => `${what}: ${count} times, first ${where}`),
        [],
      ),
  };
};
/** The walking buttons on the screen, in scene px of the view. */
const padOnView = ({ height, plan: { pad, scale } }) => ({
  x: 0,
  y: (height - pad.margin - pad.height) / scale,
  w: (pad.margin + pad.width) / scale,
  h: (pad.height + pad.margin) / scale,
});
const inView = ({ x, y, w, h }, camera) => ({ x: x - camera.x, y: y - camera.y, w, h });
const say = ({ x, y, w, h }) => `${x}, ${y}, ${w} × ${h}`;

// a box = the tap area of a place together with its board (types/school.d.ts, putOutside)
test('the camera keeps him, his place and its board clear of the walking buttons and of the rows of the other buttons', () => {
  const bad = collect();
  for (const screen of [...cases, ...cases.map(({ rooms, ...rest }) => ({ ...rest, plan: layout({ ...rest, rooms }), isBare: true }))]) {
    const { plan, name, isBare } = screen;
    const { view, margin } = plan;
    for (const spot of Object.values(plan.places)) {
      const walker = createWalker(plan);
      arriveAt(walker, spot.id);
      const [x, y] = positionOf(walker);
      const camera = createCamera(plan, [x, y]);
      const who = `${plan.shape}${plan.compact ? ' phone' : ''}${isBare ? '' : ' with the buttons'}`;
      // his body: 9 to each side of the feet, his picture 43 up and 3 down
      for (const [what, box] of [
        [spot.id, inView(spot, camera)],
        [`him at ${spot.id}`, inView({ x: x - 9, y: y - 43, w: 18, h: 46 }, camera)],
      ]) {
        const where = `${name}: ${say(box)} of ${view.w} × ${view.h}`;
        if (box.x < 0 || box.x + box.w > view.w) bad.add(`${who}, ${what} is cut at the side`, where);
        if (box.y < margin.top) bad.add(`${who}, ${what} is under the row at the top`, `${where}, the row ends at ${margin.top}`);
        const end = view.h - margin.bottom;
        if (box.y + box.h > end) bad.add(`${who}, ${what} is under the lower edge`, `${where}, it is at ${end}`);
        if (!isBare && overlap(padOnView(screen), box)) bad.add(`${who}, the walking buttons cover ${what}`, where);
      }
    }
  }
  bad.expectNone();
});

test('wherever he walks, the walking buttons do not cover him', () => {
  const bad = collect();
  for (const screen of cases) {
    const { plan, name } = screen;
    const points = [
      ...plan.lines.flatMap(({ y, x0, x1 }) => Array.from({ length: 41 }, (_, i) => [x0 + ((x1 - x0) * i) / 40, y])),
      ...plan.links.flatMap(({ points: way }) =>
        way.slice(1).flatMap(([bx, by], i) => {
          const [ax, ay] = way[i];
          return [0, 0.25, 0.5, 0.75, 1].map((share) => [ax + (bx - ax) * share, ay + (by - ay) * share]);
        }),
      ),
    ];
    for (const [x, y] of points) {
      const box = inView({ x: x - 9, y: y - 43, w: 18, h: 46 }, createCamera(plan, [x, y]));
      if (overlap(padOnView(screen), box)) bad.add(plan.shape, `${name}: he is at ${x}, ${y}, in the view ${say(box)}`);
    }
  }
  bad.expectNone();
});

test('only on a standing phone the scene ends above the buttons, and then they have a strip of their own', () => {
  for (const { name, width, height, plan } of cases) {
    const { pad, view, scale, scrolls } = plan;
    const isAbove = height > width && width < 560 && scrolls;
    const strip = height - view.h * scale;
    if (isAbove) assert.ok(strip > pad.height + pad.margin - scale, `${name}: a strip of ${strip}`);
    else assert.ok(strip <= 1e-6 && strip > -scale, `${name}: ${strip}`);
  }
});

test('layout with the buttons: every place once, inside, apart, and he can get everywhere', () => {
  for (const { name, rooms, plan } of cases) {
    const spots = Object.values(plan.places);
    const ids = [...rooms, ...OUTSIDE].sort();
    assert.deepEqual(spots.map(({ id }) => id).sort(), ids, name);
    assert.deepEqual(reachablePlaces(plan).sort(), ids, name);
    spots.forEach((spot, i) => {
      const { id, x, y, w, h } = spot;
      assert.ok(x >= 0 && y >= 0 && x + w <= plan.width && y + h <= plan.height, `${name}: ${id} outside`);
      for (const other of spots.slice(i + 1)) assert.ok(!overlap(spot, other), `${name}: ${id} over ${other.id}`);
    });
  }
});

test('layout with the buttons: every place is at least 48 px, today (5 rooms) and with new rooms, also on a lying phone', () => {
  for (const { name, plan } of cases)
    for (const { id, w, h } of Object.values(plan.places))
      assert.ok(Math.min(w, h) * plan.scale >= 48, `${name}: ${id} ${w * plan.scale}x${h * plan.scale}`);
});

// KG-17: a lying phone fell to 0.67–0.8 CSS px per scene pixel when it got more rooms
test('KG-17: a scene pixel is the same with 5, 6, 7 and 8 rooms, and at least 1.5 CSS px on phones', () => {
  for (const { name, width, height, dpr, rooms, count, plan } of cases) {
    const bare = layout({ width, height, dpr, rooms });
    const [first, bareFirst] = [true, false].map((pad) => layout({ width, height, dpr, rooms: ROOMS.slice(0, 5), pad }));
    assert.equal(plan.scale, first.scale, `${name}: with the buttons`);
    assert.equal(bare.scale, bareFirst.scale, `${name}: without them`);
    if (count !== 8 || Math.min(width, height) >= 560) continue;
    for (const { scale } of [plan, bare]) assert.ok(scale >= 1.5, `${name}: ${scale}`);
  }
});

test('a narrow standing phone at 125 %: 1.6 CSS px, so that its two rooms fit side by side', () => {
  for (const [width, height] of [
    [360, 640],
    [360, 740],
  ])
    for (const rooms of [ROOMS.slice(0, 5), ROOMS])
      for (const pad of [false, true]) {
        const plan = layout({ width, height, dpr: 1.25, rooms, pad });
        assert.equal(plan.scale, 1.6, `${width}x${height}, ${rooms.length} rooms, ${pad}`);
        assert.ok(plan.view.w >= 178, `${plan.view.w}`); // SHAPES.tall
      }
});

test('layout with the buttons: whole device pixels, the view is as wide as the screen, higher than it only with more rooms or on a phone', () => {
  for (const { name, width, height, dpr, count, plan } of cases) {
    const device = plan.scale * dpr;
    assert.ok(device > 0.5 && Math.abs(device - Math.round(device)) < 1e-9, `${name}: ${device}`);
    const wider = plan.view.w * plan.scale - width;
    assert.ok(wider > -1e-6 && wider < plan.scale, `${name}: ${wider} wider`);
    assert.equal(plan.scrolls, plan.height > plan.view.h, `${name}: scrolls`);
    // a phone at the smallest readable pixel: a standing one has no room for the yard, a low lying one none for the ark under the buttons
    if (count === 5 && Math.min(width, height) >= 560) assert.equal(plan.scrolls, false, `${name}: higher`);
  }
});

test('layout with the buttons: a new room moves none of the older ones', () => {
  const doors = (plan) => {
    const inside = Object.values(plan.places).filter(({ kind }) => kind === 'room' || kind === 'hall');
    return Object.fromEntries(
      inside.map(({ id, x, line }) => [id, `${line}, door ${inside.filter((other) => other.line === line && other.x < x).length}`]),
    );
  };
  for (const { name, width, height, dpr, count, plan } of cases) {
    if (count === 8) continue;
    const more = doors(layout({ width, height, dpr, rooms: ROOMS.slice(0, count + 1), pad: true }));
    for (const [id, at] of Object.entries(doors(plan))) assert.equal(more[id], at, `${name} + 1: ${id}`);
  }
});
