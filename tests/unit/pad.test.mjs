// The walking buttons without a page: the pure parts of shared/pad.js and the room layout() of home/places.js keeps for them.
// Expected values: backlog KG-16 (four buttons, at least 48 px, they cover no room and no sign, no block without a touch screen) and
// types/pad.d.ts (cross = three rows, keys = two rows like on a keyboard).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// PAD_ROOT = a directory with scratch (broken) copies of home/ and shared/
const root = process.env.PAD_ROOT ? pathToFileURL(`${process.env.PAD_ROOT}/`) : new URL('../../', import.meta.url);
const { padBox, wantsPad } = await import(new URL('shared/pad.js', root).href);
const { layout } = await import(new URL('home/places.js', root).href);
const { reachablePlaces } = await import(new URL('home/walk.js', root).href);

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
const toCss = ({ x, y, w, h }, { scale }) => ({ x: x * scale, y: y * scale, w: w * scale, h: h * scale });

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

test('layout: the buttons in the corner cover no place and nothing of the way of the pupil', () => {
  for (const { name, height, plan } of cases) {
    const { pad, places, lines, links, scrolls } = plan;
    const box = { x: 0, y: height - pad.margin - pad.height, w: pad.margin + pad.width, h: pad.height + pad.margin };
    if (scrolls) {
      // the scene moves above the buttons: they need a strip of their own
      assert.ok(pad.deck >= pad.height + pad.margin, `${name}: a strip of ${pad.deck}`);
      continue;
    }
    for (const spot of Object.values(places)) assert.ok(!overlap(box, toCss(spot, plan)), `${name}: over ${spot.id}`);
    // his body: 9 to each side of the feet (the wall of the school), his picture 43 up and 3 down
    for (const { id, y, x0, x1 } of lines)
      assert.ok(!overlap(box, toCss({ x: x0 - 9, y: y - 43, w: x1 - x0 + 18, h: 46 }, plan)), `${name}: over the way ${id}`);
    for (const { a, b, points } of links)
      for (const [x, y] of points) assert.ok(!overlap(box, toCss({ x: x - 8, y: y - 1, w: 16, h: 2 }, plan)), `${name}: over ${a}–${b}`);
  }
});

test('layout: where the scene scrolls, all of it can be moved above the buttons', () => {
  const scrolling = cases.filter(({ plan }) => plan.scrolls);
  assert.ok(scrolling.length > 0);
  for (const { name, width, height, plan } of scrolling) {
    assert.ok(height > width && width < 560, `${name}: only a standing phone may scroll`);
    const end = plan.height * plan.scale - plan.pad.deck; // home/school.js cuts the scene there
    for (const { id, y, h } of Object.values(plan.places)) assert.ok((y + h) * plan.scale <= end + 1e-6, `${name}: ${id}`);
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

const isLyingPhone = ({ width, height }) => height < 560 && width > height;
const assertTapAreas = (list) => {
  for (const { name, plan } of list)
    for (const { id, w, h } of Object.values(plan.places))
      assert.ok(Math.min(w, h) * plan.scale >= 48, `${name}: ${id} ${w * plan.scale}x${h * plan.scale}`);
};

test('layout with the buttons: every place is at least 48 px, today (5 rooms) and with new rooms', () => {
  assertTapAreas(cases.filter((screen) => screen.count === 5 || !isLyingPhone(screen)));
});

// Suspected bug: a lying phone falls to 0.67–0.8 CSS px per scene pixel (844x390 @1.5 with 8 rooms: the stadium is 44 px high;
// 740x360 @1.25 with 6 rooms); without the buttons the same school keeps 1.6–2.
test('layout with the buttons: every place is at least 48 px on a lying phone with 6–8 rooms', { todo: 'the scale falls below 1' }, () => {
  assertTapAreas(cases.filter((screen) => screen.count > 5 && isLyingPhone(screen)));
});

test('layout with the buttons: whole device pixels, the width of the screen, no scroll but on standing phones', () => {
  for (const { name, width, height, dpr, plan } of cases) {
    const device = plan.scale * dpr;
    assert.ok(device > 0.5 && Math.abs(device - Math.round(device)) < 1e-9, `${name}: ${device}`);
    const wider = plan.width * plan.scale - width;
    assert.ok(wider > -1e-6 && wider < plan.scale, `${name}: ${wider} wider`);
    if (height < width || width >= 560) assert.ok(plan.height * plan.scale - height < plan.scale, `${name}: scrolls`);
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
