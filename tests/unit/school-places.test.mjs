// The plan of the home screen «Моя школа» (home/places.js): season and evening, layout() for real screens, which rooms are built.
// Expected values: .pi/plan-school.md («Rules», owner's decision of 2026-12-24) and backlog tasks KG-4 / KG-13, not the code.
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

const isStandingPhone = ({ width, height }) => height > width && width < 560;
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

test('layout: the scene fills the width of the screen and is not wider', () => {
  for (const { plan, width, name } of cases) {
    const extra = plan.width * plan.scale - width;
    assert.ok(extra > -1e-6 && extra < plan.scale, `${name}: ${extra} CSS px`); // the last scene pixel may be cut
  }
});

test('layout: only a standing phone may be higher than the screen, and then the plan says so', () => {
  for (const { plan, height, name, ...screen } of cases) {
    const extra = plan.height * plan.scale - height;
    assert.ok(extra > -1e-6, `${name}: ${extra} CSS px`);
    const higher = extra >= plan.scale; // the last scene pixel may be cut
    if (!isStandingPhone({ ...screen, height })) assert.equal(higher, false, `${name}: ${extra} CSS px too high`);
    assert.equal(plan.scrolls, higher, `${name}: scrolls`);
  }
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
