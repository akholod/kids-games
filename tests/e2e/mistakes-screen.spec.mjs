// Phase 4b: the «📋 Мої помилки / Mis fallos» screen (KFMistakes.render in shared/mistakes.js) inside a KFExam unit and
// math-exam. Expected values: .pi/plan-exam-mistakes.md «Phase 4 contract» (4b) and the task that ordered these tests.
// The log is seeded with KF.mistake in ?parent mode, at fixed dates (page.clock.setFixedTime), so «today» / «yesterday» are known;
// one test plays a real station round. A content-only fake unit is served in place of sociales-planeta's content.js.
import { test, expect, open, expectNoCyrillic } from './helpers.mjs';

const SLUG = 'exam-demo';
const TODAY = '2026-11-25';
const at = (day) => new Date(`${day}T12:00:00Z`);
const YESTERDAY = '2026-11-24';

const choice = (q, options, answer, extra = {}) => ({ type: 'choice', q, options, answer, ...extra });
const tf = (q, truth) => ({ type: 'tf', q, truth });
const station = (id, title, icon, tasks) => ({ id, title, icon, intro: 'Prueba.', tasks });

// Ten tasks with distinct questions and answers; station p has six (one round), station s the rest.
const P = [
  choice('¿Qué color tiene el cielo?', ['verde', 'azul', 'rojo'], 1, { passage: 'El [cielo] de día.' }),
  choice('¿Cuántas patas tiene un perro?', ['dos', 'cuatro'], 1),
  tf('El sol es una estrella.', true),
  tf('Los peces vuelan.', false),
  choice('¿Dónde vive el pez?', ['en el agua', 'en el árbol', 'en la arena'], 0),
  tf('La luna da vueltas a la Tierra.', true),
];
const S = [
  choice('¿Qué animal maúlla?', ['gato', 'vaca'], 0),
  choice('¿Qué animal ladra?', ['gato', 'perro'], 1),
  choice('¿Qué animal muge?', ['vaca', 'pato'], 0),
  choice('¿Qué animal hace cua?', ['gato', 'pato'], 1),
];
const UNIT = {
  slug: SLUG,
  lang: 'es',
  title: 'Unidad de prueba',
  subject: 'Pruebas',
  intro: 'Prueba de la pantalla de fallos.',
  round: 6,
  practice: { strikes: 3 },
  stations: [station('p', 'El planeta', '🌍', P), station('s', 'Los sonidos', '🔊', S)],
  exam: { perStation: { p: 2, s: 2 } },
};

const openUnit = async (page, { lang, fallos = false } = {}) => {
  await page.route('**/games/sociales-planeta/content.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: `window.SP_CONTENT = ${JSON.stringify(UNIT)};` }),
  );
  if (fallos) {
    await page.goto(`/games/sociales-planeta/?parent${lang ? `&lang=${lang}` : ''}&fallos`);
    await page.evaluate(() => document.fonts.ready);
  } else await open(page, '/games/sociales-planeta/', { lang });
};

// Adds counts for the task with question q on `day`: { w, s, r } times KF.mistake.
const seed = async (page, day, q, { w = 0, s = 0, r = 0 }) => {
  await page.clock.setFixedTime(at(day));
  await page.evaluate(
    ([qq, c]) => {
      const st = SP_CONTENT.stations.find((x) => x.tasks.some((t) => t.q === qq));
      const key = KFExam.taskId(
        st.tasks.find((t) => t.q === qq),
        st.id,
      );
      for (const [o, n] of Object.entries(c)) for (let i = 0; i < n; i++) KF.mistake(SP_CONTENT.slug, key, o);
    },
    [q, { w, s, r }],
  );
};
const seedKey = (page, slug, key, outcome, example) =>
  page.evaluate(([s, k, o, e]) => KF.mistake(s, k, o, e), [slug, key, outcome, example]);

const screen = (page) => page.locator('#mistakes');
const rowsEl = (page) => page.locator('#mistakes .kfm-row');
const qs = (page) => page.locator('#mistakes .kfm-row .kfm-q');
const tab = (page, v) => page.locator(`#mistakes .kfm-tab[data-v="${v}"]`);
const openScreen = async (page, tap) => {
  await page.clock.setFixedTime(at(TODAY));
  await tap(page.locator('#mistakes-btn'));
  await expect(screen(page)).toBeVisible();
};

// Seeds the order fixture (today = 2026-11-25):
//   cielo  w 3 s 2 today                   → 7 / 30 days: 3 of 5, with help 2
//   patas  w 2 r 2 today, w 3 yesterday     → 5 of 7 (most wrong in 7 days)
//   sol    w 1 today
//   peces  w 4 ten days ago                 → only in 30 days
//   pez    r 3 today                        → never shown (no mistakes)
const seedOrder = async (page) => {
  await seed(page, '2026-11-15', P[3].q, { w: 4 });
  await seed(page, YESTERDAY, P[1].q, { w: 3 });
  await seed(page, TODAY, P[0].q, { w: 3, s: 2 });
  await seed(page, TODAY, P[1].q, { w: 2, r: 2 });
  await seed(page, TODAY, P[2].q, { w: 1 });
  await seed(page, TODAY, P[4].q, { r: 3 });
};

// ---------- a real round ----------

test('a station round with one wrong answer: the screen lists that question once, «1 помилка з 1 спроби», with its right answer', async ({
  page,
  tap,
}) => {
  await openUnit(page);
  await page.evaluate(() => __exam.startStation('p'));
  let missed = null;
  for (let i = 0; i < 6; i++) {
    const t = await page.evaluate(() => __exam.session.task);
    const wrong = i === 0;
    if (wrong) missed = t;
    if (t.type === 'tf') await page.keyboard.press(t.truth !== wrong ? 'v' : 'f');
    else {
      const shown = await page.locator('#work .choice').allTextContents();
      const right = shown.findIndex((s) => s.includes(t.options[t.answer]));
      await page.keyboard.press(String((wrong ? (right + 1) % shown.length : right) + 1));
    }
    await expect(page.locator('#feedback .fb-actions .btn').first()).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
  await tap(page.locator('#mistakes-btn'));
  await expect(screen(page)).toBeVisible();
  await expect(rowsEl(page)).toHaveCount(1);
  await expect(qs(page)).toHaveText(missed.q);
  await expect(rowsEl(page).locator('.kfm-count')).toHaveText('1 помилка з 1 спроби');
  const right = missed.type === 'tf' ? (missed.truth ? 'Verdadero' : 'Falso') : missed.options[missed.answer];
  await expect(rowsEl(page).locator('.kfm-a')).toContainText(right);
  await expect(rowsEl(page).locator('.kfm-topic')).toContainText('El planeta');
});

// ---------- views ----------

test('uk: day view — today first, the day chip shows today’s wrong count, rows of today most wrong first; yesterday has its own rows', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await openUnit(page);
  await seedOrder(page);
  await openScreen(page, tap);
  await expect(page.locator('#mistakes h1')).toHaveText('📋 Мої помилки');
  await expect(tab(page, 'day')).toHaveText('По днях');
  await expect(tab(page, 'day')).toHaveAttribute('aria-selected', 'true');
  const chips = page.locator('#mistakes .kfm-day');
  await expect(chips).toHaveCount(3); // today, yesterday, 2026-11-15
  await expect(chips.first()).toHaveAttribute('data-v', TODAY);
  await expect(chips.first()).toHaveAttribute('aria-selected', 'true');
  await expect(chips.first().locator('span')).toHaveText('Сьогодні');
  await expect(chips.first().locator('b')).toHaveText('6'); // 3 + 2 + 1
  await expect(chips.nth(1).locator('span')).toHaveText('Вчора');
  await expect(chips.nth(1).locator('b')).toHaveText('3');
  await expect(qs(page)).toHaveText([P[0].q, P[1].q, P[2].q]);
  await expect(rowsEl(page).locator('.kfm-count')).toHaveText(['3 помилки з 5 спроб', '2 помилки з 4 спроб', '1 помилка з 1 спроби']);
  await expect(rowsEl(page).first().locator('.kfm-extra')).toHaveText('з підказкою: 2');
  await expect(rowsEl(page).first().locator('.kfm-ctx')).toHaveText('El cielo de día.');
  await expect(rowsEl(page).first().locator('.kfm-a')).toContainText('azul');
  await tap(chips.nth(1));
  await expect(qs(page)).toHaveText([P[1].q]);
  await expect(rowsEl(page).locator('.kfm-count')).toHaveText(['3 помилки з 3 спроб']);
});

test('uk: 7 and 30 days order by wrong count; the 7-day row shows its per-day strip; a day outside 7 days only in 30', async ({
  page,
  tap,
}) => {
  await openUnit(page);
  await seedOrder(page);
  await openScreen(page, tap);
  await tap(tab(page, '7'));
  await expect(tab(page, '7')).toHaveText('7 днів');
  await expect(qs(page)).toHaveText([P[1].q, P[0].q, P[2].q]);
  await expect(rowsEl(page).locator('.kfm-n')).toHaveText(['5×', '3×', '1×']);
  await expect(rowsEl(page).first().locator('.kfm-count')).toHaveText('5 помилок із 7 спроб');
  await expect(rowsEl(page).first().locator('.kfm-extra')).toHaveText('сьогодні: 2 · вчора: 3');
  await tap(tab(page, '30'));
  await expect(tab(page, '30')).toHaveText('30 днів');
  await expect(qs(page)).toHaveText([P[1].q, P[3].q, P[0].q, P[2].q]);
  await expect(rowsEl(page).nth(1).locator('.kfm-a')).toContainText('Falso'); // «Los peces vuelan.» is false
});

test('es (?lang=es): Spanish texts, the strip «hoy: 2 · ayer: 3», no Cyrillic anywhere on the screen', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await openUnit(page, { lang: 'es' });
  await seedOrder(page);
  await expect(page.locator('#mistakes-btn')).toHaveText('📋 Mis fallos');
  await openScreen(page, tap);
  await expect(page.locator('#mistakes h1')).toHaveText('📋 Mis fallos');
  await expect(tab(page, 'day')).toHaveText('Por días');
  await expect(page.locator('#mistakes .kfm-day').first().locator('span')).toHaveText('Hoy');
  await expectNoCyrillic(page, 'mistakes, by day');
  await tap(tab(page, '7'));
  await expect(tab(page, '7')).toHaveText('7 días');
  await expect(rowsEl(page).first().locator('.kfm-extra')).toHaveText('hoy: 2 · ayer: 3');
  await expectNoCyrillic(page, 'mistakes, 7 days');
  await tap(tab(page, '30'));
  await expectNoCyrillic(page, 'mistakes, 30 days');
});

// ---------- hidden rows, pager, empty ----------

test('a row whose task is gone from the content is hidden (also from the day count)', { tag: '@laptop' }, async ({ page, tap }) => {
  await openUnit(page);
  await seed(page, TODAY, P[2].q, { w: 1 });
  await seedKey(page, SLUG, 'p/gone1', 'w');
  await seedKey(page, SLUG, 'p/gone1', 'w');
  await seedKey(page, SLUG, 'zz/abc', 'w');
  await openScreen(page, tap);
  await expect(qs(page)).toHaveText([P[2].q]);
  await expect(page.locator('#mistakes .kfm-day b')).toHaveText(['1']);
  await tap(tab(page, '30'));
  await expect(qs(page)).toHaveText([P[2].q]);
});

test('only gone tasks in the log: the empty state', { tag: '@laptop' }, async ({ page, tap }) => {
  await openUnit(page);
  await seedKey(page, SLUG, 'p/gone1', 'w');
  await openScreen(page, tap);
  await expect(page.locator('#mistakes .kfm-empty')).toBeVisible();
  await expect(rowsEl(page)).toHaveCount(0);
});

test('pager: ten mistaken tasks are split into pages; ← / → walk them in order, each row once; ends disabled', async ({ page, tap }) => {
  await openUnit(page);
  const all = [...P, ...S];
  // w 10 … 1: the order is the seeding order
  for (const [i, t] of all.entries()) await seed(page, TODAY, t.q, { w: 10 - i });
  await openScreen(page, tap);
  const prev = page.locator('#mistakes .kfm-pg').first();
  const next = page.locator('#mistakes .kfm-pg').last();
  const num = page.locator('#mistakes .kfm-pnum');
  await expect(page.locator('#mistakes .kfm-pager')).toBeVisible();
  await expect(prev).toBeDisabled();
  const pages = Number((await num.textContent()).split('/')[1]);
  expect(pages).toBeGreaterThanOrEqual(2);
  const seen = [];
  for (let p = 1; p <= pages; p++) {
    await expect(num).toHaveText(`${p} / ${pages}`);
    const n = await rowsEl(page).count();
    expect(n, `page ${p}`).toBeGreaterThan(0);
    expect(n, `page ${p}`).toBeLessThanOrEqual(8);
    seen.push(...(await qs(page).allTextContents()));
    if (p < pages) await tap(next);
  }
  await expect(next).toBeDisabled();
  expect(seen).toEqual(all.map((t) => t.q));
  await tap(prev);
  await expect(num).toHaveText(`${pages - 1} / ${pages}`);
});

test('empty log: the empty state, no tabs, no rows; back returns to the hub', { tag: '@laptop' }, async ({ page, tap }) => {
  await openUnit(page);
  await openScreen(page, tap);
  await expect(page.locator('#mistakes .kfm-empty h2')).toHaveText('Чистий аркуш ✨');
  await expect(page.locator('#mistakes .kfm-tab')).toHaveCount(0);
  await expect(rowsEl(page)).toHaveCount(0);
  await tap(page.locator('#mistakes .kfm-back'));
  await expect(page.locator('#hub')).toBeVisible();
  await expect(screen(page)).toBeHidden();
});

test('?fallos opens the screen at once; Esc goes back to the hub', { tag: '@laptop' }, async ({ page }) => {
  await page.clock.setFixedTime(at(TODAY));
  await openUnit(page, { fallos: true });
  await expect(screen(page)).toBeVisible();
  await expect(page.locator('#hub')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
  await expect(screen(page)).toBeHidden();
});

// ---------- real units ----------

test('english-animals: a true / false row shows the unit’s «True» / «False»', { tag: '@laptop' }, async ({ page, tap }) => {
  await page.clock.setFixedTime(at(TODAY));
  await open(page, '/games/english-animals/');
  const qsTf = await page.evaluate(() => {
    const out = {};
    for (const s of EA_CONTENT.stations)
      for (const t of s.tasks) {
        if (t.type !== 'tf' || !t.passage || t.listen) continue;
        const k = t.truth ? 'yes' : 'no';
        if (out[k]) continue;
        out[k] = t.passage.replace(/\[|\]/g, '');
        KF.mistake(EA_CONTENT.slug, KFExam.taskId(t, s.id), 'w');
        if (t.truth) KF.mistake(EA_CONTENT.slug, KFExam.taskId(t, s.id), 'w'); // the true one first (2 wrong)
      }
    return out;
  });
  await openScreen(page, tap);
  await expect(rowsEl(page).locator('.kfm-ctx')).toHaveText([qsTf.yes, qsTf.no]);
  await expect(rowsEl(page).locator('.kfm-a')).toHaveText([/True$/, /False$/]);
});

test('math-exam: a row = station, «Рівень n: <level title>», the stored example and its answer; an unknown level is hidden', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await page.clock.setFixedTime(at(TODAY));
  await open(page, '/games/math-exam/');
  await seedKey(page, 'math-exam', 'valor.2.v1', 'w', { q: '¿Cuánto vale el 3 en 4352?', a: '300' });
  await seedKey(page, 'math-exam', 'valor.2.v1', 'r');
  await seedKey(page, 'math-exam', 'valor.99.v1', 'w', { q: 'gone', a: 'x' });
  await seedKey(page, 'math-exam', 'nope.1.v1', 'w', { q: 'gone', a: 'x' });
  await openScreen(page, tap);
  await expect(rowsEl(page)).toHaveCount(1);
  await expect(rowsEl(page).locator('.kfm-topic')).toContainText('Taquilla');
  await expect(qs(page)).toHaveText('Рівень 2: Значення цифри');
  await expect(rowsEl(page).locator('.kfm-ctx')).toHaveText('¿Cuánto vale el 3 en 4352?');
  await expect(rowsEl(page).locator('.kfm-a')).toContainText('300');
  await expect(rowsEl(page).locator('.kfm-count')).toHaveText('1 помилка з 2 спроб');
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
});

test('math-exam ?lang=es: «Nivel 2: Valor de la cifra», no Cyrillic', { tag: '@laptop' }, async ({ page, tap }) => {
  await page.clock.setFixedTime(at(TODAY));
  await open(page, '/games/math-exam/', { lang: 'es' });
  await seedKey(page, 'math-exam', 'valor.2.v1', 'w', { q: '¿Cuánto vale el 3 en 4352?', a: '300' });
  await openScreen(page, tap);
  await expect(qs(page)).toHaveText('Nivel 2: Valor de la cifra');
  await expectNoCyrillic(page, 'math-exam mistakes');
});

// ---------- keyboard ----------

test(
  'keyboard: Tab to the hub button + Enter opens; arrows switch the views; Esc back to the hub with the button focused',
  { tag: '@laptop' },
  async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'laptop', 'keyboard flow: laptop only');
    await openUnit(page);
    await seedOrder(page);
    await page.clock.setFixedTime(at(TODAY));
    const btn = page.locator('#mistakes-btn');
    for (let i = 0; i < 40 && !(await btn.evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(btn).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(screen(page)).toBeVisible();
    await expect(tab(page, 'day')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(tab(page, '7')).toBeFocused();
    await expect(tab(page, '7')).toHaveAttribute('aria-selected', 'true');
    await expect(qs(page)).toHaveText([P[1].q, P[0].q, P[2].q]);
    await page.keyboard.press('ArrowRight');
    await expect(tab(page, '30')).toHaveAttribute('aria-selected', 'true');
    await expect(qs(page)).toHaveCount(4);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(tab(page, 'day')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('#hub')).toBeVisible();
    await expect(btn).toBeFocused();
  },
);
