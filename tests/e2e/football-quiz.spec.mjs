import { test, expect, open, coins, record, expectNoCyrillic, purse, openRound, trackRound, expectSettledOnce } from './helpers.mjs';

const SLUG = 'football-quiz';

// Plays one whole round answering every question right; returns the number of questions.
const playPerfectRound = async (page, tap, { lang } = {}) => {
  await tap(page.locator('#start-btn'));
  await expect(page.locator('#play')).toBeVisible();
  let n = 0;
  while ((await page.evaluate(() => window.__quiz.screen)) === 'play') {
    const c = await page.evaluate(() => window.__quiz.correctIndex);
    if (n === 0 && lang === 'es') await expectNoCyrillic(page, 'on the first question');
    await tap(page.locator('#choices .choice').nth(c));
    await expect(page.locator('#feedback .btn')).toBeVisible();
    if (n === 0 && lang === 'es') await expectNoCyrillic(page, 'on the first feedback');
    await tap(page.locator('#feedback .btn'));
    n++;
    expect(n).toBeLessThanOrEqual(20);
  }
  return n;
};

for (const lang of [undefined, 'es']) {
  test(`football-quiz: loads and plays one full round${lang ? ' (es)' : ''}`, async ({ page, tap }) => {
    await open(page, `/games/${SLUG}/`, { lang });
    await expect(page.locator('#start-btn')).toBeVisible();
    expect(await page.evaluate(() => window.QUIZ_QUESTIONS.length)).toBeGreaterThan(50);
    if (lang === 'es') {
      expect(await page.evaluate(() => document.documentElement.lang)).toBe('es');
      await expectNoCyrillic(page, 'on the start screen');
    }
    const c0 = await coins(page);
    expect(await record(page, SLUG)).toBeNull();
    await trackRound(page);

    const n = await playPerfectRound(page, tap, { lang });
    expect(n).toBe(12);
    await expect(page.locator('#finish')).toBeVisible();
    await expect(page.locator('#finish-score')).toHaveText('12 / 12');
    if (lang === 'es') await expectNoCyrillic(page, 'on the finish screen');

    const rec = await record(page, SLUG);
    expect(rec).toMatchObject({ plays: 1, best: 12, max: 12 });
    // a coin per 5 right (at the 5th and 10th) waited in the purse; + the perfect bonus 5, credited once
    await expectSettledOnce(page, { wallet0: c0, held: 2, credited: 7 });
    await expect(page.locator('#finish .kf-settle')).toHaveText(lang === 'es' ? '+7 🪙 ¡ya son tuyas!' : '+7 🪙 тепер твої!');

    // «again»: a fresh, empty purse
    await tap(page.locator('#again-btn'));
    expect(await openRound(page)).toMatchObject({ slug: SLUG, coins: 0, status: 'open' });
  });
}

test('football-quiz: the 2nd mistake ends the match — its purse is lost, the restart is a fresh round, the wallet never moved', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`);
  const c0 = await coins(page);
  await tap(page.locator('#start-btn'));
  const answer = async (right) => {
    const c = await page.evaluate(() => window.__quiz.correctIndex);
    await tap(page.locator('#choices .choice').nth(right ? c : (c + 1) % 4));
    await expect(page.locator('#feedback .btn')).toBeVisible();
  };
  for (let i = 0; i < 5; i++) {
    await answer(true);
    await tap(page.locator('#feedback .btn'));
  }
  expect(await purse(page)).toBe(1); // the 5th right answer: a coin in the match
  await answer(false); // yellow
  await tap(page.locator('#feedback .btn'));
  expect(await purse(page)).toBe(1);
  await answer(false); // red: the restart offer
  await expect(page.locator('#feedback .ref-card.red')).toBeVisible();
  expect(await openRound(page)).toBeNull();
  expect(await coins(page)).toBe(c0);
  await tap(page.locator('#feedback .btn')); // «start again»: no warning (nothing left to lose)
  await expect(page.locator('dialog.kf-leave[open]')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__quiz.round.index)).toBe(0);
  expect(await openRound(page)).toMatchObject({ slug: SLUG, coins: 0, status: 'open' });
  expect(await coins(page)).toBe(c0);
  expect(await record(page, SLUG)).toBeNull();
});
