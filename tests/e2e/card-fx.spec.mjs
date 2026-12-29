// Card effects (shared/card-fx.js + the pack stage and the big card of catalog.js), with animations ON: the price of a pack,
// foil by rarity, tilt, tearing, skipping, reduced motion, clean-up. Backlog KG-1, KG-2.
// Time is Playwright's fake clock: it stands still between tick()s, so «340 ms into the tear» is exact on any machine.
import { test, expect } from './helpers.mjs';

const COLS = [
  { key: 'football', owned: 'cards', btn: '#open-pack', two: false, rarities: ['common', 'futsal', 'rare', 'legend'] },
  { key: 'creatures', owned: 'creatures', btn: '#cr-open-pack', two: true, rarities: ['common', 'rare', 'legend'] },
  { key: 'starwars', owned: 'starwars', btn: '#sw-open-pack', two: true, rarities: ['common', 'rare', 'legend'] },
];
const [FOOTBALL, CREATURES] = COLS;
const FOIL = { common: null, futsal: 'glare', rare: 'glare', legend: 'holo' };
const COMMONS = ['common', 'common', 'common'];
const START = new Date('2026-03-10T10:00:00Z');

const tick = (page, ms) => page.clock.runFor(ms);
const pack = (page) => page.evaluate(() => window.__album.pack);
const events = (page) => page.evaluate(() => window.__fx);
const isOpen = (page, id) => page.locator(id).evaluate((d) => d.open);

// The album of a collection with the clock stopped. window.__fx logs the 'kf-card-fx' events; window.__rig(cats) fixes the
// rarities of the next packs: only the dice (Math.random during KF.openPack) are loaded, the draw and the charge are the real ones.
const start = async (page, col = FOOTBALL, cats = COMMONS) => {
  await page.clock.install({ time: START });
  await page.addInitScript(() => {
    window.__fx = [];
    document.addEventListener('kf-card-fx', (e) => window.__fx.push(e.detail));
  });
  await page.goto(`/?parent#${col.key}`);
  await expect(page.locator(col.btn)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    const WEIGHTS = { cards: KF.CARD_CATS, creatures: KF.CREATURE_CATS, starwars: KF.STARWARS_CATS };
    const real = KF.openPack;
    let next = null;
    window.__rig = (list) => {
      next = list;
    };
    KF.openPack = (api = 'cards') => {
      const cats = Object.entries(WEIGHTS[api]);
      const total = cats.reduce((sum, [, c]) => sum + c.weight, 0);
      const dice = next.flatMap((cat, i) => {
        const at = cats.findIndex(([k]) => k === cat);
        const before = cats.slice(0, at).reduce((sum, [, c]) => sum + c.weight, 0);
        return [(before + cats[at][1].weight / 2) / total, 0.1 + i * 0.3]; // the middle of its share, then three different cards
      });
      const random = Math.random;
      Math.random = () => (dice.length ? dice.shift() : random());
      try {
        return real(api);
      } finally {
        Math.random = random;
      }
    };
  });
  await page.evaluate((c) => window.__rig(c), cats);
  await page.clock.pauseAt(new Date(START.getTime() + 3_600_000));
};

// What the player paid and got. The sandbox starts with 100 coins, a pack costs 10 and holds 3 cards.
const wallet = (page, col) =>
  page.evaluate((k) => {
    const s = KF.get();
    return { coins: s.coins, packs: s.stats.packs, cards: Object.values(s[k] || {}).reduce((a, n) => a + n, 0) };
  }, col.owned);
const ONE_PACK = { coins: 90, packs: 1, cards: 3 };
const TWO_PACKS = { coins: 80, packs: 2, cards: 6 };

const centre = async (locator) => {
  const b = await locator.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
// A press at a point of the screen, whatever lies there now (as a real second click of a double click does).
const pressAt = (page, hasTouch, { x, y }) => (hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
const doublePress = async (page, hasTouch, locator, gap = 120) => {
  await locator.scrollIntoViewIfNeeded();
  const at = await centre(locator);
  await pressAt(page, hasTouch, at);
  await tick(page, gap);
  await pressAt(page, hasTouch, at);
};

// A drag inside a box, in shares of its size. Mouse on the laptop, real touch events (CDP) on touch projects.
const drag = async (page, hasTouch, box) => {
  const at = ([fx, fy]) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });
  const cdp = hasTouch ? await page.context().newCDPSession(page) : null;
  const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
  let last;
  return {
    down: async (p) => {
      last = at(p);
      if (cdp) return touch('touchStart', last);
      await page.mouse.move(last.x, last.y);
      await page.mouse.down();
    },
    move: async (p) => {
      const to = at(p),
        from = last;
      for (let i = 1; i <= 6; i++) {
        last = { x: from.x + ((to.x - from.x) * i) / 6, y: from.y + ((to.y - from.y) * i) / 6 };
        if (cdp) await touch('touchMove', last);
        else await page.mouse.move(last.x, last.y);
      }
    },
    up: () => (cdp ? touch('touchEnd') : page.mouse.up()),
  };
};

const openPack = async (page, tap, col) => {
  await tap(page.locator(col.btn));
  await expect(page.locator('#pack-hit .pack')).toBeVisible();
  expect(await isOpen(page, '#pack-dialog')).toBe(true);
};
// «Done» on the summary. The 'close' event comes a moment later: wait for it, then let the double-click guard pass.
const closePack = async (page, tap) => {
  await tap(page.locator('#pack-done'));
  await expect.poll(() => pack(page)).toBeNull();
  await tick(page, 1000);
};
// Lets the running sequence play to its end.
const settle = async (page) => {
  for (let i = 0; i < 24; i++) {
    if (!(await pack(page))?.busy) return;
    await tick(page, 250);
  }
  throw new Error('the stage is still busy after 6 s');
};
// From the sealed pack / a face-down card to the open card `i`.
const reveal = async (page, tap, i) => {
  for (let n = 0; n < 8; n++) {
    await settle(page);
    const p = await pack(page);
    if (p.phase === 'front' && p.i === i) return;
    await tap(page.locator(p.phase === 'front' && p.col !== 'football' ? '#pack-next' : '#pack-hit'));
    // a tap reaches the page a little later: do not press twice for one step
    await page.waitForFunction(
      ([phase, at]) => {
        const now = window.__album.pack;
        return now.busy || now.phase !== phase || now.i !== at;
      },
      [p.phase, p.i],
    );
  }
  throw new Error(`card ${i} not revealed`);
};
// The open card of the stage is card `i` of the pack: its face, its name, not its back.
const expectShown = async (page, col, i) => {
  const p = await pack(page);
  expect({ phase: p.phase, i: p.i, busy: p.busy }).toEqual({ phase: 'front', i, busy: false });
  const name = await page.evaluate(
    ([key, id]) => {
      if (key === 'football') return KF.CARDS.find((c) => c.id === id).name;
      return key === 'creatures'
        ? KF.creatureName(KF.CREATURES.find((c) => c.id === id))
        : KF.starwarsName(KF.STARWARS.find((c) => c.id === id));
    },
    [col.key, p.ids[i]],
  );
  await expect(page.locator('#pack-info h2')).toHaveText(name);
  const img = page.locator(col.two ? '#pack-hit .face-front .cr-side.is-shown img' : '#pack-hit .face-front .kf-cardface img');
  await expect(img).toHaveAttribute('src', new RegExp(`/${p.ids[i]}\\.webp$`));
  await expect(img).toBeVisible();
  await expect(page.locator('#pack-hit .face-back')).toBeHidden();
};
const running = (page, id) =>
  page
    .locator(id)
    .evaluate(
      (d) =>
        d.getAnimations({ subtree: true }).filter((a) => a.playState === 'running' && Number.isFinite(a.effect.getComputedTiming().endTime))
          .length,
    );

const vars = (locator) =>
  locator.evaluate((el) =>
    ['--fx-x', '--fx-y', '--fx-h'].map((v) => (el.style.getPropertyValue(v) === '' ? null : Number(el.style.getPropertyValue(v)))),
  );
const REST = [0, 0, 0];
const GONE = [null, null, null];

const idOf = (page, col, cat) =>
  page.evaluate(
    ([key, c]) => ({ football: KF.CARDS, creatures: KF.CREATURES, starwars: KF.STARWARS })[key].find((x) => x.cat === c).id,
    [col.key, cat],
  );
const openCard = async (page, col, cat) => {
  const id = await idOf(page, col, cat);
  await page.evaluate(([i, k]) => window.__album.openDetail(i, k), [id, col.key]);
  const card = page.locator(col.two ? '#detail-card > .cr-flip' : '#detail-card > .fx-card');
  await expect(card).toBeVisible();
  await card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished))); // the entrance changes its size
  return card;
};

test.describe('motion on', () => {
  test.use({ reducedMotion: 'no-preference' });

  // ---------- 1. money: one pack = 10 coins and 3 cards ----------

  for (const col of COLS) {
    test(`money (${col.key}): double presses everywhere pay once; «one more» pays once again`, async ({ page, hasTouch, tap }) => {
      await start(page, col, ['common', 'rare', 'legend']);
      await doublePress(page, hasTouch, page.locator(col.btn));
      expect(await isOpen(page, '#pack-dialog')).toBe(true);
      expect(await wallet(page, col)).toEqual(ONE_PACK);
      const { ids } = await pack(page);
      // two presses at every stop of the flow
      for (let n = 0; n < 12 && (await pack(page)).phase !== 'summary'; n++) {
        await settle(page);
        const p = await pack(page);
        const stop = page.locator(col.two && p.phase === 'front' ? '#pack-next' : '#pack-hit');
        // the last «all three» of a two-sided pack: see the known bug «a double press on the last «next»»
        if (col.two && p.phase === 'front' && p.i === 2) await tap(stop);
        else await doublePress(page, hasTouch, stop);
        await tick(page, 400);
      }
      await expect(page.locator('#pack-summary')).toBeVisible();
      expect((await pack(page)).ids).toEqual(ids);
      expect(await wallet(page, col)).toEqual(ONE_PACK);

      await page.evaluate(() => window.__rig(['common', 'common', 'common']));
      if (await isOpen(page, '#card-dialog')) await page.keyboard.press('Escape');
      await tick(page, 1000);
      await doublePress(page, hasTouch, page.locator('#pack-again'));
      expect((await pack(page)).phase).toBe('pack');
      expect(await wallet(page, col)).toEqual(TWO_PACKS);
      await tap(page.locator('#pack-skip'));
      expect(await wallet(page, col)).toEqual(TWO_PACKS);
    });

    test(`money (${col.key}): a held Enter does one step per press and never buys`, { tag: '@laptop' }, async ({ page, hasTouch }) => {
      test.skip(hasTouch, 'keyboard');
      await start(page, col);
      // one long press: keydown + auto-repeats
      const holdEnter = async () => {
        for (let i = 0; i < 25; i++) {
          await page.keyboard.down('Enter');
          await tick(page, 40);
        }
        await page.keyboard.up('Enter');
        await settle(page);
      };
      await page.locator(col.btn).focus();
      await holdEnter();
      expect((await pack(page)).phase).toBe('pack'); // still sealed: the same press does not tear it
      expect(await wallet(page, col)).toEqual(ONE_PACK);
      for (const i of [0, 1, 2]) {
        await holdEnter();
        if ((await pack(page)).phase === 'pack') throw new Error('Enter did not open the pack');
        await expectShown(page, col, i);
      }
      await holdEnter();
      expect((await pack(page)).phase).toBe('summary');
      expect(await wallet(page, col)).toEqual(ONE_PACK);
      await expect(page.locator('#pack-done')).toBeFocused();
      await holdEnter(); // «done» closes, the focus goes to the «open» button under the same held key
      expect(await isOpen(page, '#pack-dialog')).toBe(false);
      await expect(page.locator(col.btn)).toBeFocused();
      expect(await wallet(page, col)).toEqual(ONE_PACK);
    });
  }

  test('money: presses during the tear, the light and the suspense', async ({ page, hasTouch, tap }) => {
    await start(page, FOOTBALL, ['legend', 'common', 'common']);
    await openPack(page, tap, FOOTBALL);
    const at = await centre(page.locator('#pack-hit'));
    // a press every 100 ms, over the whole flow up to the last card
    for (let n = 0; n < 80 && (await pack(page)).i < 2; n++) {
      await pressAt(page, hasTouch, at);
      await tick(page, 100);
      expect(await wallet(page, FOOTBALL)).toEqual(ONE_PACK);
    }
    expect((await pack(page)).i).toBe(2);
  });

  test('money: an unfinished drag, then a tap', async ({ page, hasTouch, tap }) => {
    await start(page);
    await openPack(page, tap, FOOTBALL);
    const d = await drag(page, hasTouch, await page.locator('#pack-hit').boundingBox());
    await d.down([0.1, 0.3]);
    await d.move([0.35, 0.3]);
    await d.up();
    await tick(page, 1000);
    expect((await pack(page)).phase).toBe('pack');
    expect(await wallet(page, FOOTBALL)).toEqual(ONE_PACK);
    await page.waitForTimeout(400); // at once after a drag Chrome takes a tap for its end
    await tap(page.locator('#pack-hit'));
    await expect.poll(async () => (await pack(page)).busy).toBe(true); // the tap has reached the page
    await settle(page);
    await expectShown(page, FOOTBALL, 0);
    expect(await wallet(page, FOOTBALL)).toEqual(ONE_PACK);
  });

  test('money: Esc in the middle of the tear, then opening again: only a new purchase charges', async ({ page, tap }) => {
    await start(page);
    await openPack(page, tap, FOOTBALL);
    await tap(page.locator('#pack-hit'));
    await tick(page, 200);
    await page.keyboard.press('Escape'); // all three cards
    await expect(page.locator('#sum-cards .sum-card')).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(page.locator(FOOTBALL.btn)).toBeFocused();
    await expect.poll(() => pack(page)).toBeNull(); // the event «close» of a dialog comes a little later
    await page.keyboard.press('Enter'); // in the same moment: not a purchase
    expect(await isOpen(page, '#pack-dialog')).toBe(false);
    expect(await wallet(page, FOOTBALL)).toEqual(ONE_PACK);
    await tick(page, 1000);
    await page.keyboard.press('Enter');
    expect((await pack(page)).phase).toBe('pack');
    expect(await wallet(page, FOOTBALL)).toEqual(TWO_PACKS);
    // the old pack's sequence does not go on inside the new one
    await tick(page, 5000);
    expect(await pack(page)).toMatchObject({ phase: 'pack', i: -1, tear: 0, busy: false });
  });

  test('money: a second pack is not bought while one is open', async ({ page, tap }) => {
    await start(page);
    await openPack(page, tap, FOOTBALL);
    await page.evaluate(() => window.__album.buyPack('football'));
    expect(await wallet(page, FOOTBALL)).toEqual(ONE_PACK);
    await reveal(page, tap, 0);
    await page.evaluate(() => window.__album.buyPack('creatures'));
    expect(await wallet(page, FOOTBALL)).toEqual(ONE_PACK);
  });

  for (const when of ['sealed', 'tear', 'light', 'suspense']) {
    test(`money: «show all» pressed twice (${when})`, async ({ page, hasTouch, tap }) => {
      await start(page, FOOTBALL, ['legend', 'common', 'common']);
      await openPack(page, tap, FOOTBALL);
      if (when !== 'sealed') await tap(page.locator('#pack-hit'));
      if (when === 'tear') await tick(page, 200);
      if (when === 'light') await tick(page, 900);
      if (when === 'suspense') {
        await settle(page);
        await tap(page.locator('#pack-hit'));
        await tick(page, 700);
      }
      if (when !== 'sealed') expect((await pack(page)).busy).toBe(true);
      await doublePress(page, hasTouch, page.locator('#pack-skip'));
      expect((await pack(page)).phase).toBe('summary');
      await tick(page, 5000);
      expect((await pack(page)).phase).toBe('summary');
      await expect(page.locator('#sum-cards .sum-card')).toHaveCount(3);
      expect(await wallet(page, FOOTBALL)).toEqual(ONE_PACK);
    });
  }

  for (const col of COLS) {
    test(`money (${col.key}): «done» pressed twice`, async ({ page, hasTouch, tap }) => {
      await start(page, col);
      await openPack(page, tap, col);
      await tap(page.locator('#pack-skip'));
      await tick(page, 1000);
      await doublePress(page, hasTouch, page.locator('#pack-done'));
      expect(await isOpen(page, '#pack-dialog')).toBe(false);
      expect(await wallet(page, col)).toEqual(ONE_PACK);
      // the same with keys: the focus is already on «open» at the second Enter
      await expect.poll(() => pack(page)).toBeNull();
      await tick(page, 1000);
      await tap(page.locator(col.btn));
      expect(await wallet(page, col)).toEqual(TWO_PACKS);
      await tap(page.locator('#pack-skip'));
      await tick(page, 1000);
      await page.keyboard.press('Enter');
      await expect(page.locator(col.btn)).toBeFocused();
      await tick(page, 200);
      await page.keyboard.press('Enter');
      expect(await isOpen(page, '#pack-dialog')).toBe(false);
      expect(await wallet(page, col)).toEqual(TWO_PACKS);
    });
  }

  // ---------- double presses and touch at the edge (bugs found and fixed on 2026-12-24) ----------

  test('a double press low on the last football card does not press «one more»: one pack is paid', async ({ page, hasTouch, tap }) => {
    if (hasTouch) await page.setViewportSize({ width: 390, height: 844 }); // on 360 px the button lies elsewhere
    await start(page);
    await openPack(page, tap, FOOTBALL);
    const hit = await page.locator('#pack-hit').boundingBox();
    await tap(page.locator('#pack-skip'));
    await page.locator('#pack-summary').evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
    const again = await page.locator('#pack-again').boundingBox();
    await closePack(page, tap);
    await page.evaluate(() => window.__rig(['futsal', 'futsal', 'futsal'])); // new cards again: the summary has the same layout
    // the middle of what the card and the later button share
    const x = [Math.max(hit.x, again.x), Math.min(hit.x + hit.width, again.x + again.width)];
    const y = [Math.max(hit.y, again.y), Math.min(hit.y + hit.height, again.y + again.height)];
    if (x[0] >= x[1] || y[0] >= y[1]) return; // fixed by the layout
    await openPack(page, tap, FOOTBALL);
    await reveal(page, tap, 2);
    const at = { x: (x[0] + x[1]) / 2, y: (y[0] + y[1]) / 2 };
    await pressAt(page, hasTouch, at);
    await tick(page, 120);
    await pressAt(page, hasTouch, at);
    expect(await wallet(page, FOOTBALL)).toEqual(TWO_PACKS);
  });

  test('«skip» and at once «one more» elsewhere on the screen: only a press after a moment buys a pack', async ({ page, tap }) => {
    await start(page);
    await openPack(page, tap, FOOTBALL);
    await tap(page.locator('#pack-skip'));
    await tick(page, 100);
    await tap(page.locator('#pack-again'));
    expect(await wallet(page, FOOTBALL)).toEqual(ONE_PACK);
    await tick(page, 400);
    await tap(page.locator('#pack-again'));
    expect(await wallet(page, FOOTBALL)).toEqual(TWO_PACKS);
  });

  test('a double press on the last «next» does not press «done»: the summary stays (phone)', async ({ page, hasTouch, tap }) => {
    test.skip(!hasTouch, 'on the laptop the buttons do not overlap');
    await start(page, CREATURES);
    await openPack(page, tap, CREATURES);
    await reveal(page, tap, 2);
    await doublePress(page, hasTouch, page.locator('#pack-next'));
    expect(await isOpen(page, '#pack-dialog')).toBe(true);
  });

  test('a finger that starts just above the football pack tears it too', async ({ page, hasTouch, tap }) => {
    test.skip(!hasTouch, 'touch');
    await start(page);
    await openPack(page, tap, FOOTBALL);
    const d = await drag(page, hasTouch, await page.locator('#pack-hit').boundingBox());
    await d.down([0.1, 0.1]); // inside the button, above the art: touch-action is set on the art only
    await d.move([0.9, 0.1]);
    await d.up();
    await expect.poll(async () => (await pack(page)).tear).toBeGreaterThan(0.5);
  });

  // ---------- 2. foil on the stage (the big card is below, with the suite's reduced motion) ----------

  for (const col of COLS) {
    test(`foil (${col.key}): the cards of a pack`, { tag: '@laptop' }, async ({ page, tap }) => {
      const cats = col.rarities.slice(-3);
      const all = cats.includes('common') ? cats : ['common', ...cats.slice(1)];
      await start(page, col, all);
      await openPack(page, tap, col);
      for (const [i, cat] of all.entries()) {
        await reveal(page, tap, i);
        const got = await page.locator('#pack-hit .face-front .fx-foil').evaluateAll((els) => els.map((e) => e.dataset.foil));
        const faces = col.two ? 2 : 1;
        expect(got, cat).toEqual(FOIL[cat] ? Array(faces).fill(FOIL[cat]) : []);
      }
    });
  }

  // ---------- 3. tilt ----------

  for (const col of COLS) {
    test(`tilt (${col.key}): the big card follows the mouse and springs back`, { tag: '@laptop' }, async ({ page, hasTouch }) => {
      test.skip(hasTouch, 'mouse');
      await start(page, col);
      const card = await openCard(page, col, 'common');
      const b = await card.boundingBox();
      const to = (fx, fy) => page.mouse.move(b.x + b.width * fx, b.y + b.height * fy);
      await to(0.9, 0.2);
      await tick(page, 2000);
      const right = await vars(card);
      expect(right[0]).toBeCloseTo(0.8, 1); // -1…1 from the centre
      expect(right[1]).toBeCloseTo(-0.6, 1);
      expect(right[2]).toBe(1);
      const tilted = await card.locator('.fx-tilt').evaluate((el) => getComputedStyle(el).transform);
      await to(0.1, 0.8);
      await tick(page, 2000);
      const left = await vars(card);
      expect(left[0]).toBeCloseTo(-0.8, 1);
      expect(left[1]).toBeCloseTo(0.6, 1);
      expect(await card.locator('.fx-tilt').evaluate((el) => getComputedStyle(el).transform)).not.toBe(tilted);
      await page.mouse.move(1, 1);
      await tick(page, 4000);
      expect(await vars(card)).toEqual(REST);
    });

    test(`tilt (${col.key}): a drag tilts and does not flip; a press still flips`, async ({ page, hasTouch, tap }) => {
      await start(page, col);
      const card = await openCard(page, col, 'common');
      const side = page.locator('#detail-card');
      const d = await drag(page, hasTouch, await card.boundingBox());
      await d.down([0.5, 0.5]);
      await d.move([0.9, 0.5]);
      await expect
        .poll(async () => {
          await tick(page, 500);
          return (await vars(card))[0];
        })
        .toBeCloseTo(0.8, 1);
      await d.up();
      if (col.two) await expect(side).toHaveAttribute('data-side', 'front');
      if (!hasTouch) await page.mouse.move(1, 1);
      await tick(page, 4000);
      expect(await vars(card)).toEqual(REST);
      if (!col.two) return;
      await expect(side).toHaveAttribute('data-side', 'front');
      await tap(card);
      await expect(side).toHaveAttribute('data-side', 'back');
      await expect(card.locator('.cr-back-side')).toBeVisible();
      await expect(card.locator('.cr-front')).toBeHidden();
      await tap(card);
      await expect(side).toHaveAttribute('data-side', 'front');
    });

    test(`tilt (${col.key}): the card on the pack stage tilts too`, async ({ page, hasTouch, tap }) => {
      await start(page, col);
      await openPack(page, tap, col);
      await reveal(page, tap, 0);
      const flip = page.locator('#pack-hit > .flip');
      const d = await drag(page, hasTouch, await page.locator('#pack-hit').boundingBox());
      await d.down([0.5, 0.5]);
      await d.move([0.1, 0.5]);
      await expect
        .poll(async () => {
          await tick(page, 500);
          return (await vars(flip))[0];
        })
        .toBeCloseTo(-0.8, 1);
      await d.up();
      if (!hasTouch) await page.mouse.move(1, 1);
      await tick(page, 4000);
      expect(await vars(flip)).toEqual(REST);
      await expectShown(page, col, 0); // the drag neither turned it nor went on
    });
  }

  test('keys on the big card: arrows, F, Space, Enter, Esc', { tag: '@laptop' }, async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'keyboard');
    await start(page, CREATURES);
    await page.evaluate(() => KF.openPack('creatures'));
    const tiles = page.locator('#cr-album button.tile');
    await expect(tiles).toHaveCount(3);
    const ids = await tiles.evaluateAll((els) => els.map((e) => e.dataset.id));
    await tiles.first().click();
    const box = page.locator('#detail-card');
    const shows = (id, side) =>
      expect(box.locator('.cr-side.is-shown img')).toHaveAttribute('src', new RegExp(`/${id}${side === 'back' ? '-b' : ''}\\.webp$`));
    await shows(ids[0], 'front');
    for (const [key, side] of [
      ['f', 'back'],
      ['Space', 'front'],
      ['Enter', 'back'],
    ]) {
      await page.keyboard.press(key);
      await shows(ids[0], side);
    }
    await page.keyboard.press('ArrowRight');
    await shows(ids[1], 'front');
    await page.keyboard.press('ArrowLeft');
    await shows(ids[0], 'front');
    await page.keyboard.press('ArrowLeft');
    await shows(ids[2], 'front');
    await page.keyboard.press('Escape');
    expect(await isOpen(page, '#card-dialog')).toBe(false);
  });

  // ---------- 4. pack ----------

  for (const col of COLS) {
    test(`pack (${col.key}): a drag tears it bit by bit, past the middle it opens`, async ({ page, hasTouch, tap }) => {
      await start(page, col);
      await openPack(page, tap, col);
      const art = page.locator('#pack-hit .pack');
      expect(await pack(page)).toMatchObject({ phase: 'pack', tear: 0 });
      const d = await drag(page, hasTouch, await page.locator('#pack-hit').boundingBox());
      const torn = async () => (await pack(page)).tear;
      // the last move of a finger reaches the page with a later frame
      const tornAtRest = async () => {
        let before;
        let now = await torn();
        do {
          before = now;
          await page.waitForTimeout(60);
          now = await torn();
        } while (now !== before);
        return now;
      };
      await d.down([0.1, 0.3]);
      await d.move([0.25, 0.3]);
      await expect.poll(torn).toBeGreaterThan(0.05);
      const first = await tornAtRest();
      await d.move([0.4, 0.3]);
      await expect.poll(torn).toBeGreaterThan(first + 0.1);
      const second = await tornAtRest();
      expect(second).toBeLessThan(0.5);
      await tick(page, 50);
      expect(Number(await art.evaluate((el) => el.style.getPropertyValue('--tear')))).toBeCloseTo(second, 2);
      await expect(art).toHaveClass(/\btearing\b/);
      await d.up();
      await tick(page, 1000);
      expect(await pack(page)).toMatchObject({ phase: 'pack', busy: false, tear: second }); // stays torn, waits

      await d.down([0.1, 0.3]);
      await d.move([0.6, 0.3]);
      await expect.poll(torn).toBeGreaterThan(0.6);
      expect((await pack(page)).busy).toBe(false); // the hand is still on it
      await d.up();
      await expect.poll(async () => (await pack(page)).busy).toBe(true);
      await settle(page);
      expect((await pack(page)).tear).toBe(1);
      await expectShown(page, col, 0);
      expect((await events(page)).map((e) => e.type)).toEqual(['tear-start', 'tear-done', 'reveal']);
    });

    test(`pack (${col.key}): events and the light tell the best rarity`, { tag: '@laptop' }, async ({ page, tap }) => {
      await start(page, col, ['common', 'legend', 'rare']);
      await openPack(page, tap, col);
      expect((await pack(page)).cats).toEqual(['common', 'legend', 'rare']);
      await expect(page.locator('#pack-hit .pack')).toHaveAttribute('data-hint', 'legend');
      await reveal(page, tap, 2);
      const c = { col: col.key };
      const log = await events(page);
      expect(log[0]).toMatchObject({ type: 'tear-start', ...c });
      expect(log.slice(1)).toEqual([
        { type: 'tear-done', rarity: 'legend', ...c },
        { type: 'reveal', rarity: 'common', ...c },
        { type: 'reveal', rarity: 'legend', ...c },
        { type: 'legend-burst', rarity: 'legend', ...c },
        { type: 'reveal', rarity: 'rare', ...c },
      ]);
    });

    test(`pack (${col.key}): the hint of packs without a legend`, { tag: '@laptop' }, async ({ page, tap }) => {
      await start(page, col);
      for (const best of col.rarities.filter((r) => r !== 'legend')) {
        await page.evaluate((b) => window.__rig(['common', b, 'common']), best);
        await openPack(page, tap, col);
        await expect(page.locator('#pack-hit .pack')).toHaveAttribute('data-hint', best);
        await tap(page.locator('#pack-skip'));
        await closePack(page, tap);
      }
    });

    test(`pack (${col.key}): one press skips the tear to the open card`, async ({ page, tap }) => {
      await start(page, col);
      await openPack(page, tap, col);
      await tap(page.locator('#pack-hit'));
      await tick(page, 340);
      const { tear } = await pack(page);
      expect(tear).toBeGreaterThan(0);
      expect(tear).toBeLessThan(1);
      await tap(page.locator('#pack-hit')); // still the double click
      await tick(page, 5);
      expect(await pack(page)).toMatchObject({ phase: 'pack', busy: true });
      await tick(page, 15);
      await tap(page.locator('#pack-hit')); // the clock stands: nothing but the press can finish it
      await expect.poll(async () => (await pack(page)).phase).toBe('front');
      await expectShown(page, col, 0);
      expect(await running(page, '#pack-hit')).toBe(0);
    });
  }

  test('pack: Enter tears it', { tag: '@laptop' }, async ({ page, hasTouch, tap }) => {
    test.skip(hasTouch, 'keyboard');
    await start(page);
    await openPack(page, tap, FOOTBALL);
    await expect(page.locator('#pack-hit')).toBeFocused();
    await page.keyboard.press('Enter');
    await tick(page, 260);
    expect((await pack(page)).tear).toBeGreaterThan(0);
    await settle(page);
    await expectShown(page, FOOTBALL, 0);
  });

  test('pack: a pause before the legend, one press skips it', async ({ page, tap }) => {
    await start(page, FOOTBALL, ['legend', 'legend', 'common']);
    await openPack(page, tap, FOOTBALL);
    await tap(page.locator('#pack-hit'));
    await settle(page);
    const reveals = async () => (await events(page)).filter((e) => e.type === 'reveal').length;
    // the first legend plays in full: face down for a while, then its burst
    expect((await pack(page)).phase).toBe('back');
    await tap(page.locator('#pack-hit'));
    await tick(page, 500);
    expect(await reveals()).toBe(0);
    await expect(page.locator('#pack-dialog')).toHaveClass(/\bcharging\b/);
    await expect(page.locator('#pack-hit .face-front')).toBeHidden();
    await settle(page);
    expect(await reveals()).toBe(1);
    await expectShown(page, FOOTBALL, 0);
    // the second one is skipped in the middle of the pause
    await tap(page.locator('#pack-hit'));
    await settle(page);
    expect(await pack(page)).toMatchObject({ phase: 'back', i: 1 });
    await tap(page.locator('#pack-hit'));
    await tick(page, 500);
    await tap(page.locator('#pack-hit'));
    await expect.poll(async () => (await pack(page)).phase).toBe('front');
    await expectShown(page, FOOTBALL, 1);
    await expect(page.locator('#pack-dialog')).not.toHaveClass(/\b(charging|flash)\b/);
    expect(await running(page, '#pack-hit')).toBe(0);
  });

  // ---------- 6. closing leaves nothing running ----------

  // Counts requestAnimationFrame calls and the confetti ordered by the catalog from now on.
  const watch = (page) =>
    page.evaluate(() => {
      window.__left = { frames: 0, confetti: 0 };
      const raf = window.requestAnimationFrame,
        rain = KFUI.confetti;
      window.requestAnimationFrame = (fn) => {
        window.__left.frames++;
        return raf.call(window, fn);
      };
      KFUI.confetti = () => {
        window.__left.confetti++;
        rain();
      };
    });
  const left = (page) => page.evaluate(() => window.__left);
  const poke = (locator) =>
    locator.evaluate((el) => {
      for (const type of ['pointerdown', 'pointermove'])
        el.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerType: 'mouse', clientX: 5, clientY: 5 }));
    });

  test('closing in the middle of a legend burst', { tag: '@laptop' }, async ({ page, tap }) => {
    await start(page, FOOTBALL, ['legend', 'common', 'common']);
    await openPack(page, tap, FOOTBALL);
    await tap(page.locator('#pack-hit'));
    await settle(page);
    await tap(page.locator('#pack-hit'));
    for (let i = 0; i < 40 && !(await events(page)).some((e) => e.type === 'legend-burst'); i++) await tick(page, 50);
    await expect(page.locator('.fx-burst .fx-spark')).not.toHaveCount(0);
    const before = await events(page);
    await watch(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.fx-burst')).toHaveCount(0); // now, not after its own 1.8 s: the clock stands
    await page.keyboard.press('Escape');
    expect(await isOpen(page, '#pack-dialog')).toBe(false);
    await expect.poll(() => pack(page)).toBeNull();
    await tick(page, 5000);
    expect(await left(page)).toEqual({ frames: 0, confetti: 0 });
    expect(await events(page)).toEqual(before);
    await expect(page.locator('.fx-burst')).toHaveCount(0);
    await expect(page.locator('#pack-dialog')).toHaveClass('stage');
  });

  test('a burst that plays to its end removes itself', { tag: '@laptop' }, async ({ page, tap }) => {
    await start(page, FOOTBALL, ['legend', 'common', 'common']);
    await openPack(page, tap, FOOTBALL);
    await watch(page);
    await reveal(page, tap, 0);
    await tick(page, 1000);
    expect((await left(page)).confetti).toBe(1);
    await tick(page, 5000);
    await expect(page.locator('.fx-burst')).toHaveCount(0);
    await expect(page.locator('.kf-confetti')).toHaveCount(0);
  });

  test('closing in the middle of the tear', { tag: '@laptop' }, async ({ page, tap }) => {
    await start(page);
    await openPack(page, tap, FOOTBALL);
    await tap(page.locator('#pack-hit'));
    await tick(page, 200);
    await page.keyboard.press('Escape');
    await watch(page);
    await page.keyboard.press('Escape');
    await expect.poll(() => pack(page)).toBeNull();
    await tick(page, 5000);
    expect((await events(page)).map((e) => e.type)).toEqual(['tear-start']);
    expect((await left(page)).frames).toBe(0);
  });

  for (const col of COLS) {
    test(`closing the big card (${col.key}) stops the tilt; the next one tilts again`, async ({ page, tap }) => {
      await start(page, col);
      const card = await openCard(page, col, 'legend');
      await poke(card);
      await tick(page, 100);
      expect((await vars(card))[2]).toBeGreaterThan(0);
      await watch(page);
      await tap(page.locator('#detail-close'));
      expect(await isOpen(page, '#card-dialog')).toBe(false);
      await expect.poll(() => vars(card)).toEqual(GONE);
      const seen = (await left(page)).frames;
      await poke(card);
      await tick(page, 2000);
      expect(await vars(card)).toEqual(GONE);
      expect((await left(page)).frames).toBe(seen);
      const again = await openCard(page, col, 'common');
      await poke(again);
      await tick(page, 500);
      expect((await vars(again))[2]).toBeGreaterThan(0.5);
    });
  }
});

// ---------- the suite's default: reduced motion ----------

for (const col of COLS) {
  test(`foil (${col.key}): the big card by rarity, front and back`, { tag: '@laptop' }, async ({ page }) => {
    await start(page, col);
    for (const cat of col.rarities) {
      const card = await openCard(page, col, cat);
      const foils = (side) => card.locator(`${side} .fx-foil`).evaluateAll((els) => els.map((e) => e.dataset.foil));
      const want = FOIL[cat] ? [FOIL[cat]] : [];
      for (const side of col.two ? ['.cr-front', '.cr-back-side'] : ['.kf-cardface'])
        expect(await foils(side), `${cat} ${side}`).toEqual(want);
    }
  });

  test(`reduced motion (${col.key}): no tilt, no tear, no particles; the cards open and are readable`, async ({ page, hasTouch, tap }) => {
    await start(page, col, ['common', 'legend', 'rare']);
    // everything that ever appears on the page, however short
    await page.evaluate(() => {
      window.__seen = new Set();
      new MutationObserver((list) => {
        for (const m of list) {
          for (const n of m.addedNodes) if (n.matches?.('.fx-burst, .kf-confetti, .pack-light, .pack-flap')) window.__seen.add(n.className);
          if (m.type === 'attributes') {
            if (m.target.matches('.pack.torn, .pack.opening')) window.__seen.add(m.target.className);
            if (m.target.style?.getPropertyValue('--fx-h')) window.__seen.add('--fx-h');
          }
        }
      }).observe(document.documentElement, { childList: true, subtree: true, attributes: true });
    });
    await openPack(page, tap, col);
    for (const i of [0, 1, 2]) {
      await reveal(page, tap, i);
      await expectShown(page, col, i);
      await page.mouse.move(200 + i * 20, 300);
      await tick(page, 100);
    }
    await tap(page.locator('#pack-skip'));
    await expect(page.locator('#sum-cards .sum-card')).toHaveCount(3);
    expect(await wallet(page, col)).toEqual(ONE_PACK);
    await tap(page.locator('#pack-done'));

    const card = await openCard(page, col, 'legend');
    const flat = await card.locator('.fx-tilt').evaluate((el) => getComputedStyle(el).transform);
    expect(flat).toBe('none');
    const d = await drag(page, hasTouch, await card.boundingBox());
    await d.down([0.5, 0.5]);
    await d.move([0.9, 0.5]);
    await tick(page, 500);
    expect(await vars(card)).toEqual(GONE);
    expect(await card.locator('.fx-tilt').evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    await d.up();
    expect(await page.evaluate(() => [...window.__seen])).toEqual([]);
  });
}
