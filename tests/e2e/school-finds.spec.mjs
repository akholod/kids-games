// KG-19: coins and gifts on the map of the school (home/finds.js, home/school.js, KF.finds). Expected values: .pi/plan-finds.md.
// What a day hides and what is paid: tests/unit/finds.test.mjs, kf-sync.test.mjs; where things lie: tests/unit/school-finds.test.mjs.
// Here the day is written by the test (`finds` of the sandbox). The clock of the page is stopped.
import { test, expect, coins, expectNoCyrillic } from './helpers.mjs';
import { arrow, door, during, feet, fingersOf, goIn, hud, ready, room, school, seen } from './school-helpers.mjs';

test.use({ home: 'school', timezoneId: 'Europe/Madrid' });

const DAY = '2026-10-20'; // of school()
const PLACES = ['english', 'math', 'lab', 'library', 'globe', 'stadium', 'horreo', 'ark', 'pier', 'swings', 'pond'];
const findAt = (page, slot) => page.locator(`#school button.school-find[data-find="${DAY}/${slot}"]`);
const finds = (page) => page.locator('#school button.school-find');
const purse = (page) => page.locator('#school .school-coins');
const bubble = (page) => page.locator('#school .school-bubble').filter({ visible: true });
const got = (page) => page.evaluate((day) => ({ ...KF.get().finds[day]?.got }), DAY);
const rang = async (page) => (await seen(page)).sounds.filter(({ name }) => name === 'coin').length;

/** The school on a day that hides `set`, for a player with 100 coins; every reload keeps what was taken. */
const start = async (page, set, { got: taken = {}, ready: slug = '', ...options } = {}) => {
  await page.addInitScript(
    ([day, today]) => {
      if (sessionStorage.getItem('kf-progress-test')) return;
      sessionStorage.setItem('kf-progress-test', JSON.stringify({ v: 1, coins: 100, finds: { [day]: today } }));
    },
    [DAY, { set, got: taken, ...(slug && { ready: slug }) }],
  );
  await school(page, options);
  await expect(purse(page)).toHaveText('100');
};
/** Holds an arrow: a key, or a finger on the walking buttons. */
const walk = async (page, isMobile, direction, ms) => {
  if (isMobile) {
    const fingers = await fingersOf(page);
    await fingers.down(1, arrow(page, direction));
    await page.clock.runFor(ms);
    await fingers.up(1);
  } else {
    const key = `Arrow${direction[0].toUpperCase()}${direction.slice(1)}`;
    await page.keyboard.down(key);
    await page.clock.runFor(ms);
    await page.keyboard.up(key);
  }
  await page.clock.runFor(400);
};

// ---------- coins ----------

test('he walks over the coins of the yard: each pays one, and after a reload they are gone', async ({ page, isMobile }) => {
  await start(page, 'c@swings c@pond c@lab', { spot: 'stadium' });
  await expect(finds(page)).toHaveCount(3);
  await walk(page, isMobile, 'right', 3200);
  await expect(purse(page)).toHaveText('102');
  expect(await coins(page)).toBe(102);
  expect(await got(page)).toEqual({ 0: 'c', 1: 'c' });
  expect(await rang(page)).toBe(2);
  await expect(finds(page)).toHaveCount(1);
  await expect(room(page)).toHaveCount(0);

  await page.reload();
  await ready(page);
  await page.clock.runFor(500);
  await expect(findAt(page, 2)).toHaveCount(1);
  await expect(finds(page)).toHaveCount(1);
  await walk(page, isMobile, 'right', 3000);
  await walk(page, isMobile, 'left', 4500);
  expect(await coins(page)).toBe(102);
});

test('a press on a coin: he runs there and has it, no room opens', async ({ page, tap }) => {
  await start(page, 'c@swings c@globe', { spot: 'stadium' });
  const [x] = await feet(page);
  await tap(findAt(page, 0));
  await page.clock.runFor(100);
  await expect(findAt(page, 0), 'he runs, it does not fly to him').toHaveCount(1);
  await page.clock.runFor(2500);
  await expect(findAt(page, 0)).toHaveCount(0);
  await expect(purse(page)).toHaveText('101');
  expect((await feet(page))[0]).toBeGreaterThan(x + 40);
  await expect(room(page)).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-home', 'school');

  await tap(findAt(page, 1)); // in a room, on another floor
  await page.clock.runFor(3000);
  await expect(purse(page)).toHaveText('102');
  await expect(room(page)).toHaveCount(0);
});

test('after a press on a coin in a room he stands in it: no more frames, he can go in', async ({ page, tap, isMobile }) => {
  await start(page, 'c@english c@pond', { spot: 'hall' });
  await tap(findAt(page, 0));
  await page.clock.runFor(2500);
  await expect(purse(page)).toHaveText('101');
  expect((await during(page, 1000)).frames).toBe(0);
  await expect(page.locator('#school .school-pointer').first(), 'the pointers are back').toBeVisible();
  if (isMobile) await goIn(page).tap();
  else await page.keyboard.press('Enter');
  await page.clock.runFor(500);
  await expect(room(page).locator('.school-game[data-slug="english-animals"]')).toBeVisible();
});

for (const what of ['the map', 'a dialog'])
  test(`${what} opens while he runs to a coin: the coin is his all the same`, async ({ page, tap }) => {
    await start(page, 'c@pond c@lab', { spot: 'stadium' });
    await tap(findAt(page, 0));
    await page.clock.runFor(300);
    expect(await coins(page), 'he is on his way').toBe(100);
    if (what === 'the map') {
      await tap(hud(page, 'map'));
      await expect(page.locator('#school .school-map')).toBeVisible();
      await page.keyboard.press('Escape');
    } else {
      await page.evaluate(() => document.getElementById('ask-dialog').showModal());
      await page.clock.runFor(1000);
      await page.evaluate(() => document.getElementById('ask-dialog').close());
      await page.waitForTimeout(50); // the event «close» is a real one
    }
    await page.clock.runFor(1500);
    expect(await coins(page)).toBe(101);
    await expect(findAt(page, 0)).toHaveCount(0);
  });

test('a run to a door takes the coins on its way and opens the door; a gift that is ready stays', async ({ page, tap }) => {
  await start(page, 'c@swings g@stadium@coach-simon c@pond c@ark', { spot: 'stadium', ready: 'coach-simon' });
  await tap(door(page, 'horreo'));
  await page.clock.runFor(2500);
  await expect(room(page).locator('.school-game[data-slug="cultura-asturiana"]')).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(await got(page)).toEqual({ 0: 'c', 2: 'c' });
  expect(await coins(page)).toBe(102);
  await page.keyboard.press('Escape');
  await expect(room(page)).toHaveCount(0);
  await expect(findAt(page, 'g')).toHaveCount(1);
});

test('reduced motion: he takes what lies in the place he stops at', async ({ page, isMobile }) => {
  await start(page, 'c@lab c@english', { spot: 'math', motion: false }); // side by side on the first floor
  await walk(page, isMobile, 'right', 50); // one press = the next place; the coin lies behind the point where he stops
  await expect(purse(page)).toHaveText('101');
  expect(await got(page)).toEqual({ 0: 'c' });
  await expect(finds(page)).toHaveCount(1);
});

test('a coin that was taken in another tab is gone here too', async ({ page }) => {
  await start(page, 'c@swings c@pond', { spot: 'stadium' });
  await page.evaluate((day) => KF.takeFind(`${day}/0`), DAY); // the school hears of it as of any change
  await page.clock.runFor(100);
  await expect(findAt(page, 0)).toHaveCount(0);
  await expect(findAt(page, 1)).toHaveCount(1);
});

test('at midnight UTC the coins that were left give way to those of the new day, without a reload', async ({ page }) => {
  await start(page, 'c@lab c@pond', { spot: 'hall', time: `${DAY}T23:59:00Z` });
  await expect(finds(page)).toHaveCount(2);
  await page.clock.runFor(90_000);
  const ids = await finds(page).evaluateAll((all) => all.map(({ dataset }) => dataset.find.split('/')[0]));
  expect(ids.length).toBeGreaterThanOrEqual(3);
  expect(new Set(ids)).toEqual(new Set(['2026-10-21']));
  expect(await coins(page), 'nothing is lost, nothing is paid').toBe(100);
});

// ---------- gifts ----------

const gift = 'g@stadium@coach-simon c@pond';

test('a gift that waits: a bubble names its game, the button leads there; nothing is taken', async ({ page, tap }) => {
  await start(page, gift, { spot: 'horreo' });
  await tap(findAt(page, 'g'));
  await page.clock.runFor(2500);
  await expect(bubble(page)).toHaveCount(1);
  await expect(bubble(page)).toHaveAttribute('data-kind', 'gift');
  const title = await page.evaluate(() => KF.siteGames().find(({ slug }) => slug === 'coach-simon').title);
  await expect(bubble(page).locator('.school-bubble-text')).toContainText(title);
  await expect(bubble(page).locator('.school-bubble-go')).toHaveAttribute('data-to', 'stadium');
  await expect(room(page)).toHaveCount(0);
  await expect(findAt(page, 'g')).toHaveCount(1);
  await tap(bubble(page).locator('.school-bubble-go'));
  await page.clock.runFor(2000);
  await expect(room(page).locator('.school-game[data-slug="coach-simon"]')).toBeVisible();
  await expect(bubble(page)).toHaveCount(0);
  expect(await got(page)).toEqual({ 1: 'c' }); // the pond was on his way
  expect(await page.evaluate(() => Object.keys(KF.get().cards).length)).toBe(0);
});

test('on foot: he stops at a gift that waits and hears about it once', async ({ page, isMobile }) => {
  await start(page, gift, { spot: 'stadium' });
  const target = await findAt(page, 'g').evaluate((el) => {
    const canvas = document.querySelector('.school-scene > canvas');
    return (
      (Number.parseFloat(el.style.left) + Number.parseFloat(el.style.width) / 2) / (Number.parseFloat(canvas.style.width) / canvas.width)
    );
  });
  const [x] = await feet(page);
  await walk(page, isMobile, target > x ? 'right' : 'left', (Math.abs(target - x) / 118) * 1000);
  await expect(bubble(page)).toHaveAttribute('data-kind', 'gift');
  await page.clock.runFor(12_000);
  await expect(bubble(page)).toHaveCount(0);
  await walk(page, isMobile, 'left', 30); // he only shifts from one foot to the other
  await expect(bubble(page), 'only once').toHaveCount(0);
  expect(await got(page)).toEqual({});
});

test('after a round of its game the gift is his: a new card, shown in a window', async ({ page, tap }) => {
  await start(page, gift, { spot: 'horreo' });
  await page.evaluate(() => {
    KF.roundStart('coach-simon');
    KF.finishGame('coach-simon', { score: 0, max: 10 });
  });
  await page.clock.runFor(100);
  const before = await coins(page);
  await tap(findAt(page, 'g'));
  await page.clock.runFor(4000);
  const card = page.locator('dialog[open][data-gift][data-card]');
  await expect(card).toBeVisible();
  const taken = (await got(page)).g;
  expect(taken).toMatch(/^(cards|creatures|starwars):.+/);
  const [collection, id] = taken.split(':');
  await expect(card).toHaveAttribute('data-card', id);
  expect(await page.evaluate(([key, one]) => KF.get()[key][one], [collection, id])).toBe(1);
  expect(await coins(page), 'a card, no coins but the one of the pond').toBe(before + 1);
  await expect(room(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.clock.runFor(500);
  await expect(findAt(page, 'g')).toHaveCount(0);
  const from = await feet(page);
  await page.keyboard.down('ArrowRight');
  await page.clock.runFor(500);
  await page.keyboard.up('ArrowRight');
  expect(await feet(page), 'he can walk on').not.toEqual(from);
});

test('two gifts that are ready lie in one place: a walk takes one, the second one after its window is closed', async ({
  page,
  tap,
  isMobile,
}) => {
  await page.addInitScript(
    ([before, day]) => {
      const gift = (slug) => ({ set: `g@stadium@${slug}`, got: {}, ready: slug });
      const finds = { [before]: gift('goalkeeper'), [day]: gift('coach-simon') };
      sessionStorage.setItem('kf-progress-test', JSON.stringify({ v: 1, coins: 100, finds }));
    },
    ['2026-10-19', DAY],
  );
  await school(page, { spot: 'stadium' });
  await expect(finds(page)).toHaveCount(2);
  const card = page.locator('dialog[open][data-gift][data-card]');
  const cards = () => page.evaluate(() => Object.values(KF.get().finds).flatMap(({ got: { g } }) => (g ? [g.split(':')[1]] : [])));
  await walk(page, isMobile, 'right', 1500);
  await page.clock.runFor(3000);
  await expect(card).toBeVisible();
  const [first, ...more] = await cards();
  expect(more, 'one at a time').toEqual([]);
  await expect(card).toHaveAttribute('data-card', first);
  await expect(finds(page)).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await page.clock.runFor(500);
  expect(await cards()).toEqual([first]);

  await tap(finds(page));
  await page.clock.runFor(4000);
  await expect(card).toBeVisible();
  const both = await cards();
  expect(both).toHaveLength(2);
  await expect(card).toHaveAttribute(
    'data-card',
    both.find((id) => id !== first),
  );
  await expect(finds(page)).toHaveCount(0);
});

// ---------- nothing in the way ----------

test('the map does not tell where the coins are: its picture is the same with and without them', async ({ page, context, tap }) => {
  const set = PLACES.map((place) => `c@${place}`).join(' ');
  const pictures = async (one, taken) => {
    await start(one, set, { got: taken, spot: 'hall', motion: false }); // or the ducks may swim differently
    await expect(finds(one)).toHaveCount(Object.keys(taken).length ? 0 : PLACES.length);
    if (one === page) await tap(hud(one, 'map'));
    else await hud(one, 'map').click();
    await expect(one.locator('#school .school-map')).toBeVisible();
    return one.locator('.school-map-picture').evaluateAll((all) => all.map((canvas) => canvas.toDataURL()));
  };
  const withCoins = await pictures(page, {});
  const other = await context.newPage();
  const without = await pictures(other, Object.fromEntries(PLACES.map((_, i) => [i, 'c'])));
  expect(withCoins.length).toBeGreaterThan(0);
  expect(withCoins.map((picture, i) => picture === without[i])).toEqual(withCoins.map(() => true));
  // and they are back on the scene
  await page.keyboard.press('Escape');
  await expect(finds(page)).toHaveCount(PLACES.length);
});

test('he stands still beside coins: no frames; the coins turn only while the player is here', async ({ page }) => {
  await start(page, 'c@stadium c@swings', { spot: 'stadium' });
  await page.locator('#school .school-next').dispatchEvent('pointerdown'); // the player is here
  const still = await during(page, 2000);
  expect(still.frames).toBe(0);
  expect(still.paints).toBeGreaterThan(0);
  await page.clock.runFor(20_000);
  expect(await during(page, 5000)).toMatchObject({ frames: 0, paints: 0 });
});

test('reduced motion: the coins do not turn', async ({ page }) => {
  await start(page, 'c@stadium c@swings', { spot: 'stadium', motion: false });
  expect(await during(page, 3000)).toMatchObject({ frames: 0, paints: 0 });
});

for (const [width, height, touch] of [
  [1280, 650, false],
  [1366, 657, false],
  [360, 640, true],
  [844, 390, true],
  [820, 1180, true],
  [1180, 820, true],
])
  test(`${width}x${height}: a coin is easy to hit and leaves the middle of every door and resident free`, async ({ page, isMobile }) => {
    test.skip(isMobile !== touch, touch ? 'touch screens' : 'laptops');
    await page.setViewportSize({ width, height });
    await start(page, PLACES.map((place) => `c@${place}`).join(' '), { spot: 'hall' });
    await expect(finds(page)).toHaveCount(PLACES.length);
    const bad = await page.evaluate(() => {
      const wrong = [];
      const rect = (el) => el.getBoundingClientRect();
      for (const button of document.querySelectorAll('.school-find')) {
        const r = rect(button);
        if (r.width < 47.9 || r.height < 47.9) wrong.push(`${button.dataset.find} is ${r.width} × ${r.height}`);
        for (const other of document.querySelectorAll('.school-door, .school-resident')) {
          const d = rect(other);
          const [x, y] = [d.x + d.width / 2, d.y + d.height / 2];
          if (x > r.left && x < r.right && y > r.top && y < r.bottom)
            wrong.push(
              `${button.dataset.find} lies over the middle of ${other.className} ${other.dataset.place || other.dataset.resident}`,
            );
        }
      }
      return wrong;
    });
    expect(bad).toEqual([]);
  });

test('the keyboard never stops at a coin', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a keyboard');
  await start(page, PLACES.map((place) => `c@${place}`).join(' '), { spot: 'hall' });
  const onFind = () => page.evaluate(() => !!document.activeElement?.closest('.school-find'));
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    expect(await onFind(), `Tab ${i + 1}`).toBe(false);
  }
  await page.keyboard.press('Escape');
  await findAt(page, PLACES.indexOf('english')).click();
  expect(await onFind(), 'after a click').toBe(false);
  await page.clock.runFor(2500);
  await expect(purse(page)).not.toHaveText('100');
  expect(await onFind()).toBe(false);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('Enter'); // means the place he stands at
  await page.clock.runFor(500);
  await expect(room(page)).toBeVisible();
});

test('es: a coin, a gift and its bubble have no Cyrillic', async ({ page, tap }) => {
  await start(page, gift, { spot: 'horreo', lang: 'es' });
  await expect(findAt(page, 'g')).toHaveAccessibleName(/\S/);
  await expect(findAt(page, 1)).toHaveAccessibleName(/\S/);
  await tap(findAt(page, 'g'));
  await page.clock.runFor(2500);
  await expect(bubble(page)).toHaveAttribute('data-kind', 'gift');
  await expect(bubble(page).locator('.school-bubble-text')).toHaveAttribute('lang', 'es');
  await expectNoCyrillic(page, 'coins and gifts');
});
