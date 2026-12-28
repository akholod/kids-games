// «Острів знань», games/island/, real fingers (CDP), `phone` only: a thing dragged out of the bag, the bag that scrolls, two fingers.
// The mouse: island-game.spec.mjs. Proving red: KF_E2E_SWAP='games/island/drag.js=/tmp/x.js' (helpers.mjs).
import { test, expect } from './helpers.mjs';
import { fingersOf } from './school-helpers.mjs';

test.skip(({ isMobile }) => !isMobile, 'touch screens');

/** px: a thing goes above the finger, so that it can be seen (games/island/drag.js). */
const LIFT = 46;
const STREET = { h7: 'house:0:0:0', w1: 'road:0:1:0' };
const openIsland = async (page, things) => {
  const island = { v: 1, things: { ...STREET, ...things }, offers: {}, thanked: { 'h7:road': 1 }, levels: { 3: 1 }, days: {} };
  await page.addInitScript(
    (text) => sessionStorage.setItem('kf-progress-test', text),
    JSON.stringify({ v: 1, coins: 9, gameData: { island } }),
  );
  await page.goto('/games/island/?parent&view=2d');
  await expect(page.locator('#isl')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await page.waitForFunction(() => KFIsland.view.still());
};
const tile = (page, thing) => page.locator(`#isl-shelf .isl-tile[data-thing="${thing}"]`);
const thing = (page, id) => page.evaluate((name) => KF.gameData('island').things[name], id);
const hand = (page) => page.evaluate(() => KFIsland.hand?.id ?? null);
const pictures = (page) => page.locator('.isl-drag');
/** Where the finger must be for a cell (counted from the middle). */
const fingerFor = (page, x, y) =>
  page.evaluate(
    ([dx, dy, lift]) => {
      const middle = (KFIsland.model.size - 1) / 2;
      const p = KFIsland.view.screenOf({ x: middle + dx, y: middle + dy });
      return [p.x, p.y + lift];
    },
    [x, y, LIFT],
  );
const middleOf = async (locator) => {
  const box = await locator.boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
/** A finger that is down goes there in some steps. */
const glide = async (fingers, id, [x, y], [toX, toY]) => {
  for (let i = 1; i <= 8; i++) await fingers.move(id, [x + ((toX - x) * i) / 8, y + ((toY - y) * i) / 8]);
};

test('a thing is dragged up out of the bag and stands where it was seen, above the finger', async ({ page }) => {
  await openIsland(page, { s: 'shop', t: 'tree' });
  const fingers = await fingersOf(page);
  const from = await middleOf(tile(page, 'shop'));
  await fingers.down(1, from);
  await glide(fingers, 1, from, await fingerFor(page, 3, -2));
  expect(await hand(page)).toBe('s');
  await fingers.up(1);
  expect(await thing(page, 's')).toMatch(/^shop:3:-2:[0-3]$/);
  expect(await hand(page)).toBeNull();
  await expect(pictures(page)).toHaveCount(0);
});

/** More kinds than the shelf of a phone can show. */
const LONG = Object.fromEntries(
  ['shop', 'park', 'cafe', 'solar', 'church', 'library', 'horreo', 'watertower', 'tree', 'bench'].map((kind) => [`k-${kind}`, kind]),
);

test('a long bag: sideways it scrolls and nothing is taken; up it is a drag', async ({ page }) => {
  await openIsland(page, LONG);
  const shelf = page.locator('#isl-shelf');
  await expect(shelf).toHaveClass(/is-long/);
  const fingers = await fingersOf(page);
  const [x, y] = await middleOf(shelf);
  await fingers.down(1, [x + 100, y]);
  for (let i = 1; i <= 10; i++) {
    await fingers.move(1, [x + 100 - i * 20, y - i]); // a finger is never quite level
    expect(await hand(page), `step ${i}`).toBeNull();
  }
  await fingers.up(1);
  await expect.poll(() => shelf.evaluate((el) => el.scrollLeft)).toBeGreaterThan(80);
  await expect(pictures(page)).toHaveCount(0);
  expect(await hand(page)).toBeNull();

  await shelf.evaluate((el) => {
    el.scrollLeft = 0;
  });
  const first = shelf.locator('.isl-tile').nth(1);
  const id = `k-${await first.getAttribute('data-thing')}`;
  const from = await middleOf(first);
  await fingers.down(1, from);
  await glide(fingers, 1, from, await fingerFor(page, -3, -2));
  await fingers.up(1);
  expect(await thing(page, id)).toMatch(/^\w+:-3:-2:[0-3]$/);
});

test('two fingers on two tiles: only the first one drags; the second one can when it is alone', async ({ page }) => {
  await openIsland(page, { s: 'shop', t: 'tree' });
  const fingers = await fingersOf(page);
  const [shop, tree] = [await middleOf(tile(page, 'shop')), await middleOf(tile(page, 'tree'))];
  // both are down before anything moves
  await fingers.down(1, shop);
  await fingers.down(2, tree);
  const over = await fingerFor(page, 3, -2);
  await glide(fingers, 1, shop, over);
  expect(await hand(page)).toBe('s');
  await glide(fingers, 2, tree, await fingerFor(page, -3, -2));
  expect(await hand(page)).toBe('s');
  await expect(pictures(page)).toHaveCount(1);
  await fingers.up(2); // ends nothing
  expect(await hand(page)).toBe('s');
  expect([await thing(page, 's'), await thing(page, 't')]).toEqual(['shop', 'tree']);

  // a new touch of another tile in the middle of the drag
  await fingers.down(2, tree);
  await expect(pictures(page)).toHaveCount(1);
  expect(await hand(page)).toBe('s');
  await fingers.up(2);
  await fingers.up(1);
  expect([await thing(page, 's'), await thing(page, 't')]).toEqual([expect.stringMatching(/^shop:3:-2:/), 'tree']);
  await expect(pictures(page)).toHaveCount(0);

  const alone = await middleOf(tile(page, 'tree'));
  await fingers.down(2, alone);
  await glide(fingers, 2, alone, await fingerFor(page, -3, -2));
  await fingers.up(2);
  expect(await thing(page, 't')).toBe('tree:-3:-2:0');
});

test('two fingers on the island: apart = nearer, together = farther; nothing is taken or put', async ({ page }) => {
  await openIsland(page, {});
  /** px between two cells: how near the camera is. */
  const cell = async () => {
    await page.waitForFunction(() => KFIsland.view.still());
    return page.evaluate(() => {
      const [a, b] = [5, 6].map((x) => KFIsland.view.screenOf({ x, y: 7 }));
      return Math.hypot(a.x - b.x, a.y - b.y);
    });
  };
  const fingers = await fingersOf(page);
  const [x, y] = await middleOf(page.locator('#isl-view'));
  const pinch = async (from, to) => {
    await fingers.down(1, [x - from, y - 40]);
    await fingers.down(2, [x + from, y - 40]);
    for (let i = 1; i <= 8; i++) {
      const half = from + ((to - from) * i) / 8;
      await fingers.move(1, [x - half, y - 40]);
      await fingers.move(2, [x + half, y - 40]);
    }
    await fingers.up(2);
    await fingers.up(1);
  };
  const start = await cell();
  await pinch(40, 90);
  const near = await cell();
  expect(near).toBeGreaterThan(start * 1.5);
  await pinch(90, 55);
  expect(await cell()).toBeLessThan(near / 1.2);
  expect(await hand(page)).toBeNull();
  expect(await thing(page, 'h7')).toBe('house:0:0:0');
});
