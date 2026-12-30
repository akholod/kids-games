// KG-24: the school's look on the pages of the games: the header (one way back, the title on a sign), nothing wider than the screen, the
// stations above the fold, the start button in one place. Expected values: .pi/plan-restyle.md. What the button does: back-button.spec.
import { test, expect, open, backButton, readableSigns, TO_SCHOOL } from './helpers.mjs';

/** The island has a header of its own (its town is the whole screen): only the way back is the same. */
const ISLAND = 'island';
const SIZES = [
  [1366, 657],
  [1280, 650],
  [815, 240],
  [392, 685],
  [360, 560],
];
const slugsOf = (page) => page.evaluate(() => KF.siteGames().map(({ slug }) => slug));

const header = (page) =>
  page.evaluate(() => {
    const backs = [...document.querySelectorAll('a.kf-back')];
    const r = backs[0]?.getBoundingClientRect();
    const h1 = document.querySelector('main h1');
    const board = document.querySelector('.kf-board');
    const plain = (text) =>
      (text || '')
        .replace(/\p{Extended_Pictographic}|\u{FE0F}/gu, '')
        .replace(/\s+/g, '')
        .toLocaleUpperCase('uk');
    return {
      backs: backs.length,
      size: r ? Math.min(r.width, r.height) : 0,
      href: backs[0] ? new URL(backs[0].href).pathname : '',
      old: document.querySelectorAll('.site-header .brand, .back-link, .game-top').length,
      title: plain(h1?.textContent),
      isTitleRead: !!h1?.checkVisibility() && !h1.closest('[aria-hidden=true], [hidden]'),
      isBoardSilent: board?.getAttribute('aria-hidden') === 'true',
      sign: plain(board?.querySelector('canvas')?.dataset.words ?? board?.textContent),
    };
  });

/** What sticks out at the sides of the screen. */
const wider = (page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    const out = [...document.querySelectorAll('.site-header :is(a, button, .coin-pill, .kf-sign)')]
      .filter((el) => el.checkVisibility())
      .filter((el) => el.getBoundingClientRect().left < 0 || el.getBoundingClientRect().right > innerWidth + 0.5)
      .map((el) => el.className);
    return { page: Math.max(0, scrollWidth - clientWidth), out };
  });

for (const lang of ['uk', 'es'])
  test(`${lang}: every game has one way back to the school, its title on the sign and nothing wider than the screen`, {
    tag: '@laptop',
  }, async ({ page }) => {
    test.setTimeout(150_000);
    await readableSigns(page);
    await open(page, '/', { lang });
    const slugs = await slugsOf(page);
    expect(slugs.length).toBeGreaterThanOrEqual(18);
    expect(slugs).toContain(ISLAND);
    const bad = [];
    for (const slug of slugs) {
      await page.setViewportSize({ width: 1366, height: 657 });
      await open(page, `/games/${slug}/`, { lang });
      if (slug === ISLAND) {
        const back = page.locator('#isl-back');
        await expect(back).toHaveAccessibleName(TO_SCHOOL[lang]);
        expect(await back.evaluate((a) => new URL(a.href).pathname)).toBe('/');
      } else {
        await expect(backButton(page), slug).toHaveAccessibleName(TO_SCHOOL[lang]);
        await expect(page.locator('.kf-board .kf-sign'), slug).toBeVisible();
        const { title, sign, size, ...rest } = await header(page);
        expect(rest, slug).toEqual({ backs: 1, href: '/', old: 0, isTitleRead: true, isBoardSilent: true });
        expect(title, slug).not.toBe('');
        expect(sign, `${slug}: the sign`).toBe(title);
        expect(size, `${slug}: the button`).toBeGreaterThanOrEqual(44);
      }
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        const { page: more, out } = await wider(page);
        if (more > 0 || out.length) bad.push(`${slug} at ${width}x${height}: ${more} px wider, ${out}`);
        if (slug === ISLAND) continue;
        const { size } = await header(page);
        if (size < 44) bad.push(`${slug} at ${width}x${height}: the button is ${size} px`);
      }
    }
    expect(bad).toEqual([]);
  });

test.describe('without home/pixel.js', () => {
  test.use({ expectedErrors: /pixel\.js/ });
  test('the sign is plain text, nothing breaks', { tag: '@laptop' }, async ({ page }) => {
    await page.route('**/home/pixel.js', (route) => route.fulfill({ status: 404, body: 'not found' }));
    for (const [slug, title] of [
      ['penalty-multiply', 'Пенальті-множення'],
      ['math-exam', 'Examen de mates'],
      ['sociales-planeta', 'El planeta donde vivimos'],
    ]) {
      await open(page, `/games/${slug}/`);
      await expect(page.locator('.kf-board .kf-sign.is-text')).toHaveText(title);
      await expect(page.locator('.kf-board canvas')).toHaveCount(0);
      await expect(backButton(page)).toHaveAccessibleName(TO_SCHOOL.uk);
    }
  });
});

test('1366x657: the hub of every unit shows at least two full rows of stations without a scroll', { tag: '@laptop' }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 657 });
  await open(page, '/');
  const rows = {};
  for (const slug of await slugsOf(page)) {
    if (slug === ISLAND) continue;
    await open(page, `/games/${slug}/`);
    const found = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll('#exam-root #stations .station')].map((el) => el.getBoundingClientRect());
      const tops = [...new Set(tiles.map((r) => Math.round(r.top)))];
      const isWhole = (top) => tiles.every((r) => Math.round(r.top) !== top || (r.top >= 0 && r.bottom <= innerHeight));
      return tiles.length ? tops.filter(isWhole).length : null;
    });
    if (found !== null) rows[slug] = found;
  }
  expect(Object.keys(rows).length, 'all units on the exam engine').toBe(13);
  expect(Object.entries(rows).filter(([, count]) => count < 2)).toEqual([]);
});

const SIMPLE = ['penalty-multiply', 'column-math', 'goalkeeper', 'football-quiz', 'coach-simon'];
for (const [width, height] of [
  [1366, 657],
  [1280, 800],
  [392, 685],
])
  test(`${width}x${height}: one start button, of the same size and in the same place, in every simple game`, { tag: '@laptop' }, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const places = {};
    for (const slug of SIMPLE) {
      await open(page, `/games/${slug}/`);
      const start = page.locator('.kf-start').filter({ visible: true });
      await expect(start, slug).toHaveCount(1);
      places[slug] = await start.evaluate((el) => {
        const r = el.getBoundingClientRect();
        // a phone: fixed at the bottom of the screen; a laptop: in the corner of the board
        const isFixed = getComputedStyle(el).position === 'fixed';
        const board = isFixed ? { right: innerWidth, bottom: innerHeight } : el.closest('.kf-panel').getBoundingClientRect();
        const isOnTop = el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        return { isFixed, isOnTop, at: [r.width, r.height, board.right - r.right, board.bottom - r.bottom].map(Math.round) };
      });
    }
    const [first] = SIMPLE;
    for (const slug of SIMPLE) {
      const { isFixed, isOnTop, at } = places[slug];
      expect({ isFixed, isOnTop }, slug).toEqual({ isFixed: width < 620, isOnTop: true });
      at.forEach((px, i) =>
        expect(Math.abs(px - places[first].at[i]), `${slug}: ${at}, ${first}: ${places[first].at}`).toBeLessThanOrEqual(3),
      );
    }
  });
