// The site as an app (backlog KG-6): icon, manifest, the hint for the parents, and a new version for a page left open.
import { test, expect, open } from './helpers.mjs';

const VERSION = (id) => `window.KF_SITE = { lang: 'uk', version: '${id}' };\ndocument.documentElement.dataset.site = 'uk';\n`;

test('the home page has a manifest and icons that load', { tag: '@laptop' }, async ({ page }) => {
  await open(page, '/');
  const links = await page
    .locator('link[rel=manifest], link[rel=icon], link[rel=apple-touch-icon]')
    .evaluateAll((all) => all.map((l) => l.href));
  expect(links).toHaveLength(3);
  for (const url of [...links, new URL('/favicon.ico', page.url()).href]) expect((await page.request.get(url)).ok(), url).toBe(true);
});

const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Tab) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Safari/537.36';
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Safari/537.36';
for (const [name, userAgent, hasTouch, uk, es] of [
  ['iPad', IPAD, true, 'На Початковий екран', 'Añadir a pantalla de inicio'],
  ['Android', ANDROID, true, 'Встановити додаток', 'Instalar aplicación'],
  ['laptop', LINUX, false, 'Chrome або Edge', 'Chrome o Edge'],
])
  test.describe(name, () => {
    test.use({ userAgent, hasTouch });
    test('the parents’ section says how to put the icon on the screen of this device', { tag: '@laptop' }, async ({ page, tap }) => {
      // a real iPad has 5; the emulation always says 1
      if (hasTouch) await page.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }));
      await open(page, '/');
      await tap(page.locator('.parents summary').first());
      await expect(page.locator('#app-help')).toBeVisible();
      await expect(page.locator('#app-text')).toContainText(uk);
      await open(page, '/', { lang: 'es' });
      await expect(page.locator('#app-text')).toContainText(es);
      expect(await page.locator('#app-help').textContent()).not.toMatch(/[\u0400-\u04FF]/);
    });
  });

/** The page goes to the background and comes back after some minutes. */
const away = async (page, minutes) => {
  const hide = (hidden) =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  await page.clock.fastForward(minutes * 60_000);
  await hide(false);
};

test('a page left open: a newer version starts it again, but not after a short break, without one, or over a dialog', {
  tag: '@laptop',
}, async ({ page }) => {
  let version = 'v1';
  let asked = 0;
  await page.route('**/shared/site.js', (route) => {
    asked++;
    return route.fulfill({ contentType: 'text/javascript', body: VERSION(version) });
  });
  await page.clock.install();
  await open(page, '/');
  await page.evaluate(() => {
    window.__same = true;
  });
  const same = () => page.evaluate(() => window.__same === true);
  asked = 0;
  version = 'v2';
  await away(page, 5);
  await page.waitForTimeout(300);
  expect([asked, await same()]).toEqual([0, true]);

  version = 'v1';
  await away(page, 11);
  await expect.poll(() => asked).toBe(1);
  await page.waitForTimeout(300);
  expect(await same()).toBe(true);

  version = 'v2';
  await page.evaluate(() => document.getElementById('login-dialog').showModal());
  await away(page, 11);
  await expect.poll(() => asked).toBe(2);
  await page.waitForTimeout(300);
  expect(await same()).toBe(true);
  await page.evaluate(() => document.getElementById('login-dialog').close());

  await away(page, 11);
  // the page starts again: the old context may be gone in the middle of a question
  await expect.poll(() => page.evaluate(() => [window.__same === true, KF_SITE.version]).catch(() => null)).toEqual([false, 'v2']);
});

test('the bar over the page: the sky over the school (day, evening), green over the album', async ({ page, tap }) => {
  const bar = () => page.evaluate(() => document.querySelector('meta[name="theme-color"]').content);
  await page.clock.setFixedTime(new Date(2026, 9, 6, 12));
  await open(page, '/');
  const green = await bar(); // the list keeps the colour of the page
  await page.goto('/?home=school');
  await expect(page.locator('html')).toHaveAttribute('data-home', 'school');
  expect(await bar()).toBe('#6cc8ee');
  await tap(page.locator('[data-hud=album]'));
  expect(await bar()).toBe(green);
  await page.clock.setFixedTime(new Date(2026, 9, 6, 21));
  await tap(page.locator('.home-back'));
  await expect.poll(bar).toBe('#1b1830');
});
