// Phase 3 (three strikes + mistake log, .pi/plan-exam-mistakes.md «Phase 3 contract»): KFExam station rounds of a unit
// with `practice: { strikes }` — cards, the sent-off finish, held coins paid once at a normal finish, the mistake log.
// A content-only fake unit is served in place of sociales-planeta's content.js (like exam-engine.spec.mjs).
import { test, expect, open, coins, record, purse, openRound, trackRound, expectSettledOnce, spendBudget } from './helpers.mjs';

const SLUG = 'exam-demo';

const choice = (q, options, answer) => ({ type: 'choice', q, options, answer });
const tf = (q, truth) => ({ type: 'tf', q, truth });
const sort = (q) => ({
  type: 'sort',
  q,
  bins: [
    { id: 'big', label: 'Grandes', icon: '🐘' },
    { id: 'small', label: 'Pequeños', icon: '🐜' },
  ],
  items: [
    { text: 'elefante', bin: 'big' },
    { text: 'hormiga', bin: 'small' },
  ],
});

// Six choice / true-false tasks: every round of 6 draws each once, and each can be missed on purpose.
const six = (p) => [
  choice(`${p}1`, ['x', 'y', 'z'], 1),
  choice(`${p}2`, ['x', 'y'], 0),
  tf(`${p}3`, true),
  tf(`${p}4`, false),
  choice(`${p}5`, ['x', 'y', 'z'], 2),
  tf(`${p}6`, true),
];
const station = (id, tasks, extra = {}) => ({ id, title: `Estación ${id}`, icon: '🔹', intro: 'Prueba.', tasks, ...extra });

// Placeholders in unit strings are filled by KF.i18n: the exact n the engine passes is visible.
const STRINGS = { introStrikes: 'Límite: {n}', stationOffText: 'Fuera con {n} fallos' };

const UNIT = {
  slug: SLUG,
  lang: 'es',
  title: 'Unidad de prueba',
  subject: 'Pruebas',
  intro: 'Prueba de tres fallos.',
  round: 6,
  practice: { strikes: 3 },
  strings: STRINGS,
  stations: [
    station('p', six('P')),
    station('t', six('T'), { text: { title: 'La lectura', paragraphs: ['Había una vez un río.'] } }),
    station('v', six('V'), { vocab: [['la roca', 'скеля']] }),
    station('m', [...six('M').slice(0, 5), sort('M-sort')]),
  ],
  exam: { perStation: { p: 4 } },
};

const openUnit = async (page, extra = {}) => {
  const unit = { ...UNIT, ...extra };
  for (const k of Object.keys(unit)) if (unit[k] === undefined) delete unit[k];
  await page.route('**/games/sociales-planeta/content.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: `window.SP_CONTENT = ${JSON.stringify(unit)};` }),
  );
  await open(page, '/games/sociales-planeta/');
  return unit;
};

const ownTexts = (page, selector) =>
  page.evaluate(
    (sel) =>
      [...document.querySelectorAll(sel)].map((b) =>
        [...b.childNodes]
          .filter((n) => n.nodeType === 3)
          .map((n) => n.textContent)
          .join(''),
      ),
    selector,
  );

const session = (page) => page.evaluate(() => __exam.session);

// Answers the current task by keys: right, wrong (choice / tf), or soft (sort: one wrong bin first).
const answer = async (page, how = 'right') => {
  const key = (k) => page.keyboard.press(k);
  const t = await page.evaluate(() => __exam.session.task);
  const wrong = how === 'wrong';
  switch (t.type) {
    case 'choice': {
      const shown = await ownTexts(page, '#work .choice');
      const right = shown.indexOf(t.options[t.answer]);
      return key(String(wrong ? ((right + 1) % shown.length) + 1 : right + 1));
    }
    case 'tf':
      return key(t.truth !== wrong ? 'v' : 'f');
    case 'sort': {
      let slip = how === 'soft';
      for (let i = 0; i < 10 && !(await page.evaluate(() => __exam.session.answered)); i++) {
        const chip = await page.locator('#work .chip[aria-pressed=true]').first().textContent();
        const bin = t.bins.findIndex((b) => b.id === t.items.find((it) => it.text === chip).bin);
        await key(String((slip ? 1 - bin : bin) + 1));
        slip = false;
      }
      return;
    }
    default:
      throw new Error(`unsupported task type ${t.type}`);
  }
};

// Answers task i of the round and checks the feedback is up; `how(i)` picks right / wrong.
const answerAt = async (page, how) => {
  await answer(page, how);
  await expect(page.locator('#feedback .fb-actions .btn').first()).toBeFocused();
};

const today = (page) => page.evaluate(() => new Date().toISOString().slice(0, 10));
const units = (page, day) => page.evaluate(([d, s]) => KF.get().earned?.[d]?.[s] ?? 0, [day, SLUG]);
const stationRec = (page, id) => page.evaluate(([s, i]) => KF.gameData(s).st?.[i] ?? null, [SLUG, id]);

// Plays a whole station round: `wrongAt` = indexes missed on purpose; ends on the finish screen.
const playRound = async (page, wrongAt = []) => {
  const n = (await session(page)).tasks.length;
  for (let i = 0; i < n; i++) {
    await answerAt(page, wrongAt.includes(i) ? 'wrong' : 'right');
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
};

// ---------- strikes ----------

test('practice: 1st and 2nd miss = yellow cards with the strikes left, the 3rd = red, «Ver resultado», a sent-off finish without coins or a record', async ({
  page,
  tap,
}) => {
  await openUnit(page);
  // The intro dialog tells the rule with the unit's strike count.
  await tap(page.locator('#stations .station').first());
  await expect(page.locator('#intro-strikes')).toBeVisible();
  await expect(page.locator('#intro-strikes')).toHaveText('Límite: 3');
  await page.keyboard.press('Escape');

  // A first round with one miss sets the record 5/6.
  await page.evaluate(() => __exam.startStation('p'));
  await playRound(page, [3]);
  const before = await stationRec(page, 'p');
  expect(before).toMatchObject({ best: 5, max: 6, plays: 1 });
  const plays0 = (await record(page, SLUG)).plays;

  await page.evaluate(() => __exam.startStation('p'));
  const c0 = await coins(page);
  const u0 = await units(page, await today(page));
  await expect(page.locator('#cards i')).toHaveCount(0);

  // 1st miss: yellow, two left, the round goes on
  await answerAt(page, 'wrong');
  await expect(page.locator('#cards i.y')).toHaveCount(1);
  await expect(page.locator('#cards i.r')).toHaveCount(0);
  await expect(page.locator('#feedback .ref-card.y')).toBeVisible();
  await expect(page.locator('#feedback .ref .fb-title')).toHaveText('¡Tarjeta amarilla!');
  await expect(page.locator('#feedback .ref p').last()).toHaveText('¡Cuidado! Te quedan 2.');
  await expect(page.locator('#feedback .fb-actions .btn')).toHaveText(['Siguiente →']);
  await page.keyboard.press('Enter');
  expect((await session(page)).index).toBe(1);

  // a right answer: its coin waits in the round purse
  await answerAt(page, 'right');
  expect(await coins(page)).toBe(c0);
  expect(await purse(page)).toBe(1);
  await page.keyboard.press('Enter');

  // 2nd miss: two yellows, one left
  await answerAt(page, 'wrong');
  await expect(page.locator('#cards i.y')).toHaveCount(2);
  await expect(page.locator('#feedback .ref p').last()).toHaveText('¡Cuidado! Te quedan 1.');
  await page.keyboard.press('Enter');
  expect((await session(page)).index).toBe(3);

  // 3rd miss (task 4 of 6): red, one button only
  await answerAt(page, 'wrong');
  await expect(page.locator('#cards i')).toHaveCount(3);
  await expect(page.locator('#cards i.r')).toHaveCount(1);
  await expect(page.locator('#feedback .ref-card.r')).toBeVisible();
  await expect(page.locator('#feedback .ref .fb-title')).toHaveText('¡Tarjeta roja!');
  await expect(page.locator('#feedback .ref p').last()).toHaveText('El árbitro te saca del campo.');
  await expect(page.locator('#feedback .fb-actions .btn')).toHaveText(['Ver resultado →']);
  await expect(page.locator('#var-btn')).toHaveCount(0);
  await page.keyboard.press('Enter');

  // The round ends at once: tasks 5 and 6 are never played.
  const fin = page.locator('#finish');
  await expect(fin).toBeVisible();
  await expect(fin).toHaveAttribute('data-sendoff', '1');
  await expect(fin.locator('h1')).toHaveText('¡Expulsado! 🟥');
  await expect(fin.locator('.eyebrow')).toContainText('Estación p');
  await expect(fin.locator('.msg')).toHaveText('Fuera con 3 fallos');
  await expect(fin.locator('.score-pill')).toContainText('1 / 6');
  await expect(fin.locator('.big-stars')).toHaveCount(0);
  // the round's wrong questions (tasks 1, 3 and 4), in round order
  const qs = (await session(page)).tasks.map((t) => t.q);
  await expect(fin.locator('.report .rrow')).toHaveText([qs[0], qs[2], qs[3]]);
  await expect(fin.locator('.actions .btn')).toHaveText(['Otra vez', 'A las estaciones']); // no text, no glossary: no review
  expect(await coins(page)).toBe(c0);
  // the purse is lost with the red card and used none of today's budget; no settlement row
  expect(await openRound(page)).toBeNull();
  expect(await units(page, await today(page))).toBe(u0);
  await expect(fin.locator('.kf-settle')).toHaveCount(0);
  expect(await stationRec(page, 'p')).toEqual(before);
  // the round is still reported to the catalog: one more play, nota 2/10 does not lower the best
  expect(await record(page, SLUG)).toMatchObject({ plays: plays0 + 1, best: 8, max: 10 });

  // «Otra vez» starts a fresh round of the same station
  await tap(fin.locator('.actions .btn').first());
  await expect(page.locator('#play')).toBeVisible();
  const s = await session(page);
  expect(s).toMatchObject({ mode: 'station', station: 'p', index: 0, cards: 0, score: 0 });
  expect(s.tasks).toHaveLength(6);
  expect(await openRound(page)).toMatchObject({ coins: 0, status: 'open' });
  await expect(page.locator('#cards i')).toHaveCount(0);

  // the hub tile keeps the old record
  await page.evaluate(() => __exam.toHub());
  await expect(page.locator('#stations .station').first()).toContainText('Mejor: 5/6');
  expect(await coins(page)).toBe(c0);
});

test('practice.strikes 2: the 2nd miss is already red and ends the round', { tag: '@laptop' }, async ({ page }) => {
  await openUnit(page, { practice: { strikes: 2 } });
  await page.evaluate(() => __exam.startStation('p'));
  await answerAt(page, 'wrong');
  await expect(page.locator('#cards i.y')).toHaveCount(1);
  await expect(page.locator('#feedback .ref p').last()).toHaveText('¡Cuidado! Te quedan 1.');
  await page.keyboard.press('Enter');
  await answerAt(page, 'wrong');
  await expect(page.locator('#cards i')).toHaveCount(2);
  await expect(page.locator('#cards i.r')).toHaveCount(1);
  await expect(page.locator('#feedback .fb-actions .btn')).toHaveText(['Ver resultado →']);
  await page.keyboard.press('Enter');
  await expect(page.locator('#finish')).toHaveAttribute('data-sendoff', '1');
  await expect(page.locator('#finish .msg')).toHaveText('Fuera con 2 fallos');
  expect(await stationRec(page, 'p')).toBeNull();
});

test('practice sent off: «Repasar el tema» opens the station reading (with a text) or the glossary (uk, vocab) without starting a round', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await openUnit(page);
  for (const [id, dlg] of [
    ['t', '#text-dlg'],
    ['v', '#vocab-dlg'],
  ]) {
    await page.evaluate((i) => __exam.startStation(i), id);
    for (let i = 0; i < 3; i++) {
      await answerAt(page, 'wrong');
      await page.keyboard.press('Enter');
    }
    const fin = page.locator('#finish');
    await expect(fin).toHaveAttribute('data-sendoff', '1');
    const buttons = fin.locator('.actions .btn');
    await expect(buttons).toHaveCount(3);
    await expect(buttons.first()).toHaveText('Otra vez');
    await expect(buttons.last()).toHaveText('A las estaciones');
    await tap(buttons.nth(1));
    await expect(page.locator(dlg)).toHaveJSProperty('open', true);
    await expect(page.locator('#play')).toBeHidden();
    expect(await session(page)).toMatchObject({ mode: 'station', station: id, cards: 3, index: 3 }); // the sent-off session, no new round
    await page.keyboard.press('Escape');
    await expect(page.locator(`${dlg}[open]`)).toHaveCount(0); // closed (the engine may remove it)
    await expect(fin).toBeVisible();
  }
});

test('a unit without practice: a station miss shows no card, a right answer goes into the purse at once, nothing is logged', {
  tag: '@laptop',
}, async ({ page }) => {
  await openUnit(page, { practice: undefined });
  await page.locator('#stations .station').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro-strikes')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.evaluate(() => __exam.startStation('p'));
  const c0 = await coins(page);
  await answerAt(page, 'wrong');
  await expect(page.locator('#cards i')).toHaveCount(0);
  await expect(page.locator('#feedback .ref-card')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await answerAt(page, 'right');
  expect(await purse(page)).toBe(1); // at once, into the round purse
  expect(await coins(page)).toBe(c0);
  await page.keyboard.press('Enter');
  for (let i = 2; i < 4; i++) {
    await answerAt(page, 'wrong'); // 3 misses in all: the round goes on
    await page.keyboard.press('Enter');
  }
  expect((await session(page)).index).toBe(4);
  for (let i = 4; i < 6; i++) {
    await answerAt(page, 'right');
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#finish')).not.toHaveAttribute('data-sendoff', '1');
  expect(await coins(page)).toBe(c0 + 3); // 3 right answers, one coin each
  expect(await stationRec(page, 'p')).toMatchObject({ best: 3, max: 6, plays: 1 });
  expect(await page.evaluate((s) => KF.mistakes(s), SLUG)).toEqual({ days: {}, ex: {} });
});

// ---------- held coins ----------

test('held coins: nothing during the round, score coins once at a normal finish; the perfect bonus as before', { tag: '@laptop' }, async ({
  page,
}) => {
  await openUnit(page);
  const day = await today(page);
  await page.evaluate(() => __exam.startStation('p'));
  const c0 = await coins(page);
  const u0 = await units(page, day);
  await trackRound(page);
  const held = [1, 2, 2, 3, 4]; // right, right, wrong, right, right
  for (let i = 0; i < 5; i++) {
    await answerAt(page, i === 2 ? 'wrong' : 'right');
    expect(await coins(page), `after task ${i + 1}`).toBe(c0);
    expect(await purse(page), `purse after task ${i + 1}`).toBe(held[i]);
    await page.keyboard.press('Enter');
  }
  expect(await units(page, day), 'no budget used before the finish').toBe(u0);
  await answerAt(page, 'right');
  expect(await coins(page)).toBe(c0);
  await page.keyboard.press('Enter');
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#finish')).not.toHaveAttribute('data-sendoff', '1');
  await expectSettledOnce(page, { wallet0: c0, held: 5, credited: 5 }); // 5 right, not perfect: no bonus
  expect((await units(page, day)) - u0).toBe(5);
  await expect(page.locator('#finish .msg')).toContainText('Has ganado 5 🪙.');
  // leaving the finish screen pays nothing more
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
  expect(await coins(page)).toBe(c0 + 5);

  // perfect first time: 6 + the bonus 5; perfect again: 6
  const c1 = await coins(page);
  await page.evaluate(() => __exam.startStation('p'));
  await playRound(page);
  expect(await coins(page)).toBe(c1 + 11);
  await expect(page.locator('#finish .msg')).toContainText('Has ganado 11 🪙.');
  await page.evaluate(() => __exam.startStation('p'));
  await playRound(page);
  expect(await coins(page)).toBe(c1 + 17);
});

test('held coins with practiceCoin 0.5: score × 0.5 units at the finish', { tag: '@laptop' }, async ({ page }) => {
  await openUnit(page, { practiceCoin: 0.5 });
  const day = await today(page);
  await page.evaluate(() => __exam.startStation('p'));
  const c0 = await coins(page);
  const u0 = await units(page, day);
  await playRound(page, [0, 1]); // 4 right
  expect(await coins(page)).toBe(c0 + 2);
  expect((await units(page, day)) - u0).toBe(2);
  await expect(page.locator('#finish .msg')).toContainText('Has ganado 2 🪙.');
});

test('held coins pass the daily budget: past 40 units a game pays a third', { tag: '@laptop' }, async ({ page }) => {
  await openUnit(page);
  const day = await today(page);
  expect(await spendBudget(page, SLUG, 38)).toBe(38);
  await page.evaluate(() => __exam.startStation('p'));
  const c0 = await coins(page);
  await playRound(page, [0]); // 5 units: 2 in full (to 40), 3 at a third = 1
  expect(await units(page, day)).toBe(43);
  expect(await coins(page)).toBe(c0 + 3);
  await expect(page.locator('#finish .msg')).toContainText('Has ganado 3 🪙.');
});

test('held coins: quitting mid-round or reloading pays nothing', { tag: '@laptop' }, async ({ page, tap }) => {
  await openUnit(page);
  const day = await today(page);
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startStation('p'));
  for (let i = 0; i < 5; i++) {
    await answerAt(page, 'right');
    await page.keyboard.press('Enter');
  }
  expect(await purse(page)).toBe(5);
  await page.keyboard.press('Escape');
  await expect(page.locator('#quit-dlg')).toHaveJSProperty('open', true);
  // one dialog, with the purse sentence added (not a second dialog)
  await expect(page.locator('#quit-purse')).toBeVisible();
  await expect(page.locator('#quit-purse')).toHaveText('Якщо вийдеш зараз, монети цього матчу не зарахуються.');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await tap(page.locator('#quit-yes'));
  await expect(page.locator('#hub')).toBeVisible();
  expect(await coins(page)).toBe(c0);
  expect(await openRound(page)).toBeNull();
  expect(await units(page, day)).toBe(0);
  expect(await stationRec(page, 'p')).toBeNull();

  await page.evaluate(() => __exam.startStation('p'));
  for (let i = 0; i < 5; i++) {
    await answerAt(page, 'right');
    await page.keyboard.press('Enter');
  }
  expect(await purse(page)).toBe(5);
  await page.reload();
  await expect(page.locator('#hub')).toBeVisible();
  expect(await openRound(page)).toBeNull();
  expect(await coins(page)).toBe(c0);
  expect(await units(page, day)).toBe(0);
});

// ---------- mistake log ----------

test('mistake log: every resolved task of a station round and of the exam, by taskId — right / soft / wrong', { tag: '@laptop' }, async ({
  page,
}) => {
  const unit = await openUnit(page);
  const day = await today(page);
  await page.evaluate(() => __exam.startStation('m'));
  // misses on the first two choice / tf tasks, the sort with one slip (soft), the rest right
  const outcome = {};
  let misses = 0;
  for (let i = 0; i < 6; i++) {
    const t = (await session(page)).task;
    const how = t.type === 'sort' ? 'soft' : misses < 2 ? 'wrong' : 'right';
    if (how === 'wrong') misses++;
    outcome[t.q] = how;
    await answerAt(page, how);
    if (how === 'soft') await expect(page.locator('#feedback .fb.ok')).toBeVisible();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).not.toHaveAttribute('data-sendoff', '1');

  const idOf = (q, st) =>
    page.evaluate(([task, s]) => KFExam.taskId(task, s), [unit.stations.find((s) => s.id === st).tasks.find((t) => t.q === q), st]);
  // counters + which answer-order stamp the outcome sets (.pi/plan-exam-review.md §1: r → lr, w / s → lw; values: unit tests)
  const counts = { wrong: { r: 0, s: 0, w: 1, lw: true }, soft: { r: 0, s: 1, w: 0, lw: true }, right: { r: 1, s: 0, w: 0, lr: true } };
  const stamped = (days) =>
    Object.fromEntries(
      Object.entries(days).map(([k, { lr, lw, ...c }]) => [
        k,
        { ...c, ...(Number.isInteger(lr) ? { lr: true } : {}), ...(Number.isInteger(lw) ? { lw: true } : {}) },
      ]),
    );
  const expected = {};
  for (const [q, how] of Object.entries(outcome)) expected[await idOf(q, 'm')] = counts[how];
  expect(Object.values(outcome).sort()).toEqual(['right', 'right', 'right', 'soft', 'wrong', 'wrong']);
  const log = await page.evaluate((s) => KF.mistakes(s), SLUG);
  expect(Object.keys(log.days)).toEqual([day]);
  expect(stamped(log.days[day])).toEqual(expected);
  expect(log.ex).toEqual({}); // no examples for KFExam

  // exam answers are logged too (the exam draws 4 of station p)
  await page.evaluate(() => __exam.startExam());
  const examQs = [];
  for (let i = 0; i < 4; i++) {
    const t = (await session(page)).task;
    examQs.push(t.q);
    await answerAt(page, i === 0 ? 'wrong' : 'right');
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  const after = stamped((await page.evaluate((s) => KF.mistakes(s), SLUG)).days[day]);
  for (const [i, q] of examQs.entries()) {
    expect(after[await idOf(q, 'p')], `exam task ${q}`).toEqual(i === 0 ? counts.wrong : counts.right);
  }
  for (const [id, c] of Object.entries(expected)) expect(after[id]).toEqual(c); // the station counters are untouched
});

// ---------- exam unchanged ----------

test('the exam of a practice unit (no sendOff): coins per answer into the purse at once, the 3rd miss is red with «Empezar de nuevo», the exam goes on', {
  tag: '@laptop',
}, async ({ page }) => {
  await openUnit(page);
  await page.evaluate(() => __exam.startExam());
  const c0 = await coins(page);
  for (let i = 0; i < 3; i++) {
    await answerAt(page, 'wrong');
    if (i < 2) await page.keyboard.press('Enter');
  }
  await expect(page.locator('#cards i.r')).toHaveCount(1);
  await expect(page.locator('#feedback .ref p').last()).toHaveText(
    'Llevas varios fallos, pero el examen sigue. Al final verás qué temas repasar.',
  );
  await expect(page.locator('#feedback .fb-actions .btn')).toHaveText(['Siguiente →', 'Empezar de nuevo ↺']);
  await page.keyboard.press('Enter');
  expect((await session(page)).index).toBe(3);
  await answerAt(page, 'right');
  expect(await purse(page)).toBe(1);
  expect(await coins(page)).toBe(c0);
  await page.keyboard.press('Enter');
  await expect(page.locator('#finish')).toBeVisible();
  expect(await coins(page)).toBe(c0 + 1);
  await expect(page.locator('#finish')).not.toHaveAttribute('data-sendoff', '1');
  await expect(page.locator('#finish .score-pill')).toContainText('1 / 4');
});

// ---------- keyboard ----------

test(
  'keyboard: the sent-off finish — «Otra vez» has focus, Tab reaches «A las estaciones», Enter activates both',
  { tag: '@laptop' },
  async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'laptop', 'keyboard flow: laptop only');
    await openUnit(page);
    const sendOff = async () => {
      await page.evaluate(() => __exam.startStation('p'));
      for (let i = 0; i < 3; i++) {
        await answerAt(page, 'wrong');
        await page.keyboard.press('Enter');
      }
      await expect(page.locator('#finish')).toHaveAttribute('data-sendoff', '1');
    };
    await sendOff();
    const buttons = page.locator('#finish .actions .btn');
    await expect(buttons.first()).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#play')).toBeVisible();
    expect((await session(page)).index).toBe(0);

    await page.evaluate(() => __exam.toHub());
    await sendOff();
    await page.keyboard.press('Tab');
    await expect(buttons.last()).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#hub')).toBeVisible();
  },
);
