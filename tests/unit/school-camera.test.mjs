// The camera of the big map (home/camera.js) on the plans of every usual screen, moved by real walks (home/walk.js).
// Expected values: .pi/plan-big-map.md («Engine», 3 and 4) and the owner's rules of 2026-12-29 (his own floor wins over the others, he
// never leaves the screen once he is on it), not the code. What lies under the buttons: pad.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { runs, sample } from './amount.mjs';

// SCHOOL_HOME = a directory with a scratch (broken) copy of home/*.js
const home = process.env.SCHOOL_HOME ? pathToFileURL(`${process.env.SCHOOL_HOME}/`) : new URL('../../home/', import.meta.url);
const load = (file) => import(new URL(file, home).href);
const { layout } = await load('places.js');
const { createCamera, moveCamera, startFrom } = await load('camera.js');
const { advanceRun, arriveAt, createWalker, positionOf, startRun, stepWithKey } = await load('walk.js');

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
  // heights at which a school of three or four floors just fits, or just does not
  [375, 667],
  [360, 700],
  [412, 732],
  [600, 800],
  [600, 960],
];
const ROOMS = ['english', 'math', 'lab', 'library', 'globe', 'art', 'music', 'computer'];
/** Seconds of one frame. */
const FRAMES = [0.008, 0.016, 0.033, 0.25];
const AT_ONCE = Number.POSITIVE_INFINITY;

/** All different plans; many screens give the same one. */
const allPlans = (() => {
  const known = new Map();
  for (const [width, height] of SCREENS)
    for (const dpr of [1, 1.25, 1.5, 2, 3])
      for (const count of [5, 6, 7, 8])
        for (const pad of [false, true]) {
          const plan = layout({ width, height, dpr, rooms: ROOMS.slice(0, count), pad });
          const key = JSON.stringify(plan);
          if (!known.has(key)) known.set(key, { plan, count, name: `${width}x${height} @${dpr}, ${count} rooms${pad ? ', pad' : ''}` });
        }
  return [...known.values()];
})();
const plans = sample(allPlans, 40);

// ---- What the contract says about a camera that has come to rest, and about any camera ----

const isInSchool = ({ shape, building }, [x, y]) => (shape === 'tall' ? y <= building.ground : x <= building.x + building.width);

const assertInWorld = ({ x, y }, { width, height, view }, name) => {
  assert.ok(Number.isInteger(x) && Number.isInteger(y), `${name}: ${x}, ${y} is no whole pixel`);
  assert.ok(x >= 0 && y >= 0 && x + view.w <= width && y + view.h <= height, `${name}: the view leaves the world at ${x}, ${y}`);
};
/** His picture: 9 to each side of the feet, 43 up, 3 down: his shadow. In the school the floor may end where the row of buttons begins. */
const isDownSeen = ({ y }, plan, at) => {
  const down = Math.round(at[1]) - y;
  return down - 43 >= 0 && down + (isInSchool(plan, at) ? 0 : 3) <= plan.view.h - plan.margin.bottom;
};
const assertDown = (camera, plan, at, name) => {
  const { view } = plan;
  const down = Math.round(at[1]) - camera.y;
  assert.ok(isDownSeen(camera, plan, at), `${name}: his feet are at ${down} of ${view.h}`);
};
const assertSeen = (camera, plan, at, name) => {
  const across = Math.round(at[0]) - camera.x;
  const { left } = plan.margin;
  assert.ok(across - 9 >= left && across + 9 <= plan.view.w, `${name}: he is at ${across} of ${left}–${plan.view.w}`);
  assertDown(camera, plan, at, name);
};
/** Between a third and two thirds of the free width, unless the world ends there. */
const assertInMiddle = ({ x }, { view, margin, width }, [feetX], name) => {
  const share = (Math.round(feetX) - x - margin.left) / (view.w - margin.left);
  assert.ok(share >= 1 / 3 || x === 0, `${name}: he is at ${share} of the free width, the view starts at ${x}`);
  assert.ok(share <= 2 / 3 || x === width - view.w, `${name}: he is at ${share} of the free width, the view starts at ${x}`);
};
const assertSchoolAcross = ({ x }, { building, view }, name) =>
  assert.ok(x <= building.x && x + view.w >= building.x + building.width, `${name}: the view starts at ${x}`);
const assertAtRest = (camera, plan, at, name) => {
  assertInWorld(camera, plan, name);
  if (isInSchool(plan, at)) {
    assertSchoolAcross(camera, plan, name);
    assertDown(camera, plan, at, name);
  } else {
    assertSeen(camera, plan, at, name);
    assertInMiddle(camera, plan, at, name);
  }
};

/** Points on every line and link, about 6 px apart. */
const everySpot = (plan) => {
  const between = ([ax, ay], [bx, by]) => {
    const count = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
    return Array.from({ length: count + 1 }, (_, i) => [ax + ((bx - ax) * i) / count, ay + ((by - ay) * i) / count]);
  };
  return [
    ...plan.lines.flatMap(({ y, x0, x1 }) => between([x0, y], [x1, y])),
    ...plan.links.flatMap(({ points }) => points.slice(1).flatMap((point, i) => between(points[i], point))),
  ];
};
const spotOf = (plan, id) => {
  const walker = createWalker(plan);
  arriveAt(walker, id);
  return positionOf(walker);
};
const where = ({ x, y }) => [x, y];

test('there are plans of every kind: higher than the screen or not, a school that does not fit too', () => {
  for (const count of [5, 6, 7, 8]) assert.ok(allPlans.filter((p) => p.count === count).length >= SCREENS.length, `${count} rooms`);
  const higher = (shape) => plans.filter(({ plan }) => plan.shape === shape && plan.scrolls).length;
  for (const shape of ['wide', 'mid', 'tall']) assert.ok(higher(shape) > 0, shape);
  assert.ok(plans.some(({ plan }) => plan.building.ground - plan.building.top > plan.view.h));
});

// ---- 1. At rest ----

test('a new camera: the whole school when he is in it; in the yard he is in the middle third; never outside the world', () => {
  for (const { plan, name } of plans)
    for (const at of everySpot(plan)) assertAtRest(createCamera(plan, at), plan, at, `${name}, he is at ${at.map(Math.round)}`);
});

/** All that is wrong, each thing once with the first screen where it is so. */
const expectNone = (bad) =>
  assert.deepEqual(
    [...bad].map(([what, { count, first }]) => `${what}: ${count} times, first ${first}`),
    [],
  );
const addTo = (bad, what, first) => {
  const known = bad.get(what) || { count: 0, first };
  known.count++;
  bad.set(what, known);
};

/** The rows of rooms on the scene, and what the walking buttons of a standing tablet take from the lower left corner. */
const floorsOf = (plan) => {
  const rooms = Object.values(plan.places).filter(({ kind }) => kind === 'room' || kind === 'hall');
  const { pad, margin, view, shape, scale } = plan;
  const underRooms = shape === 'tall' && pad?.side ? Math.ceil((pad.height + pad.margin) / scale) : 0;
  return {
    rooms,
    top: Math.min(...rooms.map(({ y }) => y)),
    end: Math.max(...rooms.map(({ y, h }) => y + h)),
    lowest: view.h - Math.max(margin.bottom, underRooms),
  };
};

for (const [how, from] of [
  ['a new camera', null],
  ['he comes back from the pier', 'pier'],
  ['he comes back from the stadium', 'stadium'],
])
  test(`in the school: all floors between the rows of buttons, or under the upper one, but never his own place: ${how}`, () => {
    const bad = new Map();
    const seen = { between: 0, under: 0, own: 0 };
    for (const { plan, count, name } of plans) {
      const { rooms, top, end, lowest } = floorsOf(plan);
      const { building } = plan; // it fits with its roof line and its walls, or it does not fit
      const header = plan.margin.top;
      for (const { id, y, h } of rooms) {
        const at = spotOf(plan, id);
        const camera = createCamera(plan, from ? spotOf(plan, from) : at);
        moveCamera(camera, plan, at, AT_ONCE);
        const add = (what) => {
          const where = `the view is ${camera.y}–${camera.y + plan.view.h}, free ${camera.y + header}–${camera.y + lowest}`;
          addTo(
            bad,
            `${plan.shape}, ${count} rooms: ${what}`,
            `${name}: he is in ${id} ${y}–${y + h}, ${where}, the rooms are ${top}–${end}`,
          );
        };
        if (y < camera.y + header) add('his place is under the header');
        if (y + h > camera.y + plan.view.h - plan.margin.bottom) add('his place is under the lower row');
        // the camera may be anywhere from here …
        const low = Math.max(0, building.ground - lowest);
        if (low <= building.top - header) {
          seen.between++;
          if (top < camera.y + header || end > camera.y + lowest) add('not all floors are between the rows');
        } else if (low <= Math.min(building.top, y - header)) {
          // … to here: the others go under the header, his own place does not
          seen.under++;
          if (top < camera.y || end > camera.y + lowest) add('not all floors are seen');
        } else seen.own++;
      }
    }
    expectNone(bad);
    for (const [kind, times] of Object.entries(seen)) assert.ok(times > runs(20, 3), `${kind}: ${times} cases`);
  });

test('he stands still and the camera is at rest: it stays, and says so', () => {
  for (const { plan, name } of plans)
    for (const id of Object.keys(plan.places)) {
      const at = spotOf(plan, id);
      const camera = createCamera(plan, at);
      const from = where(camera);
      for (const seconds of [...FRAMES, 0, AT_ONCE]) {
        assert.equal(moveCamera(camera, plan, at, seconds), false, `${name}: ${id}`);
        assert.deepEqual(where(camera), from, `${name}: ${id}`);
      }
    }
});

// ---- 2. On the way ----

/** Runs through the school and the yard; `check` gets every frame. */
const TOUR = ['pier', 'english', 'ark', 'globe', 'horreo', 'stadium', 'hall', 'horreo', 'library', 'ark', 'pier', 'lab'];
const tour = (plan, seconds, check) => {
  const walker = createWalker(plan);
  const camera = createCamera(plan, positionOf(walker));
  for (const id of TOUR) {
    assert.ok(startRun(walker, id));
    for (let isThere = false; !isThere; ) {
      isThere = !!advanceRun(walker, seconds);
      const isMoving = moveCamera(camera, plan, positionOf(walker), seconds);
      check(camera, positionOf(walker), isMoving, id);
    }
  }
};

test('on every run the view stays in the world, whatever the frames are', () => {
  for (const { plan, name } of plans)
    for (const seconds of FRAMES)
      tour(plan, seconds, (camera, _, __, id) => assertInWorld(camera, plan, `${name}, ${seconds * 1000} ms, on the way to ${id}`));
});

for (const seconds of [...FRAMES, 0.05, 0.1])
  test(`on every run all of him is on the screen, in the yard beside the buttons, in every frame of ${seconds * 1000} ms`, () => {
    const bad = new Map();
    for (const { plan, name } of plans)
      tour(plan, seconds, (camera, at, _, id) => {
        const [across, down] = [at[0] - camera.x, at[1] - camera.y].map(Math.round);
        const { view, margin } = plan;
        const left = isInSchool(plan, at) ? 0 : margin.left;
        if (across - 9 < left || across + 9 > view.w || !isDownSeen(camera, plan, at))
          addTo(
            bad,
            `${plan.shape}, on the way to ${id}`,
            `${name}: he is at ${across}, ${down} of ${left}–${view.w} × ${view.h - margin.bottom}`,
          );
      });
    expectNone(bad);
  });

test('on every run: as soon as the camera says that it rests, it is where it should be', () => {
  let rests = 0;
  for (const { plan, name } of plans)
    for (const seconds of FRAMES)
      tour(plan, seconds, (camera, at, isMoving, id) => {
        if (isMoving) return;
        rests++;
        assertAtRest(camera, plan, at, `${name}, ${seconds * 1000} ms, on the way to ${id}, at ${at.map(Math.round)}`);
      });
  assert.ok(rests > runs(1000, 200));
});

/** Walks with a held arrow along the whole yard; the frames of a real screen are not equal. */
const walkAlong = (plan, key, seconds, check) => {
  const walker = createWalker(plan);
  arriveAt(walker, key === 'right' ? 'stadium' : 'pier');
  if (key === 'left') Object.assign(walker, { line: plan.places.stadium.line, x: plan.lines.find(({ id }) => id === walker.line).x1 });
  const camera = createCamera(plan, positionOf(walker));
  for (let frame = 0; frame < 2000; frame++) {
    const jitter = seconds * (1 + [0, 0.4, -0.3, 0.1][frame % 4]);
    if (!stepWithKey(walker, key, jitter) || isInSchool(plan, positionOf(walker))) return;
    const isMoving = moveCamera(camera, plan, positionOf(walker), jitter);
    check(camera, positionOf(walker), isMoving);
  }
  assert.fail('the yard has no end');
};

test('following him through the yard the camera does not shake: he keeps exactly his place in the view', () => {
  for (const { plan, name } of plans)
    for (const key of ['left', 'right'])
      for (const seconds of FRAMES) {
        const now = `${name}, ${key}, ${seconds * 1000} ms`;
        const distances = new Set();
        let before = null;
        let moves = 0;
        walkAlong(plan, key, seconds, (camera, [x], isMoving) => {
          assert.equal(isMoving, false, `${now}: following is no gliding`);
          if (before !== null && camera.x !== before) {
            assert.equal(camera.x > before, key === 'right', `${now}: it goes back from ${before} to ${camera.x}`);
            moves++;
            // at the end of the world it stops and he goes on
            if (camera.x > 0 && camera.x < plan.width - plan.view.w) distances.add(Math.round(x) - camera.x);
          }
          before = camera.x;
        });
        assert.ok(moves >= (seconds > 0.1 ? 3 : 10), `${now}: it moved ${moves} times`);
        assert.equal(distances.size, 1, `${now}: he is at ${[...distances]} of the view`);
      }
});

test('in the yard he may walk a little and turn round before the camera moves', () => {
  for (const { plan, name } of plans) {
    const { x0, y } = plan.meadows[1];
    const camera = createCamera(plan, [x0, y]);
    moveCamera(camera, plan, [x0 + 30, y], AT_ONCE);
    const { x } = camera;
    for (const back of [28, 25, 22, 27, 30]) {
      moveCamera(camera, plan, [x0 + back, y], AT_ONCE);
      assert.equal(camera.x, x, `${name}: ${back}`);
    }
  }
});

// ---- 3. Gliding ----

/** Frames until the camera rests while he stands at `at`: every position on the way, the first one before any frame. */
const glide = (camera, plan, at, seconds, name) => {
  const way = [where(camera)];
  while (moveCamera(camera, plan, at, seconds)) {
    way.push(where(camera));
    assertInWorld(camera, plan, name);
    assert.ok(way.length < 1000, `${name}: it never comes to rest`);
  }
  way.push(where(camera));
  assert.equal(moveCamera(camera, plan, at, seconds), false, `${name}: at rest, but it goes on`);
  assert.deepEqual(where(camera), way.at(-1), `${name}: at rest, but it goes on`);
  return way;
};
const assertGlides = (way, seconds, name) => {
  const end = way.at(-1);
  for (const axis of [0, 1]) {
    const rest = way.map((spot) => Math.abs(end[axis] - spot[axis]));
    const [far] = rest;
    for (let i = 1; i < rest.length; i++) {
      const step = rest[i - 1] - rest[i];
      assert.ok(step >= 0, `${name}: it goes away from its end: ${rest}`);
      assert.equal(Math.sign(end[axis] - way[i][axis]) * Math.sign(end[axis] - way[0][axis]) >= 0, true, `${name}: it goes too far`);
      // at 30 frames a second or more nobody sees a jump; at 4 frames it may be big, but never the whole way
      if (far >= 8) assert.ok(seconds > 0.1 ? step < far : step <= far / 4 + 1, `${name}: a jump of ${step} of ${far} px`);
    }
  }
  const isFar = Math.max(...end.map((value, axis) => Math.abs(value - way[0][axis]))) >= 8;
  if (isFar) assert.ok(way.length - 1 >= (seconds > 0.1 ? 2 : 10), `${name}: only ${way.length - 1} steps`);
  // «true» means: it is not there yet
  for (const spot of way.slice(1, -1)) assert.notDeepEqual(spot, end, `${name}: it is there and says that it moves`);
  const time = (way.length - 1) * seconds;
  assert.ok(time <= 1.1 + seconds, `${name}: ${time} s until it rests`);
};

/** The two sides of the door: the last spot in the school and the first one in the yard. */
const threshold = (plan) => {
  const { building, shape, door } = plan;
  if (shape !== 'tall') return [building.x + building.width, building.x + building.width + 1].map((x) => [x, door.y]);
  const x = plan.links.find(({ kind }) => kind === 'steps').points[1][0];
  return [building.ground, building.ground + 1].map((y) => [x, y]);
};

test('out of the school and back into it the camera glides', () => {
  let far = 0;
  for (const { plan, name } of plans) {
    const [inside, outside] = threshold(plan);
    assert.deepEqual([isInSchool(plan, inside), isInSchool(plan, outside)], [true, false], name);
    for (const seconds of FRAMES)
      for (const [from, to] of [
        [inside, outside],
        [outside, inside],
      ]) {
        const now = `${name}, ${seconds * 1000} ms, ${from} → ${to}`;
        const camera = createCamera(plan, from);
        const way = glide(camera, plan, to, seconds, now);
        assertGlides(way, seconds, now);
        assertAtRest(camera, plan, to, now);
        if (Math.abs(way[0][0] - way.at(-1)[0]) >= 8) far++;
      }
  }
  assert.ok(far > runs(500, 80), `${far} real glides`);
});

test('he turns round at the door in the middle of a glide: no jump', () => {
  for (const { plan, name } of plans) {
    const [inside, outside] = threshold(plan);
    for (const seconds of FRAMES.slice(0, 3)) {
      const camera = createCamera(plan, inside);
      const farthest = createCamera(plan, outside);
      const whole = Math.hypot(farthest.x - camera.x, farthest.y - camera.y);
      for (let i = 0; i < 24; i++) {
        const [x, y] = where(camera);
        moveCamera(camera, plan, i % 6 < 3 ? outside : inside, seconds);
        const step = Math.hypot(camera.x - x, camera.y - y);
        assert.ok(step <= whole / 4 + 2, `${name}, ${seconds * 1000} ms: a jump of ${step} of ${whole} px`);
      }
    }
  }
});

test('the glide depends on the time, not on the frames', () => {
  for (const { plan, name } of plans) {
    const [inside] = threshold(plan);
    const after = [0.01, 0.05, 0.25].map((seconds) => {
      const camera = createCamera(plan, inside);
      startFrom(camera, plan.width - plan.view.w, camera.y); // a finger has moved it to the end of the yard
      for (let i = 0; i < Math.round(0.25 / seconds); i++) moveCamera(camera, plan, inside, seconds);
      return where(camera);
    });
    for (const [x, y] of after) assert.ok(Math.hypot(x - after[0][0], y - after[0][1]) <= 1.5, `${name}: ${JSON.stringify(after)}`);
  }
});

test('reduced motion (Infinity): it is there at once, from everywhere', () => {
  for (const { plan, name } of plans)
    for (const from of ['pier', 'ark', 'stadium', 'hall', 'lab'])
      for (const to of Object.keys(plan.places)) {
        const camera = createCamera(plan, spotOf(plan, from));
        const at = spotOf(plan, to);
        assert.equal(moveCamera(camera, plan, at, AT_ONCE), false, `${name}: ${from} → ${to}`);
        assertAtRest(camera, plan, at, `${name}: ${from} → ${to}`);
      }
});

// ---- 4. A finger has moved the picture ----

test('after a finger it starts where the finger has left it and glides back to him', () => {
  for (const { plan, name } of plans) {
    const [endX, endY] = [plan.width - plan.view.w, plan.height - plan.view.h];
    for (const id of ['hall', 'stadium', 'horreo', 'pier'])
      for (const [x, y] of [
        [0, 0],
        [endX, endY],
        [Math.round(endX / 2), 0],
      ])
        for (const seconds of FRAMES) {
          const now = `${name}, ${seconds * 1000} ms, he is at ${id}, the finger at ${x}, ${y}`;
          const at = spotOf(plan, id);
          const camera = createCamera(plan, at);
          const home = where(camera);
          startFrom(camera, x, y);
          assert.deepEqual(where(camera), [x, y], now);
          const way = glide(camera, plan, at, seconds, now);
          assertGlides(way, seconds, now);
          assert.deepEqual(where(camera), home, now);
        }
  }
});

test('after a finger, reduced motion: back at once', () => {
  for (const { plan, name } of plans) {
    const at = spotOf(plan, 'pier');
    const camera = createCamera(plan, at);
    const home = where(camera);
    startFrom(camera, 0, 0);
    assert.equal(moveCamera(camera, plan, at, AT_ONCE), false, name);
    assert.deepEqual(where(camera), home, name);
  }
});

test('after a finger he runs: as soon as he is on the screen he stays there', () => {
  let times = 0;
  for (const { plan, name } of plans)
    for (const seconds of FRAMES)
      for (const [from, to] of [
        ['stadium', 'pier'],
        ['pier', 'stadium'],
      ]) {
        const walker = createWalker(plan);
        arriveAt(walker, from);
        const camera = createCamera(plan, positionOf(walker));
        startFrom(camera, from === 'pier' ? 0 : plan.width - plan.view.w, camera.y);
        startRun(walker, to);
        let isSeen = false;
        for (let isThere = false; !isThere; ) {
          isThere = !!advanceRun(walker, seconds);
          moveCamera(camera, plan, positionOf(walker), seconds);
          const across = Math.round(positionOf(walker)[0]) - camera.x;
          const isIn = across - 9 >= plan.margin.left && across + 9 <= plan.view.w;
          if (isSeen && !isIn)
            assert.fail(`${name}, ${seconds * 1000} ms, ${from} → ${to}: he is lost again at ${across} of ${plan.view.w}`);
          if (isIn && !isSeen) times++;
          isSeen = isIn;
        }
        assert.ok(isSeen, `${name}: he is never seen`);
      }
  assert.ok(times > runs(500, 80));
});

test('he is suddenly far away: the view jumps as far as needed to keep him on the screen, then glides', () => {
  for (const { plan, name } of plans)
    for (const seconds of FRAMES)
      for (const [from, to] of [
        ['stadium', 'pier'],
        ['pier', 'hall'],
        ['lab', 'pier'],
      ]) {
        const camera = createCamera(plan, spotOf(plan, from));
        const at = spotOf(plan, to);
        for (let i = 0, isMoving = true; isMoving; i++) {
          isMoving = moveCamera(camera, plan, at, seconds);
          const now = `${name}, ${seconds * 1000} ms, ${from} → ${to}, frame ${i}`;
          assertInWorld(camera, plan, now);
          assertDown(camera, plan, at, now);
          const across = Math.round(at[0]) - camera.x;
          assert.ok(across - 9 >= plan.margin.left && across + 9 <= plan.view.w, `${now}: he is at ${across} of ${plan.view.w}`);
          assert.ok(i < 1000, now);
        }
        assertAtRest(camera, plan, at, `${name}: ${from} → ${to}`);
      }
});

test('nobody has moved the picture (only the browser has rounded it): nothing glides', () => {
  for (const { plan, name } of plans) {
    const at = spotOf(plan, 'horreo');
    const camera = createCamera(plan, at);
    const home = where(camera);
    for (const rounding of [0, 0.3, -0.3]) {
      startFrom(camera, home[0] + rounding, home[1]);
      assert.equal(moveCamera(camera, plan, at, 0.016), false, name);
      assert.deepEqual(where(camera), home, name);
    }
  }
});

test('he walks on while it glides back to him: it reaches him and then follows without shaking', () => {
  for (const { plan, name } of plans) {
    const walker = createWalker(plan);
    arriveAt(walker, 'stadium');
    const camera = createCamera(plan, positionOf(walker));
    startFrom(camera, plan.width - plan.view.w, camera.y);
    let frames = 0;
    while (moveCamera(camera, plan, positionOf(walker), 0.016)) {
      stepWithKey(walker, 'right', 0.016);
      assert.ok(++frames < 80, `${name}: it does not reach him`);
    }
    assertAtRest(camera, plan, positionOf(walker), name);
    assert.ok(frames > 5, `${name}: ${frames} frames`);
  }
});
