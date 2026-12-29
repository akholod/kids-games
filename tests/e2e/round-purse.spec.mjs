// Round purse across games (.pi/plan-round-purse.md): a round's coins wait in an in-memory purse shown beside the wallet,
// reach the wallet only at the paying finish; leaving (link, Esc, reload, back/forward) loses them, with a gentle warning
// on intentional exits («Грати далі ⚽» = default, Esc = stay). Per-game totals live in each game's spec and rewards.spec.mjs.
// Played on penalty-multiply with table ×7 only (7×2 / 7×3 / 7×10 pay half a coin, the rest a coin a goal).
import { test, expect, open, coins, purse, openRound, leaveDialog, pursePill } from './helpers.mjs';
import { chooseTables, playPenaltyRound } from './drivers.mjs';

const SLUG = 'penalty-multiply';
const wallet = (page) => page.locator('.site-header [data-kf-coins]');

/** Kicks once (right or wrong) and leaves the feedback up. */
const kick = async (page, tap, right = true) => {
  const [a, b] = (await page.textContent('#question')).match(/\d+/g).map(Number);
  const sel = right ? `#goal button[data-value="${a * b}"]` : `#goal button.target:not([data-value="${a * b}"])`;
  await tap(page.locator(sel).first());
  await expect(page.locator('#feedback button')).toBeVisible();
};

/** On the opened game: starts a ×7 round and scores until at least one whole coin waits in the purse. Returns the purse. */
const startWithCoin = async (page, tap) => {
  await chooseTables(page, [7]);
  await tap(page.locator('#start'));
  for (let i = 0; i < 3 && (await purse(page)) < 1; i++) {
    await kick(page, tap);
    await tap(page.locator('#feedback button'));
  }
  const p = await purse(page);
  expect(p).toBeGreaterThanOrEqual(1);
  return p;
};

test('in play: the header pill shows the wallet and a «+N за матч» chip for the purse; the wallet number does not move', async ({
  page,
  tap,
}) => {
  await open(page, `/games/${SLUG}/`);
  const c0 = await coins(page);
  const p = await startWithCoin(page, tap);
  await expect(pursePill(page)).toBeVisible();
  await expect(pursePill(page).locator('b')).toHaveText(`+${p}`);
  await expect(pursePill(page).locator('.kf-purse-label')).toHaveText('за матч');
  await expect(pursePill(page)).toHaveAttribute('aria-label', `Монети цього матчу: ${p}. Вони стануть твоїми, коли дограєш до кінця.`);
  await expect(wallet(page)).toHaveText(String(c0));
  expect(await coins(page)).toBe(c0);
});

test('in play (es): the chip says «en el partido»', { tag: '@laptop' }, async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`, { lang: 'es' });
  const p = await startWithCoin(page, tap);
  await expect(pursePill(page).locator('b')).toHaveText(`+${p}`);
  await expect(pursePill(page).locator('.kf-purse-label')).toHaveText('en el partido');
});

test('«← До каталогу» with coins in the purse: the warning; «Грати далі ⚽» keeps the round, «Вийти» leaves and loses the purse', async ({
  page,
  tap,
}) => {
  await open(page, `/games/${SLUG}/`);
  const c0 = await coins(page);
  const p = await startWithCoin(page, tap);
  const url = page.url();
  await tap(page.locator('.back-link'));
  const dlg = leaveDialog(page);
  await expect(dlg).toHaveJSProperty('open', true);
  await expect(dlg.locator('h2')).toHaveText('Вийти з матчу?');
  await expect(dlg.locator('#kf-leave-text')).toHaveText('Якщо вийдеш зараз, монети цього матчу не зарахуються.');
  await expect(dlg.locator('.kf-leave-stake')).toHaveText(`+${p} 🪙`);
  await expect(dlg.locator('[data-no]')).toHaveText('Грати далі ⚽');
  await expect(dlg.locator('[data-yes]')).toHaveText('Вийти');
  await expect(dlg.locator('[data-no]')).toBeFocused();
  await tap(dlg.locator('[data-no]'));
  await expect(dlg).toHaveJSProperty('open', false);
  expect(page.url()).toBe(url);
  await expect(page.locator('#play')).toBeVisible();
  expect(await purse(page)).toBe(p);

  // the header brand asks the same
  await tap(page.locator('.site-header .brand'));
  await expect(dlg).toHaveJSProperty('open', true);
  await page.keyboard.press('Escape'); // Esc = stay
  await expect(dlg).toHaveJSProperty('open', false);
  expect(page.url()).toBe(url);

  await tap(page.locator('.back-link'));
  await tap(dlg.locator('[data-yes]'));
  await expect(page.locator('#tab-games')).toBeVisible(); // the catalog
  expect(await openRound(page)).toBeNull();
  expect(await coins(page)).toBe(c0);
});

test('«← До каталогу» with an empty purse leaves at once, no warning', { tag: '@laptop' }, async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`);
  await chooseTables(page, [7]);
  await tap(page.locator('#start'));
  await kick(page, tap, false); // a miss: nothing in the purse
  expect(await purse(page)).toBe(0);
  await tap(page.locator('.back-link'));
  await expect(page.locator('#tab-games')).toBeVisible();
});

test('Esc in a round with coins in the purse: the warning (default «Грати далі ⚽»); Esc on it = keep playing', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await open(page, `/games/${SLUG}/`);
  const c0 = await coins(page);
  const p = await startWithCoin(page, tap);
  await page.keyboard.press('Escape');
  const dlg = leaveDialog(page);
  await expect(dlg).toHaveJSProperty('open', true);
  await expect(dlg.locator('[data-no]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveJSProperty('open', false);
  await expect(page.locator('#play')).toBeVisible();
  expect(await purse(page)).toBe(p);
  expect(await coins(page)).toBe(c0);
});

// BUG (reported, not fixed here): penalty-multiply leaveRound() re-checks `KF.round()?.id !== id` after KFUI.confirmLeave(),
// which has already abandoned the round on «Вийти» — so the purse is dropped but the player stays in the round.
test('Esc → «Вийти»: back to the intro with the purse lost', { tag: '@laptop' }, async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`);
  const c0 = await coins(page);
  await startWithCoin(page, tap);
  await page.keyboard.press('Escape');
  const dlg = leaveDialog(page);
  await expect(dlg).toHaveJSProperty('open', true);
  await tap(dlg.locator('[data-yes]'));
  expect(await openRound(page)).toBeNull();
  expect(await coins(page)).toBe(c0);
  await expect(page.locator('#intro')).toBeVisible({ timeout: 2000 });
});

test('reload in a round: the purse is gone, the wallet unchanged', { tag: '@laptop' }, async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`);
  const c0 = await coins(page);
  await startWithCoin(page, tap);
  await page.reload();
  expect(await openRound(page)).toBeNull();
  expect(await coins(page)).toBe(c0);
  await expect(pursePill(page)).toBeHidden();
});

// Playwright's Chrome does not restore from the bfcache here (checked: the page reloads), so this covers history navigation,
// not the pagehide → bfcache path (removing kf.js's pagehide listener keeps it green).
test('away and back (history) in a round: the purse does not come back', { tag: '@laptop' }, async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`);
  const c0 = await coins(page);
  await startWithCoin(page, tap);
  await page.goto('/?parent');
  await page.goBack();
  await expect(page.locator('#intro, #play').first()).toBeAttached();
  expect(await openRound(page)).toBeNull();
  expect(await coins(page)).toBe(c0);
  await expect(pursePill(page)).toBeHidden();
});

test('reduced motion: at the finish the header shows the final wallet at once and the settlement row is static', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`);
  await chooseTables(page, [2]);
  const c0 = await coins(page);
  await playPenaltyRound(page, tap);
  await expect(page.locator('#finish .kf-settle')).toHaveText('+6 🪙 тепер твої!'); // ×2 only: 12 goals at half a coin
  await expect(page.locator('#finish .kf-settle')).toHaveClass(/is-static/);
  expect(await page.evaluate(() => document.querySelector('.site-header [data-kf-coins]').textContent)).toBe(String(c0 + 6));
  await expect(page.locator('.kf-fly')).toHaveCount(0);
});

test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the header counts from the wallet before to the wallet after; the wallet itself is credited at once', async ({ page, tap }) => {
    await open(page, `/games/${SLUG}/`);
    await chooseTables(page, [2]);
    const c0 = await coins(page);
    await page.evaluate(() => {
      // every number the header shows from the settlement on
      window.__shown = [];
      KF.on('settle', () => (window.__shown = []));
      const el = document.querySelector('.site-header [data-kf-coins]');
      new MutationObserver(() => __shown.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
    });
    await playPenaltyRound(page, tap);
    expect(await coins(page)).toBe(c0 + 6); // durable before the animation
    await expect(page.locator('#finish .kf-settle')).not.toHaveClass(/is-static/);
    await expect(wallet(page)).toHaveText(String(c0 + 6));
    const shown = (await page.evaluate(() => __shown)).map(Number);
    expect(shown[0]).toBe(c0); // the count starts at the wallet before the finish
    expect(
      shown.some((n) => n > c0 && n < c0 + 6),
      `header numbers ${shown}`,
    ).toBe(true); // … and passes through the middle
    expect(shown.at(-1)).toBe(c0 + 6);
    expect(
      shown.filter((n) => n > c0 + 6),
      `header numbers ${shown}`,
    ).toEqual([]);
    expect(
      shown.filter((n) => n < c0),
      `header numbers ${shown}`,
    ).toEqual([]); // never dips below the start (a rAF timestamp may precede the count's start)
  });
});

// Finish screens without a slot (penalty): on short wide laptop screens (≥ 960 px wide, ≤ 760 px tall, shared/kf.css) the
// settlement row is a sticker in the card's top-left corner, out of the flow; elsewhere it sits in the flow.
for (const [w, h, sticker] of [
  [1366, 657, true],
  [960, 760, true],
  [959, 657, false],
  [1366, 761, false],
]) {
  test(`settlement row at ${w}×${h}: ${sticker ? 'a sticker in the top-left corner' : 'in the flow'}`, async ({ page, tap, isMobile }) => {
    test.skip(isMobile, 'a laptop viewport');
    await page.setViewportSize({ width: w, height: h });
    await open(page, `/games/${SLUG}/`);
    await chooseTables(page, [2]);
    await playPenaltyRound(page, tap);
    const row = page.locator('#finish .kf-settle');
    await expect(row).toHaveText('+6 🪙 тепер твої!');
    const box = await page.evaluate(() => {
      const r = document.querySelector('#finish .kf-settle');
      const host = document.getElementById('finish').getBoundingClientRect();
      const b = r.getBoundingClientRect();
      return { position: getComputedStyle(r).position, dx: b.left - host.left, dy: b.top - host.top, right: host.right - b.right };
    });
    if (sticker) {
      expect(box.position).toBe('absolute');
      // top: 12px; left: 12px (a −4° rotation moves the box a few px)
      expect(box.dx).toBeLessThan(24);
      expect(box.dy).toBeLessThan(24);
    } else {
      expect(box.position).toBe('static');
    }
  });
}
