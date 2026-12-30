import {
  test,
  expect,
  open,
  coins,
  record,
  expectNoCyrillic,
  purse,
  openRound,
  trackRound,
  expectSettledOnce,
  leaveDialog,
  budgetUnits,
  backButton,
} from './helpers.mjs';
import { playMathSession, solveMathTask } from './drivers.mjs';

const SLUG = 'math-exam';

for (const lang of [undefined, 'es']) {
  const tag = lang ? ' (es)' : '';

  test(`math-exam: loads and plays one full station round${tag}`, async ({ page, tap }) => {
    await open(page, `/games/${SLUG}/`, { lang });
    await expect(page.locator('#stations .station')).not.toHaveCount(0);
    if (lang === 'es') await expectNoCyrillic(page, 'on the hub');
    const c0 = await coins(page);
    expect(await record(page, SLUG)).toBeNull();

    await tap(page.locator('#stations .station').first().locator('.level').first());
    await expect(page.locator('#play')).toBeVisible();
    if (lang === 'es') await expectNoCyrillic(page, 'on the first task');
    await trackRound(page);
    const { n } = await playMathSession(page, tap, lang || 'uk');
    expect(n).toBe(8);
    // round purse: 8 right answers wait in the purse, the wallet moves once at the finish (+ the first-perfect bonus 5)
    await expectSettledOnce(page, { wallet0: c0, held: 8, credited: 13 });
    await expect(page.locator('#finish .kf-settle')).toHaveText(lang === 'es' ? '+13 🪙 ¡ya son tuyas!' : '+13 🪙 тепер твої!');

    await expect(page.locator('#finish')).toBeVisible();
    if (lang === 'es') await expectNoCyrillic(page, 'on the finish screen');
    const rec = await record(page, SLUG);
    expect(rec).toMatchObject({ plays: 1 });
    expect(rec.best).toBe(rec.max);
    expect(await coins(page)).toBeGreaterThan(c0);

    await tap(page.locator('#hub-btn'));
    await expect(page.locator('#hub')).toBeVisible();
    expect(await coins(page)).toBe(c0 + 13); // leaving a finished round changes nothing
    // a replay starts with an empty purse
    await tap(page.locator('#stations .station').first().locator('.level').first());
    expect(await openRound(page)).toMatchObject({ slug: SLUG, coins: 0, status: 'open' });
  });

  test(`math-exam: the 12-task exam (several task kinds) answered all right${tag}`, async ({ page, tap }) => {
    await open(page, `/games/${SLUG}/`, { lang });
    await tap(page.locator('#exam-btn'));
    await expect(page.locator('#play')).toBeVisible();
    const { n, kinds } = await playMathSession(page, tap, lang || 'uk');
    expect(n).toBe(12);
    expect(kinds.length, `task kinds: ${kinds}`).toBeGreaterThanOrEqual(4);
    await expect(page.locator('#finish-score')).toContainText('12');
    if (lang === 'es') await expectNoCyrillic(page, 'on the exam finish screen');
    expect(await record(page, SLUG)).toMatchObject({ plays: 1 });
  });
}

// ---------- Phase 3 (.pi/plan-exam-mistakes.md «Phase 3 contract»): strikes in station rounds, held coins, mistake log ----------

const mathTask = (page) => page.evaluate(() => __mathExam.session.task);
const mathData = (page) => page.evaluate((s) => KF.gameData(s), SLUG);
const utcDay = (page) => page.evaluate(() => new Date().toISOString().slice(0, 10));

// Answers a «valor 1» choice task by its number key (right or a wrong option) and waits for the feedback.
const answerChoice = async (page, wrong = false) => {
  const t = await mathTask(page);
  expect(t.kind).toBe('choice');
  const right = t.choices.findIndex((c) => c.value === t.answer);
  await page.keyboard.press(String(wrong ? ((right + 1) % t.choices.length) + 1 : right + 1));
  await expect(page.locator(`#feedback .fb-box.${wrong ? 'miss' : 'ok'}`)).toBeVisible();
};
const startValor1 = async (page, tap) => {
  await tap(page.locator('#stations .station').first().locator('.level').first());
  await expect(page.locator('#play')).toBeVisible();
};

test('math-exam station: 1st/2nd mistake = yellow + strikes left, the 3rd = red and a sent-off finish (no coins, levels kept); «Ще раз» restarts', async ({
  page,
  tap,
}) => {
  await open(page, `/games/${SLUG}/`);
  await startValor1(page, tap);
  const c0 = await coins(page);
  const before = await mathData(page);

  await answerChoice(page, true);
  await expect(page.locator('#cards i.yellow')).toHaveCount(1);
  await expect(page.locator('#feedback .ref-card.yellow')).toBeVisible();
  await expect(page.locator('#feedback .ref p').last()).toHaveText('Обережно! Залишилось помилок: 2.');
  await page.keyboard.press('Enter');
  await answerChoice(page);
  expect(await coins(page)).toBe(c0); // held
  expect(await purse(page)).toBe(1);
  await page.keyboard.press('Enter');
  await answerChoice(page, true);
  await expect(page.locator('#cards i.yellow')).toHaveCount(2);
  await expect(page.locator('#feedback .ref p').last()).toHaveText('Обережно! Залишилось помилок: 1.');
  await page.keyboard.press('Enter');
  await answerChoice(page, true); // task 4 of 8
  await expect(page.locator('#cards i')).toHaveCount(3);
  await expect(page.locator('#cards i.red')).toHaveCount(1);
  await expect(page.locator('#feedback .ref-card.red')).toBeVisible();
  await expect(page.locator('#feedback .ref .fb-title')).toHaveText('Червона картка!');
  await expect(page.locator('#feedback .ref p').last()).toHaveText('Арбітр виводить тебе з поля.');
  await expect(page.locator('#feedback .btn')).toHaveText(['Результат →']);
  await page.keyboard.press('Enter');

  const fin = page.locator('#finish');
  await expect(fin).toBeVisible();
  await expect(fin).toHaveAttribute('data-sendoff', '1');
  await expect(page.locator('#finish-title')).toHaveText('¡Expulsado! 🟥');
  await expect(page.locator('#finish-text')).toContainText('3 помилки');
  await expect(page.locator('#finish-score')).toHaveText('1 / 8');
  expect(await page.evaluate(() => __mathExam.session.results.length)).toBe(4); // tasks 5–8 never shown
  expect(await coins(page)).toBe(c0);
  // the purse (1 right answer) is lost and used no budget; no settlement row
  expect(await openRound(page)).toBeNull();
  expect(await budgetUnits(page, SLUG)).toBe(0);
  await expect(fin.locator('.kf-settle')).toHaveCount(0);
  const after = await mathData(page);
  // nothing unlocked, passed or marked perfect (an unplayed game may have no fields yet)
  const flags = (d) => ({ levels: d.levels ?? {}, passed: d.passed ?? {}, perfect: d.perfect ?? {} });
  expect(flags(before)).toEqual({ levels: {}, passed: {}, perfect: {} });
  expect(flags(after)).toEqual({ levels: {}, passed: {}, perfect: {} });
  expect(await record(page, SLUG)).toMatchObject({ plays: 1 }); // still reported to the catalog

  await expect(page.locator('#again-btn')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  expect(await page.evaluate(() => __mathExam.session)).toMatchObject({ mode: 'train', topic: 'valor', level: 1, index: 0, cards: 0 });
  await expect(page.locator('#cards i')).toHaveCount(0);
  await expect(fin).toBeHidden();
});

test('math-exam station: held coins — in the purse during the round, credited once at a normal finish; quitting mid-round (after the warning) pays nothing', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`);
  await startValor1(page, tap);
  const c0 = await coins(page);
  await trackRound(page);
  for (let i = 0; i < 8; i++) {
    await answerChoice(page, i < 2);
    expect(await coins(page), `after task ${i + 1}`).toBe(c0);
    expect(await purse(page), `purse after task ${i + 1}`).toBe([0, 0, 1, 2, 3, 4, 5, 6][i]);
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#finish')).not.toHaveAttribute('data-sendoff', '1');
  await expectSettledOnce(page, { wallet0: c0, held: 6, credited: 6 }); // 6 right, not perfect: no bonus
  await expect(page.locator('#finish-text')).toContainText('Зароблено 6 🪙.');
  await expect(page.locator('#finish .kf-settle')).toHaveText('+6 🪙 тепер твої!');
  expect((await mathData(page)).passed).toMatchObject({ 'valor:1': true }); // 6 of 8 passes
  await tap(page.locator('#hub-btn'));
  await expect(page.locator('#hub')).toBeVisible();
  expect(await coins(page)).toBe(c0 + 6);

  // a round left by the header button «Назад» after 4 right answers: the warning first (Esc on it = keep playing), then nothing
  // (in play this button and Esc are the only ways out; Esc: see the BUG test below)
  await startValor1(page, tap);
  for (let i = 0; i < 4; i++) {
    await answerChoice(page);
    await page.keyboard.press('Enter');
  }
  expect(await purse(page)).toBe(4);
  await tap(backButton(page));
  const dlg = leaveDialog(page);
  await expect(dlg).toHaveJSProperty('open', true);
  await expect(dlg.locator('.kf-leave-stake')).toHaveText('+4 🪙');
  await expect(dlg.locator('[data-no]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveJSProperty('open', false);
  await expect(page.locator('#play')).toBeVisible();
  expect(await purse(page)).toBe(4);
  await tap(backButton(page));
  await tap(dlg.locator('[data-yes]'));
  await expect(page.locator('#hub')).toBeVisible(); // its stations, as Esc
  await expect(page.locator('#play')).toBeHidden();
  expect(await openRound(page)).toBeNull();
  expect(await coins(page)).toBe(c0 + 6);
  expect(await budgetUnits(page, SLUG)).toBe(6); // the left training round used no budget
});

// BUG (reported, not fixed here): math-exam's onEscape returns false, so the Esc that opens the leave warning is not
// prevented and the same key press closes it at once (Esc = stay) — with coins in the purse Esc never leaves the round.
test('math-exam: Esc in a round with coins in the purse opens the leave warning and it stays open', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await open(page, `/games/${SLUG}/`);
  await startValor1(page, tap);
  await answerChoice(page);
  await page.keyboard.press('Enter');
  expect(await purse(page)).toBe(1);
  await page.keyboard.press('Escape');
  await expect(leaveDialog(page)).toHaveJSProperty('open', true, { timeout: 2000 });
});

test('math-exam: mistake log — key topic.level.v1, r / w per task, the example of a wrong answer = task + the right answer shown', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`);
  await startValor1(page, tap);
  const q = (await mathTask(page)).es;
  await answerChoice(page, true);
  const shown = (await page.locator('#feedback .fb-box p', { hasText: 'Respuesta correcta: ' }).textContent()).replace(
    'Respuesta correcta: ',
    '',
  );
  await page.keyboard.press('Enter');
  for (let i = 1; i < 8; i++) {
    await answerChoice(page);
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  const day = await utcDay(page);
  const log = await page.evaluate((s) => KF.mistakes(s), SLUG);
  const { lr, lw, ...counts } = log.days[day]?.['valor.1.v1'] ?? {};
  expect(Object.keys(log.days)).toEqual([day]);
  expect(Object.keys(log.days[day])).toEqual(['valor.1.v1']);
  expect(counts).toEqual({ r: 7, s: 0, w: 1 });
  // answer-order stamps (seconds since UTC midnight): the wrong answer came first, the 7 right ones after it
  expect(Number.isInteger(lr) && Number.isInteger(lw) && lr >= lw).toBe(true);
  expect(Object.keys(log.ex)).toEqual(['valor.1.v1']);
  expect(log.ex['valor.1.v1']).toMatchObject({ q, a: shown });
});

test('math-exam exam: coins per right answer into the purse at once, the 2nd mistake = red (purse lost) and «Почати знову» restarts; answers are logged', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`);
  const c0 = await coins(page);
  await tap(page.locator('#exam-btn'));
  await expect(page.locator('#play')).toBeVisible();
  const expected = {};
  const count = (t, o) => {
    const k = `${t.topic}.${t.level}.v1`;
    expected[k] ||= { r: 0, s: 0, w: 0 };
    expected[k][o]++;
  };
  let wrongs = 0;
  for (let n = 0; n < 12 && wrongs < 2; n++) {
    const t = await mathTask(page);
    const c = await coins(page);
    if (t.kind === 'choice' || t.kind === 'number') {
      wrongs++;
      count(t, 'w');
      if (t.kind === 'choice') await answerChoice(page, true);
      else {
        for (const ch of String(t.answer + 1)) await page.keyboard.press(ch);
        await page.keyboard.press('Enter');
        await expect(page.locator('#feedback .fb-box.miss')).toBeVisible();
      }
      expect(await coins(page)).toBe(c);
      await expect(page.locator('#cards i')).toHaveCount(wrongs);
    } else {
      count(t, 'r');
      const p = await purse(page);
      await solveMathTask(page, tap, 'uk');
      await expect(page.locator('#feedback .fb-box.ok')).toBeVisible();
      expect(await purse(page), `a right exam answer goes into the purse at once (${t.kind})`).toBe(p + 1);
      expect(await coins(page)).toBe(c);
    }
    if (wrongs < 2) await page.keyboard.press('Enter');
  }
  expect(wrongs, 'two missable tasks in the exam').toBe(2);
  await expect(page.locator('#cards i.red')).toHaveCount(1);
  // the red card ends this match: its purse is lost, the wallet never moved
  expect(await openRound(page)).toBeNull();
  expect(await coins(page)).toBe(c0);
  await expect(page.locator('#feedback .btn')).toHaveText(['Почати знову ↺']);
  const day = await utcDay(page);
  const logged = (await page.evaluate((s) => KF.mistakes(s), SLUG)).days[day];
  // counters only; the answer-order stamps lr / lw are checked in the mistake-log test above and in the unit tests
  expect(Object.fromEntries(Object.entries(logged).map(([k, { lr, lw, ...n }]) => [k, n]))).toEqual(expected);
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#finish')).toBeHidden();
  expect(await page.evaluate(() => __mathExam.session)).toMatchObject({ mode: 'exam', index: 0, cards: 0 });
  await expect(page.locator('#cards i')).toHaveCount(0);
  expect(await openRound(page)).toMatchObject({ coins: 0, status: 'open' }); // the restart is a fresh, empty round
  expect(await coins(page)).toBe(c0);
});

test('math-exam: after a mouse click on 🇺🇦 Enter checks the typed answer, the explanation stays open', { tag: '@laptop' }, async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, 'a mouse and a keyboard');
  await open(page, `/games/${SLUG}/`);
  await page.evaluate((s) => KF.gameData(s, { v: 3, levels: { valor: 7 } }), SLUG);
  await page.reload();
  await page.locator('.station').first().locator('.level').nth(6).click(); // valor 7: a number typed on the keypad
  await page.locator('#ua-btn').click();
  await expect(page.locator('#prompt-ua')).toBeVisible();
  await page.keyboard.type(String(await page.evaluate(() => __mathExam.session.task.answer)));
  await page.keyboard.press('Enter');
  await expect(page.locator('#feedback .fb-box.ok')).toBeVisible();
  await expect(page.locator('#prompt-ua')).toBeVisible();
});
