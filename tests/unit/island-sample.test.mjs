// The ready towns for a parent, games/island/sample.js: ?parent&town=1 … 4.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleTown } from '../../games/island/sample.js';
import { islandOf, takeOffer } from '../../games/island/store.js';
import { newLevel, progress } from '../../games/island/town.js';

test('the ready towns: one card away from the next level (the last one waits for its stadium), everything stands', () => {
  for (const [nth, owned, level, next] of [
    [1, 7, 0, 1],
    [2, 19, 1, 2],
    [3, 39, 2, 3],
    [4, 45, 3, null],
  ]) {
    const save = sampleTown(nth);
    const { level: now, owned: have } = progress(save);
    assert.deepEqual([have, now], [owned, level], `town ${nth}`);
    assert.equal(newLevel(save), null, `town ${nth}: nothing to celebrate yet`);
    const [[round, cards]] = Object.entries(save.offers);
    const kinds = cards.split(',');
    assert.equal(kinds.length, 3);
    assert.equal(newLevel(takeOffer(save, round, kinds[0])), next, `town ${nth}`);
    const { bag } = islandOf(save);
    assert.deepEqual(
      Object.entries(bag).filter(([kind, ids]) => ids.length && kind !== 'road'),
      [],
      `town ${nth}: buildings left in the bag`,
    );
  }
  assert.equal(sampleTown(0), null);
  assert.equal(sampleTown(5), null);
  assert.equal(sampleTown(Number(null)), null);
});
