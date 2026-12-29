// «🔁 Потренувати помилки / Repasar mis fallos»: the review round of logged mistakes in a KFExam school unit.
// Expected values: .pi/plan-exam-review.md (rules 1–5, §1–§3, strings). A content-only fake unit is served in place of
// sociales-planeta's content.js (like exam-practice.spec.mjs); its art.js draws the label scene and the world map.
// The log is seeded with KF.mistake at fixed clock times (page.clock.setFixedTime), so the answer-order stamps are known.
import { test, expect, open, coins, record, expectNoCyrillic, purse, openRound } from './helpers.mjs';
import { examPlayer } from './drivers.mjs';

const SLUG = 'exam-demo';
const TODAY = '2026-11-25';
const YESTERDAY = '2026-11-24';
const at = (day, hm = '12:00') => new Date(`${day}T${hm}:00Z`);
const player = examPlayer('__exam');

const choice = (q, options, answer, extra = {}) => ({ type: 'choice', q, options, answer, ...extra });
const tf = (q, truth) => ({ type: 'tf', q, truth });
const GLOBE = {
  type: 'label',
  q: 'Pon cada nombre en su sitio',
  scene: 'globe',
  labels: [
    { id: 'ecuador', text: 'Ecuador' },
    { id: 'eje', text: 'Eje' },
    { id: 'polo-sur', text: 'Polo Sur' },
  ],
};
const MAP = { type: 'mapTap', map: 'world', kind: 'continent', target: 'europa', q: 'Toca Europa.' };
const NO_SCENE = { ...GLOBE, q: 'Pon los nombres en el dibujo', scene: 'nope' }; // the art has no such scene
const SORT = {
  type: 'sort',
  q: 'Grandes y pequeños',
  bins: [
    { id: 'big', label: 'Grandes', icon: '🐘' },
    { id: 'small', label: 'Pequeños', icon: '🐜' },
  ],
  items: [
    { text: 'elefante', bin: 'big' },
    { text: 'hormiga', bin: 'small' },
  ],
};

const A1 = choice('¿Qué color tiene el cielo?', ['verde', 'azul', 'rojo'], 1, { passage: 'El [cielo] de día.' });
const A2 = tf('El sol es una estrella.', true);
const B1 = tf('El río lleva agua.', true);
const B2 = choice('¿Qué oyes?', ['un río', 'un perro'], 0, { listen: 'El río suena.' });
const C1 = choice('¿Qué animal maúlla?', ['gato', 'vaca'], 0);
const C2 = choice('¿Qué animal ladra?', ['gato', 'perro'], 1);
const C3 = tf('Los peces vuelan.', false);

const station = (id, title, icon, tasks, extra = {}) => ({ id, title, icon, intro: 'Prueba.', tasks, ...extra });
const UNIT = {
  slug: SLUG,
  lang: 'es',
  title: 'Unidad de prueba',
  subject: 'Pruebas',
  intro: 'Prueba del repaso.',
  round: 6,
  practice: { strikes: 3 },
  stations: [
    station('a', 'El planeta', '🌍', [A1, A2, GLOBE, MAP], { vocab: [['la roca', 'скеля']] }),
    station('b', 'Los ríos', '🏞️', [B1, B2], {
      text: { title: 'El río', paragraphs: ['El río baja de la montaña.'] },
      vocab: [['el río', 'річка']],
    }),
    station('c', 'Los sonidos', '🔊', [C1, C2, C3, NO_SCENE, SORT]),
  ],
  exam: { perStation: { a: 2, b: 1, c: 2 } },
};

const openUnit = async (page, { lang } = {}) => {
  await page.route('**/games/sociales-planeta/content.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: `window.SP_CONTENT = ${JSON.stringify(UNIT)};` }),
  );
  await open(page, '/games/sociales-planeta/', { lang });
};

// KF.mistake for the task with question q: `counts` = { w, s, r } calls in that order, at the clock time `when`.
const seed = async (page, when, q, counts) => {
  await page.clock.setFixedTime(when);
  await page.evaluate(
    ([qq, c]) => {
      const st = SP_CONTENT.stations.find((x) => x.tasks.some((t) => t.q === qq));
      const key = KFExam.taskId(
        st.tasks.find((t) => t.q === qq),
        st.id,
      );
      for (const o of ['w', 's', 'r']) for (let i = 0; i < (c[o] || 0); i++) KF.mistake(SP_CONTENT.slug, key, o);
    },
    [q, counts],
  );
};

const cta = (page) => page.locator('#mistakes #kfm-review');
const rowOf = (page, q) => page.locator('#mistakes .kfm-row').filter({ has: page.locator('.kfm-q', { hasText: q }) });
const openScreen = async (page, tap, when = at(TODAY, '12:30')) => {
  await page.clock.setFixedTime(when);
  await tap(page.locator('#mistakes-btn'));
  await expect(page.locator('#mistakes')).toBeVisible();
};
const session = (page) => page.evaluate(() => __exam.session);
const units = (page) => page.evaluate(([d, s]) => KF.get().earned?.[d]?.[s] ?? 0, [TODAY, SLUG]);
const gameData = (page) => page.evaluate((s) => JSON.parse(JSON.stringify(KF.gameData(s))), SLUG);
const overflow = (page) => page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
const feedbackUp = (page) => expect(page.locator('#feedback .fb-actions .btn').first()).toBeVisible();

// Answers the running task: right / wrong; 'soft' = sort with one wrong bin first (right with a second try).
const answer = async (page, tap, how = 'right') => {
  const t = await player.sessionTask(page);
  if (t.type === 'mapTap') {
    const id = how === 'wrong' ? 'asia' : t.target;
    await page.locator(`#work .world-map [data-id="${id}"]`).focus();
    await page.keyboard.press('Enter');
  } else if (t.type === 'sort' && how === 'soft') {
    let slip = true;
    for (let i = 0; i < 10 && !(await session(page)).answered; i++) {
      const chip = (await page.locator('#work .chip[aria-pressed=true]').first().textContent()).trim();
      const bin = t.bins.findIndex((b) => b.id === t.items.find((it) => chip.endsWith(it.text)).bin);
      await page.keyboard.press(String((slip ? 1 - bin : bin) + 1));
      slip = false;
    }
  } else await player.answerTask(page, tap, { wrong: how === 'wrong', mistakes: how === 'wrong' ? 2 : 0 });
  await feedbackUp(page);
  return t;
};
const next = (page, tap) => player.next(page, tap);

// The mixed fixture: seven playable tasks with mistakes (ranked by w), a label without its scene, a fixed task, a right-only one.
//   rank: A1 w7, A2 w6, GLOBE w5, MAP w4, B1 w3, B2 w2, C1 w1  → interleaved: A1 B1 A2 B2 GLOBE C1 MAP (plan §3.6)
const seedMixed = async (page) => {
  await seed(page, at(YESTERDAY), C2.q, { w: 2 }); // fixed today (below)
  await seed(page, at(YESTERDAY), NO_SCENE.q, { w: 9 }); // unplayable: never counted
  await seed(page, at(TODAY, '10:00'), A1.q, { w: 7 });
  await seed(page, at(TODAY, '10:00'), A2.q, { w: 6 });
  await seed(page, at(TODAY, '10:00'), GLOBE.q, { w: 5 });
  await seed(page, at(TODAY, '10:00'), MAP.q, { w: 4 });
  await seed(page, at(TODAY, '10:00'), B1.q, { w: 3 });
  await seed(page, at(TODAY, '10:00'), B2.q, { w: 2 });
  await seed(page, at(TODAY, '10:00'), C1.q, { w: 1 });
  await seed(page, at(TODAY, '11:00'), C2.q, { r: 1 }); // last answer today: clean right → fixed
  await seed(page, at(TODAY, '11:00'), C3.q, { r: 3 }); // only right: never a mistake
};
const ORDER = [A1, B1, A2, B2, GLOBE, C1, MAP].map((t) => t.q);

// ---------- the mistakes screen ----------

test('uk: the CTA counts the pool (minus fixed, minus a label without its scene); the fixed row shows «✓ Виправлено»', async ({
  page,
  tap,
}) => {
  await openUnit(page);
  await seedMixed(page);
  await openScreen(page, tap);
  await expect(cta(page)).toHaveText('🔁 Потренувати помилки (7)');
  // yesterday's day view: NO_SCENE (w 9) and C2 (w 2, fixed by today's later right — judged over 30 days, not the selected day)
  await tap(page.locator(`#mistakes .kfm-day[data-v="${YESTERDAY}"]`));
  await expect(page.locator('#mistakes .kfm-row .kfm-q')).toHaveText([NO_SCENE.q, C2.q]);
  await expect(rowOf(page, C2.q).locator('.kfm-fixed')).toHaveText('✓ Виправлено');
  await expect(page.locator('#mistakes .kfm-fixed')).toHaveCount(1); // NO_SCENE: still listed, unfixed, just not in the round
  await expect(page.locator('#mistakes .kfm-tip')).toHaveText('✓ Виправлено: останній раз — правильно і без підказки.');
  await expect(cta(page)).toHaveText('🔁 Потренувати помилки (7)'); // the tab does not change the count
});

test('no pool → no CTA (all fixed); ?fallos opens the screen and never starts a round', { tag: '@laptop' }, async ({ page, tap }) => {
  await openUnit(page);
  await seed(page, at(TODAY, '10:00'), A1.q, { w: 1 });
  await seed(page, at(TODAY, '10:01'), A1.q, { r: 1 });
  await openScreen(page, tap);
  await expect(page.locator('#mistakes .kfm-row')).toHaveCount(1);
  await expect(cta(page)).toHaveCount(0);
  await page.goto('/games/sociales-planeta/?parent&fallos');
  await expect(page.locator('#mistakes')).toBeVisible();
  await expect(page.locator('#play')).toBeHidden();
});

test('the pool changed after the screen was drawn: the CTA shows the screen again with «Зараз немає питань для повторення.»', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await openUnit(page);
  await seed(page, at(TODAY, '10:00'), A1.q, { w: 1 });
  await openScreen(page, tap);
  await expect(cta(page)).toHaveText('🔁 Потренувати помилки (1)');
  await seed(page, at(TODAY, '12:40'), A1.q, { r: 1 }); // fixed meanwhile (another tab / a sync)
  await tap(cta(page));
  await expect(page.locator('#mistakes')).toBeVisible();
  await expect(page.locator('#play')).toBeHidden();
  await expect(page.locator('#review-note')).toHaveText('Зараз немає питань для повторення.');
  await expect(cta(page)).toHaveCount(0);
});

// ---------- the round ----------

test('uk: mixed round in plan order — no strikes after 4 wrong, label per task with its station, glossary / 📜 per task, all renderers', async ({
  page,
  tap,
}) => {
  await openUnit(page);
  await seedMixed(page);
  const data0 = await gameData(page);
  await openScreen(page, tap);
  await page.clock.setFixedTime(at(TODAY, '13:00'));
  await tap(cta(page));
  await expect(page.locator('#play')).toBeVisible();
  const s = await session(page);
  expect(s.mode).toBe('review');
  expect(s.tasks.map((t) => t.q)).toEqual(ORDER);

  const label = page.locator('#play-label');
  const vocab = page.locator('#play-vocab');
  const text = page.locator('#play-text');
  const glossary = async (want) => {
    await tap(vocab);
    await expect(page.locator('#vocab-dlg dd').first()).toHaveText(want);
    await page.keyboard.press('Escape');
    await expect(page.locator('#vocab-dlg')).toHaveCount(0);
  };

  // 1 A1 (passage), wrong
  await expect(label.locator('.label-title')).toContainText('🔁 Повторення');
  await expect(label.locator('.label-station')).toHaveText('🌍 El planeta');
  await expect(label).toContainText('1/7');
  await expect(page.locator('#passage')).toContainText('cielo');
  await expect(text).toHaveCount(0);
  await glossary('скеля');
  await answer(page, tap, 'wrong');
  await expect(page.locator('#feedback .fb-rule')).toHaveText('Без вилучень — тренуйся спокійно.');
  await next(page, tap);
  // 2 B1: another station, its own glossary and the 📜 reading; wrong
  await expect(label).toContainText('🏞️ Los ríos');
  await expect(label).toContainText('2/7');
  await expect(text).toBeVisible();
  await glossary('річка');
  await answer(page, tap, 'wrong');
  await next(page, tap);
  // 3 A2, 4 B2 (listen): wrong, wrong — four in a row, the round goes on, no cards, no VAR
  await expect(text).toHaveCount(0);
  await answer(page, tap, 'wrong');
  await next(page, tap);
  await expect(page.locator('#listen')).toBeVisible();
  await answer(page, tap, 'wrong');
  await expect(page.locator('#cards i')).toHaveCount(0);
  await expect(page.locator('#var-btn')).toHaveCount(0);
  expect((await session(page)).sentOff).toBeFalsy();
  await next(page, tap);
  // 5 GLOBE: the label renderer with its scene; right
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#work .label-task')).toBeVisible();
  await answer(page, tap, 'right');
  await next(page, tap);
  // 6 C1: a station without glossary or text
  await expect(label).toContainText('🔊 Los sonidos');
  await expect(vocab).toHaveCount(0);
  await expect(text).toHaveCount(0);
  await answer(page, tap, 'right');
  await next(page, tap);
  // 7 MAP: the unit's own renderer
  await expect(page.locator('#work .world-map')).toBeVisible();
  await answer(page, tap, 'right');
  await next(page, tap);

  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#finish')).toHaveAttribute('data-review', '1');
  await expect(page.locator('#finish')).not.toHaveAttribute('data-sendoff', /.*/);
  await expect(page.locator('#finish .score-pill')).toContainText('3 / 7');
  // one tile per question in play order: 4 wrong (to practise again), then 3 right
  const strip = page.locator('#finish ol.review-strip');
  await expect(strip).toHaveAttribute('aria-hidden', 'true');
  expect(await strip.locator('li').evaluateAll((els) => els.map((e) => e.className))).toEqual([
    'again',
    'again',
    'again',
    'again',
    'ok',
    'ok',
    'ok',
  ]);
  await expect(page.locator('#review-done')).toHaveText('Повторення завершено!');
  await expect(page.locator('#review-result')).toHaveText('Правильно: 3/7. Монет: 1.'); // 3 first successes × ½ = 1.5 units → 1 coin
  await expect(page.locator('#review-mistakes')).toHaveText('📋 Мої помилки');
  await expect(page.locator('#review-hub')).toHaveText('Станції');
  expect(await gameData(page)).toEqual(data0); // station records, stars, exam, topics untouched
  // «📋 Мої помилки» rebuilds the pool: the 3 tasks answered right are fixed now
  await tap(page.locator('#review-mistakes'));
  await expect(cta(page)).toHaveText('🔁 Потренувати помилки (4)');
});

test('coins: ½ raw for the first success of a task today (soft too); a normal-game success today blocks it; a repeat today pays 0; no bonus', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await openUnit(page);
  await seed(page, at(YESTERDAY), C1.q, { w: 3 }); // X: no success today
  await seed(page, at(TODAY, '09:00'), C2.q, { w: 2, r: 1 }); // Y: a right answer in a station round today (same second → not fixed)
  await seed(page, at(YESTERDAY), SORT.q, { w: 1 }); // Z: answered with a second try in review
  const c0 = await coins(page);
  const games0 = (await record(page, SLUG))?.plays ?? 0;
  await openScreen(page, tap, at(TODAY, '12:00'));
  await expect(cta(page)).toHaveText('🔁 Потренувати помилки (3)');
  await page.clock.setFixedTime(at(TODAY, '12:10'));
  await tap(cta(page));
  // rank: X w3, Y w2 (n 3), Z w1; one station → rank order
  expect((await session(page)).tasks.map((t) => t.q)).toEqual([C1.q, C2.q, SORT.q]);
  await answer(page, tap, 'right'); // X: first success today → ½
  expect(await units(page)).toBe(0.5);
  await next(page, tap);
  await answer(page, tap, 'right'); // Y: already a success today → 0
  expect(await units(page)).toBe(0.5);
  await next(page, tap);
  await answer(page, tap, 'soft'); // Z: right with a second try is a success → ½
  expect(await units(page)).toBe(1);
  await next(page, tap);
  await expect(page.locator('#review-result')).toHaveText('Правильно: 3/3. Монет: 1.');
  expect(await coins(page)).toBe(c0 + 1); // a perfect review: no bonus
  expect((await record(page, SLUG)).plays).toBe(games0 + 1);

  // X reopened by a later wrong (a station round), Z still unfixed (soft): a second review the same day pays nothing
  await seed(page, at(TODAY, '12:20'), C1.q, { w: 1 });
  await page.clock.setFixedTime(at(TODAY, '12:30'));
  await tap(page.locator('#review-mistakes')); // the finish button rebuilds the pool
  await expect(cta(page)).toHaveText('🔁 Потренувати помилки (2)');
  await page.clock.setFixedTime(at(TODAY, '12:40'));
  await tap(cta(page));
  await answer(page, tap, 'right');
  await next(page, tap);
  await answer(page, tap, 'right');
  await next(page, tap);
  await expect(page.locator('#review-result')).toHaveText('Правильно: 2/2. Монет: 0.');
  expect(await units(page)).toBe(1);
  expect(await coins(page)).toBe(c0 + 1);
});

// Round purse (.pi/plan-round-purse.md): quitting a review forfeits its purse, but the day's first successes stay used.
test('quit mid-round: the purse is lost, the successes stay counted for today (budget used), no finish is recorded', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await openUnit(page);
  await seed(page, at(YESTERDAY), C1.q, { w: 3 });
  await seed(page, at(YESTERDAY), C3.q, { w: 2 });
  await seed(page, at(YESTERDAY), A2.q, { w: 1 });
  const c0 = await coins(page);
  await openScreen(page, tap);
  await tap(cta(page));
  await answer(page, tap, 'right');
  await next(page, tap);
  await answer(page, tap, 'right');
  await next(page, tap);
  expect(await units(page)).toBe(1);
  expect(await purse(page)).toBe(1);
  expect(await coins(page)).toBe(c0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#quit-dlg')).toHaveJSProperty('open', true);
  await expect(page.locator('#quit-purse')).toBeVisible();
  await tap(page.locator('#quit-yes'));
  await expect(page.locator('#hub')).toBeVisible();
  expect(await coins(page)).toBe(c0);
  expect(await openRound(page)).toBeNull();
  expect(await units(page)).toBe(1);
  expect(await record(page, SLUG)).toBeNull();
});

test('same day: wrong in a station, right in review → the row shows ✓ and leaves the pool; a one-task round', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await openUnit(page);
  await seed(page, at(TODAY, '10:00'), A2.q, { w: 1 });
  await openScreen(page, tap);
  await expect(cta(page)).toHaveText('🔁 Потренувати помилки (1)');
  await expect(rowOf(page, A2.q).locator('.kfm-fixed')).toHaveCount(0);
  await page.clock.setFixedTime(at(TODAY, '12:35'));
  await tap(cta(page));
  expect((await session(page)).tasks).toHaveLength(1);
  await answer(page, tap, 'right');
  await next(page, tap);
  await expect(page.locator('#review-result')).toHaveText('Правильно: 1/1. Монет: 0.'); // ½ unit: not a whole coin yet
  await tap(page.locator('#review-mistakes'));
  await expect(rowOf(page, A2.q).locator('.kfm-fixed')).toHaveText('✓ Виправлено');
  await expect(rowOf(page, A2.q)).toHaveAttribute('data-fixed', 'true');
  await expect(rowOf(page, A2.q)).toHaveClass(/\bis-fixed\b/);
  await expect(cta(page)).toHaveCount(0);
});

test('a wrong answer in review keeps the task in the pool (not fixed)', { tag: '@laptop' }, async ({ page, tap }) => {
  await openUnit(page);
  await seed(page, at(TODAY, '10:00'), A2.q, { w: 1 });
  await seed(page, at(TODAY, '10:00'), C1.q, { w: 2 });
  await openScreen(page, tap);
  await page.clock.setFixedTime(at(TODAY, '12:35'));
  await tap(cta(page));
  await answer(page, tap, 'wrong'); // C1 (w 2) first
  await next(page, tap);
  await answer(page, tap, 'right');
  await next(page, tap);
  await expect(page.locator('#review-result')).toHaveText('Правильно: 1/2. Монет: 0.');
  await tap(page.locator('#review-mistakes'));
  await expect(cta(page)).toHaveText('🔁 Потренувати помилки (1)');
  await tap(page.locator('#mistakes .kfm-tab[data-v="30"]'));
  await expect(rowOf(page, C1.q).locator('.kfm-fixed')).toHaveCount(0);
  await expect(rowOf(page, A2.q).locator('.kfm-fixed')).toHaveText('✓ Виправлено');
});

// ---------- es ----------

test('es (?lang=es): Spanish strings, no glossary in the round, no Cyrillic on the screen, in play and on the finish', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await openUnit(page, { lang: 'es' });
  await seed(page, at(YESTERDAY), C2.q, { w: 1 });
  await seed(page, at(TODAY, '11:00'), C2.q, { r: 1 }); // fixed
  await seed(page, at(TODAY, '10:00'), A1.q, { w: 2 });
  await seed(page, at(TODAY, '10:00'), B1.q, { w: 1 });
  await openScreen(page, tap);
  await expect(cta(page)).toHaveText('🔁 Repasar mis fallos (2)');
  await tap(page.locator('#mistakes .kfm-tab[data-v="30"]'));
  await expect(rowOf(page, C2.q).locator('.kfm-fixed')).toHaveText('✓ Corregido');
  await expect(page.locator('#mistakes .kfm-tip')).toHaveText('✓ Corregido: la última vez, bien y sin ayuda.');
  await expectNoCyrillic(page, 'mistakes screen with the CTA');
  await page.clock.setFixedTime(at(TODAY, '12:40'));
  await tap(cta(page));
  await expect(page.locator('#play-label')).toContainText('🔁 Repaso');
  await expect(page.locator('#play-vocab')).toHaveCount(0); // station a has a glossary, but only for the uk site
  await answer(page, tap, 'wrong');
  await expect(page.locator('#feedback .fb-rule')).toHaveText('Sin expulsiones: practica con calma.');
  await expectNoCyrillic(page, 'review play');
  await next(page, tap);
  await expect(page.locator('#play-vocab')).toHaveCount(0);
  await answer(page, tap, 'right');
  await next(page, tap);
  await expect(page.locator('#review-done')).toHaveText('¡Repaso terminado!');
  await expect(page.locator('#review-result')).toHaveText('Aciertos: 1/2. Monedas: 0.');
  await expect(page.locator('#review-mistakes')).toHaveText('📋 Mis fallos');
  await expect(page.locator('#review-hub')).toHaveText('Estaciones');
  await expectNoCyrillic(page, 'review finish');
  await tap(page.locator('#review-hub'));
  await expect(page.locator('#hub')).toBeVisible();
});

// ---------- keyboard and laptop fit ----------

test(
  'keyboard: Tab reaches the CTA, Enter starts the round, Enter goes on, Esc on the finish goes to the stations',
  { tag: '@laptop' },
  async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'laptop', 'keyboard flow: laptop only');
    await openUnit(page);
    await seed(page, at(TODAY, '10:00'), A2.q, { w: 1 });
    await page.clock.setFixedTime(at(TODAY, '12:30'));
    await page.locator('#mistakes-btn').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#mistakes')).toBeVisible();
    let focused = false;
    for (let i = 0; i < 25 && !focused; i++) {
      await page.keyboard.press('Tab');
      focused = await page.evaluate(() => document.activeElement?.id === 'kfm-review');
    }
    expect(focused, 'the CTA is reachable with Tab').toBe(true);
    await page.keyboard.press('Enter');
    await expect(page.locator('#play')).toBeVisible();
    await page.keyboard.press('v'); // A2 is true
    await expect(page.locator('#feedback .fb-actions .btn').first()).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#finish')).toBeVisible();
    await expect(page.locator('#review-mistakes')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#hub')).toBeVisible();
  },
);

test(
  '1280×650: the mistakes screen with the CTA, a label task, the map task and the finish fit without page scroll',
  { tag: '@laptop' },
  async ({ page, tap }, testInfo) => {
    test.skip(testInfo.project.name !== 'laptop', 'laptop size');
    await page.setViewportSize({ width: 1280, height: 650 });
    await openUnit(page);
    await seedMixed(page);
    await openScreen(page, tap);
    await expect(cta(page)).toBeVisible();
    await page.waitForTimeout(150);
    expect(await overflow(page), 'mistakes screen').toBeLessThanOrEqual(2);
    const box = await cta(page).boundingBox();
    expect(box.y + box.height, 'the CTA is on screen').toBeLessThanOrEqual(650);
    await page.clock.setFixedTime(at(TODAY, '13:00'));
    await tap(cta(page));
    for (let i = 0; i < ORDER.length; i++) {
      const t = await player.sessionTask(page);
      await page.waitForTimeout(100);
      expect(await overflow(page), `play: ${t.q}`).toBeLessThanOrEqual(2);
      await answer(page, tap, 'right');
      await page.waitForTimeout(100);
      // After the answer, the globe label scene and the world map overflow by ~26 px in a normal station round too (pre-existing,
      // reported): not a review regression, so their feedback is not checked here.
      if (t.type !== 'label' && t.type !== 'mapTap') expect(await overflow(page), `feedback: ${t.q}`).toBeLessThanOrEqual(2);
      await next(page, tap);
    }
    await expect(page.locator('#finish')).toBeVisible();
    await page.waitForTimeout(150);
    expect(await overflow(page), 'finish').toBeLessThanOrEqual(2);
  },
);
