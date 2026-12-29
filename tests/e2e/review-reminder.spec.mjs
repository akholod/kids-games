// Spaced review reminders: the catalog badge «🔁 N» on the 9 KFExam school units and the «due» status on the mistakes screen.
// Expected values: .pi/plan-review-reminder.md (§1 schedule 1 / 3 / 7 UTC days, §3 screen, §4 badge, §5 «Also» list).
// The log is seeded with KF.mistake at fixed clock times, so the answer-order stamps (lw / lr) are known:
// F = a wrong at 10:00 then a clean right at 11:00 that day (fixed, level 1, due the next UTC day); W = a wrong only.
import { test, expect, open, expectNoCyrillic } from './helpers.mjs';
import { examPlayer } from './drivers.mjs';

const TODAY = '2026-11-25';
const day = (offset, from = TODAY) => new Date(Date.parse(`${from}T00:00:00Z`) + offset * 864e5).toISOString().slice(0, 10);
const YESTERDAY = day(-1);
const at = (d, hm = '12:00') => new Date(`${d}T${hm}:00Z`);

const UNITS = [
  'sociales-planeta',
  'naturales-entorno',
  'lengua-mundo',
  'lengua-poemas',
  'english-animals',
  'cultura-asturiana',
  'sociales-clima',
  'naturales-animales',
  'religion',
  'english-bedroom',
];
// games with a review round: the school units + math-exam (.pi/plan-math-review.md §5)
const REVIEW_GAMES = [...UNITS, 'math-exam'];

// KF.mistake(slug, key, o) for each outcome letter of `outs` ('w' | 's' | 'r'), at the clock time `when`.
const log = async (page, when, slug, key, outs) => {
  await page.clock.setFixedTime(when);
  await page.evaluate(([s, k, o]) => [...o].forEach((x) => KF.mistake(s, k, x)), [slug, key, outs]);
};
const F = async (page, d, slug, key) => {
  await log(page, at(d, '10:00'), slug, key, 'w');
  await log(page, at(d, '11:00'), slug, key, 'r');
};
const badge = (page, slug) => page.locator(`#games-list .game-review[data-slug="${slug}"]`);
const card = (page, slug) => page.locator(`#games-list a.game-card[href="games/${slug}/"]`);

// ---------- catalog: markup ----------

test.describe('catalog badge', () => {
  test('exactly the 10 school units + math-exam have a badge; empty log → all hidden; every card sits in a .game-item, badge a sibling', {
    tag: '@laptop',
  }, async ({ page }) => {
    await open(page, '/');
    const slugs = await page.locator('#games-list .game-review').evaluateAll((els) => els.map((e) => e.dataset.slug));
    expect(slugs.sort()).toEqual([...REVIEW_GAMES].sort());
    for (const s of REVIEW_GAMES) {
      await expect(badge(page, s)).toBeHidden();
      expect(await badge(page, s).evaluate((e) => e.hidden)).toBe(true);
      await expect(badge(page, s)).toHaveAttribute('href', `games/${s}/?fallos`);
      // sibling of the card inside one .game-item, never nested in the card link
      expect(await badge(page, s).evaluate((e) => !e.closest('.game-card') && e.parentElement.classList.contains('game-item'))).toBe(true);
      expect(await badge(page, s).evaluate((e) => e.parentElement.querySelector(':scope > a.game-card.ready')?.getAttribute('href'))).toBe(
        `games/${s}/`,
      );
    }
    const cards = await page.locator('#games-list .game-card').count();
    await expect(page.locator('#games-list .game-item > .game-card')).toHaveCount(cards);
    await expect(page.locator('#games-list .game-item')).toHaveCount(cards);
  });

  test('uk: N = unfixed + due (orphan keys count); fixed-not-due and learned do not; other games never show one', {
    tag: '@laptop',
  }, async ({ page }) => {
    await open(page, '/');
    const SP = 'sociales-planeta';
    // learned: fixed on today−12, clean returns on today−11 (→2, due today−8), today−8 (→3, due today−1), today−1 (→4)
    await F(page, day(-12), SP, 'x/learned');
    for (const d of [day(-11), day(-8), day(-1)]) await log(page, at(d), SP, 'x/learned', 'r');
    await F(page, YESTERDAY, SP, 'x/due'); // due today
    await log(page, at(TODAY, '09:00'), SP, 'x/u1', 'w');
    await log(page, at(TODAY, '09:00'), SP, 'x/u2', 'ww');
    await F(page, TODAY, SP, 'x/fixed'); // fixed today, due tomorrow
    await log(page, at(TODAY, '11:30'), 'naturales-animales', 'x/u', 'w');
    for (const other of ['word-match', 'chytanka', 'dictado']) await log(page, at(TODAY, '11:40'), other, 'x/u', 'w');
    await log(page, at(TODAY, '11:40'), 'math-exam', 'valor.1.v1', 'w');
    await page.clock.setFixedTime(at(TODAY, '12:00'));

    await expect(badge(page, SP)).toBeVisible();
    await expect(badge(page, SP)).toHaveText('🔁 3');
    await expect(badge(page, SP)).toHaveAttribute('aria-label', 'El planeta donde vivimos — Питань на повторення: 3');
    await expect(badge(page, 'naturales-animales')).toHaveText('🔁 1');
    await expect(badge(page, 'naturales-animales')).toHaveAttribute('aria-label', 'Сафарі-експедиція — Питань на повторення: 1');
    await expect(badge(page, 'math-exam')).toHaveText('🔁 1');
    await expect(page.locator('#games-list .game-review:visible')).toHaveCount(3);
    await expect(page.locator('#games-list .game-review')).toHaveCount(REVIEW_GAMES.length);
  });

  test('es: aria-label in Spanish, no Cyrillic on the catalog with a badge', { tag: '@laptop' }, async ({ page }) => {
    await open(page, '/', { lang: 'es' });
    await log(page, at(TODAY, '09:00'), 'naturales-animales', 'x/u', 'w');
    await log(page, at(TODAY, '09:00'), 'naturales-animales', 'x/v', 'w');
    await expect(badge(page, 'naturales-animales')).toHaveText('🔁 2');
    await expect(badge(page, 'naturales-animales')).toHaveAttribute('aria-label', 'Expedición safari — Preguntas para repasar: 2');
    await expectNoCyrillic(page, 'catalog with a review badge');
  });

  test('0 → 1 → 0 in place: a wrong shows the badge, a later clean right the same day hides it again', { tag: '@laptop' }, async ({
    page,
  }) => {
    await open(page, '/');
    const s = 'lengua-mundo';
    await expect(badge(page, s)).toBeHidden();
    await log(page, at(TODAY, '10:00'), s, 'x/k', 'w');
    await expect(badge(page, s)).toHaveText('🔁 1');
    await expect(badge(page, s)).toBeVisible();
    await log(page, at(TODAY, '10:05'), s, 'x/k', 'r');
    await expect(badge(page, s)).toBeHidden();
  });

  test('badge → the mistakes screen (?fallos); the rest of the card → the game; the unit counts no orphans', async ({ page, tap }) => {
    await open(page, '/games/sociales-planeta/');
    const key = await page.evaluate(() => KFExam.taskId(SP_CONTENT.stations[0].tasks[0], SP_CONTENT.stations[0].id));
    await log(page, at(TODAY, '10:00'), 'sociales-planeta', key, 'w');
    await log(page, at(TODAY, '10:00'), 'sociales-planeta', 'zz/gone', 'w'); // orphan: no such task
    await page.clock.setFixedTime(at(TODAY, '12:00'));
    await page.goto('/'); // test mode stays on in the tab
    await expect(badge(page, 'sociales-planeta')).toHaveText('🔁 2');
    await tap(badge(page, 'sociales-planeta'));
    await expect(page).toHaveURL(/\/games\/sociales-planeta\/\?fallos$/);
    await expect(page.locator('#mistakes')).toBeVisible();
    await expect(page.locator('#mistakes #kfm-review')).toHaveText('🔁 Потренувати помилки (1)');
    await page.goto('/');
    await tap(card(page, 'sociales-planeta').locator('.game-icon'));
    await expect(page).toHaveURL(/\/games\/sociales-planeta\/$/);
    await expect(page.locator('#hub')).toBeVisible();
    await expect(page.locator('#mistakes')).toBeHidden();
  });

  test(
    'keyboard: Tab goes card → its badge → next card; a hidden badge is skipped; Enter on the badge opens ?fallos',
    { tag: '@laptop' },
    async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'laptop', 'keyboard: laptop only');
      await open(page, '/');
      await log(page, at(TODAY, '10:00'), 'sociales-planeta', 'x/k', 'w');
      await expect(badge(page, 'sociales-planeta')).toBeVisible();
      const focused = () => page.evaluate(() => document.activeElement?.getAttribute('href'));
      await card(page, 'sociales-planeta').focus();
      await page.keyboard.press('Tab');
      expect(await focused()).toBe('games/sociales-planeta/?fallos');
      // naturales-entorno has no badge (N = 0): Tab from its card goes to the next link, not to a hidden badge
      await card(page, 'naturales-entorno').focus();
      await page.keyboard.press('Tab');
      expect(await focused()).not.toBe('games/naturales-entorno/?fallos');
      expect(
        await page.evaluate(() => document.activeElement?.closest('.game-item')?.querySelector('.game-review')?.dataset.slug),
      ).not.toBe('naturales-entorno');
      await badge(page, 'sociales-planeta').focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/games\/sociales-planeta\/\?fallos$/);
      await expect(page.locator('#mistakes')).toBeVisible();
    },
  );

  // ---------- catalog: refresh without a log change ----------

  for (const [name, fire] of [
    ['pageshow', () => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))],
    ['visibilitychange to visible', () => document.dispatchEvent(new Event('visibilitychange'))],
  ]) {
    test(`a new UTC day makes a fixed task due: ${name} refreshes the badge`, { tag: '@laptop' }, async ({ page }) => {
      await open(page, '/');
      await F(page, TODAY, 'english-animals', 'x/k'); // fixed today → due tomorrow
      await expect(badge(page, 'english-animals')).toBeHidden();
      await page.clock.setFixedTime(at(day(1), '12:00')); // Date moves on; no timer, no log change
      await page.waitForTimeout(200);
      await expect(badge(page, 'english-animals')).toBeHidden(); // nothing refreshed yet
      expect(await page.evaluate(() => document.visibilityState)).toBe('visible');
      await page.evaluate(fire);
      await expect(badge(page, 'english-animals')).toHaveText('🔁 1');
    });
  }

  test('UTC midnight: one timeout refreshes the badge, and it is re-armed for the next midnight', { tag: '@laptop' }, async ({ page }) => {
    await page.clock.install({ time: at(TODAY, '23:50') });
    await open(page, '/');
    const s = 'cultura-asturiana';
    await page.evaluate(() => KF.mistake('cultura-asturiana', 'x/a', 'w'));
    await page.clock.runFor(2000);
    await page.evaluate(() => KF.mistake('cultura-asturiana', 'x/a', 'r')); // fixed today → due tomorrow
    await expect(badge(page, s)).toBeHidden();
    await page.clock.fastForward('20:00'); // 23:50 + 20 min → 00:10 on the next day: the midnight timeout fires
    await expect(badge(page, s)).toHaveText('🔁 1');
    // the next day: another task fixed at 00:10 (due the day after); the re-armed timeout counts it at the next midnight
    await page.evaluate(() => KF.mistake('cultura-asturiana', 'x/b', 'w'));
    await page.clock.runFor(2000);
    await page.evaluate(() => KF.mistake('cultura-asturiana', 'x/b', 'r'));
    await expect(badge(page, s)).toHaveText('🔁 1');
    await page.clock.fastForward('24:00:00');
    await expect(badge(page, s)).toHaveText('🔁 2');
  });
});

// ---------- the mistakes screen in a unit: «due» status ----------

const SLUG = 'exam-demo';
const tf = (q, truth = true) => ({ type: 'tf', q, truth });
const A1 = tf('El sol es una estrella.');
const A2 = tf('La Luna gira alrededor de la Tierra.');
const B1 = tf('El río lleva agua.');
const B2 = tf('Los peces vuelan.', false);
const UNIT = {
  slug: SLUG,
  lang: 'es',
  title: 'Unidad de prueba',
  subject: 'Pruebas',
  intro: 'Prueba del repaso.',
  round: 4,
  practice: { strikes: 3 },
  stations: [
    { id: 'a', title: 'El cielo', icon: '🌍', intro: 'Prueba.', tasks: [A1, A2] },
    { id: 'b', title: 'Los ríos', icon: '🏞️', intro: 'Prueba.', tasks: [B1, B2] },
  ],
  exam: { perStation: { a: 1, b: 1 } },
};
const openUnit = async (page, { lang } = {}) => {
  await page.route('**/games/sociales-planeta/content.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: `window.SP_CONTENT = ${JSON.stringify(UNIT)};` }),
  );
  await open(page, '/games/sociales-planeta/', { lang });
};
const keyOf = (page, q) =>
  page.evaluate((qq) => {
    const st = SP_CONTENT.stations.find((x) => x.tasks.some((t) => t.q === qq));
    return KFExam.taskId(
      st.tasks.find((t) => t.q === qq),
      st.id,
    );
  }, q);
const seedTask = async (page, when, q, outs) => log(page, when, SLUG, await keyOf(page, q), outs);
const fixTask = async (page, d, q) => {
  await seedTask(page, at(d, '10:00'), q, 'w');
  await seedTask(page, at(d, '11:00'), q, 'r');
};
// A1 due (fixed yesterday), A2 fixed today (not due), B1 learned (returns 1 / 3 / 7), B2 unfixed.
const seedStatuses = async (page) => {
  await fixTask(page, day(-12), B1.q);
  for (const d of [day(-11), day(-8), day(-1)]) await seedTask(page, at(d), B1.q, 'r');
  await fixTask(page, YESTERDAY, A1.q);
  await fixTask(page, TODAY, A2.q);
  await seedTask(page, at(TODAY, '11:30'), B2.q, 'w');
};
const rowOf = (page, q) => page.locator('#mistakes .kfm-row').filter({ has: page.locator('.kfm-q', { hasText: q }) });
const openScreen = async (page, tap, when = at(TODAY, '12:30')) => {
  await page.clock.setFixedTime(when);
  await tap(page.locator('#mistakes-btn'));
  await expect(page.locator('#mistakes')).toBeVisible();
};
const cta = (page) => page.locator('#mistakes #kfm-review');
const player = examPlayer('__exam');

test.describe('mistakes screen: due', () => {
  test('uk: due = «🔁 Пора повторити» (not is-fixed); fixed and learned = «✓ Виправлено»; legend; CTA = unfixed + due', async ({
    page,
    tap,
  }) => {
    await openUnit(page);
    await seedStatuses(page);
    await openScreen(page, tap);
    await expect(cta(page)).toHaveText('🔁 Потренувати помилки (2)');
    await tap(page.locator('#mistakes .kfm-tab[data-v="30"]'));
    const due = rowOf(page, A1.q);
    await expect(due).toHaveClass(/\bis-due\b/);
    await expect(due).toHaveAttribute('data-due', 'true');
    await expect(due).not.toHaveClass(/\bis-fixed\b/);
    await expect(due.locator('.kfm-due')).toHaveText('🔁 Пора повторити');
    await expect(due.locator('.kfm-fixed')).toHaveCount(0);
    for (const q of [A2.q, B1.q]) {
      await expect(rowOf(page, q)).toHaveClass(/\bis-fixed\b/);
      await expect(rowOf(page, q)).toHaveAttribute('data-fixed', 'true');
      await expect(rowOf(page, q).locator('.kfm-fixed')).toHaveText('✓ Виправлено');
      await expect(rowOf(page, q).locator('.kfm-due')).toHaveCount(0);
    }
    await expect(rowOf(page, B2.q)).not.toHaveClass(/\bis-(fixed|due)\b/);
    await expect(page.locator('#mistakes .kfm-due')).toHaveCount(1);
    await expect(page.locator('#mistakes .kfm-tip-due')).toHaveText('Повтори ці питання, щоб краще запам’ятати.');
    await expect(page.locator('#mistakes .kfm-tip:not(.kfm-tip-due)')).toHaveText('✓ Виправлено: останній раз — правильно і без підказки.');
    // a due task stays on its historical mistake day
    await tap(page.locator('#mistakes .kfm-tab[data-v="day"]'));
    await tap(page.locator(`#mistakes .kfm-day[data-v="${YESTERDAY}"]`));
    await expect(page.locator('#mistakes .kfm-row .kfm-q')).toHaveText([A1.q]);
    await expect(rowOf(page, A1.q).locator('.kfm-due')).toHaveText('🔁 Пора повторити');
  });

  test('legends: fixed only → fixedHelp, no due legend', { tag: '@laptop' }, async ({ page, tap }) => {
    await openUnit(page);
    await fixTask(page, TODAY, A2.q);
    await openScreen(page, tap);
    await expect(page.locator('#mistakes .kfm-row')).toHaveCount(1);
    await expect(page.locator('#mistakes .kfm-due')).toHaveCount(0);
    await expect(page.locator('#mistakes .kfm-tip-due')).toHaveCount(0);
    await expect(page.locator('#mistakes .kfm-tip')).toHaveText('✓ Виправлено: останній раз — правильно і без підказки.');
  });

  test('legends: due only (no fixed row) → only the due legend, no «💪» tip', { tag: '@laptop' }, async ({ page, tap }) => {
    await openUnit(page);
    await fixTask(page, YESTERDAY, A1.q);
    await openScreen(page, tap);
    await expect(rowOf(page, A1.q).locator('.kfm-due')).toHaveText('🔁 Пора повторити');
    await expect(page.locator('#mistakes .kfm-tip')).toHaveCount(1);
    await expect(page.locator('#mistakes .kfm-tip-due')).toHaveText('Повтори ці питання, щоб краще запам’ятати.');
  });

  test('legends: neither fixed nor due → the «💪» tip only', { tag: '@laptop' }, async ({ page, tap }) => {
    await openUnit(page);
    await seedTask(page, at(TODAY, '10:00'), B2.q, 'w');
    await openScreen(page, tap);
    await expect(page.locator('#mistakes .kfm-tip-due')).toHaveCount(0);
    await expect(page.locator('#mistakes .kfm-tip')).toHaveText('💪 Повтори ці завдання на станціях.');
  });

  test('es: «🔁 Toca repasar», the Spanish legend, «✓ Corregido», no Cyrillic', { tag: '@laptop' }, async ({ page, tap }) => {
    await openUnit(page, { lang: 'es' });
    await seedStatuses(page);
    await openScreen(page, tap);
    await tap(page.locator('#mistakes .kfm-tab[data-v="30"]'));
    await expect(rowOf(page, A1.q).locator('.kfm-due')).toHaveText('🔁 Toca repasar');
    await expect(rowOf(page, A2.q).locator('.kfm-fixed')).toHaveText('✓ Corregido');
    await expect(page.locator('#mistakes .kfm-tip-due')).toHaveText('Repasa estas preguntas para recordarlas mejor.');
    await expect(cta(page)).toHaveText('🔁 Repasar mis fallos (2)');
    await expectNoCyrillic(page, 'mistakes screen with a due row');
  });

  test('a due task in review: pool = unfixed, then due by oldest due day, interleaved; a clean answer pays ½ (first success today), records untouched, it leaves the pool', {
    tag: '@laptop',
  }, async ({ page, tap }) => {
    await openUnit(page);
    await fixTask(page, day(-3), A1.q); // due since day −2 (older), w 1
    await seedTask(page, at(YESTERDAY, '09:00'), A2.q, 'ww'); // A2: w 3, ranks above A1 by w …
    await fixTask(page, YESTERDAY, A2.q); // … but due only today
    await seedTask(page, at(TODAY, '09:00'), B2.q, 'w'); // unfixed
    const data0 = await page.evaluate((s) => JSON.parse(JSON.stringify(KF.gameData(s))), SLUG);
    await openScreen(page, tap);
    await expect(cta(page)).toHaveText('🔁 Потренувати помилки (3)');
    await page.clock.setFixedTime(at(TODAY, '12:40'));
    await tap(cta(page));
    const s = await page.evaluate(() => __exam.session);
    expect(s.mode).toBe('review');
    // pool B2, A1, A2 → interleave: station a (2 tasks) first, then b, then a again
    expect(s.tasks.map((t) => t.q)).toEqual([A1.q, B2.q, A2.q]);
    for (let i = 0; i < 3; i++) {
      await player.answerTask(page, tap);
      await expect(page.locator('#feedback .fb-actions .btn').first()).toBeVisible();
      await player.next(page, tap);
    }
    await expect(page.locator('#review-result')).toHaveText('Правильно: 3/3. Монет: 1.'); // 3 × ½ = 1.5 units → 1 coin
    expect(await page.evaluate(([d, sl]) => KF.get().earned?.[d]?.[sl] ?? 0, [TODAY, SLUG])).toBe(1.5);
    expect(await page.evaluate((sl) => JSON.parse(JSON.stringify(KF.gameData(sl))), SLUG)).toEqual(data0);
    await tap(page.locator('#review-mistakes'));
    await expect(cta(page)).toHaveCount(0); // B2 fixed (level 1), A1 / A2 returned (level 2): none due today
    await tap(page.locator('#mistakes .kfm-tab[data-v="30"]'));
    await expect(page.locator('#mistakes .kfm-due')).toHaveCount(0);
    await expect(page.locator('#mistakes .kfm-fixed')).toHaveCount(3);
  });

  test(
    '1280×650: the screen with due and fixed rows, both legends and the CTA fits without page scroll',
    { tag: '@laptop' },
    async ({ page, tap }, testInfo) => {
      test.skip(testInfo.project.name !== 'laptop', 'laptop size');
      await page.setViewportSize({ width: 1280, height: 650 });
      await openUnit(page);
      await seedStatuses(page);
      await openScreen(page, tap);
      await tap(page.locator('#mistakes .kfm-tab[data-v="30"]'));
      await expect(page.locator('#mistakes .kfm-tip-due')).toBeVisible();
      await page.waitForTimeout(150);
      expect(await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(2);
      const box = await cta(page).boundingBox();
      expect(box.y + box.height).toBeLessThanOrEqual(650);
    },
  );
});
