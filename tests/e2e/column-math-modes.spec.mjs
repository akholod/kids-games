// column-math v2 modes (.pi/plan-column-math-2.md «Modes», «UI»): the mode picker, ×10/100/1000, word problems, the exam mix.
// Fixed rounds are swapped in via page.route, so every answer, coin and log entry below is worked out by hand.
// Coins: m10 ½, a problem 2 = 1 for the operation(s) + 1 for the column(s) on the first try (split over the steps of a
// two-step problem); the wallet gets the whole units at the finish (AGENTS.md round purse), + bonus 5 for a perfect round.
import { test, expect, open, coins, purse, budgetUnits, trackRound, expectSettledOnce, expectNoCyrillic } from './helpers.mjs';
import { M10, P_LEFT, PROB, fixRounds, recordRounds } from './column-math-fixtures.mjs';

const SLUG = 'column-math';
const today = () => new Date().toISOString().slice(0, 10);
const logToday = async (page) => {
  const log = await page.evaluate((d) => KF.mistakes('column-math').days[d] || {}, today());
  return Object.fromEntries(Object.entries(log).map(([k, e]) => [k, { r: e.r, w: e.w }]));
};

// ---------- drivers ----------

const fb = (page) => page.locator('#feedback');
const field = (page) => page.locator('#m10-field');
const key = (page, tap, k) => tap(page.locator(`#keypad [data-key="${k}"]`));
/** Typed left to right on the keypad (m10 numbers, builder numbers). */
const keyNum = async (page, tap, n) => {
  for (const d of String(n)) await key(page, tap, d);
};
/** A column answer: units first. */
const keyCol = async (page, tap, n) => {
  for (const d of String(n).split('').reverse()) await key(page, tap, d);
};
const next = (page, tap) => tap(page.locator('#feedback #next'));
const chip = (page, n) => page.locator(`#prompt-es .chip[data-n="${n}"]`);
const slot = (page, s) => page.locator(`#build .slot[data-slot="${s}"]`);
const opBtn = (page, op) => page.locator(`#ops .op-btn[data-op="${op}"]`);
const tally = (page, kind) => page.locator(`#final-ops li[data-kind="${kind}"]`);

const pickMode = async (page, tap, m) => {
  await tap(page.locator(`#modes .mode[data-mode="${m}"]`));
  await expect(page.locator(`#modes .mode[data-mode="${m}"]`)).toHaveAttribute('aria-checked', 'true');
};
const startMode = async (page, tap, m, opts) => {
  await open(page, `/games/${SLUG}/`, opts);
  await pickMode(page, tap, m);
  await tap(page.locator('#start'));
  await expect(page.locator('#play')).toBeVisible();
};

/** Waits for the notebook of a problem step (it replaces the builder after a short beat). */
const columnOf = async (page, op, a, b) => {
  const c = page.locator('#column');
  await expect(c).toBeVisible();
  await expect(c).toHaveAttribute('data-op', op);
  await expect(c).toHaveAttribute('data-a', String(a));
  await expect(c).toHaveAttribute('data-b', String(b));
  await expect(page.locator('#build')).toBeHidden();
};

// ---------- mode picker ----------

test('modes: four cards, click and keys 1–4 pick one, Start plays it; the mode is remembered after a reload', async ({
  page,
  tap,
  hasTouch,
}) => {
  await open(page, `/games/${SLUG}/`);
  await expect(page.locator('#modes .mode')).toHaveCount(4);
  await expect(page.locator('#modes .mode')).toHaveText([/Стовпчиком/, /×10, 100, 1000/, /Задачі/, /Як на іспиті/]);
  // nothing saved yet: the column mode
  await expect(page.locator('#modes .mode[data-mode="col"]')).toHaveAttribute('aria-checked', 'true');
  await pickMode(page, tap, 'prob');
  await expect(page.locator('#modes .mode[aria-checked="true"]')).toHaveCount(1);
  if (!hasTouch) {
    await page.keyboard.press('2');
    await expect(page.locator('#modes .mode[data-mode="m10"]')).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('4');
    await expect(page.locator('#modes .mode[data-mode="exam"]')).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('1');
    await expect(page.locator('#modes .mode[data-mode="col"]')).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('3');
  } else await pickMode(page, tap, 'prob');
  await expect(page.locator('#modes .mode[data-mode="prob"]')).toHaveAttribute('aria-checked', 'true');
  await page.reload();
  await expect(page.locator('#modes .mode[data-mode="prob"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#modes .mode[aria-checked="true"]')).toHaveCount(1);
  await tap(page.locator('#start'));
  await expect(page.locator('#round-label')).toHaveText('ЗАДАЧА 1 ІЗ 6');
  await expect(page.locator('#prompt')).toBeVisible();
});

// ---------- ×10, 100, 1000 ----------

test('m10: product typed, factor by buttons, words, units — retry, the rule after two misses, ½ coin each, log, tally', async ({
  page,
  tap,
}) => {
  await fixRounds(page, { m10: M10 });
  await open(page, `/games/${SLUG}/`);
  const wallet0 = await coins(page);
  await pickMode(page, tap, 'm10');
  await trackRound(page);
  await tap(page.locator('#start'));
  await expect(page.locator('#round-label')).toHaveText('ПРИКЛАД 1 ІЗ 6');

  // 1: 185 × 10 = 1850, typed left to right
  await expect(page.locator('#m10 .m10-eq')).toContainText(/185\s*×\s*10\s*=/);
  await keyNum(page, tap, 1850);
  await expect(field(page)).toHaveText('1850');
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bgood\b/);
  expect(await budgetUnits(page, SLUG)).toBe(0.5);
  await next(page, tap);

  // 2: written reversed «1000 × 7»: 700 (a zero short) is wrong; the next digit starts afresh; 7000 → fixed, no coin
  await expect(page.locator('#m10 .m10-eq')).toContainText(/1000\s*×\s*7\s*=/);
  await keyNum(page, tap, 700);
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bbad\b/);
  await expect(fb(page)).toContainText('Ні, не так. Порахуй нулі й спробуй ще раз.');
  await expect(field(page)).toHaveClass(/\bwrong\b/);
  await expect(page.locator('#feedback #next')).toHaveCount(0);
  // re-check unchanged = a hint, not a try
  await key(page, tap, 'check');
  await expect(fb(page)).toContainText('Зміни число, а тоді перевіряй.');
  await keyNum(page, tap, 7000);
  await expect(field(page)).toHaveText('7000');
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bgood\b/);
  await expect(fb(page)).toContainText('Виправлено!');
  expect(await budgetUnits(page, SLUG), 'no coin for a retry').toBe(0.5);
  await next(page, tap);

  // 3: 80 × __ = 8000 → the 100 button
  await expect(page.locator('#m10 .m10-eq')).toContainText(/80\s*×\s*\?\s*=\s*8000/);
  await expect(page.locator('#choices .choice')).toHaveText([/^10/, /^100/, /^1000/]);
  await expect(page.locator('#keypad')).toBeHidden();
  await tap(page.locator('#choices .choice[data-value="100"]'));
  await expect(fb(page)).toHaveClass(/\bgood\b/);
  await expect(field(page)).toHaveText('100');
  expect(await budgetUnits(page, SLUG)).toBe(1);
  await next(page, tap);

  // 4: «__ × 300 = 3000»: 1000 then 100 → the answer 10 shown with the rule (one zero more)
  await expect(page.locator('#m10 .m10-eq')).toContainText(/\?\s*×\s*300\s*=\s*3000/);
  await tap(page.locator('#choices .choice[data-value="1000"]'));
  await expect(fb(page)).toContainText('Ні, не так. Порахуй нулі й обери ще раз.');
  await expect(page.locator('#choices .choice[data-value="1000"]')).toBeDisabled();
  await tap(page.locator('#choices .choice[data-value="100"]'));
  await expect(fb(page)).toHaveClass(/\bsolve\b/);
  await expect(fb(page)).toContainText(/Ось правильно: 10\s×\s300\s=\s3000\. У 3000 на один нуль більше, ніж у 300\./);
  await expect(page.locator('#choices .choice[data-value="10"]')).toHaveClass(/\bshown\b/);
  await expect(field(page)).toHaveText('10');
  expect(await budgetUnits(page, SLUG)).toBe(1);
  await next(page, tap);

  // 5: «doce veces cien» = 1200
  await expect(page.locator('#m10 .m10-es')).toHaveText('doce veces cien');
  await keyNum(page, tap, 1200);
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bgood\b/);
  expect(await budgetUnits(page, SLUG)).toBe(1.5);
  await next(page, tap);

  // 6: «7 centenas» = 700; 70 and 71 → the answer and the rule (two zeros); ⌫ erases the last digit
  await expect(page.locator('#m10 .m10-es')).toHaveText('7 centenas');
  await keyNum(page, tap, 705);
  await key(page, tap, 'back');
  await expect(field(page)).toHaveText('70');
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bbad\b/);
  await keyNum(page, tap, 71);
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bsolve\b/);
  await expect(fb(page)).toContainText(/Ось правильно: 7\s×\s100\s=\s700\. Множимо на 100 — дописуємо два нулі\./);
  await expect(field(page)).toHaveText('700');
  await expect(field(page)).toHaveClass(/\bshown\b/);
  await expect(page.locator('#feedback #next')).toHaveText('Результат →');
  expect(await purse(page)).toBe(1); // 1.5 units → 1 whole coin
  await next(page, tap);

  await expect(page.locator('#final-score')).toHaveText('3 / 6');
  await expect(tally(page, 'product')).toContainText('1 / 2');
  await expect(tally(page, 'factor')).toContainText('1 / 2');
  await expect(tally(page, 'words')).toContainText('1 / 1');
  await expect(tally(page, 'units')).toContainText('0 / 1');
  // 3 × ½ = 1.5 units → 1; not perfect → no bonus
  await expectSettledOnce(page, { wallet0, held: 1, credited: 1 });
  expect(await logToday(page)).toEqual({
    'm10-product': { r: 1, w: 1 },
    'm10-factor': { r: 1, w: 1 },
    'm10-words': { r: 1, w: 0 },
    'm10-units': { r: 0, w: 1 },
  });
  const ex = await page.evaluate(() => KF.mistakes('column-math').ex);
  expect(ex['m10-units']).toMatchObject({ q: '7 centenas', a: '700' });
  expect(ex['m10-product']).toMatchObject({ q: '1000 × 7', a: '7000' });
});

test('m10: a perfect fixed round — 6 × ½ = 3 held, +8 credited once (bonus 5)', { tag: '@laptop' }, async ({ page, tap }) => {
  await fixRounds(page, { m10: M10 });
  await open(page, `/games/${SLUG}/`);
  const wallet0 = await coins(page);
  await pickMode(page, tap, 'm10');
  await trackRound(page);
  await tap(page.locator('#start'));
  for (const t of M10) {
    if (t.form === 'factor') await tap(page.locator(`#choices .choice[data-value="${t.answer}"]`));
    else {
      await keyNum(page, tap, t.answer);
      await key(page, tap, 'check');
    }
    await expect(fb(page)).toHaveClass(/\bgood\b/);
    expect(await coins(page), 'wallet untouched during play').toBe(wallet0);
    await next(page, tap);
  }
  await expect(page.locator('#final-score')).toHaveText('6 / 6');
  await expectSettledOnce(page, { wallet0, held: 3, credited: 8 });
});

// ---------- problems ----------

test('prob: build from chips — wrong order, wrong sign, retry, shown; the column; two steps with step 1 chip; answer, coins, log', async ({
  page,
  tap,
}) => {
  await fixRounds(page, { prob: PROB });
  await open(page, `/games/${SLUG}/`);
  const wallet0 = await coins(page);
  await pickMode(page, tap, 'prob');
  await trackRound(page);
  await tap(page.locator('#start'));

  // 1: «left», 5000 − 1234. The child puts the smaller number first → the order hint, x and y red, the sign not
  await expect(page.locator('#round-label')).toHaveText('ЗАДАЧА 1 ІЗ 3');
  await expect(page.locator('#prompt-es')).toHaveText(P_LEFT.text.es);
  await expect(page.locator('#prompt-es .chip')).toHaveText(['5000', '1234']);
  await expect(page.locator('#build')).toBeVisible();
  await tap(chip(page, 1234));
  await tap(opBtn(page, '-'));
  await tap(chip(page, 5000));
  await expect(slot(page, 'x')).toHaveText('1234');
  await expect(slot(page, 'op')).toHaveText('−');
  await expect(slot(page, 'y')).toHaveText('5000');
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bbad\b/);
  await expect(fb(page)).toContainText('У відніманні більше число йде першим.');
  await expect(slot(page, 'x')).toHaveClass(/\bwrong\b/);
  await expect(slot(page, 'y')).toHaveClass(/\bwrong\b/);
  await expect(slot(page, 'op')).not.toHaveClass(/\bwrong\b/);
  // unchanged = a hint only
  await key(page, tap, 'check');
  await expect(fb(page)).toContainText('Зміни червоне, а тоді перевіряй.');
  // the retry: 5000 − 1234 → right, no coin for the operation; then the column
  await tap(slot(page, 'x'));
  await tap(chip(page, 5000));
  await tap(chip(page, 1234));
  await key(page, tap, 'check');
  await expect(fb(page)).toContainText(/Так! 5000\s−\s1234\. Тепер порахуй стовпчиком\./);
  expect(await budgetUnits(page, SLUG)).toBe(0);
  await columnOf(page, '-', 5000, 1234);
  await expect(page.locator('#prompt-es'), 'the problem text stays above the column').toBeVisible();
  await keyCol(page, tap, 3766);
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bgood\b/);
  await expect(page.locator('#answer .answer-es')).toHaveText('▶ Quedan 3766 entradas.');
  await expect(page.locator('#answer .answer-ua')).toHaveText('▶ Залишилось 3766 квитків.');
  expect(await budgetUnits(page, SLUG), 'the column on the first try = 1').toBe(1);
  await expect(page.locator('#dots .dot').nth(0)).toHaveClass(/\bmiss\b/);
  await next(page, tap);

  // 2: «groups», 356 × 4. «+» → the sign hint, only the sign red; «−» again wrong → the operation shown
  await tap(chip(page, 4));
  await tap(opBtn(page, '+'));
  await tap(chip(page, 356));
  await key(page, tap, 'check');
  await expect(fb(page)).toContainText('Знак не той. Подумай: разом, забрали чи кілька разів?');
  await expect(slot(page, 'op')).toHaveClass(/\bwrong\b/);
  await expect(slot(page, 'x')).not.toHaveClass(/\bwrong\b/);
  await tap(opBtn(page, '-'));
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bsolve\b/);
  await expect(fb(page)).toContainText(/Треба так: 356\s×\s4\. Тепер порахуй стовпчиком\./);
  await expect(slot(page, 'x')).toHaveText('356');
  await expect(slot(page, 'op')).toHaveText('×');
  await expect(slot(page, 'y')).toHaveText('4');
  // the column: the one-digit factor below; a wrong thousands digit, then fixed → no coin
  await columnOf(page, '×', 356, 4);
  await keyCol(page, tap, 2424);
  await key(page, tap, 'check');
  await expect(page.locator('#column .cell.ans.wrong')).toHaveCount(1);
  await expect(page.locator('#column .cell.ans[data-i="3"]')).toHaveClass(/\bwrong\b/);
  await key(page, tap, '1');
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bgood\b/);
  await expect(page.locator('#answer .answer-es')).toHaveText('▶ Hay 1424 cromos.');
  expect(await budgetUnits(page, SLUG)).toBe(1);
  await next(page, tap);

  // 3: «buy-change», two steps, all on the first try: ½ + ½ for the operations, ½ + ½ for the columns
  await expect(page.locator('#prompt')).toHaveAttribute('data-steps', '2');
  await expect(page.locator('#steps')).toBeHidden();
  await tap(chip(page, 25));
  await tap(opBtn(page, '×'));
  await tap(chip(page, 3));
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bgood\b/);
  expect(await budgetUnits(page, SLUG)).toBe(1.5);
  await columnOf(page, '×', 25, 3);
  await keyCol(page, tap, 75);
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bgood\b/);
  expect(await budgetUnits(page, SLUG)).toBe(2);
  await expect(page.locator('#feedback #next')).toHaveText('Крок 2 →');
  await expect(page.locator('#answer')).toHaveCount(0);
  await next(page, tap);
  // step 2: step 1's result is a chip in the steps log
  await expect(fb(page)).toContainText('Крок 2: що робимо з 75? Склади приклад.');
  await expect(page.locator('#steps li[data-step="1"]')).toContainText(/Крок 1\s*25\s×\s3\s=\s*75/);
  await tap(chip(page, 100));
  await tap(opBtn(page, '-'));
  await tap(page.locator('#steps button.chip[data-n="75"]'));
  await expect(slot(page, 'y')).toHaveText('75');
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bgood\b/);
  expect(await budgetUnits(page, SLUG)).toBe(2.5);
  await columnOf(page, '-', 100, 75);
  await keyCol(page, tap, 25);
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bgood\b/);
  await expect(page.locator('#answer .answer-es')).toHaveText('▶ Te devuelven 25 €.');
  await expect(page.locator('#feedback #next')).toHaveText('Результат →');
  expect(await budgetUnits(page, SLUG)).toBe(3);
  await next(page, tap);

  await expect(page.locator('#final-score')).toHaveText('1 / 3');
  await expect(tally(page, 'prob-add')).toContainText('0 / 1');
  await expect(tally(page, 'prob-mul')).toContainText('0 / 1');
  await expect(tally(page, 'prob-two')).toContainText('1 / 1');
  // 0 + 1 + 0 + 2 = 3 units; not perfect → no bonus
  await expectSettledOnce(page, { wallet0, held: 3, credited: 3 });
  expect(await logToday(page)).toEqual({
    'prob-left-op': { r: 0, w: 1 },
    'prob-left': { r: 1, w: 0 },
    'prob-groups-op': { r: 0, w: 1 },
    'prob-groups': { r: 0, w: 1 },
    'prob-buy-change-op': { r: 1, w: 0 },
    'prob-buy-change': { r: 1, w: 0 },
  });
  const ex = await page.evaluate(() => KF.mistakes('column-math').ex);
  expect(ex['prob-left-op']).toMatchObject({ a: '5000 − 1234' });
  expect(ex['prob-groups']).toMatchObject({ q: '356 × 4', a: '1424' });
});

test('prob: «the double» built as a + a is right, and the column is the sum', { tag: '@laptop' }, async ({ page, tap }) => {
  const P_DOUBLE = {
    ...P_LEFT,
    tpl: 'double',
    cat: 'mul',
    variant: 'double#0',
    text: { es: 'Leo tiene 356 cromos. Su amigo tiene el doble. ¿Cuántos cromos tiene su amigo?', uk: 'У Лео 356 карток.' },
    nums: [356],
    steps: [{ op: '×', a: 356, b: 2, result: 712 }],
    answer: 712,
    say: { es: '▶ Su amigo tiene 712 cromos.', uk: '▶ У друга 712 карток.' },
  };
  await fixRounds(page, { prob: [P_DOUBLE] });
  await open(page, `/games/${SLUG}/`);
  await pickMode(page, tap, 'prob');
  await tap(page.locator('#start'));
  await tap(chip(page, 356));
  await tap(opBtn(page, '+'));
  await tap(chip(page, 356));
  await key(page, tap, 'check');
  await expect(fb(page)).toContainText(/Так! 356\s\+\s356\. Тепер порахуй стовпчиком\./);
  await columnOf(page, '+', 356, 356);
  await keyCol(page, tap, 712);
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bgood\b/);
  await expect(page.locator('#answer .answer-es')).toHaveText('▶ Su amigo tiene 712 cromos.');
});

test('prob: a perfect fixed round — 2 coins a problem, 3 × 2 = 6 held, +11 credited once', { tag: '@laptop' }, async ({ page, tap }) => {
  await fixRounds(page, { prob: PROB });
  await open(page, `/games/${SLUG}/`);
  const wallet0 = await coins(page);
  await pickMode(page, tap, 'prob');
  await trackRound(page);
  await tap(page.locator('#start'));
  // none of these steps is a +, so every column is a over b as written
  for (const p of PROB) {
    for (let s = 0; s < p.steps.length; s++) {
      const st = p.steps[s];
      await tap(chip(page, st.a));
      await tap(opBtn(page, st.op));
      await tap(s === 1 ? page.locator(`#steps button.chip[data-n="${st.b}"]`) : chip(page, st.b));
      await key(page, tap, 'check');
      await expect(fb(page)).toHaveClass(/\bgood\b/);
      await columnOf(page, st.op, st.a, st.b);
      await keyCol(page, tap, st.result);
      await key(page, tap, 'check');
      await expect(fb(page)).toHaveClass(/\bgood\b/);
      await next(page, tap);
    }
  }
  await expect(page.locator('#final-score')).toHaveText('3 / 3');
  await expectSettledOnce(page, { wallet0, held: 6, credited: 11 });
});

test('prob: 🇺🇦 button shows the uk text (click), absent on the Spanish site with no Cyrillic', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await fixRounds(page, { prob: PROB });
  await startMode(page, tap, 'prob');
  const ua = page.locator('#ua-btn');
  await expect(ua).toBeVisible();
  await expect(ua).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#prompt-ua')).toBeHidden();
  await tap(ua);
  await expect(ua).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#prompt-ua')).toBeVisible();
  await expect(page.locator('#prompt-ua')).toHaveText(P_LEFT.text.uk);
  await tap(ua);
  await expect(page.locator('#prompt-ua')).toBeHidden();

  await startMode(page, tap, 'prob', { lang: 'es' });
  await expect(page.locator('#round-label')).toHaveText('PROBLEMA 1 DE 3');
  await expect(page.locator('#prompt-es')).toHaveText(P_LEFT.text.es);
  await expect(page.locator('#ua-btn')).toBeHidden();
  await expectNoCyrillic(page, 'on the problem build step');
  await tap(chip(page, 1234));
  await tap(opBtn(page, '-'));
  await tap(chip(page, 5000));
  await key(page, tap, 'check');
  await expect(fb(page)).toContainText('En la resta, el número mayor va primero.');
  await expectNoCyrillic(page, 'on the order hint');
  await tap(slot(page, 'x'));
  await tap(chip(page, 5000));
  await tap(chip(page, 1234));
  await key(page, tap, 'check');
  await columnOf(page, '-', 5000, 1234);
  await keyCol(page, tap, 3766);
  await key(page, tap, 'check');
  await expect(page.locator('#answer .answer-es')).toHaveText('▶ Quedan 3766 entradas.');
  await expect(page.locator('#answer .answer-ua')).toHaveCount(0);
  await expectNoCyrillic(page, 'on the answer sentence');
});

// ---------- exam ----------

/** Solves the current task of a recorded round from its data (all first try). */
const solveTask = async (page, tap, t) => {
  if (t.kind === 'm10') {
    if (t.form === 'factor') await tap(page.locator(`#choices .choice[data-value="${t.answer}"]`));
    else {
      await keyNum(page, tap, t.answer);
      await key(page, tap, 'check');
    }
    await expect(fb(page)).toHaveClass(/\bgood\b/);
    return;
  }
  if (t.kind === 'prob') {
    for (let s = 0; s < t.steps.length; s++) {
      const st = t.steps[s];
      const prev = s === 1 ? t.steps[0].result : null;
      const chipFor = (n) => (n === prev ? page.locator(`#steps button.chip[data-n="${n}"]`) : chip(page, n).first());
      // a hidden factor (doble / triple) is typed
      const put = async (n) => {
        if (n === prev || t.nums.includes(n)) await tap(chipFor(n));
        else await keyNum(page, tap, n);
      };
      await put(st.a);
      await tap(opBtn(page, st.op));
      await put(st.b);
      await key(page, tap, 'check');
      await expect(fb(page)).toHaveClass(/\bgood\b/);
      await expect(page.locator('#column')).toBeVisible();
      await expect(page.locator('#build')).toBeHidden();
      await keyCol(page, tap, st.result);
      await key(page, tap, 'check');
      await expect(fb(page)).toHaveClass(/\bgood\b/);
      if (s === 0 && t.steps.length === 2) await next(page, tap);
    }
    return;
  }
  await keyCol(page, tap, t.answer);
  await key(page, tap, 'check');
  await expect(fb(page)).toHaveClass(/\bgood\b/);
};

test('exam: 4 column ×, 3 m10, 3 problems interleaved; a perfect round, tally per kind, 11 held, +16', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await recordRounds(page);
  await open(page, `/games/${SLUG}/`);
  const wallet0 = await coins(page);
  await pickMode(page, tap, 'exam');
  await trackRound(page);
  await tap(page.locator('#start'));
  const [round] = await page.evaluate(() => window.__rounds);
  const kinds = round.map((t) => t.kind || 'col');
  expect(kinds.filter((k) => k === 'col')).toHaveLength(4);
  expect(kinds.filter((k) => k === 'm10')).toHaveLength(3);
  expect(kinds.filter((k) => k === 'prob')).toHaveLength(3);
  for (const t of round.filter((x) => (x.kind || 'col') === 'col')) expect(t.op).toBe('×');
  expect(
    round
      .filter((t) => t.kind === 'prob')
      .map((t) => t.cat)
      .sort(),
  ).toEqual(['add', 'mul', 'two']);
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('#round-label')).toHaveText(`ЗАВДАННЯ ${i + 1} ІЗ 10`);
    await expect(page.locator('#play')).toHaveAttribute('data-task', kinds[i]);
    await solveTask(page, tap, round[i]);
    await next(page, tap);
  }
  await expect(page.locator('#final-score')).toHaveText('10 / 10');
  await expect(tally(page, 'col')).toContainText('4 / 4');
  await expect(tally(page, 'm10')).toContainText('3 / 3');
  await expect(tally(page, 'prob')).toContainText('3 / 3');
  // 4 × 1 (exam columns are × 2–9) + 3 × ½ + 3 × 2 = 11.5 units → 11; + bonus 5 → 16.5 → 16
  await expectSettledOnce(page, { wallet0, held: 11, credited: 16 });
});

// ---------- recent stories ----------

test('prob: the next round (also after a reload) shares no story with the previous one', { tag: '@laptop' }, async ({ page, tap }) => {
  await recordRounds(page);
  await startMode(page, tap, 'prob');
  // an empty purse: Esc goes straight back to the intro
  await page.keyboard.press('Escape');
  await expect(page.locator('#intro')).toBeVisible();
  await tap(page.locator('#start'));
  const [r1, r2] = await page.evaluate(() => window.__rounds);
  const v1 = r1.map((t) => t.variant);
  const v2 = r2.map((t) => t.variant);
  expect(new Set(v1).size).toBe(6);
  expect(
    v2.filter((v) => v1.includes(v)),
    `${v1} / ${v2}`,
  ).toEqual([]);
  expect(r2.map((t) => t.text.es).filter((s) => r1.some((t) => t.text.es === s))).toEqual([]);
  await page.reload();
  await tap(page.locator('#start'));
  const [r3] = await page.evaluate(() => window.__rounds);
  const v3 = r3.map((t) => t.variant);
  expect(
    v3.filter((v) => v2.includes(v)),
    `${v2} / ${v3}`,
  ).toEqual([]);
});
