// «Майстерня» / «El taller», games/workshop/ (KG-25): a 2×AA torch is taken apart, built and switched on; eight discoveries, each paid once.
// The rules, the save and the words: tests/unit/workshop*.test.mjs. 3D is software here, so: ?quality=low, and with reduced motion
// (playwright.config.mjs) a part is at its place in one frame. Proving red: KF_E2E_SWAP='games/workshop/game.js=/tmp/x.js' (helpers.mjs).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, expectNoCyrillic, budgetUnits, closing, coins, openRound, record, spendBudget } from './helpers.mjs';
import { fingersOf } from './school-helpers.mjs';

// The graphics card of this computer draws here: with software 3D a page takes 10 s to open, and a minute while other tests run.
// Without such a card Chrome draws by software as everywhere else, slower.
test.use({ launchOptions: { args: ['--use-angle=gl', '--ignore-gpu-blocklist'] } });

const SLUG = 'workshop';
const PAGE = `/games/${SLUG}/`;
/** In the order of the journal. */
const FINDS = { current: 2, apart: 2, build: 5, wide: 2, loose: 2, flipped: 2, short: 2, water: 2 };
const FRONT_OFF = ['ring', 'glass', 'oring', 'reflector', 'insulator', 'heatsink'];
const ALL_OFF = [...FRONT_OFF, 'led', 'driver', 'cap', 'battery2', 'battery1', 'spring', 'switch', 'boot'];
const ALL_ON = [
  ...['driver', 'led', 'heatsink', 'insulator', 'reflector', 'oring', 'glass', 'ring'],
  ...['battery1', 'battery2', 'boot', 'switch', 'spring', 'cap'],
];

const wk = (page) => page.locator('#wk');
const state = (page) => page.evaluate(() => KFWorkshop.state());
const modeKey = (page, id) => page.locator(`#wk-modes [data-mode="${id}"]`);
const power = (page) => page.locator('#wk-power');
const show = (page) => page.locator('#wk-show');
const experiment = (page) => page.locator('#wk-try');
const noteText = (page) => page.locator('#wk-note-text');
const gapMark = (page) => page.locator('#wk-gap');
const journal = (page) => page.locator('#wk-journal');
const opener = (page) => page.locator('#wk-journal-open');
const shownFinds = (page) => page.locator('.wk-find[data-found="true"]').evaluateAll((all) => all.map((el) => el.dataset.find));

/** No part moves any more. */
const still = (page) => page.waitForFunction(() => !KFWorkshop.state().moving);
/** Nothing is painted any more: the eye stands still, too. Three frames in a row: a new card moves the picture one frame later (ResizeObserver). */
const rest = (page) =>
  page.evaluate(async () => {
    const from = performance.now();
    for (let calm = 0; calm < 3; ) {
      if (performance.now() - from > 20_000) throw new Error('the scene never stands still');
      await new Promise((next) => requestAnimationFrame(next));
      calm = KFWorkshop.state().moving || KFWorkshop.stats().moving ? 0 : calm + 1;
    }
  });
const ready = async (page) => {
  await expect(wk(page)).toHaveAttribute('data-state', 'ready', { timeout: 60_000 });
  await page.waitForFunction(() => window.KFWorkshop);
};
/** `small` = a small window where the size does not matter: software paints it twice as fast. `save` = what gameData.workshop is before the page opens (once: a reload keeps what the page has saved). */
const openTorch = async (page, { query = '', save, small = false } = {}) => {
  if (small) await page.setViewportSize({ width: 900, height: 560 });
  await page.addInitScript(
    (text) => {
      if (text && !sessionStorage.getItem('kf-progress-test')) sessionStorage.setItem('kf-progress-test', text);
      // every toast of this page: they come and go by themselves
      window.__toasts = [];
      new MutationObserver((list) => {
        for (const { addedNodes } of list)
          for (const node of addedNodes) if (node.classList?.contains('kf-toast')) window.__toasts.push(node.textContent);
      }).observe(document, { childList: true, subtree: true });
    },
    save === undefined ? '' : JSON.stringify({ v: 1, coins: 100, gameData: { [SLUG]: save } }),
  );
  await page.goto(`${PAGE}?parent&quality=low${query}`);
  await ready(page);
  await page.evaluate(() => KFWorkshop.level(0)); // the smallest picture: what is checked here is not its beauty
};
const marks = (...ids) => ({ found: Object.fromEntries(ids.map((id) => [`torch.${id}`, 1])) });

/** A part by its own button, as the keyboard does it. */
const press = async (page, ...ids) => {
  for (const id of ids) {
    await page.locator(`.wk-part[data-part="${id}"]`).focus();
    await page.keyboard.press('Enter');
    await still(page);
  }
};
/** Takes parts off or puts them in; every one must do it. */
const move = async (page, tap, how, ...ids) => {
  await tap(modeKey(page, how));
  for (const id of ids) {
    await press(page, id);
    expect((await state(page)).parts[id], `${how}: ${id}`).toBe(how === 'build');
  }
};
/** A finger or the mouse at the picture of a part. */
const touch = async (page, hasTouch, id) => {
  await rest(page);
  const { x, y } = await page.evaluate((part) => {
    const box = document.querySelector('#wk-scene canvas').getBoundingClientRect();
    const at = KFWorkshop.where(part);
    return { x: box.left + at.x, y: box.top + at.y };
  }, id);
  if (hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await still(page);
};

/** One finger or the mouse goes from one point of the page to another. `lift` = how far over the finger a part is carried. */
const slide = async (page, hasTouch, from, to, lift = 0) => {
  const steps = Array.from({ length: 6 }, (_, i) => [
    from.x + ((to.x - from.x) * (i + 1)) / 6,
    from.y + ((to.y + lift - from.y) * (i + 1)) / 6,
  ]);
  if (hasTouch) {
    const fingers = await fingersOf(page);
    await fingers.down(1, [from.x, from.y]);
    for (const at of steps) await fingers.move(1, at);
    await fingers.up(1);
  } else {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (const at of steps) await page.mouse.move(...at);
    await page.mouse.up();
  }
};
/** Carries a part from the table to its place, or (`isFar`) to the point of the scene that is farthest from the torch. */
const drag = async (page, id, { hasTouch = false, isFar = false } = {}) => {
  await rest(page);
  const [from, to] = await page.evaluate(
    ([part, far]) => {
      const box = document.querySelector('#wk-scene canvas').getBoundingClientRect();
      const [table, home, nose, tail] = [KFWorkshop.where(part), ...[part, 'ring', 'cap'].map((x) => KFWorkshop.home(x))];
      // how near a point is to the line of the torch
      const near = (x, y) => {
        const [dx, dy] = [tail.x - nose.x, tail.y - nose.y];
        const t = Math.max(0, Math.min(1, ((x - nose.x) * dx + (y - nose.y) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(x - nose.x - t * dx, y - nose.y - t * dy);
      };
      const edges = [0.05, 0.5, 0.95].flatMap((x) => [0.05, 0.5, 0.95].map((y) => ({ x: box.width * x, y: box.height * y })));
      const goal = far ? edges.sort((a, b) => near(b.x, b.y) - near(a.x, a.y))[0] : home;
      return [table, goal].map((at) => ({ x: box.left + at.x, y: box.top + at.y }));
    },
    [id, isFar],
  );
  await slide(page, hasTouch, from, to, hasTouch && !isFar ? 34 : 0);
  await still(page);
};
/** The rules and the picture say the same: a part that is in is drawn at its place, a loose one lies somewhere else. */
const expectAgreed = async (page) => {
  await still(page);
  await page.evaluate(() => new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)))); // the last step is drawn
  const wrong = await page.evaluate(() => {
    const [nose, tail] = ['ring', 'battery2'].map((id) => KFWorkshop.home(id));
    const length = Math.hypot(tail.x - nose.x, tail.y - nose.y);
    return Object.entries(KFWorkshop.state().parts)
      .filter(([id, isIn]) => {
        const [at, home] = [{ ...KFWorkshop.where(id) }, KFWorkshop.home(id)];
        // the middle of the cap is not the middle of its place: it is in when it stands on the axis of the torch
        const far =
          id === 'cap'
            ? Math.abs((at.x - nose.x) * (tail.y - nose.y) - (at.y - nose.y) * (tail.x - nose.x)) / length
            : Math.hypot(at.x - home.x, at.y - home.y);
        return far < 5 !== isIn;
      })
      .map(([id, isIn]) => `${id} should be ${isIn ? 'in' : 'on the table'}`);
  });
  expect(wrong).toEqual([]);
};
/** Any discovery so far and what it has paid: `start` coins + the price of every one of them, no purse left. */
const expectFound = async (page, start, ids) => {
  expect([...(await state(page)).found].sort()).toEqual([...ids].sort());
  expect(await coins(page), `coins for ${ids}`).toBe(start + ids.reduce((sum, id) => sum + FINDS[id], 0));
  expect(await openRound(page), 'no purse is left open').toBeNull();
};
/** Dark with the switch pressed: first only the question; the place and its name after «Показати». */
const askThenShow = async (page, tap, why) => {
  await expect(wk(page)).toHaveAttribute('data-lit', 'false');
  await expect(power(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(noteText(page)).toHaveText('Не світить. Чому? Спробуй знайти причину!');
  await expect(gapMark(page)).toHaveJSProperty('hidden', true);
  expect((await state(page)).gap).toBeNull();
  await tap(show(page));
  await expect(noteText(page)).toContainText(why);
  await expect(show(page)).toBeHidden();
  // the ring (drawn around a point without a size) stands at that part
  await expect(gapMark(page)).toHaveJSProperty('hidden', false);
  await rest(page);
  const far = await page.evaluate(() => {
    const [mark, box] = ['#wk-gap', '#wk-scene canvas'].map((css) => document.querySelector(css).getBoundingClientRect());
    const { id, why } = KFWorkshop.state().gap;
    const at = why === 'flipped' ? KFWorkshop.where(id) : KFWorkshop.home(id);
    return Math.hypot(mark.x - box.x - at.x, mark.y - box.y - at.y);
  });
  expect(far).toBeLessThan(3);
};
const ofFinds = (page) => page.evaluate(() => window.__toasts.filter((text) => text.startsWith('Відкриття')));

// ---------- 1. a full play ----------

test('the whole torch: to pieces, together, light: a feast, +2 and +5, the journal 2/8, the record', async ({ page, tap, hasTouch }) => {
  test.setTimeout(180_000);
  await openTorch(page);
  const start = await coins(page);
  await expect(modeKey(page, 'build')).toBeHidden(); // nothing to build yet
  await tap(modeKey(page, 'off'));
  // a finger does it at the picture itself, the mouse once; the O-ring and the driver lie behind other parts
  for (const id of ALL_OFF) {
    if (id === 'cap' || (hasTouch && !['oring', 'driver'].includes(id))) await touch(page, hasTouch, id);
    else await press(page, id);
    expect((await state(page)).parts[id], `${id} came off`).toBe(false);
  }
  expect((await state(page)).loose).toHaveLength(14);
  await expectFound(page, start, ['apart']);

  await tap(modeKey(page, 'build'));
  for (const id of ALL_ON) {
    if (hasTouch && id !== 'driver') await touch(page, hasTouch, id);
    else if (id === 'cap') await drag(page, id);
    else await press(page, id);
    expect((await state(page)).parts[id], `${id} went in`).toBe(true);
  }
  await expect(wk(page)).toHaveAttribute('data-mode', 'look');
  expect(await state(page)).toMatchObject({ whole: true, on: false, feasts: 0 });
  await expectFound(page, start, ['apart']);

  await tap(power(page));
  await expect(wk(page)).toHaveAttribute('data-lit', 'true');
  await expect(noteText(page)).toHaveText('Світить! Ліхтарик складено правильно!');
  expect(await state(page)).toMatchObject({ feasts: 1, circuit: { lit: true, strength: 1 } });
  await expectFound(page, start, ['apart', 'build']);
  await expect(page.locator('.coin-pill [data-kf-coins]')).toHaveText(String(start + 7));
  await expect.poll(() => ofFinds(page)).toEqual([expect.stringContaining('+2'), expect.stringContaining('+5')]);

  await expect(opener(page)).toHaveText('2/8');
  await tap(opener(page));
  expect(await shownFinds(page)).toEqual(['apart', 'build']);
  await tap(page.locator('#wk-journal-close'));
  await expect(journal(page)).toBeHidden();

  // on and off again is no new round
  await tap(power(page));
  await tap(power(page));
  await expect(wk(page)).toHaveAttribute('data-lit', 'true');
  expect(await state(page)).toMatchObject({ feasts: 1 });
  expect(await record(page, SLUG)).toMatchObject({ plays: 2, best: 2, max: 8 });
  await expectFound(page, start, ['apart', 'build']);
  await page.goto('/?parent');
  await expect(page.locator(`#games-list a.game-card[href="games/${SLUG}/"]`)).toContainText(/2\s*\/\s*8/);
});

// ---------- 2. the eight discoveries ----------

/** All eight by their ways in one play. `check(ids)` after every step: what must be found by then. */
const findAll = async (page, tap, check) => {
  await tap(power(page));
  await expect(wk(page)).toHaveAttribute('data-lit', 'true');
  await check([]);
  await tap(modeKey(page, 'current'));
  await check(['current']);

  // the loose cap: shown
  await tap(modeKey(page, 'look'));
  await press(page, 'cap');
  await tap(experiment(page));
  await check(['current']);
  await askThenShow(page, tap, 'кришку не закручено');
  await check(['current', 'loose']);
  await tap(experiment(page)); // tight again
  await expect(wk(page)).toHaveAttribute('data-lit', 'true');
  await check(['current', 'loose']);

  // the flipped battery: mended without help, the torch is whole again and shines
  await press(page, 'battery2');
  await tap(experiment(page));
  await expect(wk(page)).toHaveAttribute('data-mode', 'build');
  await still(page);
  expect((await state(page)).flipped).toEqual({ battery1: false, battery2: true });
  await move(page, tap, 'build', 'battery2', 'cap');
  await expect(show(page)).toBeVisible(); // not pressed
  await check(['current', 'loose']);
  await move(page, tap, 'off', 'cap', 'battery2');
  await tap(page.locator('.wk-flip[data-flip="battery2"]'));
  await still(page);
  await move(page, tap, 'build', 'battery2', 'cap');
  await expect(wk(page)).toHaveAttribute('data-lit', 'true');
  let found = ['current', 'loose', 'flipped', 'build'];
  await check(found);

  // no reflector: the experiment of its card. The O-ring is out, too, but the text speaks about the reflector
  await press(page, 'reflector');
  await tap(experiment(page));
  await expect(wk(page)).toHaveAttribute('data-mode', 'look', { timeout: 15_000 });
  await expect(wk(page)).toHaveAttribute('data-lit', 'true');
  found = [...found, 'wide'];
  await check(found);

  // the short circuit: shown
  await move(page, tap, 'off', 'insulator');
  await move(page, tap, 'build', 'reflector', 'oring', 'glass', 'ring');
  await check(found);
  await tap(power(page));
  await tap(power(page));
  await askThenShow(page, tap, 'Коротке замикання');
  found = [...found, 'short'];
  await check(found);

  // water: only when the glass and the ring are in and the O-ring is the one that is missing
  await move(page, tap, 'off', 'ring', 'glass', 'oring', 'reflector');
  for (const id of ['insulator', 'reflector', 'glass']) {
    await move(page, tap, 'build', id);
    await expect(wk(page)).toHaveAttribute('data-lit', 'true');
    await check(found);
  }
  await move(page, tap, 'build', 'ring');
  found = [...found, 'water'];
  await check(found);

  await move(page, tap, 'off', ...ALL_OFF.filter((id) => id !== 'oring'));
  await check([...found, 'apart']);
};

test('eight discoveries, each by its way, 19 coins; after a reload the same play pays nothing', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  test.setTimeout(240_000);
  await openTorch(page, { small: true });
  const start = await coins(page);
  await findAll(page, tap, (ids) => expectFound(page, start, ids));
  expect(await coins(page)).toBe(start + 19);
  await expect(opener(page)).toHaveText('8/8');
  expect(await budgetUnits(page, SLUG)).toBe(19);
  const { plays } = await record(page, SLUG);

  await page.reload();
  await ready(page);
  await page.evaluate(() => KFWorkshop.level(0));
  await expect(opener(page)).toHaveText('8/8');
  await findAll(page, tap, () => expectFound(page, start, Object.keys(FINDS)));
  expect(await ofFinds(page), 'no discovery is announced again').toEqual([]);
  // only the torch that was whole again is a round
  expect(await record(page, SLUG)).toMatchObject({ plays: plays + 1, best: 8, max: 8 });
  await tap(opener(page));
  expect(await shownFinds(page)).toEqual(Object.keys(FINDS));
});

test('the boot is missing: water; the coins of today are used up: found all the same, a toast without coins', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  test.setTimeout(150_000);
  await openTorch(page, { small: true });
  await spendBudget(page, SLUG, 40); // in full; from here on a third: 2 more are worth 0
  const start = await coins(page);
  await move(page, tap, 'off', 'cap', 'spring', 'switch', 'boot');
  await move(page, tap, 'build', 'switch', 'spring', 'cap');
  await tap(power(page));
  await expect(wk(page)).toHaveAttribute('data-lit', 'true');
  expect((await state(page)).found).toEqual(['water']);
  expect(await coins(page)).toBe(start);
  await expect.poll(() => ofFinds(page)).toHaveLength(1);
  expect((await ofFinds(page))[0]).not.toMatch(/\d|🪙/);
  await page.reload();
  await ready(page);
  expect((await state(page)).found).toEqual(['water']);
});

// ---------- 3. why it is dark ----------

test('a battery the wrong way round: the question, the place, +2; mended: only the build is new', async ({ page, tap, isMobile }) => {
  test.skip(!isMobile, 'once is enough, with the finger');
  test.setTimeout(150_000);
  await openTorch(page);
  const start = await coins(page);
  await press(page, 'battery2');
  await tap(experiment(page));
  await expect(wk(page)).toHaveAttribute('data-mode', 'build');
  await still(page);
  await move(page, tap, 'build', 'battery2', 'cap');
  await tap(power(page));
  await expectFound(page, start, []);
  await askThenShow(page, tap, 'батарейка стоїть навпаки');
  await expectFound(page, start, ['flipped']);

  await move(page, tap, 'off', 'cap', 'battery2');
  await tap(page.locator('.wk-flip[data-flip="battery2"]'));
  await still(page);
  await move(page, tap, 'build', 'battery2', 'cap');
  await expect(wk(page)).toHaveAttribute('data-lit', 'true');
  await expectFound(page, start, ['flipped', 'build']);
});

// ---------- 4. hints and a wrong order ----------

test('a hint in three steps, nothing is done for the child; a part that is too early stays on the table', async ({
  page,
  tap,
  isMobile,
}) => {
  test.skip(!isMobile, 'once is enough, with the finger');
  test.setTimeout(150_000);
  await openTorch(page);
  await move(page, tap, 'off', 'cap', 'battery2');
  await tap(modeKey(page, 'build'));
  const before = await state(page);
  const start = await coins(page);

  await press(page, 'cap');
  await expect(noteText(page)).toHaveText('Ще рано. Спершу постав батарейку.');
  expect((await state(page)).parts).toEqual(before.parts);

  const hint = page.locator('#wk-hint');
  await tap(hint);
  await expect(noteText(page)).toContainText('Дає 1,5 вольта'); // what it is for, not its name
  await expect(page.locator('#wk-about')).toBeHidden();
  await tap(hint);
  await expect(page.locator('#wk-name')).toHaveText('Батарейка AA');
  await expect(noteText(page)).toHaveText('Ось вона, на столі.');
  await tap(hint);
  await expect(noteText(page)).toContainText('А це її місце.');
  expect((await state(page)).parts).toEqual(before.parts);
  await expectFound(page, start, []);

  await press(page, 'battery2');
  await tap(hint);
  await expect(noteText(page)).toContainText('Накручується ззаду'); // the next part, from the first step again
  await press(page, 'cap');
  expect((await state(page)).whole).toBe(true);
});

// ---------- 5. the journal ----------

test('the journal: what is found and what to try; the keys of the scene sleep; Esc closes, the focus returns', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  test.setTimeout(150_000);
  await openTorch(page, { small: true, save: marks('wide', 'water') });
  await expect(opener(page)).toHaveText('2/8');
  await tap(opener(page));
  await expect(journal(page)).toBeVisible();
  await expect(page.locator('#wk-journal-count')).toHaveText('2/8');
  expect(await page.locator('.wk-find').evaluateAll((all) => all.map((el) => el.dataset.find))).toEqual(Object.keys(FINDS));
  expect(await shownFinds(page)).toEqual(['wide', 'water']);
  const before = await state(page);
  for (const key of ['ArrowLeft', '+', '3']) await page.keyboard.press(key);
  expect(await state(page)).toEqual(before);
  await closing(journal(page), () => page.keyboard.press('Escape'));
  await expect(journal(page)).toBeHidden();
  await expect(opener(page)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  expect((await state(page)).view.turn).not.toBe(before.view.turn);
  await page.keyboard.press('3');
  await expect(wk(page)).toHaveAttribute('data-mode', 'current');
});

test('es: no Cyrillic in any mode, in the question, in the journal', { tag: '@laptop' }, async ({ page, tap }) => {
  test.setTimeout(150_000);
  await openTorch(page, { small: true, query: '&lang=es', save: marks('wide', 'short', 'build', 'flipped') });
  await expect(modeKey(page, 'off')).toHaveText('Desmontar');
  await expectNoCyrillic(page, 'look');
  for (const mode of ['spread', 'current', 'off']) {
    await tap(modeKey(page, mode));
    await expectNoCyrillic(page, mode);
  }
  await press(page, 'cap');
  await press(page, 'battery2');
  await tap(modeKey(page, 'build'));
  await tap(page.locator('#wk-hint'));
  await expectNoCyrillic(page, 'build');
  await press(page, 'battery2');
  await press(page, 'cap');
  await press(page, 'cap');
  await tap(experiment(page));
  await tap(power(page));
  await expectNoCyrillic(page, 'the question');
  await tap(show(page));
  await expect(noteText(page)).toContainText('la tapa está floja');
  await expectNoCyrillic(page, 'the place');
  await tap(opener(page));
  await expect(page.locator('.wk-find')).toHaveCount(8);
  await expectNoCyrillic(page, 'the journal');
});

// ---------- 6. the keyboard ----------

test('keyboard only: apart, together, light', { tag: '@laptop' }, async ({ page }) => {
  test.setTimeout(180_000);
  await openTorch(page, { small: true });
  const order = await page.locator('.wk-part').evaluateAll((all) => all.map((el) => el.dataset.part));
  const focused = () => page.evaluate(() => document.activeElement?.dataset?.part ?? document.activeElement?.id ?? '');
  const tabTo = async (key, done) => {
    for (let i = 0; i < 30; i++) {
      if (done(await focused())) return;
      await page.keyboard.press(key);
    }
    throw new Error(`${key} never gets there`);
  };
  /** From part to part with the arrows, then Enter. */
  const enter = async (id) => {
    const way = order.indexOf(id) - order.indexOf(await focused());
    for (let i = 0; i < Math.abs(way); i++) await page.keyboard.press(way > 0 ? 'ArrowRight' : 'ArrowLeft');
    expect(await focused()).toBe(id);
    await page.keyboard.press('Enter');
    await still(page);
  };
  await page.keyboard.press('4');
  await expect(wk(page)).toHaveAttribute('data-mode', 'off');
  await tabTo('Tab', (at) => order.includes(at));
  for (const id of ALL_OFF) await enter(id);
  expect((await state(page)).loose).toHaveLength(14);
  await page.keyboard.press('5');
  await expect(wk(page)).toHaveAttribute('data-mode', 'build');
  for (const id of ALL_ON) await enter(id);
  expect((await state(page)).whole).toBe(true);
  await tabTo('Shift+Tab', (at) => at === 'wk-power');
  await page.keyboard.press('Enter');
  expect(await state(page)).toMatchObject({ feasts: 1, found: ['apart', 'build'] });
  // the space bar is the switch when no button has the focus
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press(' ');
  await expect(power(page)).toHaveAttribute('aria-pressed', 'false');
});

// ---------- 7. no 3D ----------

const withoutWebGL = (page) =>
  page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return type === 'webgl2' ? null : real.call(this, type, ...rest);
    };
  });
test('no WebGL 2: a friendly message and the way back, no error', { tag: '@laptop' }, async ({ page }) => {
  await withoutWebGL(page);
  await page.goto(`${PAGE}?parent`);
  await expect(wk(page)).toHaveAttribute('data-state', 'fail');
  await expect(page.locator('#wk-wait')).toContainText('Тут потрібна 3D-графіка');
  await expect(page.locator('#wk-wait button')).toHaveCount(0); // again would be the same
  await expect(power(page)).toBeHidden();
  await page.locator('.site-header a.kf-back').click();
  await expect(page).toHaveURL(/^http:\/\/[^/]+\/(\?.*)?$/);
});

test.describe('three.js does not load', () => {
  test.use({ expectedErrors: /vendor\/three\.js/ });
  test('a message with «again», and again works', { tag: '@laptop' }, async ({ page }) => {
    test.setTimeout(150_000);
    await page.route('**/shared/vendor/three.js', (r) => r.abort());
    await page.goto(`${PAGE}?parent&quality=low`);
    await expect(wk(page)).toHaveAttribute('data-state', 'fail');
    await expect(page.locator('#wk-wait')).toContainText('Тут потрібна 3D-графіка');
    await page.unroute('**/shared/vendor/three.js');
    await page.getByRole('button', { name: 'Спробувати ще раз' }).click();
    await ready(page);
  });
});

// The card is lost when the page has its context, but not yet three.js, or while the scene is built (its first shader).
for (const when of ['before three.js is there', 'while the scene is built'])
  test(`the graphics card is lost ${when}: a message with «again», no error`, { tag: '@laptop' }, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 900, height: 560 });
    await page.addInitScript((isLate) => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        const context = real.call(this, type, ...rest);
        if (type !== 'webgl2' || window.__card) return context;
        window.__card = context.getExtension('WEBGL_lose_context');
        const { linkProgram } = context;
        if (!isLate) queueMicrotask(() => window.__card.loseContext());
        else
          context.linkProgram = (program) => {
            context.linkProgram = linkProgram;
            linkProgram.call(context, program);
            window.__card.loseContext();
          };
        return context;
      };
      // the last thing the scene does before it is ready: it begins to watch its size
      const { observe } = ResizeObserver.prototype;
      ResizeObserver.prototype.observe = function (el, ...rest) {
        if (el.id === 'wk-scene') window.__built = true;
        return observe.call(this, el, ...rest);
      };
    }, when.startsWith('while'));
    await page.goto(`${PAGE}?parent&quality=low`);
    await expect(wk(page)).toHaveAttribute('data-state', 'fail', { timeout: 30_000 });
    await page.waitForLoadState('networkidle');
    if (when.startsWith('while')) await page.waitForFunction(() => window.__built, null, { timeout: 60_000 });
    await page.evaluate(() => new Promise((next) => requestAnimationFrame(() => setTimeout(next))));
    await expect(wk(page)).toHaveAttribute('data-state', 'fail'); // an empty scene is not «ready»
    await expect(page.locator('#wk-wait')).toContainText('Тут потрібна 3D-графіка');
    await expect(page.getByRole('button', { name: 'Спробувати ще раз' })).toBeVisible();
    await expect(power(page)).toBeHidden();
  });

/** shared/kf.js with another status of the workshop. */
const routeStatus = async (page, status) => {
  const swap = (process.env.KF_E2E_SWAP || '').split(',').find((pair) => pair.startsWith('shared/kf.js='));
  const real = fs.readFileSync(swap ? swap.split('=')[1] : fileURLToPath(new URL('../../shared/kf.js', import.meta.url)), 'utf8');
  const line = /(slug: 'workshop',(?:(?!slug:)[\s\S])*?status: ')\w+'/;
  expect(real).toMatch(line);
  await page.route('**/shared/kf.js', (r) => r.fulfill({ contentType: 'text/javascript', body: real.replace(line, `$1${status}'`) }));
};
test('only a released workshop opens without ?parent, a beta leads back to the school', { tag: '@laptop' }, async ({ page }) => {
  await withoutWebGL(page); // it is enough that the page begins: nothing heavy is loaded
  await routeStatus(page, 'beta');
  await page.goto(PAGE);
  await expect(page).toHaveURL(/^http:\/\/[^/]+\/$/);
  await routeStatus(page, 'ready');
  await page.goto(PAGE);
  await expect(wk(page)).toHaveAttribute('data-state', 'fail');
  await expect(page).toHaveURL(new RegExp(`${PAGE}$`));
});

// ---------- the picture ----------

/** What the scene shows without the controls: the brightness (0 … 255) of its darkest and its brightest place and in the middle of all. */
const brightness = async (page) => {
  const png = await page.locator('#wk-scene').screenshot({
    style: '#wk > :not(.wk-scene), .wk-scene:after, body > :not(main) { visibility: hidden !important }',
  });
  return page.evaluate(async (data) => {
    const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const ink = new OffscreenCanvas(32, 20).getContext('2d');
    ink.drawImage(picture, 0, 0, 32, 20);
    const { data: rgba } = ink.getImageData(0, 0, 32, 20);
    const all = Array.from({ length: 640 }, (_, i) => (rgba[i * 4] + rgba[i * 4 + 1] + rgba[i * 4 + 2]) / 3);
    return { dark: Math.min(...all), light: Math.max(...all), mean: all.reduce((a, b) => a + b) / 640 };
  }, png.toString('base64'));
};
test('the best picture is really drawn, by day and lit; then the plain one; the graphics card is lost and comes back: the same parts are off, it shines as before', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  test.setTimeout(180_000);
  // a shader with a mistake in it is only a warning, and the card goes on with the one before; things of the lost card may be thrown away
  const refused = [];
  page.on('console', (m) => /INVALID_(?!OPERATION: delete)|not valid|shader error/i.test(m.text()) && refused.push(m.text()));
  await page.setViewportSize({ width: 640, height: 500 });
  await page.goto(`${PAGE}?parent&quality=high`);
  await ready(page);
  const isHigh = () => page.evaluate(() => KFWorkshop.stats().high);
  const expectDrawn = async (why) => {
    await rest(page);
    const { dark, light, mean } = await brightness(page);
    expect(light - dark, `${why}: something is seen`).toBeGreaterThan(60);
    expect(light, `${why}: not black`).toBeGreaterThan(100);
    return mean;
  };
  expect(await isHigh()).toBe(true);
  const day = await expectDrawn('high, by day');
  expect(day, 'a bright room').toBeGreaterThan(40);
  await tap(power(page));
  const night = await expectDrawn('high, the light');
  expect(night, 'the room is dark around the light').toBeLessThan(day * 0.8);
  await page.evaluate(() => KFWorkshop.level(0));
  expect(await isHigh()).toBe(false);
  await expectDrawn('plain');

  await move(page, tap, 'off', 'cap', 'battery2');
  const card = (how) =>
    page.evaluate((name) => {
      window.__card ||= document.querySelector('#wk-scene canvas').getContext('webgl2').getExtension('WEBGL_lose_context');
      window.__card[name]();
    }, how);
  await card('loseContext');
  await expect(wk(page)).toHaveAttribute('data-state', 'lost');
  await expect(page.locator('#wk-wait')).toContainText('Картинка зникла');
  await expect(power(page)).toBeHidden();
  await card('restoreContext');
  await expect(wk(page)).toHaveAttribute('data-state', 'ready', { timeout: 60_000 });
  expect((await state(page)).loose).toEqual(['battery2', 'cap']);
  await expectAgreed(page);
  await move(page, tap, 'build', 'battery2', 'cap');
  await expect(wk(page)).toHaveAttribute('data-lit', 'true');
  await expectDrawn('after the loss');

  await page.evaluate(() => KFWorkshop.level(6));
  expect(await isHigh()).toBe(true);
  expect(Math.abs((await expectDrawn('high again')) - night), 'as before').toBeLessThan(6);
  expect(refused, 'the graphics card refused something').toEqual([]);
});

// ---------- the hand: turning, zooming, carrying ----------

test('the loading screen fades out, but the first finger already reaches the torch', { tag: '@laptop' }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(`${PAGE}?parent&quality=low`);
  const hit = await page.evaluate(
    () =>
      new Promise((done) => {
        const wk = document.querySelector('#wk');
        const look = () => {
          if (wk.dataset.state !== 'ready') return;
          const { left, top, width, height } = document.querySelector('#wk-scene').getBoundingClientRect();
          done(document.elementFromPoint(left + width / 2, top + height / 2).tagName);
        };
        new MutationObserver(look).observe(wk, { attributes: true });
        look();
      }),
  );
  expect(hit).toBe('CANVAS');
});

test('a drag turns, a wheel or two fingers zoom, «as at the beginning» brings both back; a part dropped far away or too early lies on the table', async ({
  page,
  tap,
  hasTouch,
}) => {
  test.setTimeout(150_000);
  await openTorch(page, { small: !hasTouch });
  await rest(page);
  const view = async () => (await state(page)).view;
  const before = await view();
  const box = await page.locator('#wk-scene').boundingBox();
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const turnBy = async (dx) => {
    await slide(page, hasTouch, middle, { x: middle.x + dx, y: middle.y });
    await rest(page);
    return (await view()).turn;
  };
  const right = await turnBy(110);
  expect(Math.abs(right - before.turn)).toBeGreaterThan(0.3);
  expect(Math.sign((await turnBy(-60)) - right), 'the other way').toBe(-Math.sign(right - before.turn));
  expect((await view()).zoom).toBe(before.zoom);
  expect(await state(page), 'a drag is no tap').toMatchObject({ chosen: null, on: false });

  if (hasTouch) {
    const fingers = await fingersOf(page);
    const pinch = async (from, to) => {
      await fingers.down(1, [middle.x - from, middle.y]);
      await fingers.down(2, [middle.x + from, middle.y]);
      for (let i = 1; i <= 5; i++) {
        const far = from + ((to - from) * i) / 5;
        await fingers.move(1, [middle.x - far, middle.y]);
        await fingers.move(2, [middle.x + far, middle.y]);
      }
      await fingers.up(2);
      await fingers.up(1);
      await rest(page);
      return (await view()).zoom;
    };
    const near = await pinch(40, 80);
    expect(near).toBeGreaterThan(before.zoom * 1.5);
    expect(await pinch(80, 60)).toBeLessThan(near * 0.9);
  } else {
    const wheel = async (by) => {
      const { zoom } = await view();
      await page.mouse.wheel(0, by);
      await expect.poll(async () => Math.sign((await view()).zoom - zoom)).toBe(-Math.sign(by));
    };
    await page.mouse.move(middle.x, middle.y);
    await wheel(-300);
    await wheel(100);
  }
  expect((await view()).zoom).not.toBeCloseTo(before.zoom, 2);
  await tap(page.getByRole('button', { name: 'Показати, як на початку' }));
  const after = await view();
  expect(after.zoom).toBe(before.zoom);
  expect(after.rise).toBeCloseTo(before.rise, 5);
  expect(Math.cos(after.turn - before.turn)).toBeCloseTo(1, 5);

  await move(page, tap, 'off', 'cap', 'battery2');
  await tap(modeKey(page, 'build'));
  await drag(page, 'battery2', { hasTouch, isFar: true });
  expect((await state(page)).loose, 'dropped far away').toEqual(['battery2', 'cap']);
  await expectAgreed(page);
  await drag(page, 'cap', { hasTouch });
  await expect(noteText(page)).toHaveText('Ще рано. Спершу постав батарейку.');
  expect((await state(page)).loose, 'too early').toEqual(['battery2', 'cap']);
  await expectAgreed(page);
  await drag(page, 'battery2', { hasTouch });
  expect((await state(page)).loose, 'at its place').toEqual(['cap']);
  await expectAgreed(page);
});

// ---------- an experiment that is stopped; quick hands ----------

test('real motion: whatever the child does stops an experiment, nothing goes on by itself; quick taps one after the other', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  test.setTimeout(180_000);
  await openTorch(page, { small: true });
  await page.setViewportSize({ width: 640, height: 500 }); // every picture of the motion is painted
  const start = await coins(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  /** «Try: without the reflector» until the part `last` is on its way; then `stop`. Afterwards nothing may move for a while. */
  const stopAfter = async (last, stop) => {
    await press(page, 'reflector');
    await tap(experiment(page));
    await page.waitForFunction((id) => !KFWorkshop.state().parts[id], last);
    await stop();
    await page.evaluate(async () => {
      // the experiment waits 60 ms before the next part
      for (let quiet = performance.now(); performance.now() - quiet < 250; ) {
        await new Promise((next) => requestAnimationFrame(next));
        if (KFWorkshop.state().moving) quiet = performance.now();
      }
    });
  };
  await stopAfter('ring', () => tap(modeKey(page, 'look')));
  expect(await state(page), 'a mode button').toMatchObject({ mode: 'look', loose: ['ring'], on: false });
  await expectAgreed(page);

  await stopAfter('glass', () => tap(power(page)));
  expect(await state(page), 'the switch').toMatchObject({
    mode: 'look',
    loose: ['ring', 'glass'],
    on: true,
    circuit: { lit: true, wide: false },
  });
  await expectAgreed(page);
  await tap(power(page));

  // a key, and at once a part goes back in by hand
  await stopAfter('oring', async () => {
    await page.keyboard.press('5');
    await still(page);
    await drag(page, 'oring');
  });
  expect(await state(page), 'a key and a part').toMatchObject({ mode: 'build', loose: ['ring', 'glass'], on: false });
  await expectAgreed(page);
  await expectFound(page, start, []);

  // quick hands: no waiting between the taps
  const quickly = async (...ids) => {
    for (const id of ids) {
      await page.locator(`.wk-part[data-part="${id}"]`).focus();
      await page.keyboard.press('Enter');
    }
    expect((await state(page)).moving, 'still on their way').toBe(true);
    await still(page);
    await expectAgreed(page);
  };
  await quickly('glass', 'ring');
  expect(await state(page)).toMatchObject({ whole: true, mode: 'look' });
  await tap(modeKey(page, 'off'));
  await quickly('ring', 'glass', 'oring');
  expect((await state(page)).loose).toEqual(['ring', 'glass', 'oring']);
});

// ---------- held keys, the slider, the current ----------

test('a held key is one press, a held arrow turns on; pulled apart it is dark; the current is seen only while it flows', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  test.setTimeout(150_000);
  await openTorch(page, { small: true });
  const start = await coins(page);
  /** The first press and five repeats; what the switch was after each. */
  const hold = async (key) => {
    const seen = [];
    for (let i = 0; i < 6; i++) {
      await page.keyboard.down(key);
      seen.push((await state(page)).on);
    }
    await page.keyboard.up(key);
    return [...seen, (await state(page)).on];
  };
  expect(await hold(' ')).toEqual(Array(7).fill(true));
  await power(page).focus();
  expect(await hold('Enter')).toEqual(Array(7).fill(false));
  await page.evaluate(() => document.activeElement.blur());
  const turns = [(await state(page)).view.turn];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.down('ArrowRight');
    turns.push((await state(page)).view.turn);
  }
  await page.keyboard.up('ArrowRight');
  expect(new Set(turns).size, `it turns on and on: ${turns}`).toBe(5);

  await tap(power(page));
  await expect(wk(page)).toHaveAttribute('data-lit', 'true');
  await tap(modeKey(page, 'spread'));
  await expect(wk(page)).toHaveAttribute('data-lit', 'false');
  await tap(power(page));
  await tap(power(page));
  await expect(noteText(page)).toHaveText('Не світить: деталі не торкаються одна одної.');
  const slider = page.locator('#wk-slider input');
  await slider.fill('40');
  await expect(wk(page)).toHaveAttribute('data-lit', 'false');
  await slider.fill('0');
  await expect(wk(page)).toHaveAttribute('data-lit', 'true');
  await expectFound(page, start, []);

  const flows = async () => {
    await rest(page);
    return (await state(page)).view.beads;
  };
  expect(await flows(), 'not in this mode').toBe(false);
  await tap(modeKey(page, 'current'));
  expect(await flows(), 'the current').toBe(true);
  await press(page, 'cap');
  await tap(experiment(page)); // a little loose
  await expect(wk(page)).toHaveAttribute('data-lit', 'false');
  expect(await flows(), 'the circuit is broken').toBe(false);
  await tap(experiment(page));
  expect(await flows(), 'tight again').toBe(true);
});

// ---------- 8. the layout ----------

const SCREENS = [
  [1366, 657],
  [1280, 650],
  [1024, 768],
  [820, 1180],
  [815, 240],
  [392, 685],
  [360, 560],
];
/** What is wrong with the controls: too small, outside, covered, one over the other; a page that scrolls. */
const layoutFaults = (page) =>
  page.evaluate(() => {
    const bad = [];
    const name = (el) => el.id || el.dataset.mode || el.dataset.flip || el.getAttribute('aria-label') || el.className;
    const root = document.documentElement;
    if (root.scrollHeight > innerHeight + 1 || root.scrollWidth > innerWidth + 1) bad.push('the page scrolls');
    const plate = document.querySelector('#wk-plate');
    if (!plate.checkVisibility()) bad.push('no plate');
    const buttons = [...document.querySelectorAll('#wk button:not(.wk-part)')].filter((el) =>
      el.checkVisibility({ visibilityProperty: true }),
    );
    // a part that got the focus must not push the controls away (the page and the scene hide what is too much, but can be scrolled by it)
    for (const el of [root, document.body, document.querySelector('#wk')])
      if (el.scrollTop || el.scrollLeft) bad.push(`${name(el) || el.tagName} is shifted by ${el.scrollLeft}, ${el.scrollTop}`);
    for (const el of [plate, ...buttons]) {
      // on a lying phone a long card scrolls in itself
      if (el !== plate && plate.contains(el))
        plate.scrollTop += el.getBoundingClientRect().bottom - plate.getBoundingClientRect().bottom + 2;
      const b = el.getBoundingClientRect();
      if (b.left < -0.5 || b.top < -0.5 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5) bad.push(`${name(el)} is cut`);
      if (el === plate) continue;
      if (b.width < 47.5 || b.height < 47.5) bad.push(`${name(el)} is ${Math.round(b.width)} × ${Math.round(b.height)}`);
      const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      if (!el.contains(top)) bad.push(`${name(el)} is under ${top ? name(top) : 'nothing'}`);
    }
    const boxes = [plate, ...buttons.filter((el) => !plate.contains(el))];
    boxes.forEach((a, i) => {
      for (const b of boxes.slice(i + 1)) {
        const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
        const [x, y] = [Math.min(p.right, q.right) - Math.max(p.left, q.left), Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top)];
        if (x > 1 && y > 1) bad.push(`${name(a)} and ${name(b)} overlap by ${Math.round(x)} × ${Math.round(y)}`);
      }
    });
    return bad;
  });

// Once red: an empty part of .wk-panel lay over «Показати, як на початку»; a part focused after the window became smaller scrolled #wk.
test('every screen: no scroll, big controls, nothing overlaps: look, off, build, the journal', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  test.setTimeout(240_000);
  await openTorch(page);
  await page.addStyleTag({ content: '.kf-test-ribbon, .kf-toast-stack { display: none !important }' });
  const faults = [];
  const check = async (what) => {
    await rest(page);
    for (const fault of await layoutFaults(page)) faults.push(`${what}: ${fault}`);
  };
  // the whole torch with a loose cap: the card of a part with both its buttons, and the question
  await press(page, 'cap');
  await tap(experiment(page));
  await tap(power(page));
  for (const [width, height] of SCREENS) {
    await page.setViewportSize({ width, height });
    await press(page, 'battery1');
    await check(`${width}x${height} look, a part`);
    await page.locator('#wk-how').click();
    await expect(page.locator('#wk-how-text')).toBeVisible();
    await check(`${width}x${height} look, how it works`);
    await power(page).click();
    await power(page).click();
    await expect(show(page)).toBeVisible();
    await check(`${width}x${height} look, the question`);
    await opener(page).click();
    const book = await journal(page).evaluate((el) => {
      const b = el.getBoundingClientRect();
      const close = document.querySelector('#wk-journal-close').getBoundingClientRect();
      return {
        fits: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight && el.scrollWidth <= el.clientWidth,
        close,
      };
    });
    if (!book.fits || book.close.width < 47.5 || book.close.height < 47.5)
      faults.push(`${width}x${height} the journal ${JSON.stringify(book)}`);
    await closing(journal(page), () => page.keyboard.press('Escape')); // the focus goes back a moment later
  }
  // both batteries on the table, each with its key
  await move(page, tap, 'off', 'cap', 'battery2', 'battery1');
  for (const [width, height] of SCREENS) {
    await page.setViewportSize({ width, height });
    await modeKey(page, 'off').click();
    await press(page, 'spring');
    await check(`${width}x${height} off`);
    await modeKey(page, 'build').click();
    await press(page, 'spring'); // back again, for the next screen
    await expect(page.locator('.wk-flip:visible')).toHaveCount(2);
    await check(`${width}x${height} build`);
    for (let i = 0; i < 3; i++) await page.locator('#wk-hint').click();
    await check(`${width}x${height} build, the hint`);
  }
  expect(faults).toEqual([]);
});

// ---------- 9. standing still ----------

test('standing still: not one picture is painted, dark, lit and behind the journal', { tag: '@laptop' }, async ({ page, tap }) => {
  test.setTimeout(150_000);
  await openTorch(page, { small: true });
  const frames = () => page.evaluate(() => KFWorkshop.stats().frames);
  /** Pictures painted while the browser has 30 chances. */
  const painted = () =>
    page.evaluate(async () => {
      const before = KFWorkshop.stats().frames;
      for (let i = 0; i < 30; i++) await new Promise((next) => requestAnimationFrame(next));
      return KFWorkshop.stats().frames - before;
    });
  await rest(page);
  expect(await painted(), 'dark').toBe(0);
  const before = await frames();
  await tap(power(page));
  await rest(page);
  expect(await frames(), 'the light is painted').toBeGreaterThan(before);
  expect(await painted(), 'lit').toBe(0);
  await tap(opener(page));
  expect(await painted(), 'behind the journal').toBe(0);
});

// ---------- 10. a broken save ----------

for (const save of [null, { found: 5 }])
  test(`a broken save does not break the page: ${JSON.stringify(save)}`, { tag: '@laptop' }, async ({ page, tap }) => {
    test.setTimeout(150_000);
    await openTorch(page, { small: true, save });
    const start = await coins(page);
    await expect(opener(page)).toHaveText('0/8');
    await tap(power(page));
    await tap(modeKey(page, 'current'));
    await expectFound(page, start, ['current']);
    await expect(opener(page)).toHaveText('1/8');
    await tap(opener(page));
    expect(await shownFinds(page)).toEqual(['current']);
  });
