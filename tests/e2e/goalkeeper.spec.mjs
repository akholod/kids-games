import { test, expect, open, coins, record, purse, openRound, trackRound, roundLog, pursePill, leaveDialog } from './helpers.mjs';
import { playGoalkeeperMatch } from './drivers.mjs';

const SLUG = 'goalkeeper';

test('goalkeeper: loads and plays one full match', async ({ page, tap }) => {
  test.setTimeout(90_000);
  await open(page, `/games/${SLUG}/`);
  await expect(page.locator('#start-btn')).toBeVisible();
  const c0 = await coins(page);
  expect(await record(page, SLUG)).toBeNull();
  await trackRound(page);

  await playGoalkeeperMatch(page, tap);

  await expect(page.locator('#end-screen')).toBeVisible();
  await expect(page.locator('#end-score')).toHaveText('6 / 6 сейвів');
  expect(await record(page, SLUG)).toMatchObject({ plays: 1, best: 6, max: 6 });
  // round purse: the right passes / calls waited in the purse with the wallet untouched (6 passes at least)
  const log = await roundLog(page);
  const during = log.purse.filter((e) => e.coins !== null);
  expect([...new Set(during.map((e) => e.wallet))]).toEqual([c0]);
  const held = during.at(-1).coins;
  expect(held).toBeGreaterThanOrEqual(6);
  // one settlement at the end: the purse + the rookie clean-sheet bonus 1 («Сухий матч: +1 🪙»)
  expect(log.settle).toHaveLength(1);
  expect(log.settle[0]).toMatchObject({ credited: held + 1, bonus: 1, walletBefore: c0 });
  expect(await coins(page)).toBe(c0 + held + 1);
  expect(await openRound(page)).toBeNull();
  // with coins, #earned holds only the settlement row (no «Зароблено N 🪙» text beside it)
  await expect(page.locator('#earned')).toHaveText(`+${held + 1} 🪙 тепер твої!`);
  await expect(page.locator('#earned .kf-settle')).toHaveCount(1);

  // «Ще матч»: a fresh, empty purse
  await tap(page.locator('#again'));
  expect(await openRound(page)).toMatchObject({ slug: SLUG, coins: 0, status: 'open' });
});

test('goalkeeper: a match with no coins — no settlement row, #earned says «Зароблено 0 🪙», the wallet unchanged', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  test.setTimeout(90_000);
  await open(page, `/games/${SLUG}/`);
  const c0 = await coins(page);
  await tap(page.locator('#start-btn'));
  if ((await page.evaluate(() => window.__goalkeeper.screen)) === 'lesson') await tap(page.locator('#lesson-close'));
  // every shot let in (no dive), every pass / call answered wrong
  for (let step = 0; step < 80; step++) {
    await page.waitForFunction(
      () => {
        const s = window.__goalkeeper;
        return s.screen === 'end' || s.phase === 'pass' || s.phase === 'call' || !document.getElementById('feedback').hidden;
      },
      null,
      { timeout: 15_000 },
    );
    const s = await page.evaluate(() => window.__goalkeeper);
    if (s.screen === 'end') break;
    if (!(await page.locator('#feedback').isHidden())) await tap(page.locator('#feedback button'));
    else {
      const box = s.phase === 'call' ? '#shout-choices' : '#pass-choices';
      const wrong = s.choices.findIndex((c) => c !== s.answer);
      await tap(page.locator(`${box} [data-index="${wrong}"]`));
    }
  }
  await expect(page.locator('#end-screen')).toBeVisible();
  await expect(page.locator('#end-score')).toHaveText('0 / 6 сейвів');
  await expect(page.locator('#earned')).toHaveText('Зароблено 0 🪙');
  await expect(page.locator('#end-screen .kf-settle')).toHaveCount(0);
  expect(await coins(page)).toBe(c0);
  expect(await openRound(page)).toBeNull();
});

test('goalkeeper: the gloves shop pays from the wallet only — coins waiting in a match purse do not count', async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`);
  await page.evaluate(() => KF.spendCoins(KF.get().coins - 14)); // Infinity costs 15
  // 5 coins of an open goalkeeper round (as if a match were running): 14 + 5 ≥ 15, but they are not spendable
  await page.evaluate(() => {
    KF.roundStart('goalkeeper');
    KF.earn('goalkeeper', 5);
  });
  expect(await purse(page)).toBe(5);
  await expect(pursePill(page).locator('b')).toHaveText('+5');
  await expect(page.locator('.site-header [data-kf-coins]')).toHaveText('14');
  await tap(page.locator('#start-screen [data-shop]'));
  const infinity = page.locator('#shop-list [data-tier="infinity"]');
  await expect(infinity).toBeDisabled();
  await expect(infinity).toHaveText('Не вистачає 🪙');
  await infinity.click({ force: true });
  expect(await coins(page)).toBe(14);
  expect(await purse(page)).toBe(5);
  expect(await page.evaluate(() => KF.gameData('goalkeeper').gloves?.owned ?? [])).not.toContain('infinity');
});

// BUG (reported, not fixed here): leaveMatch() re-checks `KF.round()?.id !== id` after KFUI.confirmLeave(), which has
// already abandoned the round on «Вийти» — the purse is dropped but the match screen stays.
test('goalkeeper: Esc in a match with coins in the purse → warning → «Вийти»: the start screen, the purse lost', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`);
  const c0 = await coins(page);
  await tap(page.locator('#start-btn'));
  if ((await page.evaluate(() => window.__goalkeeper.screen)) === 'lesson') await tap(page.locator('#lesson-close'));
  await page.waitForFunction(() => ['pass', 'shot'].includes(window.__goalkeeper.phase), null, { timeout: 15_000 });
  // put a coin in the match purse the way a right pass would
  await page.evaluate(() => KF.answer('goalkeeper', true));
  expect(await purse(page)).toBe(1);
  await page.keyboard.press('Escape');
  await expect(leaveDialog(page)).toHaveJSProperty('open', true);
  await tap(leaveDialog(page).locator('[data-yes]'));
  expect(await openRound(page)).toBeNull();
  expect(await coins(page)).toBe(c0);
  await expect(page.locator('#start-screen')).toBeVisible({ timeout: 2000 });
});
