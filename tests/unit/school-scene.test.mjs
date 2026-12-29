// The painted scene of «Моя школа» without a browser: it can be drawn in a window of any size, and snow falls where it is seen.
// Regressions of the review of KG-18 (.reviews/review-uncommitted-2026-12-29.md: F1, F3, F12); rules: .pi/plan-big-map.md, 7 and 8.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { runs, sample } from './amount.mjs';

// SCHOOL_HOME = a directory with a scratch (broken) copy of home/*.js
const home = process.env.SCHOOL_HOME ? pathToFileURL(`${process.env.SCHOOL_HOME}/`) : new URL('../../home/', import.meta.url);
const load = (file) => import(new URL(file, home).href);
const { layout } = await load('places.js');
const { drawSchool } = await load('scene.js');
const { createPainter } = await load('painter.js');
const { createCamera } = await load('camera.js');
const { usableKit, usableLook } = await load('pupil.js');

const titleOf = (id) => id.toUpperCase();
const ROOMS = ['english', 'math', 'lab', 'library', 'globe', 'art', 'music', 'computer'];

/** Windows, not only devices: half a screen, a window beside another one, almost square ones. */
const WIDTHS = [360, 412, 600, 720, 768, 834, 900, 960, 1000, 1024, 1180, 1280, 1366, 1600, 1920];
const HEIGHTS = [560, 650, 768, 800, 900, 950, 1000, 1080, 1180, 1300, 1366];

test('the school can be drawn in a window of any size, and everything that moves is inside the world', () => {
  const known = new Set();
  const shapes = {};
  const bad = [];
  for (const width of sample(WIDTHS, 8))
    for (const height of sample(HEIGHTS, 6))
      for (const dpr of [1, 1.25, 1.5, 2])
        for (const pad of [false, true]) {
          const plan = layout({ width, height, dpr, pad });
          // what the drawing goes by; the height only moves things up and down
          const key = [plan.shape, plan.view.w, plan.width, plan.building.x, plan.compact, plan.height >> 5].join();
          if (known.has(key)) continue;
          known.add(key);
          shapes[plan.shape] = (shapes[plan.shape] || 0) + 1;
          const name = `${width}x${height} @${dpr}${pad ? ', pad' : ''} (${plan.shape}, view ${plan.view.w}, world ${plan.width} × ${plan.height})`;
          try {
            const { movers } = drawSchool(plan, { titleOf, winter: known.size % 2 === 0, tree: false, pierOpen: true });
            assert.ok(movers.length > 0, name);
            for (const { x, y, w, h } of movers)
              if (x < 0 || y < 0 || w < 0 || h < 0 || x + w > plan.width || y + h > plan.height)
                bad.push(`${name}: a mover at ${x}, ${y}, ${w} × ${h}`);
          } catch (error) {
            bad.push(`${name}: ${error.message}`);
          }
        }
  assert.deepEqual(bad, []);
  for (const shape of ['wide', 'mid', 'tall']) assert.ok(shapes[shape] >= runs(20, 5), `${shape}: ${shapes[shape]} different windows`);
});

/** The painter with canvases that show nothing: tick() only tells which rectangles change. */
const painterFor = (t, plan) => {
  globalThis.document = { createElement: () => ({ getContext: () => null }) };
  t.after(() => delete globalThis.document);
  return createPainter({
    plan,
    titleOf,
    winter: true,
    tree: false,
    evening: false,
    pierOpen: true,
    kit: usableKit(null),
    look: usableLook(null),
    due: {},
  });
};

for (const [width, height, pad, count, at] of [
  [1366, 657, false, 5, 'horreo'],
  [1366, 657, false, 5, 'hall'],
  [1180, 820, true, 8, 'pier'],
  [820, 1180, true, 5, 'horreo'],
  [390, 844, true, 5, 'horreo'],
  [360, 640, true, 8, 'ark'],
])
  test(`it goes on snowing before a camera that stands still: ${width}x${height}, ${count} rooms, at ${at}`, (t) => {
    const plan = layout({ width, height, pad, rooms: ROOMS.slice(0, count) });
    const painter = painterFor(t, plan);
    const spot = plan.places[at];
    const { x, y } = createCamera(plan, [spot.stand, plan.lines.find(({ id }) => id === spot.line).y]);
    const seen = { x, y, ...plan.view };
    const { building } = plan;
    const isSeen = (box) => box.x < seen.x + seen.w && box.x + box.w > seen.x && box.y < seen.y + seen.h && box.y + box.h > seen.y;
    // a lying school has no sky over it, it snows at its right; round a standing one it snows everywhere
    const isOverSchool = (box) =>
      box.x < building.x + building.width &&
      (plan.shape !== 'tall' || (box.x + box.w > building.x && box.y + box.h > building.top && box.y < building.ground));
    /** Flakes are 1 or 2 px; each one is told twice: where it was and where it is. */
    const flakesAt = (tick) => {
      const boxes = painter.tick(tick, seen);
      for (const box of boxes)
        assert.ok(isSeen(box), `tick ${tick}: ${JSON.stringify(box)} is outside of the view ${JSON.stringify(seen)}`);
      const flakes = boxes.filter(({ w, h }) => w <= 2 && h <= 2);
      for (const flake of flakes) assert.ok(!isOverSchool(flake), `tick ${tick}: snow in the school at ${flake.x}, ${flake.y}`);
      return flakes.length / 2;
    };
    const first = flakesAt(1);
    assert.ok(first >= 8, `${first} flakes at first`);
    for (let tick = 2; tick < 1500; tick++) flakesAt(tick);
    assert.equal(flakesAt(1500), first, 'as many as at first');
  });
