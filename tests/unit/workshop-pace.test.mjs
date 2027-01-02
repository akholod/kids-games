// How good the picture of the workshop is on a device: the pure module games/workshop/pace.js, fed with frames of simulated devices.
// Expected values: the contract in its comments and AGENTS.md (a level only goes down, what a device has settled on is remembered
// for 14 days), worked out by hand, not the module's output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// WORKSHOP_ROOT = a directory with a scratch (broken) copy of games/workshop/
const root = process.env.WORKSHOP_ROOT ? pathToFileURL(`${process.env.WORKSHOP_ROOT}/`) : new URL('../../', import.meta.url);
const { LEVELS, TOP, createPace, lower, saveLevel, savedLevel } = await import(new URL('games/workshop/pace.js', root).href);

// ---------- the frames ----------

// The length of a frame, ms; a window is 0.7 s, two slow windows in a row are an answer. Slow = under 46 fps, far too slow = under 26.
const FPS_50 = 20;
const [FPS_46_1, FPS_45_9] = [21.7, 21.8];
const FPS_44_8 = 22.3;
const FPS_43_1 = 23.2;
const FPS_40 = 25;
const [FPS_26_04, FPS_25_97] = [38.4, 38.5];
const FPS_20 = 50;

/** Frames of one length for so many whole windows; what they answered, without the zeros. */
const windows = (pace, ms, count) => {
  const said = [];
  for (let i = 0; i < count * Math.ceil(700 / ms); i++) {
    const answer = pace.frame(ms);
    if (answer) said.push(answer);
  }
  return said;
};

test('a device that is fast enough is left alone; slow begins under 46 fps', () => {
  assert.deepEqual(windows(createPace(), FPS_50, 100), []);
  assert.deepEqual(windows(createPace(), FPS_46_1, 100), []);
  assert.deepEqual(windows(createPace(), FPS_45_9, 2), [1]);
});

test('too slow: after two slow windows in a row, not after one, not with a good one between them', () => {
  const pace = createPace();
  assert.deepEqual(windows(pace, FPS_40, 1), []);
  assert.deepEqual(windows(pace, FPS_50, 1), []);
  assert.deepEqual(windows(pace, FPS_40, 1), []);
  assert.deepEqual(windows(pace, FPS_40, 1), [1]);
  assert.equal(pace.fps, 40);
});

test('under 26 fps one step is not enough: 2', () => {
  assert.deepEqual(windows(createPace(), FPS_26_04, 2), [1]);
  assert.deepEqual(windows(createPace(), FPS_25_97, 2), [2]);
  assert.deepEqual(windows(createPace(), FPS_20, 2), [2]);
});

test('the last step did not help (less than a tenth faster): -1, is it us at all?', () => {
  const pace = createPace();
  assert.deepEqual(windows(pace, FPS_40, 2), [1]);
  assert.deepEqual(windows(pace, FPS_43_1, 2), [-1]);
  const same = createPace();
  assert.deepEqual(windows(same, FPS_20, 2), [2]);
  assert.deepEqual(windows(same, FPS_20, 2), [-1]);
});

test('the last step helped, but it is still slow: one more step', () => {
  const pace = createPace();
  assert.deepEqual(windows(pace, FPS_40, 2), [1]);
  assert.deepEqual(windows(pace, FPS_44_8, 2), [1]);
});

test('forget: another set of materials is measured from the beginning', () => {
  const pace = createPace();
  assert.deepEqual(windows(pace, FPS_40, 2), [1]);
  pace.forget();
  assert.deepEqual(windows(pace, FPS_40, 2), [1], 'not «the step did not help»');
  assert.deepEqual(windows(pace, FPS_40, 1), []);
  pace.forget();
  assert.deepEqual(windows(pace, FPS_40, 1), [], 'the slow window before it does not count');
});

test('rest: it is not us, no more steps for good; the speed is still measured', () => {
  const pace = createPace();
  pace.rest();
  assert.deepEqual(windows(pace, FPS_20, 100), []);
  assert.equal(pace.fps, 20);
  pace.forget();
  assert.deepEqual(windows(pace, FPS_20, 10), []);
});

test('a frame longer than 250 ms is a hidden tab or loading, it says nothing about the speed', () => {
  const pace = createPace();
  for (let i = 0; i < 100; i++) assert.equal(pace.frame(251), 0);
  assert.equal(pace.fps, 0, 'nothing was measured');
  // fast, but the tab is hidden for 5 s in every window
  for (let i = 0; i < 50; i++) {
    for (let k = 0; k < 30; k++) assert.equal(pace.frame(FPS_50), 0);
    assert.equal(pace.frame(5000), 0);
  }
  assert.deepEqual(windows(createPace(), 250, 2), [2], '4 fps is a speed');
});

// ---------- the levels ----------

test('lower: the next level that looks different on this screen; never up, nothing under the lowest', () => {
  assert.equal(TOP, 6);
  const way = (dpr) => {
    const levels = [TOP];
    for (let next = lower(TOP, dpr); next !== levels.at(-1); next = lower(next, dpr)) {
      assert.ok(next < levels.at(-1), `dpr ${dpr}: ${levels.at(-1)} → ${next}`);
      levels.push(next);
    }
    return levels;
  };
  // ratios: plain 0.75, 1, 1.25, 1.6, rich 1, 1.4, 2; a screen of 1 point per pixel shows no more than 1
  assert.deepEqual(way(1), [6, 3, 0]);
  assert.deepEqual(way(1.25), [6, 4, 3, 1, 0]);
  assert.deepEqual(way(2), [6, 5, 4, 3, 2, 1, 0]);
  assert.equal(lower(0, 2), 0);
});

test('every level down is less work: the rich materials first, then the points', () => {
  for (let i = 1; i < LEVELS.length; i++) {
    const [less, more] = [LEVELS[i - 1], LEVELS[i]];
    if (less.high === more.high) assert.ok(less.ratio < more.ratio && less.steps < more.steps, `${i - 1} < ${i}`);
    else assert.deepEqual([less.high, more.high], [false, true]);
  }
});

// ---------- what a device has settled on ----------

const DAY = 864e5;
const NOON = Date.UTC(2027, 0, 1, 12);
/** A page with its own storage and clock. */
const onDevice = (storage, run) => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const realNow = Date.now;
  const clock = { now: NOON };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  Date.now = () => clock.now;
  try {
    run(clock);
  } finally {
    Date.now = realNow;
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else delete globalThis.localStorage;
  }
};
const makeStorage = () => {
  const data = new Map();
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, String(value)) };
};

test('the level is remembered for 14 days, then the device may try the better one again', () => {
  for (const level of [0, 3, 6])
    onDevice(makeStorage(), (clock) => {
      assert.equal(savedLevel(), null, 'a new device');
      saveLevel(level);
      assert.equal(savedLevel(), level);
      clock.now = NOON + 13 * DAY;
      assert.equal(savedLevel(), level, 'the 13th day');
      clock.now = NOON + 14 * DAY;
      assert.equal(savedLevel(), null, 'the 14th day');
      saveLevel(level);
      assert.equal(savedLevel(), level, 'settled again');
    });
});

test('the same level saved every day does not make the 14 days longer; another level begins anew', () => {
  onDevice(makeStorage(), (clock) => {
    for (let day = 0; day < 14; day++) {
      clock.now = NOON + day * DAY;
      saveLevel(2);
    }
    clock.now = NOON + 14 * DAY;
    assert.equal(savedLevel(), null);
  });
  onDevice(makeStorage(), (clock) => {
    saveLevel(3);
    clock.now = NOON + 10 * DAY;
    saveLevel(1);
    clock.now = NOON + 20 * DAY;
    assert.equal(savedLevel(), 1);
  });
});

test('a broken note, a day of the future or a level there is not: as if nothing was saved', () => {
  onDevice(makeStorage(), () => {
    saveLevel(2);
    const [[key, good]] = [...localStorage.data];
    const note = JSON.parse(good);
    for (const bad of [
      '{',
      'null',
      '5',
      '[]',
      '{}',
      JSON.stringify({ ...note, day: note.day + 1 }),
      JSON.stringify({ ...note, day: undefined }),
      JSON.stringify({ ...note, v: 2 }),
      ...[7, -1, 1.5, '2', null].map((level) => JSON.stringify({ ...note, level })),
    ]) {
      localStorage.data.set(key, bad);
      assert.equal(savedLevel(), null, bad);
    }
    saveLevel(1);
    assert.equal(savedLevel(), 1, 'a broken note is written over');
  });
});

test('no storage: nothing is remembered, nothing throws', () => {
  const refuse = () => {
    throw new Error('denied');
  };
  onDevice({ getItem: refuse, setItem: refuse }, () => {
    saveLevel(2);
    assert.equal(savedLevel(), null);
  });
});
