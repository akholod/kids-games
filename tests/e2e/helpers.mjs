// Shared e2e helpers: deterministic Math.random, error-failing `page` fixture, page opening in test mode.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test as base, expect } from '@playwright/test';

export { expect };

// Fixed-seed PRNG (mulberry32), installed before any page script runs.
const seedScript = (seed) => {
  let s = seed >>> 0;
  Math.random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const keepList = () => {
  try {
    sessionStorage.setItem('kf-home-list', '1');
  } catch {} // about:blank and other pages without a storage
};

export const test = base.extend({
  seed: [20260101, { option: true }],

  // The first view is the school «Моя школа» (KF.HOME_ON); the specs of the catalog need the old list of games: every spec gets it
  // through the page's own switch (`?home=list` keeps the same key). `test.use({ home: 'school' })` leaves the page alone (school.spec).
  home: ['list', { option: true }],

  // A RegExp of the console errors a test causes on purpose (a file that does not load); every other error still fails it.
  expectedErrors: [null, { option: true }],

  // Touch projects tap, the laptop clicks.
  tap: async ({ hasTouch }, use) => {
    await use((locator) => (hasTouch ? locator.tap() : locator.click()));
  },

  // Every test fails on any uncaught page error or console error, and starts from a seeded Math.random.
  page: async ({ page, seed, home, expectedErrors }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console: ${m.text()} (${m.location().url})`);
    });
    await page.addInitScript(seedScript, seed);
    if (home === 'list') await page.addInitScript(keepList);
    // Proving a test red: KF_E2E_SWAP='shared/kf.js=/tmp/kf-broken.js,games/x/game.js=/tmp/y.js' serves scratch copies instead.
    for (const pair of (process.env.KF_E2E_SWAP || '').split(',').filter(Boolean)) {
      const [file, path] = pair.split('=');
      await page.route(`**/${file}`, (r) => r.fulfill({ path, contentType: path.endsWith('.css') ? 'text/css' : 'text/javascript' }));
    }
    // No «what's new» dialog in the other specs (its dates move with the calendar); news.spec.mjs routes its own entries.
    await page.route('**/shared/news.js', (r) => r.fulfill({ contentType: 'application/javascript', body: 'window.KF_NEWS = [];' }));
    await use(page);
    expect(
      errors.filter((error) => !expectedErrors?.test(error)),
      'page errors / console errors',
    ).toEqual([]);
  },
});

// Opens a page of the site in parents' test mode (per-tab sandbox, 100 coins); lang 'es' forces Spanish.
export const open = async (page, path = '/', { lang } = {}) => {
  const q = lang ? `?parent&lang=${lang}` : '?parent';
  await page.goto(path + q);
  await page.evaluate(() => document.fonts.ready);
};

// shared/kf.js with the Star Wars collection back in 'beta' (?parent only), to check the gate after the release.
// Built from the KF_E2E_SWAP copy when there is one. Call before opening the page.
export const routeStarwarsBeta = async (page) => {
  const swap = (process.env.KF_E2E_SWAP || '').split(',').find((p) => p.startsWith('shared/kf.js='));
  const src = fs.readFileSync(swap ? swap.split('=')[1] : fileURLToPath(new URL('../../shared/kf.js', import.meta.url)), 'utf8');
  const status = /const STARWARS_STATUS = [^\n]*;/;
  expect(src, 'STARWARS_STATUS line in shared/kf.js').toMatch(status);
  const body = src.replace(status, "const STARWARS_STATUS = 'beta';");
  await page.route('**/shared/kf.js', (r) => r.fulfill({ contentType: 'text/javascript', body }));
};

export const coins = (page) => page.evaluate(() => KF.get().coins);

// ---------- round purse (.pi/plan-round-purse.md): a round's coins wait in memory and reach the wallet at its paying finish ----------

// Payable coins of the open round (0 without one). coins(page) stays the wallet only.
export const purse = (page) => page.evaluate(() => KF.round()?.coins ?? 0);
export const openRound = (page) => page.evaluate(() => KF.round());
// Today's raw budget units of a game (the daily cap ledger).
export const budgetUnits = (page, slug) => page.evaluate((s) => KF.get().earned?.[new Date().toISOString().slice(0, 10)]?.[s] ?? 0, slug);

// Uses `n` units of today's budget of `slug` (as earlier rounds would have), without a finish or a wallet change:
// an ordinary round consumes the budget at answer time, and leaving it does not give the budget back.
export const spendBudget = (page, slug, n) =>
  page.evaluate(
    ([s, k]) => {
      KF.roundStart(s);
      const gain = KF.earn(s, k);
      KF.roundAbandon();
      return gain;
    },
    [slug, n],
  );

// Records every 'purse' event (open purse + the wallet at that moment) and every 'settle' receipt from now on.
export const trackRound = (page) =>
  page.evaluate(() => {
    const log = { purse: [], settle: [] };
    window.__purseLog = log;
    KF.on('purse', (s) => log.purse.push({ coins: s ? s.coins : null, wallet: KF.get().coins }));
    KF.on('settle', (r) => log.settle.push({ ...r }));
  });
export const roundLog = (page) => page.evaluate(() => window.__purseLog);

// The tracked round(s) since trackRound: the purse grew to `held` with the wallet untouched (`wallet0`),
// one settlement credited `credited` (purse + bonus) once, and no purse is left.
export const expectSettledOnce = async (page, { wallet0, held, credited }) => {
  const log = await roundLog(page);
  const open = log.purse.filter((e) => e.coins !== null);
  expect(open.length, 'the purse changed during play').toBeGreaterThan(0);
  expect([...new Set(open.map((e) => e.wallet))], 'the wallet while the purse was open').toEqual([wallet0]);
  expect(open.at(-1).coins, 'the purse at the finish').toBe(held);
  expect(log.settle, 'one settlement').toHaveLength(1);
  expect(log.settle[0]).toMatchObject({ credited, walletBefore: wallet0, coins: wallet0 + credited });
  expect(await coins(page)).toBe(wallet0 + credited);
  expect(await openRound(page), 'no purse after the finish').toBeNull();
};

// The one way back of a page with the school's look (KG-24): to the school, or out of a screen inside the page (KFUI.setBack).
export const backButton = (page) => page.locator('.site-header a.kf-back');
/** The button ignores the second press of a double one: 0.4 s after it left a screen (shared/kf-ui.js). Before the next press on purpose. */
export const notDouble = (page) => page.waitForTimeout(450);
// Its words when it leads to the school, by the language of the site.
export const TO_SCHOOL = { uk: 'До школи', es: 'Al cole' };
/** home/pixel.js that writes the words of every picture on its canvas: `data-words`, the lines of the sign. */
export const readableSigns = (page) =>
  page.route(/\/home\/pixel\.js$/, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `import { Pixels as Real } from '/home/pixel.js?real';
        export * from '/home/pixel.js?real';
        export class Pixels extends Real {
          text(words, ...rest) { (this.lines ||= []).push(words); return super.text(words, ...rest); }
          toCanvas(...options) { const canvas = super.toCanvas(...options); canvas.dataset.words = (this.lines || []).join(' '); return canvas; }
        }`,
    }),
  );
// The shared «Вийти з матчу?» dialog (KFUI.confirmLeave).
export const leaveDialog = (page) => page.locator('dialog.kf-leave');
// Two keys within one frame, faster than any hand. (1) A focused button that has just been hidden keeps the focus until the next frame:
// Enter would press it. (2) A dialog is closed at once, but its `close` event, where the page takes the answer, comes a moment later.
export const focusSettled = (page) => page.waitForFunction(() => document.activeElement?.checkVisibility() ?? true);
/** Closes the dialog with `act` and waits for its `close` event. */
export const closing = async (dialog, act) => {
  await dialog.evaluate((d) => {
    window.__closed = new Promise((done) => d.addEventListener('close', () => done(true), { once: true }));
  });
  await act();
  await dialog.page().evaluate(() => window.__closed);
};
export const pursePill = (page) => page.locator('.site-header .kf-purse');
export const record = (page, slug) => page.evaluate((s) => KF.get().games[s] || null, slug);

// Visible text (and label attributes) with Cyrillic, outside the shared parent test-mode banner.
export const visibleCyrillic = (page) =>
  page.evaluate(() => {
    const re = /[\u0400-\u04FF]/;
    const found = [];
    const visible = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || !re.test(n.nodeValue) || el.closest('script,style,template,.kf-test-ribbon')) continue;
      if (visible(el)) found.push(n.nodeValue.trim().slice(0, 80));
    }
    for (const el of document.querySelectorAll('[aria-label],[title],[placeholder],[alt]')) {
      if (el.closest('.kf-test-ribbon') || !visible(el)) continue;
      for (const a of ['aria-label', 'title', 'placeholder', 'alt']) {
        const v = el.getAttribute(a);
        if (v && re.test(v)) found.push(`@${a}: ${v.slice(0, 80)}`);
      }
    }
    if (re.test(document.title)) found.push(`<title>: ${document.title}`);
    return found;
  });

export const expectNoCyrillic = async (page, label = '') => {
  expect(await visibleCyrillic(page), `Cyrillic on the Spanish site ${label}`).toEqual([]);
};
