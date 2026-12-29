// How the pupil walks in «Моя школа» (home/walk.js) on the plans of home/places.js, for every screen and number of rooms.
// Expected values: .pi/plan-school.md («Rules») and backlog task KG-13 (≤ 1.5 s, the second press opens at once, the same place
// after a turn of the screen), not the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { sample } from './amount.mjs';

// SCHOOL_HOME = a directory with a scratch (broken) copy of home/*.js
const home = process.env.SCHOOL_HOME ? pathToFileURL(`${process.env.SCHOOL_HOME}/`) : new URL('../../home/', import.meta.url);
const { layout } = await import(new URL('places.js', home).href);
const walk = await import(new URL('walk.js', home).href);
const { advanceRun, arriveAt, createWalker, hopWithKey, keepPlace, placeAt, positionOf, settle, startRun, stepWithKey, stopRun } = walk;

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
const ROOMS = ['english', 'math', 'lab', 'library', 'globe', 'art', 'music', 'computer'];
const KEYS = ['left', 'right', 'up', 'down'];
/** The plan's limit for a walk, and the pause at the door inside it (DOOR_MS in home/school.js, not exported). */
const LIMIT = 1.5;
const DOOR = 0.16;

/** All different plans: many screens differ only in the size of a pixel, which walking does not know. */
const allPlans = (() => {
  const known = new Map();
  for (const [width, height] of SCREENS) {
    for (const dpr of RATIOS) {
      for (const count of COUNTS) {
        for (const pad of [false, true]) {
          const plan = layout({ width, height, dpr, rooms: ROOMS.slice(0, count), pad });
          const key = JSON.stringify([plan.places, plan.lines, plan.links, plan.stairs]);
          const name = `${width}x${height} @${dpr}, ${count} rooms${pad ? ', pad' : ''}`;
          if (!known.has(key)) known.set(key, { plan, count, name, ids: Object.keys(plan.places) });
        }
      }
    }
  }
  return [...known.values()];
})();
const plans = sample(allPlans, 24);

const standing = (plan, id) => {
  const walker = createWalker(plan);
  arriveAt(walker, id);
  return walker;
};
const onLine = (plan, line, x) => Object.assign(createWalker(plan), { line: line.id, x });
const onLink = (plan, link, along) => Object.assign(createWalker(plan), { line: link.a, link, along });
const copy = (walker) => ({ ...walker, run: walker.run && { ...walker.run, points: [...walker.run.points] } });
const lengthOf = (link) =>
  link.points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - link.points[i][0], y - link.points[i][1]), 0);

/** Distance from a point to a piece of the ground. */
const toSegment = (x, y, [ax, ay], [bx, by]) => {
  const long = (bx - ax) ** 2 + (by - ay) ** 2;
  const share = long ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long)) : 0;
  return Math.hypot(ax + (bx - ax) * share - x, ay + (by - ay) * share - y);
};
/** Every piece of ground there is: floors, yard, quay, stairs, steps, paths. */
const segments = new Map(
  plans.map(({ plan }) => [
    plan,
    [
      ...plan.lines.map(({ y, x0, x1 }) => [
        [x0, y],
        [x1, y],
      ]),
      ...plan.links.flatMap(({ points }) => points.slice(1).map((point, i) => [points[i], point])),
    ],
  ]),
);
const assertOnGround = (walker, name, slack = 0.01) => {
  const [x, y] = positionOf(walker);
  if (segments.get(walker.plan).some(([a, b]) => toSegment(x, y, a, b) <= slack)) return;
  assert.fail(`${name}: he is in the air at ${x}, ${y}`);
};

/** Every pair of different places on every plan. */
const eachPair = (check, list = plans) => {
  for (const { plan, ids, name } of list) {
    for (const from of ids) for (const to of ids) if (from !== to) check(plan, from, to, `${name}: ${from} → ${to}`);
  }
};
/** Runs to the end in equal steps, at most `slack` px off the ground; returns the seconds it took. */
const finish = (walker, seconds, name, slack = 0.01) => {
  for (let step = 1; step * seconds < 5; step++) {
    const arrived = advanceRun(walker, seconds);
    if (slack < Number.POSITIVE_INFINITY) assertOnGround(walker, name, slack);
    if (arrived) return { arrived, time: step * seconds };
  }
  return assert.fail(`${name}: never arrives`);
};

test('there are enough different plans to walk on', () => {
  for (const count of COUNTS) assert.ok(allPlans.filter((p) => p.count === count).length >= SCREENS.length, `${count} rooms`);
});

// ---- 3. Everything can be reached, nobody gets stuck ----

test('a run leads from every place to every other one, along the ground, and ends where the place is', () => {
  eachPair((plan, from, to, name) => {
    const walker = standing(plan, from);
    assert.equal(startRun(walker, to), true, name);
    assert.equal(finish(walker, 0.05, name).arrived, to, name);
    assert.equal(placeAt(walker), to, name);
    const spot = plan.places[to];
    const line = plan.lines.find(({ id }) => id === spot.line);
    assert.deepEqual(positionOf(walker), [spot.stand, line.y], name);
  });
});

/** Holds a key for a fifth of a second, less when something changes: another place, on or off the stairs, or no way on. */
const hold = (walker, key, name) => {
  const place = placeAt(walker);
  const { link } = walker;
  for (let frame = 0; frame < 12; frame++) {
    const moved = stepWithKey(walker, key, 1 / 60);
    assertOnGround(walker, `${name}, ${key}`);
    if (!moved || walker.link !== link || placeAt(walker) !== place) return;
  }
};
const spotKey = (walker) =>
  positionOf(walker).map(Math.round).join() + (walker.link ? walker.plan.links.indexOf(walker.link) : walker.line);

/** Tries every arrow again and again from every place: `press` alone has to lead from each of them to all the others. */
const assertKeysReachAll = (list, press) => {
  for (const { plan, ids, name } of list) {
    const next = new Map();
    const placeOf = new Map();
    const waiting = ids.map((id) => standing(plan, id));
    const starts = waiting.map(spotKey);
    while (waiting.length) {
      const walker = waiting.pop();
      const key = spotKey(walker);
      if (next.has(key)) continue;
      placeOf.set(key, placeAt(walker));
      const after = KEYS.map((arrow) => {
        const moved = copy(walker);
        press(moved, arrow, name);
        return moved;
      });
      next.set(key, after.map(spotKey));
      waiting.push(...after);
      assert.ok(next.size < 5000, `${name}: the search does not end`);
    }
    starts.forEach((start, i) => {
      const seen = new Set([start]);
      for (const key of seen) for (const other of next.get(key)) seen.add(other);
      const reached = new Set([...seen].map((key) => placeOf.get(key)));
      assert.deepEqual(
        ids.filter((id) => !reached.has(id)),
        [],
        `${name}: out of reach from ${ids[i]}`,
      );
    });
  }
};

test('the arrow keys alone lead from every place to every other one, along the ground', () => {
  assertKeysReachAll(plans, hold);
});

const hop = (walker, key, name) => {
  hopWithKey(walker, key);
  assertOnGround(walker, `${name}, hop ${key}`);
};

test('reduced motion: single presses of the arrows lead from every place to every other one', () => {
  assertKeysReachAll(plans, hop);
});

/** Every spot of a plan, about 2 px apart. */
const everySpot = (plan) => [
  ...plan.lines.flatMap((line) => {
    const count = Math.ceil((line.x1 - line.x0) / 2);
    return Array.from({ length: count + 1 }, (_, i) => onLine(plan, line, Math.min(line.x1, line.x0 + i * 2)));
  }),
  ...plan.links.flatMap((link) => Array.from({ length: Math.ceil(lengthOf(link) / 2) }, (_, i) => onLink(plan, link, i * 2))),
];

test('there is no spot where every arrow does nothing, and no arrow throws him off the ground or far away', () => {
  for (const { plan, name } of plans) {
    for (const spot of everySpot(plan)) {
      const [x, y] = positionOf(spot);
      let moves = 0;
      for (const key of KEYS) {
        const walker = copy(spot);
        stepWithKey(walker, key, 0.016);
        assertOnGround(walker, `${name}: ${key} at ${x}, ${y}`);
        const [nextX, nextY] = positionOf(walker);
        const moved = Math.hypot(nextX - x, nextY - y);
        assert.ok(moved < 4, `${name}: ${key} throws him from ${x}, ${y} to ${nextX}, ${nextY}`); // he walks about 2 px in a frame
        if (moved > 0.5) moves++;
      }
      assert.ok(moves > 0, `${name}: stuck at ${x}, ${y}`);
    }
  }
});

/** Holds a key on a link until he is off it; returns the line he comes to. */
const leaveLink = (plan, link, along, key) => {
  const walker = onLink(plan, link, along);
  for (let frame = 0; walker.link && frame < 600; frame++) stepWithKey(walker, key, 1 / 60);
  assert.equal(walker.link, null, `${key} never leads off`);
  return { line: walker.line, position: positionOf(walker) };
};

test('← and → on stairs, steps and paths lead off at the nearest end, ↑ and ↓ go the whole way', () => {
  for (const { plan, name } of plans) {
    for (const link of plan.links) {
      const length = lengthOf(link);
      const [low, high] = link.points[0][1] > link.points.at(-1)[1] ? [link.a, link.b] : [link.b, link.a];
      const ends = { [link.a]: link.points[0], [link.b]: link.points.at(-1) };
      for (const share of [0.05, 0.3, 0.45, 0.55, 0.7, 0.95]) {
        const wanted = { left: share < 0.5 ? link.a : link.b, right: share < 0.5 ? link.a : link.b, up: high, down: low };
        for (const key of KEYS) {
          const { line, position } = leaveLink(plan, link, share * length, key);
          const where = `${name}: ${key} at ${share} of the ${link.kind} ${link.a}–${link.b}`;
          assert.equal(line, wanted[key], where);
          assert.deepEqual(position, ends[line], where);
        }
      }
    }
  }
});

// ---- 4. Time ----

test('any run with the pause at the door fits into 1.5 s, also from the ends of the lines and from the stairs', () => {
  for (const { plan, ids, name } of plans) {
    const starts = [
      ...ids.map((id) => standing(plan, id)),
      ...plan.lines.flatMap((line) => [onLine(plan, line, line.x0), onLine(plan, line, line.x1)]),
      ...plan.links.map((link) => onLink(plan, link, lengthOf(link) / 2)),
    ];
    for (const start of starts) {
      for (const to of ids) {
        const walker = copy(start);
        assert.equal(startRun(walker, to), true, `${name}: ${to}`);
        const { time } = finish(walker, 0.016, `${name}: → ${to}`, Number.POSITIVE_INFINITY);
        assert.ok(time + DOOR <= LIMIT, `${name}: → ${to} takes ${time} s and the door ${DOOR} s`);
      }
    }
  }
});

test('he walks there, he does not jump: after a tenth of a second he is on the way', () => {
  eachPair((plan, from, to, name) => {
    const walker = standing(plan, from);
    const start = positionOf(walker);
    startRun(walker, to);
    assert.equal(advanceRun(walker, 0.1), null, name);
    assert.equal(walker.goal, to, name);
    assert.notDeepEqual(positionOf(walker), start, name);
  });
});

test('a second press in the middle of a run: he is there at once and stays there', () => {
  eachPair((plan, from, to, name) => {
    const walker = standing(plan, from);
    startRun(walker, to);
    advanceRun(walker, 0.1);
    arriveAt(walker, to);
    assert.equal(placeAt(walker), to, name);
    assert.equal(positionOf(walker)[0], plan.places[to].stand, name);
    assert.equal(advanceRun(walker, 0.5), null, name);
    assert.equal(positionOf(walker)[0], plan.places[to].stand, name);
  });
});

test('an arrow in the middle of a run stops him where he is; he can walk or run on', () => {
  eachPair((plan, from, to, name) => {
    for (const seconds of [0.07, 0.45, 0.93]) {
      const walker = standing(plan, from);
      startRun(walker, to);
      if (advanceRun(walker, seconds)) break;
      const [x, y] = positionOf(walker);
      stopRun(walker);
      const [stopX, stopY] = positionOf(walker);
      const where = `${name}, stopped after ${seconds} s at ${x}, ${y}`;
      assert.ok(Math.hypot(stopX - x, stopY - y) <= 1, `${where}: thrown to ${stopX}, ${stopY}`);
      assertOnGround(walker, where);
      assert.equal(advanceRun(walker, 0.5), null, where);
      assert.deepEqual(positionOf(walker), [stopX, stopY], `${where}: the old run goes on`);
      const canWalk = KEYS.some((key) => {
        const next = copy(walker);
        stepWithKey(next, key, 0.05);
        return Math.hypot(positionOf(next)[0] - stopX, positionOf(next)[1] - stopY) > 0.5;
      });
      assert.ok(canWalk, `${where}: stuck`);
      assert.equal(startRun(walker, to), true, where);
      assert.equal(finish(walker, 0.1, where).arrived, to, where);
    }
  });
});

test('another place in the middle of a run: he turns there from where he is', () => {
  eachPair((plan, from, to, name) => {
    const walker = standing(plan, from);
    startRun(walker, to);
    advanceRun(walker, 0.1);
    const [x, y] = positionOf(walker);
    assert.equal(startRun(walker, from), true, name);
    assert.deepEqual(positionOf(walker), [x, y], `${name}: he jumps`);
    const { arrived, time } = finish(walker, 0.016, name, 1); // on stairs he may cut a corner by less than a pixel
    assert.equal(arrived, from, name);
    assert.ok(time + DOOR <= LIMIT, `${name}: ${time} s back`);
  });
});

/** A few screens with the most floors are enough for the small steps. */
const tallest = plans.filter(({ count }) => count === 8);

test('a run ends at the same spot and the same moment with steps of 5, 16, 50 and 500 ms', () => {
  eachPair((plan, from, to, name) => {
    const ends = [5, 16, 50, 500].map((ms) => {
      const walker = standing(plan, from);
      startRun(walker, to);
      const { time } = finish(walker, ms / 1000, name, Number.POSITIVE_INFINITY);
      return { ms, time: time * 1000, end: [walker.line, ...positionOf(walker), placeAt(walker)] };
    });
    for (const { ms, time, end } of ends) {
      assert.deepEqual(end, ends[0].end, `${name}, ${ms} ms`);
      // the smallest step knows the moment best: the others are late by less than one step
      assert.ok(time > ends[0].time - 5.001 && time < ends[0].time + ms + 0.001, `${name}, ${ms} ms: ${time} ms, not ${ends[0].time}`);
    }
  }, tallest);
});

test('in the middle of a run he is at the same spot whatever the steps were', () => {
  eachPair((plan, from, to, name) => {
    const at = [5, 16, 50, 400].map((ms) => {
      const walker = standing(plan, from);
      startRun(walker, to);
      for (let time = 0; time < 400; time += ms) advanceRun(walker, ms / 1000);
      return positionOf(walker);
    });
    for (const [x, y] of at) assert.ok(Math.hypot(x - at[0][0], y - at[0][1]) < 0.01, `${name}: ${JSON.stringify(at)}`);
  }, tallest);
});

test('an arrow held to the end leads to the same spot with steps of 5, 16, 50 and 500 ms', () => {
  for (const { plan, ids, name } of tallest) {
    for (const from of ids) {
      for (const key of KEYS) {
        const ends = [5, 16, 50, 500].map((ms) => {
          const walker = standing(plan, from);
          for (let time = 0; time < 12000 && stepWithKey(walker, key, ms / 1000); time += ms);
          assert.equal(stepWithKey(walker, key, ms / 1000), false, `${name}: ${from}, ${key}, ${ms} ms never ends`);
          return [walker.line, ...positionOf(walker)];
        });
        for (const end of ends) assert.deepEqual(end, ends[0], `${name}: ${from}, ${key}`);
      }
    }
  }
});

// ---- 5. The screen turns ----

/** Every pair of plans of the same school. */
const eachTurn = (check) => {
  for (const a of plans) for (const b of plans) if (a !== b && a.count === b.count) check(a, b, `${a.name} → ${b.name}`);
};
const turn = (walker, plan) => settle(walker, plan, JSON.parse(JSON.stringify(keepPlace(walker)))); // it lives in sessionStorage
const assertStands = (walker, plan, id, name) => {
  if (placeAt(walker) !== id) assert.fail(`${name}: he is at ${placeAt(walker)}, not ${id}`);
  if (walker.plan !== plan || walker.run || walker.goal || walker.link) assert.fail(`${name}: something of the old plan is left`);
  assertOnGround(walker, name);
};

test('a turn of the screen keeps him at the same place, on the same side of it', () => {
  eachTurn((a, b, name) => {
    for (const id of a.ids) {
      const { x0, x1 } = a.plan.places[id];
      const next = b.plan.places[id];
      for (const across of [0.25, 0.5, 0.75]) {
        const walker = standing(a.plan, id);
        walker.x = x0 + across * (x1 - x0);
        turn(walker, b.plan);
        assertStands(walker, b.plan, id, `${name}: ${id} ${across}`);
        const now = (walker.x - next.x0) / (next.x1 - next.x0);
        if (Math.abs(now - across) > 1e-6) assert.fail(`${name}: ${id} ${across} became ${now}`);
      }
    }
  });
});

test('a turn keeps the place also at its very edges, and there and back again changes nothing', () => {
  eachTurn((a, b, name) => {
    for (const line of a.plan.lines) {
      for (const spot of Object.values(a.plan.places).filter((place) => place.line === line.id)) {
        for (const x of [Math.max(line.x0, spot.x0), Math.min(line.x1, spot.x1)]) {
          const walker = onLine(a.plan, line, x);
          turn(walker, b.plan);
          assertStands(walker, b.plan, spot.id, `${name}: ${spot.id} at ${x}`);
          turn(walker, a.plan);
          assertStands(walker, a.plan, spot.id, `${name} and back: ${spot.id} at ${x}`);
        }
      }
    }
  });
});

test('a turn on the stairs, on a path or between places puts him at the nearest place', () => {
  const lost = new Map(
    plans.map(({ plan }) => {
      const spots = everySpot(plan).filter((walker) => walker.link || !placeAt(walker));
      return [
        plan,
        spots
          .filter((_, i) => i % 6 === 0)
          .map((walker) => {
            const [x, y] = positionOf(walker);
            const distances = Object.values(plan.places).map((spot) => {
              const { y: lineY } = plan.lines.find(({ id }) => id === spot.line);
              return { id: spot.id, far: Math.hypot(spot.stand - x, lineY - y) };
            });
            const least = Math.min(...distances.map(({ far }) => far));
            return { walker, x, y, nearest: distances.filter(({ far }) => far < least + 0.001).map(({ id }) => id) };
          }),
      ];
    }),
  );
  for (const list of lost.values()) assert.ok(list.length > 5);
  eachTurn((a, b, name) => {
    for (const { walker: start, x, y, nearest } of lost.get(a.plan)) {
      const walker = copy(start);
      turn(walker, b.plan);
      const id = placeAt(walker);
      if (!nearest.includes(id)) assert.fail(`${name}: from ${x}, ${y} to ${id}, not ${nearest}`);
      assertStands(walker, b.plan, id, `${name}: from ${x}, ${y}`);
    }
  });
});

test('a turn in the middle of a run brings him where he was going', () => {
  eachTurn((a, b, name) => {
    for (const to of a.ids) {
      if (to === 'hall') continue;
      const walker = standing(a.plan, 'hall');
      startRun(walker, to);
      advanceRun(walker, 0.1);
      turn(walker, b.plan);
      assertStands(walker, b.plan, to, `${name}: hall → ${to}`);
    }
  });
});

// ---- 6. Unknown places ----

test('a kept place that this school does not have, or a broken one, puts him in the hall', () => {
  for (const { plan, name } of plans) {
    for (const keep of [{ place: 'nowhere', across: 0.5 }, { place: 'nowhere', across: null }, { place: null }, {}]) {
      const walker = createWalker(plan, keep);
      assertStands(walker, plan, 'hall', `${name}: ${JSON.stringify(keep)}`);
      arriveAt(walker, 'lab');
      settle(walker, plan, keep);
      assertStands(walker, plan, 'hall', `${name}: ${JSON.stringify(keep)}`);
    }
  }
});

test('a room that is closed again (8 → 5 rooms) puts him in the hall', () => {
  const [more, fewer] = [8, 5].map((count) => plans.find((p) => p.count === count).plan);
  const walker = standing(more, 'computer');
  turn(walker, fewer);
  assertStands(walker, fewer, 'hall', '8 → 5 rooms');
});

test('a run to an unknown place does not start and does not throw', () => {
  for (const { plan, name } of plans) {
    const walker = standing(plan, 'lab');
    assert.equal(startRun(walker, 'nowhere'), false, name);
    assertStands(walker, plan, 'lab', name);
    assert.equal(advanceRun(walker, 0.1), null, name);
  }
});

test('arriving at an unknown place does not throw and leaves him where he is', () => {
  const { plan } = plans[0];
  for (const id of ['nowhere', 'constructor']) {
    const walker = standing(plan, 'lab');
    arriveAt(walker, id);
    assertStands(walker, plan, 'lab', id);
  }
});
