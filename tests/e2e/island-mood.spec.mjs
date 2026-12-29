// «Острів знань», games/island/, stage 3: evening and winter by the clock of the device, and the page for everyone once it is released.
// Requirement: .pi/plan-island-3.md. The way through the school: school.spec.mjs; the sounds: sounds.spec.mjs; the rules of the calendar
// itself: tests/unit/school-places.test.mjs. Proving red: KF_E2E_SWAP='games/island/game.js=/tmp/x.js' (helpers.mjs).
import { test, expect, expectNoCyrillic } from './helpers.mjs';
import { routeGames } from './school-helpers.mjs';

test.use({ timezoneId: 'Europe/Madrid' });

const TOWN = {
  v: 1,
  things: { h7: 'house:0:0:0', w1: 'road:0:1:0' },
  offers: {},
  thanked: { 'h7:road': 1 },
  levels: { 3: 1 },
  days: {},
};
/** Only mathematics was played: «play» starts a round at once. */
const MATH = { 'column-math': { days: { '2026-10-19': { 'mul-7': { r: 0, s: 0, w: 1, lw: 9 } } }, ex: {} } };

const isl = (page) => page.locator('#isl');
const main = (page) => page.locator('#isl-main');
const ready = (page) => expect(isl(page)).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
const openTown = async (page, query = '&view=2d') => {
  await page.addInitScript(
    (text) => sessionStorage.setItem('kf-progress-test', text),
    JSON.stringify({ v: 1, coins: 9, mistakes: MATH, gameData: { island: TOWN } }),
  );
  await page.goto(`/games/island/?parent${query}`);
  await ready(page);
};
/** The clock of the device, in Spain. */
const setTime = (page, text) => page.clock.setFixedTime(new Date(text));
/** The child comes back to the page at this time. */
const comeBack = async (page, text) => {
  await setTime(page, text);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
};
const mood = (page) => isl(page).evaluate((el) => `${el.dataset.light}, snow ${el.dataset.snow}`);

/** What is seen in the middle of the island: how light it is (0–255) and the share of nearly white points. */
const glance = async (page) => {
  const box = await page.locator('.isl-canvas').boundingBox();
  const clip = { x: box.x + box.width / 2 - 100, y: box.y + box.height / 2 - 60, width: 200, height: 120 };
  const png = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [image.width, image.height];
    const c = canvas.getContext('2d');
    c.drawImage(image, 0, 0);
    const points = c.getImageData(0, 0, image.width, image.height).data;
    let [sum, white] = [0, 0];
    for (let i = 0; i < points.length; i += 4) {
      sum += points[i] + points[i + 1] + points[i + 2];
      if (Math.min(points[i], points[i + 1], points[i + 2]) > 200) white++;
    }
    return { light: sum / (points.length / 4) / 3, white: white / (points.length / 4) };
  }, png);
};

/** The same when everything is painted anew: the drawn island does it piece by piece. */
const look = async (page) => {
  await page.waitForFunction(() => KFIsland.view.still(), null, { timeout: 15_000 });
  return glance(page);
};

// ---------- by the clock ----------

test('evening from 20 to 7, snow from 1 December to 15 February, whenever the child comes back', { tag: '@laptop' }, async ({ page }) => {
  await setTime(page, '2026-10-20T19:59:00+02:00');
  await openTown(page);
  expect(await mood(page)).toBe('day, snow off');
  for (const [time, expected] of [
    ['2026-10-20T20:00:00+02:00', 'evening, snow off'],
    ['2026-10-21T06:59:00+02:00', 'evening, snow off'],
    ['2026-10-21T07:00:00+02:00', 'day, snow off'],
    ['2026-11-30T12:00:00+01:00', 'day, snow off'],
    ['2026-12-01T12:00:00+01:00', 'day, snow on'],
    ['2027-02-15T21:00:00+01:00', 'evening, snow on'],
    ['2027-02-16T12:00:00+01:00', 'day, snow off'],
  ]) {
    await comeBack(page, time);
    expect(await mood(page), time).toBe(expected);
  }
});

test('opened in a winter evening: dark and white from the first picture', { tag: '@laptop' }, async ({ page }) => {
  await setTime(page, '2026-12-28T20:30:00+01:00');
  await openTown(page);
  expect(await mood(page)).toBe('evening, snow on');
});

test('it gets dark by itself within a minute, without coming back', { tag: '@laptop' }, async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-20T19:59:00+02:00') });
  await openTown(page);
  expect(await mood(page)).toBe('day, snow off');
  await page.clock.runFor(125_000);
  expect(await mood(page)).toBe('evening, snow off');
});

test('a change waits for the end of a running round', { tag: '@laptop' }, async ({ page, tap }) => {
  await setTime(page, '2026-10-20T19:59:00+02:00');
  await openTown(page);
  await tap(main(page));
  await expect(isl(page)).toHaveAttribute('data-mode', 'round', { timeout: 15_000 });
  await comeBack(page, '2026-10-20T20:00:00+02:00');
  expect(await mood(page)).toBe('day, snow off');
  await tap(page.locator('.play-quit')); // nothing won yet: no question
  await expect(isl(page)).toHaveAttribute('data-mode', 'island');
  expect(await mood(page)).toBe('evening, snow off');
});

test('?light and ?snow for a parent, against the clock', { tag: '@laptop' }, async ({ page }) => {
  await setTime(page, '2026-12-28T21:00:00+01:00');
  await openTown(page, '&view=2d&light=day&snow=off');
  expect(await mood(page)).toBe('day, snow off');
  await setTime(page, '2026-06-20T12:00:00+02:00');
  await openTown(page, '&view=2d&light=evening&snow=on');
  expect(await mood(page)).toBe('evening, snow on');
});

test('drawn → 3D → drawn: the look is really there and stays', async ({ page, hasTouch }) => {
  await setTime(page, '2026-10-20T12:00:00+02:00');
  await openTown(page, '&view=2d&quality=0');
  const views = hasTouch ? ['2d'] : ['2d', '3d', '2d']; // software WebGL: once is enough
  for (const [i, kind] of views.entries()) {
    // comes into the next view with the look of the last one: a winter evening
    await page.evaluate((name) => KFIsland.show(name), kind);
    await expect(page.locator('#isl-view')).toHaveAttribute('data-kind', kind, { timeout: 15_000 });
    const kept = i ? await look(page) : null;
    await comeBack(page, '2026-10-20T12:00:00+02:00');
    const day = await look(page);
    await comeBack(page, '2026-12-20T12:00:00+01:00');
    const snow = await look(page);
    await comeBack(page, '2026-12-20T21:00:00+01:00');
    const night = await look(page);
    expect(night.light, `${kind}: dark`).toBeLessThan(snow.light * 0.8);
    expect(night.light, `${kind}: not black`).toBeGreaterThan(25);
    expect(snow.white, `${kind}: white`).toBeGreaterThan(day.white + 0.03);
    if (kept) expect(Math.abs(kept.light - night.light), `${kind}: kept from the other view`).toBeLessThan(10);
  }
});

// ---------- a bad connection ----------

test('three.js that hangs: after 12 s the drawn island comes, and a late answer changes nothing', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  let release = () => {};
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/shared/vendor/three.js', async (route) => {
    await gate;
    await route.fallback();
  });
  await page.clock.install({ time: new Date('2026-10-20T12:00:00+02:00') });
  await page.addInitScript(
    (text) => sessionStorage.setItem('kf-progress-test', text),
    JSON.stringify({ v: 1, coins: 9, gameData: { island: TOWN } }),
  );
  const asked = page.waitForRequest('**/shared/vendor/three.js');
  await page.goto('/games/island/?parent&view=3d&quality=0');
  await asked;
  await page.clock.runFor(10_000);
  await expect(isl(page)).toHaveAttribute('data-mode', 'loading');
  await page.clock.runFor(4_000);
  await expect(page.locator('#isl-view')).toHaveAttribute('data-kind', '2d');
  await expect(isl(page)).toHaveAttribute('data-reason', 'bundle');
  await ready(page);
  const loaded = page.waitForResponse('**/shared/vendor/three.js');
  release();
  await (await loaded).finished();
  await page.clock.runFor(1000);
  await expect(page.locator('#isl-view')).toHaveAttribute('data-kind', '2d');
  await expect(page.locator('.isl-canvas')).toHaveCount(1);
  await tap(main(page)); // and it works
  await expect(page.locator('#isl-choose, #isl-round:not([hidden])').first()).toBeVisible();
});

// ---------- released: the page of every child ----------

const KEY = 'kf-progress-v1';

for (const lang of ['uk', 'es'])
  test(`released (${lang}): a guest builds, it stays after a reload; no help of the test mode`, async ({ page, tap }) => {
    await setTime(page, '2026-06-20T12:00:00+02:00');
    await routeGames(page, { statuses: { island: 'ready' } });
    await page.goto(`/games/island/?view=2d&town=3&light=evening&snow=on&lang=${lang}`);
    await ready(page);
    expect(await page.evaluate(() => [KF.TEST_MODE, KF.lang, KF.auth.user ?? null])).toEqual([false, lang, null]);
    expect(await mood(page), 'the switches of a parent do nothing').toBe('day, snow off');
    const things = () => page.evaluate(() => ({ ...KF.gameData('island').things }));
    expect(await things(), 'no ready town').toEqual({});
    await tap(main(page)); // the house
    for (let i = 0; i < 4; i++) await tap(main(page));
    const town = await things();
    expect(Object.keys(town).sort()).toEqual(['start-house', 'start-road-1', 'start-road-2', 'start-road-3', 'start-road-4']);
    for (const value of Object.values(town)) expect(value).toMatch(/^(house|road):-?\d+:-?\d+:[0-3]$/);

    await page.reload();
    await ready(page);
    expect(await things()).toEqual(town);
    expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).gameData.island.things, KEY)).toEqual(town);
    expect(await page.evaluate(() => sessionStorage.getItem('kf-progress-test'))).toBeNull();

    await tap(main(page)); // nothing started, and no example history
    await expect(page.locator('#isl-none')).toBeVisible();
    await expect(page.locator('#isl-none h2')).toHaveText(lang === 'es' ? 'Primero, al cole' : 'Спершу — до школи');
    if (lang === 'es') await expectNoCyrillic(page, 'first to the school');
    expect(await page.evaluate(() => Object.keys(KF.get().mistakes ?? {}))).toEqual([]);
    await tap(page.locator('#isl-school'));
    await page.waitForURL((url) => url.pathname === '/');
  });

test('released: a child who has played before gets a round at once', { tag: '@laptop' }, async ({ page, tap }) => {
  await routeGames(page, { statuses: { island: 'ready' } });
  await page.goto('/');
  await page.evaluate(() => KF.mistake('column-math', 'mul-7', 'w'));
  await page.goto('/games/island/?view=2d');
  await ready(page);
  await tap(main(page)); // the house
  for (let i = 0; i < 4; i++) await tap(main(page));
  await expect(main(page)).toHaveText('Грати');
  await tap(main(page));
  await expect(isl(page)).toHaveAttribute('data-mode', 'round', { timeout: 15_000 });
  await expect(page.locator('.mix-count')).toHaveText('1/8');
});

test('announced as «soon»: nobody can open it, not even a parent', { tag: '@laptop' }, async ({ page }) => {
  await routeGames(page, { statuses: { island: 'soon' } });
  await page.goto('/games/island/?parent').catch(() => {}); // the page leaves while it loads
  await page.waitForURL((url) => url.pathname === '/');
});
