// The numbers of the island speed test: the pure module games/island/bench.js.
// Expected values: computed by hand from .pi/plan-island-proto.md «bench.js» (KG-8), not the module's output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// ISLAND_ROOT = a directory with a scratch (broken) copy of games/island/
const root = process.env.ISLAND_ROOT ? pathToFileURL(`${process.env.ISLAND_ROOT}/`) : new URL('../../', import.meta.url);
const { report, summary } = await import(new URL('games/island/bench.js', root).href);

const times = (count, ms) => Array(count).fill(ms);

test('summary: steady 20 ms frames are 50 fps, the slowest too', () => {
  assert.deepEqual(summary(times(20, 20)), { fps: 50, low: 50, seconds: 0.4 });
});

test('summary: a few slow frames pull `low` down, wherever they are', () => {
  // 95 × 10 + 5 × 50 = 1200 ms → 100 / 1.2 s = 83.3; the slowest 5 of 100 frames: 50 ms = 20 fps
  const frames = [...times(40, 10), ...times(3, 50), ...times(55, 10), ...times(2, 50)];
  assert.deepEqual(summary(frames), { fps: 83.3, low: 20, seconds: 1.2 });
});

test('summary: `low` is frames / time of the slowest 5 %, not the average of their rates', () => {
  // 38 × 20 + 40 + 100 = 900 ms → 40 / 0.9 s = 44.4; the slowest 2 of 40: 2 / 0.14 s = 14.3 (average of 25 and 10 = 17.5)
  assert.deepEqual(summary([100, ...times(38, 20), 40]), { fps: 44.4, low: 14.3, seconds: 0.9 });
});

test('summary: under 20 frames the slowest one is still counted', () => {
  // 9 × 10 + 110 = 200 ms → 10 / 0.2 s = 50; 1 / 0.11 s = 9.1
  assert.deepEqual(summary([...times(4, 10), 110, ...times(5, 10)]), { fps: 50, low: 9.1, seconds: 0.2 });
});

test('summary: one frame', () => {
  assert.deepEqual(summary([200]), { fps: 5, low: 5, seconds: 0.2 });
});

test('summary: no frames → zeros', () => {
  assert.deepEqual(summary([]), { fps: 0, low: 0, seconds: 0 });
});

test('summary: does not reorder the frames it was given', () => {
  const frames = Object.freeze([10, 30, 20]);
  summary(frames);
  assert.deepEqual(frames, [10, 30, 20]);
});

const parts = {
  device: 'Galaxy Tab A9',
  screen: { width: 1340, height: 803, dpr: 1.5 },
  gpu: 'Mali-G57',
  view: '3d',
  load: { bundle: 1200, frame: 3400 },
  example: { fps: 58.7, low: 41.9, seconds: 8.1, quality: 3 },
  full: { fps: 33.6, low: 22.4, seconds: 7.9, quality: 1 },
};

test('report: device, screen, GPU, load times and both islands with their own numbers', () => {
  const text = report(parts);
  for (const part of ['Galaxy Tab A9', '1340', '803', '1.5', 'Mali-G57']) assert.ok(text.includes(part), `${part} in:\n${text}`);
  // ms or seconds
  assert.match(text, /\b(1\.2|1200)\b/);
  assert.match(text, /\b(3\.4|3400)\b/);
  const lines = text.split('\n');
  const example = lines.find((line) => line.includes('58.7')) ?? '';
  const full = lines.find((line) => line.includes('33.6')) ?? '';
  assert.match(example, /41\.9.*\b3\b/);
  assert.match(full, /22\.4.*\b1\b/);
  assert.notEqual(example, full);
});

test('report: the drawn island says why; what was not measured is not printed as a raw value', () => {
  const text = report({
    ...parts,
    view: '2d',
    reason: 'no WebGL2',
    load: { bundle: null, frame: 900 },
    example: { fps: 60, low: 57.3, seconds: 8 },
    full: null,
  });
  assert.ok(text.includes('2d'), text);
  assert.ok(text.includes('no WebGL2'), text);
  assert.ok(text.includes('57.3'), text);
  assert.doesNotMatch(text, /undefined|null|NaN|\[object/);
});
