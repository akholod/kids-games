// The prototype of the 3D island, games/island/ (?parent only): the drawn and the 3D view (software WebGL here), controls, fallbacks, speed test.
// Contract: .pi/plan-island-proto.md. The grid, the quality and the numbers of the test are unit-tested (tests/unit/island-*.test.mjs).
// Proving red: KF_E2E_SWAP='games/island/page.js=/tmp/x.js' (helpers.mjs).
import { test, expect, expectNoCyrillic } from './helpers.mjs';

const THREE = '**/shared/vendor/three.js';
// The example island: grass up to 5.2 cells from the middle (6.5, 6.5), sand up to 6.4, then the sea.
const START = ['t1 observatory 6,3 0', 't2 cafe 3,5 0', 't3 library 10,5 0', 't4 greenhouse 4,9 0', 't5 lighthouse 11,10 0'];
const [GRASS, GRASS2, SAND, SEA, TAKEN] = [
  { x: 6, y: 7 },
  { x: 8, y: 5 }, // no tall thing stands before it
  { x: 12, y: 7 },
  { x: 13, y: 7 },
  { x: 6, y: 3 },
];

const isl = (page) => page.locator('#isl');
const view = (page) => page.locator('#isl-view');
const tile = (page, thing) => page.locator(`.isl-tile[data-thing="${thing}"]`);
const button = (page, name) => page.locator(`#isl-${name}`);

/** Nothing moves any more. */
const still = (page) => page.waitForFunction(() => KFIsland.view?.still());
const openIsland = async (page, query = '') => {
  await page.goto(`/games/island/test.html?parent${query}`);
  await expect(isl(page)).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await still(page);
};
const placed = (page) => page.evaluate(() => KFIsland.model.placed.map((p) => `${p.id} ${p.thing} ${p.x},${p.y} ${p.turn}`));
const hand = (page) => page.evaluate(() => KFIsland.hand && { ...KFIsland.hand });
const facing = (page) => page.evaluate(() => KFIsland.view.facing());
const screenOf = async (page, cell) => {
  await still(page);
  return page.evaluate((c) => KFIsland.view.screenOf(c), cell);
};
/** Taps (touch) or clicks (mouse) a cell of the island. */
const press = async (page, hasTouch, cell) => {
  const { x, y } = await screenOf(page, cell);
  if (hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
};
/** One finger or the mouse goes along a line; Playwright itself has no touch drag. */
const swipe = async (page, hasTouch, from, to) => {
  const at = (i) => ({ x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
  if (!hasTouch) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(0)] });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(i)] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
};
/** Px between two cells next to each other = how near the camera is, as long as the island is turned the same way. */
const cellSize = async (page) => {
  const [a, b] = [await screenOf(page, { x: 6, y: 6 }), await screenOf(page, { x: 7, y: 6 })];
  return Math.hypot(a.x - b.x, a.y - b.y);
};
/** Takes a building by its top. The ground behind the top is another cell, so this works only when the view itself has the building. */
const pressTop = async (page, hasTouch, cell) => {
  const size = await cellSize(page);
  const { x, y } = await screenOf(page, cell);
  expect(await page.evaluate(([a, b]) => KFIsland.view.cellAt(a, b), [x, y - size * 0.7]), 'the ground behind').not.toEqual(cell);
  if (hasTouch) await page.touchscreen.tap(x, y - size * 0.7);
  else await page.mouse.click(x, y - size * 0.7);
};
const expectKind = async (page, kind, reason) => {
  await expect(view(page)).toHaveAttribute('data-kind', kind, { timeout: 15_000 });
  await expect(isl(page)).toHaveAttribute('data-reason', reason);
  await expect(page.locator('.isl-canvas')).toHaveCount(1);
  if (reason) await expect(page.locator('#isl-why')).not.toBeEmpty();
  else await expect(page.locator('#isl-why')).toBeHidden();
};

// ---------- the address ----------

test('without ?parent the page goes to the catalog', { tag: '@laptop' }, async ({ page }) => {
  await page.goto('/games/island/test.html');
  await expect(page).toHaveURL(/^http:\/\/[^/]+\/$/);
});

test('three.js is loaded only for the 3D island', { tag: '@laptop' }, async ({ page, tap }) => {
  const asked = [];
  page.on('request', (r) => r.url().includes('/vendor/three') && asked.push(new URL(r.url()).pathname));
  await page.goto('/?parent');
  await page.waitForLoadState('networkidle');
  await openIsland(page, '&view=2d');
  expect(asked).toEqual([]);
  await tap(button(page, '3d'));
  await expectKind(page, '3d', '');
  expect(asked).toEqual(['/shared/vendor/three.js']);
});

// ---------- both views ----------

for (const kind of ['2d', '3d']) {
  test(`${kind}: put, forbidden places, take, turn, move, put back, bin`, async ({ page, tap, hasTouch }) => {
    await openIsland(page, `&view=${kind}`);
    await expectKind(page, kind, '');
    expect(await placed(page)).toEqual(START);

    await tap(tile(page, 'observatory'));
    await expect(tile(page, 'observatory')).toHaveAttribute('aria-pressed', 'true');
    for (const [cell, why] of [
      [SEA, 'the sea'],
      [TAKEN, 'a taken cell'],
      [SAND, 'a building on sand'],
    ]) {
      await press(page, hasTouch, cell);
      await expect(page.locator('#isl-hint'), why).toHaveClass(/is-bad/);
      expect(await page.evaluate(() => KFIsland.cell), why).toEqual(cell); // the tap came to the place that was meant
      expect(await placed(page), why).toEqual(START);
      expect(await hand(page), why).toEqual({ thing: 'observatory', turn: 0 });
    }
    await press(page, hasTouch, GRASS);
    expect(await placed(page)).toEqual([...START, 't6 observatory 6,7 0']);
    expect(await hand(page)).toBeNull();
    await expect(view(page)).not.toHaveAttribute('data-hand');
    await expect(tile(page, 'observatory')).toHaveAttribute('aria-pressed', 'false');

    await tap(tile(page, 'tree'));
    await press(page, hasTouch, SAND);
    expect(await placed(page)).toEqual([...START, 't6 observatory 6,7 0', 't7 tree 12,7 0']);

    await press(page, hasTouch, GRASS);
    expect(await hand(page)).toEqual({ thing: 'observatory', turn: 0, id: 't6' });
    await tap(button(page, 'turn'));
    await press(page, hasTouch, GRASS2);
    expect(await placed(page)).toEqual([...START, 't6 observatory 8,5 1', 't7 tree 12,7 0']);

    await press(page, hasTouch, GRASS2);
    expect(await hand(page)).toEqual({ thing: 'observatory', turn: 1, id: 't6' });
    await tap(button(page, 'turn'));
    await tap(button(page, 'drop'));
    expect(await hand(page)).toBeNull();
    expect(await placed(page)).toEqual([...START, 't6 observatory 8,5 1', 't7 tree 12,7 0']);

    await press(page, hasTouch, GRASS2);
    await tap(button(page, 'bin'));
    expect(await hand(page)).toBeNull();
    expect(await placed(page)).toEqual([...START, 't7 tree 12,7 0']);
  });

  test(`${kind}: a drag turns the island and places nothing; a drag from the shelf places`, async ({ page, tap, hasTouch }) => {
    await openIsland(page, `&view=${kind}`);
    const before = await facing(page);
    await tap(tile(page, 'tree'));
    const { width } = page.viewportSize();
    const middle = await screenOf(page, { x: 6, y: 6 });
    const half = Math.min(width * 0.38, 240);
    await swipe(page, hasTouch, { x: middle.x - half, y: middle.y }, { x: middle.x + half, y: middle.y });
    await still(page);
    expect(await facing(page)).not.toBe(before);
    expect(await placed(page)).toEqual(START);
    expect(await hand(page)).toEqual({ thing: 'tree', turn: 0 });
    await tap(button(page, 'drop'));

    // from the shelf, with the mouse: first into the sea, then to the lawn
    for (const cell of [SEA, GRASS]) {
      const from = await tile(page, 'bench').boundingBox();
      const to = await screenOf(page, cell);
      await swipe(page, false, { x: from.x + from.width / 2, y: from.y + from.height / 2 }, to);
      expect(await placed(page)).toEqual(cell === SEA ? START : [...START, 't6 bench 6,7 0']);
      expect(await hand(page)).toBeNull();
      await expect(page.locator('.isl-drag')).toHaveCount(0);
    }
  });

  test(`${kind}: buttons turn, zoom and go home`, async ({ page, tap }) => {
    await openIsland(page, `&view=${kind}`);
    const [side, size] = [await facing(page), await cellSize(page)];
    const turnTo = async (name, expected) => {
      await tap(button(page, name));
      await still(page);
      expect(await facing(page), name).toBe(expected);
    };
    await turnTo('left', (side + 1) % 4);
    await turnTo('right', side);
    await turnTo('right', (side + 3) % 4);
    await turnTo('left', side);
    await tap(button(page, 'closer'));
    const near = await cellSize(page);
    await tap(button(page, 'closer'));
    const nearer = await cellSize(page);
    await tap(button(page, 'farther'));
    const back = await cellSize(page);
    await tap(button(page, 'left')); // «home» turns it back too
    await tap(button(page, 'home'));
    await still(page);
    expect(near).toBeGreaterThan(size * 1.1);
    expect(nearer).toBeGreaterThan(near * 1.1);
    expect(back).toBeLessThan(nearer / 1.1);
    expect(await facing(page)).toBe(side);
    expect(await cellSize(page)).toBeCloseTo(size, 0);
  });

  test(`${kind}: keyboard only`, async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'a keyboard: laptop');
    await openIsland(page, `&view=${kind}`);
    const key = page.keyboard;
    const cell = () => page.evaluate(() => ({ ...KFIsland.cell }));

    const things = ['observatory', 'cafe', 'library', 'greenhouse', 'lighthouse', 'tree', 'bench', 'lantern', 'flag'];
    for (const [i, thing] of things.entries()) {
      await key.press(`${i + 1}`);
      expect(await hand(page)).toEqual({ thing, turn: 0 });
    }
    await key.press('Escape');
    expect(await hand(page)).toBeNull();

    // the cursor goes where the arrow points, whichever way the island is turned
    await key.press('6');
    const side = await facing(page);
    const arrows = async () => {
      for (const [arrow, along, sign] of [
        ['ArrowRight', 'x', 1],
        ['ArrowDown', 'y', 1],
        ['ArrowLeft', 'x', -1],
        ['ArrowUp', 'y', -1],
      ]) {
        const from = await cell();
        await key.press(arrow);
        const to = await cell();
        expect(Math.abs(to.x - from.x) + Math.abs(to.y - from.y), arrow).toBe(1);
        const [a, b] = [await screenOf(page, from), await screenOf(page, to)];
        expect((b[along] - a[along]) * sign, arrow).toBeGreaterThan(5);
      }
    };
    await arrows();
    await key.press('q');
    await still(page);
    expect(await facing(page)).toBe((side + 1) % 4);
    await arrows();
    await key.press('e');
    await still(page);
    expect(await facing(page)).toBe(side);

    await key.press('r');
    const first = await cell();
    await key.press('Enter');
    expect(await placed(page)).toEqual([...START, `t6 tree ${first.x},${first.y} 1`]);
    await key.press('Enter'); // takes it again
    expect(await hand(page)).toEqual({ thing: 'tree', turn: 1, id: 't6' });
    await key.press('ArrowDown');
    const second = await cell();
    expect(second).not.toEqual(first);
    await key.press('Enter');
    expect(await placed(page)).toEqual([...START, `t6 tree ${second.x},${second.y} 1`]);
    await key.press('Enter');
    await key.press('ArrowUp');
    await key.press('Escape'); // back where it was
    expect(await placed(page)).toEqual([...START, `t6 tree ${second.x},${second.y} 1`]);
    await key.press('ArrowDown');
    await key.press('ArrowUp');
    // Esc left the cursor on `first`: one down is the tree
    await key.press('ArrowDown');
    expect(await cell()).toEqual(second);
    await key.press('Delete');
    expect(await placed(page)).toEqual(START);
  });
}

// ---------- which view, and why ----------

test('reduced motion → the drawn island; asked for or not needed → no reason', { tag: '@laptop' }, async ({ page }) => {
  await openIsland(page);
  await expectKind(page, '2d', 'motion');
  await openIsland(page, '&view=2d');
  await expectKind(page, '2d', '');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/games/island/test.html?parent&quality=0');
  await expectKind(page, '3d', '');
});

test('no WebGL 2 → the drawn island, and it works', { tag: '@laptop' }, async ({ page, tap, hasTouch }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return type === 'webgl2' ? null : real.call(this, type, ...rest);
    };
  });
  await openIsland(page, '&view=3d');
  await expectKind(page, '2d', 'webgl');
  await tap(tile(page, 'flag'));
  await press(page, hasTouch, GRASS);
  expect(await placed(page)).toEqual([...START, 't6 flag 6,7 0']);
});

test.describe('three.js does not load', () => {
  test.use({ expectedErrors: /ERR_FAILED.*vendor\/three\.js/ });
  test('→ the drawn island; the button 3D keeps the island as it is', { tag: '@laptop' }, async ({ page, tap, hasTouch }) => {
    await page.route(THREE, (r) => r.abort());
    await openIsland(page, '&view=3d');
    await expectKind(page, '2d', 'bundle');
    await tap(tile(page, 'flag'));
    await press(page, hasTouch, GRASS);
    await tap(button(page, '3d'));
    await expectKind(page, '2d', 'bundle');
    expect(await placed(page)).toEqual([...START, 't6 flag 6,7 0']);
  });
});

test('the graphics card is lost and does not come back → the drawn island with the same things', { tag: '@laptop' }, async ({
  page,
  tap,
  hasTouch,
}) => {
  await openIsland(page, '&view=3d&quality=0');
  await tap(tile(page, 'observatory'));
  await press(page, hasTouch, GRASS);
  await page.evaluate(() => {
    document.querySelector('.isl-canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
  });
  await expectKind(page, '2d', 'lost'); // about 4 s: it waits for the card
  expect(await placed(page)).toEqual([...START, 't6 observatory 6,7 0']);
  await pressTop(page, hasTouch, GRASS);
  expect(await hand(page)).toEqual({ thing: 'observatory', turn: 0, id: 't6' });
});

test('2D ↔ 3D six times: one canvas, the same things, and they can be taken in both', { tag: '@laptop' }, async ({
  page,
  tap,
  hasTouch,
}) => {
  await openIsland(page, '&view=2d&quality=0');
  await tap(tile(page, 'observatory'));
  await press(page, hasTouch, GRASS);
  for (const kind of ['3d', '2d', '3d', '2d', '3d', '2d']) {
    await tap(button(page, kind));
    await expectKind(page, kind, '');
    await expect(button(page, kind)).toHaveAttribute('aria-pressed', 'true');
    expect(await placed(page)).toEqual([...START, 't6 observatory 6,7 0']);
    await pressTop(page, hasTouch, GRASS);
    expect(await hand(page), kind).toEqual({ thing: 'observatory', turn: 0, id: 't6' });
    await tap(button(page, 'drop'));
  }
  // changed their mind while 3D was still being built
  await page.evaluate(() => {
    document.getElementById('isl-3d').click();
    document.getElementById('isl-2d').click();
  });
  await page.waitForTimeout(700);
  await expectKind(page, '2d', '');
});

// ---------- the screen ----------

test('fits the screen without scroll, every button can be pressed; es without Cyrillic', async ({ page, tap, hasTouch }) => {
  const sizes = hasTouch
    ? [
        [390, 844],
        [820, 1180],
      ]
    : [
        [1366, 657],
        [1280, 650],
      ];
  for (const lang of ['uk', 'es']) {
    await page.setViewportSize({ width: sizes[0][0], height: sizes[0][1] });
    await openIsland(page, `&lang=${lang}`); // with the reason line: the panel is at its biggest
    await tap(tile(page, 'cafe')); // with the hint
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await still(page);
      const bad = await page.evaluate(() => {
        const found = [];
        const root = document.scrollingElement;
        if (root.scrollHeight > innerHeight || root.scrollWidth > innerWidth) found.push(`scroll ${root.scrollWidth}×${root.scrollHeight}`);
        for (const el of document.querySelectorAll('#isl button, #isl a, #isl-panel, #isl-live, #isl-why, #isl-hint, .isl-tray')) {
          const r = el.getBoundingClientRect();
          const name = el.id || el.dataset.thing || el.className;
          if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) found.push(`${name} is outside`);
          if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth) found.push(`${name}: the text is wider than its place`);
          if (!el.matches('button, a')) continue;
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (!el.contains(top)) found.push(`${name} is covered by ${top?.id || top?.className}`);
          if (el.matches('.isl-key') && (r.width < 56 || r.height < 56)) found.push(`${name} is ${r.width}×${r.height}`);
        }
        return found;
      });
      expect(bad, `${lang} ${width}×${height}`).toEqual([]);
      // the island itself is not under the controls: its outer cells can be tapped
      for (const cell of [SAND, { x: 1, y: 7 }, { x: 7, y: 1 }, { x: 7, y: 12 }]) {
        const { x, y } = await screenOf(page, cell);
        const free = await page.evaluate(([a, b]) => document.elementFromPoint(a, b)?.className, [x, y]);
        expect(free, `${lang} ${width}×${height}: cell ${cell.x},${cell.y}`).toBe('isl-canvas');
      }
    }
    if (lang === 'es') await expectNoCyrillic(page);
  }
});

// ---------- the speed test ----------

/** From now on every drawn frame says that 200 ms passed: 5 frames per second, 20 s of the test in about 90 frames. */
const slowFrames = (page) =>
  page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    let [seen, time] = [0, 0];
    window.requestAnimationFrame = (run) =>
      real((now) => {
        if (now !== seen) time += 200;
        seen = now;
        run(time);
      });
  });

for (const kind of ['2d', '3d']) {
  test(`the speed test in ${kind}: report, copy, the own island is back`, async ({ page, tap, hasTouch }) => {
    test.skip(kind === '3d' && hasTouch, 'software WebGL: once is enough');
    test.setTimeout(300_000); // 13 s alone, minutes when other workers draw too
    await slowFrames(page);
    await page.addInitScript(() => {
      window.__copied = [];
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            if (!window.__mayCopy) throw new Error('no permission');
            window.__copied.push(text);
          },
        },
      });
    });
    await openIsland(page, `&view=${kind}&lang=es`);
    await tap(tile(page, 'observatory'));
    await press(page, hasTouch, GRASS);
    const mine = [...START, 't6 observatory 6,7 0'];
    const size = await cellSize(page);

    // stopped half-way: no result
    await tap(button(page, 'test'));
    await expect(isl(page)).toHaveClass(/is-testing/);
    await expect(page.locator('.isl-tray')).toBeHidden();
    await tap(button(page, 'test'));
    await expect(isl(page)).not.toHaveClass(/is-testing/);
    await expect(page.locator('#isl-result')).toHaveCount(0);

    await tap(button(page, 'test'));
    const result = page.locator('#isl-result');
    await expect(result).toBeVisible({ timeout: 240_000 });
    await expect(isl(page)).not.toHaveClass(/is-testing/);
    await expectNoCyrillic(page, 'result');
    const report = await result.getAttribute('data-report');
    // 8 s of 200 ms frames; in 3D so slow that the quality went down to 0
    const numbers = kind === '3d' ? '5 fps, low 5, quality 0 (8 s)' : '5 fps, low 5 (8 s)';
    expect(report).toContain(`Example island: ${numbers}`);
    expect(report).toContain(`Full island: ${numbers}`);
    expect(report).toContain(`Island test: ${kind}`);
    expect(report).toContain(await page.evaluate(() => navigator.userAgent));

    await tap(page.locator('#isl-copy')); // no permission: the text to copy by hand
    await expect(result.locator('textarea')).toHaveValue(report);
    await page.evaluate(() => {
      window.__mayCopy = true;
    });
    await tap(page.locator('#isl-copy'));
    await expect(page.locator('#isl-copy')).toHaveText('Copiado');
    expect(await page.evaluate(() => window.__copied)).toEqual([report]);

    await tap(page.locator('#isl-close'));
    await expect(result).toHaveCount(0);
    expect(await placed(page)).toEqual(mine);
    // not only in the model: it is the island on the screen again
    expect(await cellSize(page)).toBeCloseTo(size, 0);
    await pressTop(page, hasTouch, GRASS);
    expect(await hand(page)).toEqual({ thing: 'observatory', turn: 0, id: 't6' });
  });
}

test('3D too slow even at the lowest quality → the drawn island', { tag: '@laptop' }, async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'software WebGL: once is enough');
  await slowFrames(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/games/island/test.html?parent');
  await expect(view(page)).toHaveAttribute('data-kind', '3d', { timeout: 15_000 });
  // at the lowest quality the sea stands still: frames are drawn, and counted, only while the island turns
  await expect(async () => {
    await page.evaluate(() => document.getElementById('isl-left').click());
    await expect(view(page)).toHaveAttribute('data-kind', '2d', { timeout: 200 });
  }).toPass({ timeout: 25_000, intervals: [50] });
  await expectKind(page, '2d', 'slow');
  expect(await placed(page)).toEqual(START);
});
