// The plan of the home screen «Моя школа» (home/places.js): season and evening, layout() for real screens, which rooms are built.
// Expected values: .pi/plan-school.md («Rules», owner's decision of 2026-12-24), .pi/plan-big-map.md (KG-18: the yard is wider than the
// screen) and backlog tasks KG-4 / KG-13, not the code. The camera that moves over it: school-camera.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// SCHOOL_HOME = a directory with a scratch (broken) copy of home/*.js
const home = process.env.SCHOOL_HOME ? pathToFileURL(`${process.env.SCHOOL_HOME}/`) : new URL('../../home/', import.meta.url);
const { ambience, layout, roomsFor, ROOM_ORDER } = await import(new URL('places.js', home).href);

// ---- 1. Season, tree, evening ----

const ZONES = ['UTC', 'Europe/Madrid', 'Europe/Kyiv', 'America/Los_Angeles', 'Asia/Kolkata', 'Pacific/Auckland'];

/** Runs `check` with the device clock in another time zone. */
const inZone = (zone, check) => {
  const before = process.env.TZ;
  process.env.TZ = zone;
  try {
    check();
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
};

/** 'YYYY-MM-DDTHH:MM:SS' without an offset = the device's local time. */
const at = (local) => ambience(new Date(local));

test('the zones really change the clock (or the tests below prove nothing)', () => {
  const hours = ZONES.map((zone) => {
    let hour;
    inZone(zone, () => {
      hour = new Date('2026-12-24T19:30:00Z').getHours();
    });
    return hour;
  });
  assert.deepEqual(hours, [19, 20, 21, 11, 1, 8]);
});

for (const zone of ZONES) {
  test(`${zone}: evening is 20:00–7:00 local time`, () => {
    inZone(zone, () => {
      for (const day of ['2026-12-24', '2026-06-15', '2027-02-16']) {
        const evening = (time) => at(`${day}T${time}`).evening;
        assert.equal(evening('19:59:59'), false, `${day} 19:59`);
        assert.equal(evening('20:00:00'), true, `${day} 20:00`);
        assert.equal(evening('23:59:59'), true, `${day} 23:59`);
        assert.equal(evening('00:00:00'), true, `${day} 00:00`);
        assert.equal(evening('06:59:59'), true, `${day} 6:59`);
        assert.equal(evening('07:00:00'), false, `${day} 7:00`);
        assert.equal(evening('13:00:00'), false, `${day} 13:00`);
      }
    });
  });

  test(`${zone}: snow lies 1 December – 15 February, both days included`, () => {
    inZone(zone, () => {
      const season = (local) => at(local).season;
      assert.equal(season('2026-11-30T23:59:59'), 'none');
      assert.equal(season('2026-12-01T00:00:00'), 'winter');
      assert.equal(season('2026-12-31T23:59:59'), 'winter');
      assert.equal(season('2027-01-01T00:00:00'), 'winter');
      assert.equal(season('2027-01-31T12:00:00'), 'winter');
      assert.equal(season('2027-02-15T23:59:59'), 'winter');
      assert.equal(season('2027-02-16T00:00:00'), 'none');
      assert.equal(season('2028-02-29T12:00:00'), 'none');
      assert.equal(season('2026-07-15T12:00:00'), 'none');
    });
  });

  test(`${zone}: the tree stands 6 December – 7 January, both days included`, () => {
    inZone(zone, () => {
      const tree = (local) => at(local).tree;
      assert.equal(tree('2026-12-05T23:59:59'), false);
      assert.equal(tree('2026-12-06T00:00:00'), true);
      assert.equal(tree('2026-12-31T23:59:59'), true);
      assert.equal(tree('2027-01-01T00:00:00'), true);
      assert.equal(tree('2027-01-07T23:59:59'), true);
      assert.equal(tree('2027-01-08T00:00:00'), false);
      assert.equal(tree('2026-07-06T12:00:00'), false);
    });
  });
}

// ---- 2. The layout for every screen ----

const SCREENS = [
  [1366, 657],
  [1280, 650],
  [1180, 820],
  [820, 1180],
  [390, 844],
  [360, 640],
  [844, 390],
  [768, 1024],
  [1920, 1080],
];
const RATIOS = [1, 1.25, 1.5, 2, 3];
const COUNTS = [5, 6, 7, 8];
const BASE = ['english', 'math', 'lab', 'library', 'globe'];
const EXTRA = ['art', 'music', 'computer'];
const ALL_ROOMS = [...BASE, ...EXTRA];
const OUTSIDE = ['stadium', 'horreo', 'ark', 'pier'];
const MIN_TAP = 48;

const cases = SCREENS.flatMap(([width, height]) =>
  RATIOS.flatMap((dpr) =>
    COUNTS.map((count) => {
      const rooms = ALL_ROOMS.slice(0, count);
      const name = `${width}x${height} @${dpr}, ${count} rooms`;
      return { width, height, dpr, count, rooms, name, plan: layout({ width, height, dpr, rooms }) };
    }),
  ),
);
const spots = (plan) => Object.values(plan.places);
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('layout: every place is there exactly once', () => {
  for (const { plan, rooms, name } of cases) {
    const ids = spots(plan).map((spot) => spot.id);
    assert.deepEqual(ids.sort(), [...rooms, 'hall', ...OUTSIDE].sort(), name);
    for (const [key, spot] of Object.entries(plan.places)) assert.equal(spot.id, key, name);
  }
});

test('layout: every place is inside the scene', () => {
  for (const { plan, name } of cases) {
    for (const { id, x, y, w, h } of spots(plan)) {
      const where = `${name}: ${id} ${JSON.stringify({ x, y, w, h })} in ${plan.width}x${plan.height}`;
      assert.ok(x >= 0 && y >= 0 && x + w <= plan.width && y + h <= plan.height, where);
    }
  }
});

test('layout: rooms overlap neither each other nor the yard, the quay or the cells that wait', () => {
  for (const { plan, name } of cases) {
    const inside = spots(plan).filter((spot) => !OUTSIDE.includes(spot.id));
    const rest = [...spots(plan).filter((spot) => OUTSIDE.includes(spot.id)), ...plan.empty.map((cell) => ({ id: 'empty', ...cell }))];
    inside.forEach((room, i) => {
      for (const other of [...inside.slice(i + 1), ...rest]) assert.ok(!overlap(room, other), `${name}: ${room.id} over ${other.id}`);
    });
  }
});

test('layout: every place is at least 48 CSS px wide and high', () => {
  for (const { plan, name } of cases) {
    for (const { id, w, h } of spots(plan)) {
      const size = `${name}: ${id} is ${w * plan.scale}x${h * plan.scale}`;
      assert.ok(w * plan.scale >= MIN_TAP && h * plan.scale >= MIN_TAP, size);
    }
  }
});

test('layout: a scene pixel is a whole number of device pixels', () => {
  for (const { plan, dpr, name } of cases) {
    const device = plan.scale * dpr;
    assert.ok(device > 0.5 && Math.abs(device - Math.round(device)) < 1e-9, `${name}: ${device}`);
  }
});

test('layout: the view is the screen, the world is wider than it', () => {
  for (const { plan, width, height, name } of cases) {
    const aside = plan.view.w * plan.scale - width;
    const down = plan.view.h * plan.scale - height;
    assert.ok(aside > -1e-6 && aside < plan.scale, `${name}: ${aside} CSS px wider`); // the last scene pixel may be cut
    assert.ok(down > -1e-6 && down < plan.scale, `${name}: ${down} CSS px higher`);
    assert.ok(plan.width > plan.view.w, `${name}: the world is ${plan.width}, the view ${plan.view.w}`);
  }
});

test('layout: with the first rooms only a phone is higher than the screen, with more rooms every shape may be; the plan says so', () => {
  const higherShapes = new Set();
  for (const { plan, count, name, ...screen } of cases) {
    assert.ok(plan.height >= plan.view.h, name);
    const higher = plan.height > plan.view.h;
    assert.equal(plan.scrolls, higher, `${name}: scrolls`);
    if (count === 5 && Math.min(screen.width, screen.height) >= 560)
      assert.equal(higher, false, `${name}: ${plan.height} of ${plan.view.h}`);
    if (higher) higherShapes.add(plan.shape);
  }
  assert.deepEqual([...higherShapes].sort(), ['mid', 'tall', 'wide']);
});

test('layout: the size of a pixel depends on the screen only, not on the number of rooms', () => {
  for (const { plan, width, height, dpr, name } of cases) assert.equal(plan.scale, layout({ width, height, dpr }).scale, name);
});

// ---- 3. The wide yard (.pi/plan-big-map.md, 2) ----

const YARD_W = 480;
const lineOf = (plan, spot) => plan.lines.find(({ id }) => id === spot.line);
const pathsOf = (plan) => plan.links.filter(({ kind }) => kind === 'path').sort((a, b) => a.points[0][0] - b.points[0][0]);
const everyPlan = [
  ...cases,
  ...cases.map(({ width, height, dpr, rooms, name }) => ({ name: `${name}, pad`, plan: layout({ width, height, dpr, rooms, pad: true }) })),
];

test('yard: 480 scene px on every screen; the whole building is in the first view', () => {
  for (const { plan, name } of everyPlan) {
    const { building, view, shape, width } = plan;
    // beside the school, or under it and right of the walking buttons
    const from = shape === 'tall' ? plan.margin.left : building.x + building.width + 2;
    assert.equal(width - from, YARD_W, name);
    assert.ok(building.x >= 0 && building.x + building.width <= view.w, `${name}: ${building.x} + ${building.width} of ${view.w}`);
  }
});

test('a standing school starts at most 14 px from the left, also in a wide window: its door is near the path in the yard', () => {
  const windows = [
    [960, 950],
    [1000, 900],
    [900, 900],
    [1280, 1300],
  ].map(([width, height]) => ({ name: `${width}x${height}`, plan: layout({ width, height }) }));
  for (const { plan, name } of [...everyPlan, ...windows]) {
    if (plan.shape !== 'tall') continue;
    const { x, width } = plan.building;
    assert.ok(x <= 14, `${name}: ${x}`);
    if (x < 14) assert.ok(Math.abs(plan.view.w - width - 2 * x) <= 1, `${name}: in the middle, ${x} + ${width} of ${plan.view.w}`);
  }
  for (const { plan, name } of windows) assert.equal(plan.shape, 'tall', name);
});

test('yard: stadium, path, two meadows, hórreo, path; on the quay the ark, and the pier at the far end', () => {
  for (const { plan, name } of everyPlan) {
    const { stadium, horreo, ark, pier } = plan.places;
    const [first, back, ...rest] = pathsOf(plan);
    assert.ok(back && !rest.length, `${name}: two paths`);
    const x = ({ points }) => points[0][0];
    const [near, far] = plan.meadows;
    assert.equal(plan.meadows.length, 2, name);
    const order = [stadium.x + stadium.w, x(first), near.x0, near.x1, far.x0, far.x1, horreo.x, horreo.x + horreo.w, x(back)];
    assert.deepEqual(
      order,
      [...order].sort((a, b) => a - b),
      name,
    );
    // lying: right of the first path; standing: under the stadium
    if (plan.shape === 'tall')
      assert.ok(ark.x < stadium.x + stadium.w && stadium.x < ark.x + ark.w && ark.stand < x(first), `${name}: ark`);
    else assert.ok(ark.x > x(first), `${name}: ark at ${ark.x}, the path at ${x(first)}`);
    for (const spot of spots(plan)) if (spot !== pier) assert.ok(spot.stand < pier.stand, `${name}: ${spot.id} is farther than the pier`);
    assert.ok(plan.width - (pier.x + pier.w) <= 20, `${name}: the pier at the end`);
  }
});

test('yard: both paths lead from the ground to the quay', () => {
  for (const { plan, name } of everyPlan)
    for (const { a, b, points } of pathsOf(plan)) {
      assert.deepEqual([a, b], [plan.places.stadium.line, plan.places.pier.line], name);
      const ends = [points[0], points.at(-1)];
      [a, b].forEach((id, i) => {
        const line = plan.lines.find((other) => other.id === id);
        assert.equal(ends[i][1], line.y, `${name}: ${id}`);
        assert.ok(ends[i][0] >= line.x0 && ends[i][0] <= line.x1, `${name}: ${id}`);
      });
    }
});

test('yard: the meadows lie on the ground of the yard, free of places and paths', () => {
  for (const { plan, name } of everyPlan)
    for (const { x0, x1, y } of plan.meadows) {
      assert.ok(x1 - x0 >= 60, `${name}: ${x1 - x0} px`);
      assert.equal(y, lineOf(plan, plan.places.stadium).y, name);
      for (const { id, x, w, kind } of spots(plan))
        if (kind === 'yard') assert.ok(x + w <= x0 || x >= x1, `${name}: ${id} on the meadow ${x0}–${x1}`);
      for (const { points } of pathsOf(plan)) assert.ok(points[0][0] <= x0 || points[0][0] >= x1, `${name}: a path on the meadow`);
    }
});

test('a lying phone always has three rooms on a floor', () => {
  for (const [width, height] of [
    [844, 390],
    [740, 360],
  ])
    for (const dpr of RATIOS)
      for (const count of COUNTS)
        for (const pad of [false, true])
          assert.equal(
            layout({ width, height, dpr, pad, rooms: ALL_ROOMS.slice(0, count) }).columns,
            3,
            `${width}x${height} @${dpr}, ${count}, ${pad}`,
          );
});

// ---- 6. New rooms ----

/** Floor and number on the floor of every room and the hall. */
const cells = (plan) => {
  const inside = spots(plan).filter((spot) => !OUTSIDE.includes(spot.id));
  const floors = [...new Set(inside.map((spot) => spot.y))].sort((a, b) => b - a);
  return Object.fromEntries(
    inside.map((spot) => [
      spot.id,
      `floor ${floors.indexOf(spot.y)}, door ${inside.filter((other) => other.y === spot.y && other.x < spot.x).length}`,
    ]),
  );
};
/** Every older room of `fewer` rooms has the same door when the school has `more` of them. */
const assertSameDoors = ({ width, height, dpr }, fewer, more) => {
  const doors = (count) => cells(layout({ width, height, dpr, rooms: ALL_ROOMS.slice(0, count) }));
  const before = doors(fewer);
  const after = doors(more);
  for (const id of Object.keys(before)) assert.equal(after[id], before[id], `${width}x${height} @${dpr}, ${fewer} → ${more} rooms: ${id}`);
};
const screens = cases.filter(({ count }) => count === 5);

test('new rooms: the order of opening only grows at the end', () => {
  assert.deepEqual(ROOM_ORDER.slice(0, 8), ALL_ROOMS);
});

test('new rooms: from the ground up, left to right, the rooms stand in the order they were opened', () => {
  for (const { plan, rooms, name } of cases) {
    const order = spots(plan)
      .filter((spot) => rooms.includes(spot.id))
      .sort((a, b) => b.y - a.y || a.x - b.x)
      .map((spot) => spot.id);
    assert.deepEqual(order, rooms, name);
  }
});

test('new rooms: the hall stays the last cell of the ground floor', () => {
  for (const { plan, name } of cases) {
    const inside = spots(plan).filter((spot) => !OUTSIDE.includes(spot.id));
    const ground = inside.filter((spot) => spot.y === Math.max(...inside.map(({ y }) => y)));
    assert.equal(ground.sort((a, b) => a.x - b.x).at(-1).id, 'hall', name);
  }
});

test('new rooms: the 6th, the 7th and the 8th move nobody on any screen', () => {
  for (const screen of screens) for (const count of [5, 6, 7]) assertSameDoors(screen, count, count + 1);
});

// ---- 7. Which rooms are built ----

test('roomsFor: the five base rooms are there without any game', () => {
  assert.deepEqual(roomsFor({}), BASE);
  assert.deepEqual(roomsFor({ stadium: [], lab: [{ slug: 'x' }] }), BASE);
});

test('roomsFor: a new room is built only when it has an entry, even an empty one', () => {
  assert.deepEqual(roomsFor({ art: [] }), [...BASE, 'art']);
  assert.deepEqual(roomsFor({ music: [{ slug: 'x' }] }), [...BASE, 'music']);
  assert.deepEqual(roomsFor({ computer: [], music: [], art: [], english: [] }), ALL_ROOMS);
});

test('roomsFor: places that are not rooms, unknown and inherited names build nothing', () => {
  assert.deepEqual(roomsFor({ hall: [], ark: [], pier: [], horreo: [], nowhere: [{ slug: 'x' }] }), BASE);
  assert.deepEqual(roomsFor(Object.create({ art: [] })), BASE);
});

test('without a list of rooms layout() builds the base ones', () => {
  const plan = layout({ width: 1280, height: 650 });
  assert.deepEqual(Object.keys(plan.places).sort(), [...BASE, 'hall', ...OUTSIDE].sort());
});
