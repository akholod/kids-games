// The quality governor of the island prototype, driven by simulated devices: games/island/quality.js.
// Expected values: the rules of .pi/plan-island-proto.md «quality.js» (KG-8), worked out by hand, not the module's output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { FULL, sample } from './amount.mjs';

// ISLAND_ROOT = a directory with a scratch (broken) copy of games/island/
const root = process.env.ISLAND_ROOT ? pathToFileURL(`${process.env.ISLAND_ROOT}/`) : new URL('../../', import.meta.url);
const { createGovernor } = await import(new URL('games/island/quality.js', root).href);

// Frame lengths that make windows of exactly 1000 ms without rounding: 1000 / ms is the rate.
const FPS_64 = 15.625;
const FPS_50 = 20;
const FPS_40 = 25;
const FPS_32 = 31.25;
const FPS_25 = 40;
const FPS_20 = 50;
const FPS_16 = 62.5;
const FPS_10 = 100;
const FPS_8 = 125;

/** Frames of one length for some seconds. Returns the levels `frame` announced; checks that it announces only real changes. */
const feed = (governor, ms, seconds) => {
  const changes = [];
  for (let i = 0; i < Math.round((seconds * 1000) / ms); i++) {
    const before = governor.quality;
    const said = governor.frame(ms);
    assert.equal(said, governor.quality === before ? null : governor.quality);
    if (said !== null) changes.push(said);
  }
  return changes;
};

/** A device: `rates[level]` = frames per second it manages there. Returns every change with its time in seconds. */
const run = (governor, rates, seconds) => {
  const changes = [];
  let time = 0;
  while (time < seconds * 1000) {
    const ms = 1000 / rates[governor.quality];
    const said = governor.frame(ms);
    time += ms;
    if (said !== null) changes.push({ to: said, at: time / 1000 });
  }
  return changes;
};
const steady = (fps) => [fps, fps, fps, fps];
/** A time in seconds; a window may be up to one frame longer than 1 s. */
const near = (at, expected) => assert.ok(at > expected - 0.01 && at < expected + 0.4, `at ${at} s, expected ${expected} s`);
const levels = (changes) => changes.map((change) => change.to);

test('starts at level 2 by default, at the given level otherwise', () => {
  assert.equal(createGovernor({}).quality, 2);
  assert.equal(createGovernor({ start: 1 }).quality, 1);
  assert.equal(createGovernor({}).gaveUp, false);
});

test('a fast device: up after ten good windows, once, and never above max', () => {
  const governor = createGovernor({ start: 2, max: 3 });
  assert.deepEqual(feed(governor, FPS_64, 9), []);
  assert.deepEqual(feed(governor, FPS_64, 1), [3]);
  assert.deepEqual(feed(governor, FPS_64, 600), []);
  assert.equal(governor.quality, 3);
});

test('a fast device already at max stays there', () => {
  const governor = createGovernor({ start: 2, max: 2 });
  assert.deepEqual(feed(governor, FPS_64, 600), []);
  assert.equal(governor.quality, 2);
});

test('up from level 0 one level at a time: 10 windows, then 1 ignored + 10 for each next level', () => {
  const governor = createGovernor({ start: 0 });
  assert.deepEqual(feed(governor, FPS_64, 10), [1]);
  assert.deepEqual(feed(governor, FPS_64, 10), []);
  assert.deepEqual(feed(governor, FPS_64, 1), [2]);
  assert.deepEqual(feed(governor, FPS_64, 10), []);
  assert.deepEqual(feed(governor, FPS_64, 1), [3]);
});

test('a window that is not good starts the count of ten again', () => {
  const governor = createGovernor({ start: 2 });
  assert.deepEqual(feed(governor, FPS_64, 9), []);
  assert.deepEqual(feed(governor, FPS_50, 1), []);
  assert.deepEqual(feed(governor, FPS_64, 9), []);
  assert.deepEqual(feed(governor, FPS_64, 1), [3]);
});

test('good starts at 55 fps: 55 frames in a second are good, 54 are not', () => {
  // 45 × 18 + 10 × 19 = 1000 ms; 26 × 18 + 28 × 19 = 1000 ms
  const second = (short, long) => [...Array(short).fill(18), ...Array(long).fill(19)];
  const good = createGovernor({ start: 2 });
  const notGood = createGovernor({ start: 2 });
  for (let i = 0; i < 10; i++) for (const ms of second(45, 10)) good.frame(ms);
  for (let i = 0; i < 60; i++) for (const ms of second(26, 28)) notGood.frame(ms);
  assert.equal(good.quality, 3);
  assert.equal(notGood.quality, 2);
});

test('a slow device goes down after two bad windows and stops at the first level that is fast enough', () => {
  const governor = createGovernor({ start: 3 });
  const changes = run(governor, [60, 45, 30, 20], 600);
  assert.deepEqual(levels(changes), [2, 1]);
  near(changes[0].at, 2);
  assert.equal(governor.quality, 1);
});

// Contract: the windows that judge a step do not count for the next one.
test('the second level down comes 5 s after the first: 1 ignored window + 2 that judge the step + 2 bad ones', () => {
  const changes = run(createGovernor({ start: 3 }), [60, 45, 30, 20], 60);
  assert.deepEqual(levels(changes), [2, 1]);
  near(changes[1].at - changes[0].at, 5);
});

test('one bad window is not enough, nor are two with a better one between them', () => {
  const governor = createGovernor({ start: 2 });
  assert.deepEqual(feed(governor, FPS_32, 1), []);
  assert.deepEqual(feed(governor, FPS_50, 1), []);
  assert.deepEqual(feed(governor, FPS_32, 1), []);
  assert.deepEqual(feed(governor, FPS_50, 1), []);
  assert.deepEqual(feed(governor, FPS_32, 2), [1]);
});

test('bad is under 40 fps: exactly 40 is not', () => {
  const governor = createGovernor({ start: 2 });
  assert.deepEqual(feed(governor, FPS_40, 60), []);
  assert.equal(governor.quality, 2);
});

test('never climbs back to a level that was too slow', () => {
  const fromTop = createGovernor({ start: 3 });
  assert.deepEqual(levels(run(fromTop, [64, 64, 64, 32], 600)), [2]);
  const fromBelow = createGovernor({ start: 2 });
  assert.deepEqual(levels(run(fromBelow, [64, 64, 64, 32], 600)), [3, 2]);
});

test('a 30 Hz screen: two levels down did not help → back to where it was, then to the best level, not to 0', () => {
  const governor = createGovernor({ start: 2 });
  const changes = run(governor, steady(30), 600);
  assert.deepEqual(levels(changes), [1, 0, 2, 3]);
  // 2 bad windows; 1 ignored + 2 for each of the two checks; 1 ignored + 10 good ones
  [2, 5, 8, 19].forEach((expected, i) => near(changes[i].at, expected));
  assert.equal(governor.gaveUp, false);
});

test('a 30 Hz screen from other levels: back to the level before the first step, also when only one step was possible', () => {
  assert.deepEqual(levels(run(createGovernor({ start: 3 }), steady(30), 600)), [2, 1, 3]);
  assert.deepEqual(levels(run(createGovernor({ start: 1 }), steady(30), 600)), [0, 1, 2, 3]);
});

test('two neighbour levels that cost the same: the second step helps, so it stays there', () => {
  assert.deepEqual(levels(run(createGovernor({ start: 3 }), [60, 50, 30, 30], 600)), [2, 1]);
  // the example of the plan's owner: 30 / 30 / 52 / 58 fps on levels 3 / 2 / 1 / 0; 52 is neither bad nor good
  assert.deepEqual(levels(run(createGovernor({ start: 3 }), [58, 52, 30, 30], 600)), [2, 1]);
});

test('did it help? 10 % faster is no help, 20 % faster is', () => {
  // no help: a second step, then back to 3
  assert.deepEqual(levels(run(createGovernor({ start: 3 }), [33, 33, 33, 30], 600)), [2, 1, 3]);
  // help: 3 stays closed; 36 fps is still bad, 1 and 0 are no faster → back to 2
  assert.deepEqual(levels(run(createGovernor({ start: 3 }), [36, 36, 36, 30], 600)), [2, 1, 0, 2]);
});

test('did it help? the second step is compared with the rate before the first one', () => {
  // 30 → 33 → 36: each step gives about 10 %, both together 20 % = help, so 2 and 3 stay closed; then 0 is no faster → back to 1
  assert.deepEqual(levels(run(createGovernor({ start: 3 }), [36, 36, 33, 30], 600)), [2, 1, 0, 1]);
});

test('with a remembered rate of 32 fps bad means under 80 % of it (25.6), not under 40', () => {
  const governor = createGovernor({ start: 3 });
  assert.deepEqual(feed(governor, FPS_32, 8), [2, 1, 3]);
  assert.deepEqual(feed(governor, FPS_32, 60), []);
  assert.deepEqual(feed(governor, 1000 / 27, 60), []);
  assert.deepEqual(feed(governor, FPS_20, 4), [2]);
});

test('with a remembered rate of 32 fps good means at least 95 % of it (30.4)', () => {
  const climbs = (ms) => {
    const governor = createGovernor({ start: 2 });
    assert.deepEqual(feed(governor, FPS_32, 8), [1, 0, 2]);
    return feed(governor, ms, 13);
  };
  assert.deepEqual(climbs(1000 / 31), [3]);
  assert.deepEqual(climbs(1000 / 29), []);
});

test('ten minutes at any steady rate from 20 fps: only the changes the rules give, then quiet', () => {
  for (const fps of [20, 24, 25, 30, 35, 39])
    assert.deepEqual(levels(run(createGovernor({ start: 2 }), steady(fps), 600)), [1, 0, 2, 3], `${fps} fps`);
  for (const fps of [41, 45, 48, 50, 54]) assert.deepEqual(levels(run(createGovernor({ start: 2 }), steady(fps), 600)), [], `${fps} fps`);
  for (const fps of [56, 60, 72, 75, 90, 100, 120])
    assert.deepEqual(levels(run(createGovernor({ start: 2 }), steady(fps), 600)), [3], `${fps} fps`);
});

test('ten minutes at a steady rate under 20 fps: no screen is that slow → down to 0 and gives up', () => {
  for (const fps of [15, 16, 18, 19]) {
    const governor = createGovernor({ start: 2 });
    assert.deepEqual(levels(run(governor, steady(fps), 600)), [1, 0], `${fps} fps`);
    assert.equal(governor.gaveUp, true, `${fps} fps`);
  }
});

test('ten minutes on devices whose rate depends on the level: quiet after the first three minutes', () => {
  const rates = sample([12, 18, 25, 32, 38, 47, 58, 90], 5);
  const restless = [];
  let devices = 0;
  // a lower level is never slower than a higher one
  for (const l3 of rates)
    for (const l2 of rates.filter((fps) => fps >= l3))
      for (const l1 of rates.filter((fps) => fps >= l2))
        for (const l0 of rates.filter((fps) => fps >= l1))
          for (const start of [0, 2, 3]) {
            devices += 1;
            const late = run(createGovernor({ start }), [l0, l1, l2, l3], 600).filter((change) => change.at > 180);
            if (late.length) restless.push(`${[l0, l1, l2, l3]} from ${start}: ${late.length} late changes`);
          }
  assert.equal(devices, FULL ? 990 : 210); // 330 (70) devices × 3 starting levels
  assert.deepEqual(restless, []);
});

test('one or two frames over 250 ms in a row are ignored, however often it happens', () => {
  for (const start of [0, 2]) {
    const governor = createGovernor({ start, max: start });
    for (let i = 0; i < 100; i++) {
      assert.equal(governor.frame(251), null);
      assert.equal(governor.frame(5000), null);
      assert.equal(governor.frame(FPS_50), null); // a normal one between the pairs
    }
    assert.equal(governor.gaveUp, false);
  }
});

test('from the third frame over 250 ms in a row they count: a really slow device goes down and gives up', () => {
  // 2 ignored, then windows of 4 × 300 ms
  const governor = createGovernor({ start: 2 });
  for (let i = 0; i < 9; i++) assert.equal(governor.frame(300), null);
  assert.equal(governor.frame(300), 1);
  const lowest = createGovernor({ start: 0 });
  for (let i = 0; i < 13; i++) lowest.frame(300);
  assert.equal(lowest.gaveUp, false);
  lowest.frame(300);
  assert.equal(lowest.gaveUp, true);
});

test('2 fps: down to 0 and gives up after 10 s', () => {
  const governor = createGovernor({ start: 2 });
  // 1 s = the two ignored frames; 2 bad windows; 1 ignored + 2 that did not help; 1 ignored + 3 under 20 fps
  assert.deepEqual(feed(governor, 500, 9.5), [1, 0]);
  assert.equal(governor.gaveUp, false);
  assert.deepEqual(feed(governor, 500, 0.5), []);
  assert.equal(governor.gaveUp, true);
});

test('a frame of exactly 250 ms counts: eight of them are two bad windows', () => {
  const governor = createGovernor({ start: 2 });
  assert.deepEqual(feed(governor, 250, 1.75), []);
  assert.equal(governor.frame(250), 1);
});

test('a frame over 250 ms starts a new window: the unfinished one is thrown away', () => {
  const governor = createGovernor({ start: 2 });
  assert.deepEqual(feed(governor, FPS_32, 1), []); // one bad window
  assert.deepEqual(feed(governor, FPS_8, 0.5), []); // half a very bad one
  assert.equal(governor.frame(3000), null);
  assert.deepEqual(feed(governor, FPS_50, 5), []); // with that half it would have been the second bad one
  assert.equal(governor.quality, 2);
});

test('windows that are always cut short never count', () => {
  const governor = createGovernor({ start: 2 });
  for (let i = 0; i < 100; i++) {
    assert.deepEqual(feed(governor, FPS_10, 0.9), []);
    assert.equal(governor.frame(400), null);
  }
  assert.equal(governor.quality, 2);
});

test('the first window after a level down is ignored: a stutter there does not spoil the check', () => {
  const governor = createGovernor({ start: 3 });
  assert.deepEqual(feed(governor, FPS_32, 2), [2]);
  assert.deepEqual(feed(governor, FPS_10, 1), []);
  assert.deepEqual(feed(governor, FPS_50, 60), []);
  assert.equal(governor.quality, 2);
});

test('the first window after a level up is ignored: it is not the first of two bad ones', () => {
  const governor = createGovernor({ start: 2 });
  assert.deepEqual(feed(governor, FPS_64, 10), [3]);
  assert.deepEqual(feed(governor, FPS_10, 1), []);
  assert.deepEqual(feed(governor, FPS_32, 1), []);
  assert.deepEqual(feed(governor, FPS_50, 60), []);
  assert.equal(governor.quality, 3);
});

test('gives up at level 0 after three windows under 20 fps', () => {
  const governor = createGovernor({ start: 0 });
  feed(governor, FPS_16, 2);
  assert.equal(governor.gaveUp, false);
  feed(governor, FPS_16, 1);
  assert.equal(governor.gaveUp, true);
});

test('does not give up at exactly 20 fps, nor when the three slow windows are not in a row', () => {
  const twenty = createGovernor({ start: 0 });
  feed(twenty, FPS_20, 60);
  assert.equal(twenty.gaveUp, false);
  const broken = createGovernor({ start: 0 });
  feed(broken, FPS_16, 2);
  feed(broken, FPS_25, 1);
  feed(broken, FPS_16, 2);
  assert.equal(broken.gaveUp, false);
});

test('a very weak device goes down level by level and gives up only at level 0', () => {
  const governor = createGovernor({ start: 2 });
  // each level is 25 % faster or more: 10 → 12.5 → 16 fps
  const ms = [FPS_16, 80, FPS_10, FPS_8];
  const changes = [];
  let lastChange = 0;
  let gaveUpAt = -1;
  for (let time = 0; time < 60000 && gaveUpAt < 0; ) {
    const level = governor.quality;
    const said = governor.frame(ms[level]);
    time += ms[level];
    if (said !== null) {
      changes.push(said);
      lastChange = time / 1000;
    }
    if (governor.gaveUp) gaveUpAt = time / 1000;
    if (governor.gaveUp) assert.equal(governor.quality, 0);
  }
  assert.deepEqual(changes, [1, 0]);
  near(gaveUpAt - lastChange, 4); // on level 0: 1 ignored window + 3 slow ones
});

test('fps is the rate of the last second', () => {
  const governor = createGovernor({ start: 2 });
  feed(governor, FPS_50, 3);
  assert.ok(Math.abs(governor.fps - 50) < 0.6, `fps ${governor.fps}`);
  feed(governor, FPS_40, 3);
  assert.ok(Math.abs(governor.fps - 40) < 0.6, `fps ${governor.fps}`);
});
