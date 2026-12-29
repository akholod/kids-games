// column-math «Стовпчиком!» — plan .pi/plan-column-math.md «Game rules»; coins: AGENTS.md (round purse, daily budget, KF.finishGame bonus 5).
import {
  test,
  expect,
  open,
  coins,
  purse,
  record,
  openRound,
  trackRound,
  expectSettledOnce,
  spendBudget,
  expectNoCyrillic,
} from './helpers.mjs';

const SLUG = 'column-math';

// A fixed round (valid by the engine contract: 6 ×, 3 +, 3 −, one zeros task, one ×0, no op three in a row),
// so every expected answer, carry and coin below is worked out by hand.
const FIXED = [
  ['×', 4528, 7], //  1  31696  mul-7
  ['+', 9999, 9999], //  2  19998  add
  ['-', 4003, 1278], //  3  2725   sub-zero
  ['×', 4528, 0], //  4  0      mul-0 (½ coin)
  ['×', 123, 9], //  5  1107   mul-9
  ['-', 5432, 1234], //  6  4198   sub
  ['+', 456, 1234], //  7  1690   add
  ['×', 999, 9], //  8  8991   mul-9
  ['×', 705, 6], //  9  4230   mul-6
  ['-', 6543, 2718], // 10  3825   sub
  ['+', 3070, 2050], // 11  5120   add
  ['×', 2468, 8], // 12  19744  mul-8
];
const ANSWERS = [31696, 19998, 2725, 0, 1107, 4198, 1690, 8991, 4230, 3825, 5120, 19744];

const fixRound = (page) =>
  page.route('**/games/column-math/engine.js', async (route) => {
    const res = await route.fetch();
    const tasks = JSON.stringify(FIXED.map(([op, a, b], i) => ({ op, a, b, answer: ANSWERS[i] })));
    const body = `${await res.text()}\n;globalThis.ColumnEngine.round = () => ${tasks};`;
    await route.fulfill({ response: res, body });
  });

const today = () => new Date().toISOString().slice(0, 10);
const mistakesToday = (page) => page.evaluate((d) => KF.mistakes('column-math').days[d] || {}, today());
const stats = (page) => page.evaluate(() => ({ ...KF.get().stats }));

const ans = (page, i) => page.locator(`#column .cell.ans[data-i="${i}"]`);
const memoCell = (page, i) => page.locator(`#column .cell.memo[data-i="${i}"]`);
const feedback = (page) => page.locator('#feedback');
const dot = (page, i) => page.locator('#dots .dot').nth(i);
const indexesWith = (page, cls) =>
  page.$$eval(`#column .cell.ans.${cls}`, (els) => els.map((e) => Number(e.dataset.i)).sort((x, y) => x - y));

const taskOf = (page) =>
  page
    .locator('#column')
    .evaluate((c) => ({ op: c.dataset.op, a: Number(c.dataset.a), b: Number(c.dataset.b), cells: Number(c.dataset.cells) }));
const solve = ({ op, a, b }) => (op === '+' ? a + b : op === '-' ? a - b : a * b);
// Digits of n, units first.
const digits = (n) => String(n).split('').reverse().map(Number);

// Types digits on the keypad (the cursor fills from the units leftwards).
const keyIn = async (page, tap, ds) => {
  for (const d of ds) await tap(page.locator(`#keypad [data-key="${d}"]`));
};
const check = (page, tap) => tap(page.locator('#keypad [data-key="check"]'));
const next = (page, tap) => tap(page.locator('#feedback #next'));

const answerRight = async (page, tap) => {
  await keyIn(page, tap, digits(solve(await taskOf(page))));
  await check(page, tap);
  await expect(feedback(page)).toHaveClass(/\bgood\b/);
};

const start = async (page, tap, opts) => {
  await open(page, `/games/${SLUG}/`, opts);
  await expect(page.locator('#intro')).toBeVisible();
  await tap(page.locator('#start'));
  await expect(page.locator('#play')).toBeVisible();
};

test('column-math: a perfect round of the fixed tasks — 11½ coins held, +16 credited once (purse 11 + bonus 5), log all r', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await fixRound(page);
  await open(page, `/games/${SLUG}/`);
  const wallet0 = await coins(page);
  await trackRound(page);
  await tap(page.locator('#start'));
  for (let i = 0; i < 12; i++) {
    await expect(page.locator('#round-label')).toHaveText(`ПРИКЛАД ${i + 1} ІЗ 12`);
    const [op, a, b] = FIXED[i];
    await expect(page.locator('#column')).toHaveAttribute('data-op', op);
    await expect(page.locator('#column')).toHaveAttribute('data-a', String(a));
    await expect(page.locator('#column')).toHaveAttribute('data-b', String(b));
    await expect(page.locator('#play')).toHaveAttribute('data-kind', { '+': 'add', '-': 'sub', '×': 'mul' }[op]);
    await answerRight(page, tap);
    await expect(dot(page, i)).toHaveClass(/\bok\b/);
    expect(await coins(page), 'wallet untouched during play').toBe(wallet0);
    await next(page, tap);
  }
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#final-score')).toHaveText('12 / 12');
  await expect(page.locator('#final-ops li[data-kind="mul"]')).toHaveText('×6 / 6');
  await expect(page.locator('#final-ops li[data-kind="add"]')).toHaveText('+3 / 3');
  await expect(page.locator('#final-ops li[data-kind="sub"]')).toHaveText('−3 / 3');
  // 11 tasks × 1 + ×0 × ½ = 11.5 units → 11 in the purse; + bonus 5 → 16.5 units → 16 paid in all
  await expectSettledOnce(page, { wallet0, held: 11, credited: 16 });
  await expect(page.locator('#finish .kf-settle')).toHaveText('+16 🪙 тепер твої!');
  await expect(page.locator('#final-message')).toContainText('Зароблено 16 🪙');
  expect(await record(page, SLUG)).toMatchObject({ plays: 1, best: 12, max: 12 });

  const log = await mistakesToday(page);
  const rw = Object.fromEntries(Object.entries(log).map(([k, e]) => [k, { r: e.r, s: e.s, w: e.w }]));
  expect(rw).toEqual({
    'mul-7': { r: 1, s: 0, w: 0 },
    add: { r: 3, s: 0, w: 0 },
    'sub-zero': { r: 1, s: 0, w: 0 },
    'mul-0': { r: 1, s: 0, w: 0 },
    'mul-9': { r: 2, s: 0, w: 0 },
    sub: { r: 2, s: 0, w: 0 },
    'mul-6': { r: 1, s: 0, w: 0 },
    'mul-8': { r: 1, s: 0, w: 0 },
  });
});

test('column-math: misses — guards, wrong cells exact, retry without a coin, solution with carries; score 8/12, +7', async ({
  page,
  tap,
}) => {
  await fixRound(page);
  await open(page, `/games/${SLUG}/`);
  const wallet0 = await coins(page);
  await trackRound(page);
  await tap(page.locator('#start'));
  const s0 = await stats(page);

  // 1: 4528 × 7 right → 1 coin in the purse
  await answerRight(page, tap);
  expect(await purse(page)).toBe(1);
  await next(page, tap);

  // 2: 9999 + 9999 = 19998. Check with every cell empty = a hint only, no try
  await check(page, tap);
  await expect(feedback(page)).toHaveClass(/\bbad\b/);
  await expect(feedback(page)).toContainText('Спочатку впиши відповідь у клітинки.');
  await expect(page.locator('#feedback #next')).toHaveCount(0);
  await expect(dot(page, 1)).not.toHaveClass(/\bmiss\b/);
  expect((await stats(page)).wrong).toBe(s0.wrong);
  expect(await mistakesToday(page)).not.toHaveProperty('add');
  // wrong units and ten-thousands: exactly cells 0 and 4 marked
  await keyIn(page, tap, [7, 9, 9, 9, 2]);
  await check(page, tap);
  await expect(feedback(page)).toHaveClass(/\bbad\b/);
  expect(await indexesWith(page, 'wrong')).toEqual([0, 4]);
  await expect(dot(page, 1)).toHaveClass(/\bmiss\b/);
  expect((await stats(page)).wrong).toBe(s0.wrong + 1);
  // re-check unchanged = a hint only: no second try, no solution
  await check(page, tap);
  await expect(feedback(page)).toContainText('Зміни червоні цифри, а тоді перевіряй.');
  await expect(page.locator('#feedback #next')).toHaveCount(0);
  expect(await indexesWith(page, 'shown')).toEqual([]);
  // the cursor sits on the first wrong cell and jumps to the next wrong one
  await keyIn(page, tap, [8, 1]);
  await expect(ans(page, 0)).toHaveText('8');
  await expect(ans(page, 4)).toHaveText('1');
  await check(page, tap);
  await expect(feedback(page)).toHaveClass(/\bgood\b/);
  await expect(dot(page, 1)).toHaveClass(/\bmiss\b/);
  expect(await purse(page), 'no coin for a retry').toBe(1);
  expect((await stats(page)).wrong).toBe(s0.wrong + 1);
  await next(page, tap);

  // 3: 4003 − 1278 = 2725 (cells 5). A blank inside is wrong: 5 _ 7 2
  await keyIn(page, tap, [5]);
  await tap(ans(page, 2));
  await keyIn(page, tap, [7, 2]);
  await check(page, tap);
  expect(await indexesWith(page, 'wrong')).toEqual([1]);
  // still wrong on the retry → the solution: right digits, the changed cell marked, borrows above
  await keyIn(page, tap, [3]);
  await check(page, tap);
  await expect(feedback(page)).toHaveClass(/\bsolve\b/);
  await expect(feedback(page)).toContainText('4003 − 1278 = 2725');
  for (const [i, d] of [
    [0, '5'],
    [1, '2'],
    [2, '7'],
    [3, '2'],
    [4, ''],
  ])
    await expect(ans(page, i)).toHaveText(d);
  expect(await indexesWith(page, 'shown')).toEqual([1]);
  // school borrowing: 3 → 13, 0 → 9, 0 → 9, 4 → 3 (the top digits crossed)
  for (const [i, m] of [
    [0, '13'],
    [1, '9'],
    [2, '9'],
    [3, '3'],
    [4, ''],
  ])
    await expect(memoCell(page, i)).toHaveText(m);
  await expect(page.locator('#column .memo.sol')).toHaveCount(4);
  await expect(page.locator('#column .digit.crossed')).toHaveCount(4);
  await expect(page.locator('#keypad')).toBeHidden();
  expect(await purse(page)).toBe(1);
  expect((await stats(page)).wrong).toBe(s0.wrong + 2);
  await next(page, tap);

  // 4–6 right (×0 = ½ coin: 1 + ½ + 1 + 1 = 3.5 → 3)
  for (let i = 3; i < 6; i++) {
    await answerRight(page, tap);
    await next(page, tap);
  }
  expect(await purse(page)).toBe(3);

  // 7: 456 + 1234 = 1690 (cells 5). A leading zero is wrong: 0 9 6 1 0 → only cell 4; erase it → right on the retry
  await keyIn(page, tap, [0, 9, 6, 1, 0]);
  await check(page, tap);
  expect(await indexesWith(page, 'wrong')).toEqual([4]);
  await tap(page.locator('#keypad [data-key="back"]'));
  await expect(ans(page, 4)).toHaveText('');
  await check(page, tap);
  await expect(feedback(page)).toHaveClass(/\bgood\b/);
  expect(await purse(page)).toBe(3);
  await next(page, tap);

  // 8–11 right (+4 → 7.5 units → 7)
  for (let i = 7; i < 11; i++) {
    await answerRight(page, tap);
    await next(page, tap);
  }
  expect(await purse(page)).toBe(7);

  // 12: 2468 × 8 = 19744, wrong twice → the solution with the carries 6, 5, 3, 1 above columns 1–4
  await keyIn(page, tap, [4, 4, 7, 9, 2]);
  await check(page, tap);
  expect(await indexesWith(page, 'wrong')).toEqual([4]);
  await keyIn(page, tap, [3]);
  await check(page, tap);
  await expect(feedback(page)).toHaveClass(/\bsolve\b/);
  for (const [i, d] of [
    [0, '4'],
    [1, '4'],
    [2, '7'],
    [3, '9'],
    [4, '1'],
  ])
    await expect(ans(page, i)).toHaveText(d);
  expect(await indexesWith(page, 'shown')).toEqual([4]);
  for (const [i, m] of [
    [0, ''],
    [1, '6'],
    [2, '5'],
    [3, '3'],
    [4, '1'],
  ])
    await expect(memoCell(page, i)).toHaveText(m);
  await expect(page.locator('#column .memo.sol')).toHaveCount(4);
  await expect(page.locator('#feedback #next')).toHaveText('Результат →');
  await next(page, tap);

  await expect(page.locator('#final-score')).toHaveText('8 / 12');
  await expect(page.locator('#final-ops li[data-kind="mul"]')).toHaveText('×5 / 6');
  await expect(page.locator('#final-ops li[data-kind="add"]')).toHaveText('+1 / 3');
  await expect(page.locator('#final-ops li[data-kind="sub"]')).toHaveText('−2 / 3');
  await expect(page.locator('#dots .dot.miss')).toHaveCount(4);
  // first-try rights 1, 4 (½), 5, 6, 8–11 = 7.5 units → 7 in the purse; not perfect → no bonus
  await expectSettledOnce(page, { wallet0, held: 7, credited: 7 });
  expect((await stats(page)).wrong).toBe(s0.wrong + 4);

  const log = await mistakesToday(page);
  const rw = Object.fromEntries(Object.entries(log).map(([k, e]) => [k, { r: e.r, s: e.s, w: e.w }]));
  expect(rw).toEqual({
    'mul-7': { r: 1, s: 0, w: 0 },
    add: { r: 1, s: 0, w: 2 },
    'sub-zero': { r: 0, s: 0, w: 1 },
    'mul-0': { r: 1, s: 0, w: 0 },
    'mul-9': { r: 2, s: 0, w: 0 },
    sub: { r: 2, s: 0, w: 0 },
    'mul-6': { r: 1, s: 0, w: 0 },
    'mul-8': { r: 0, s: 0, w: 1 },
  });
  const ex = await page.evaluate(() => KF.mistakes('column-math').ex);
  expect(ex['sub-zero']).toMatchObject({ a: '2725' });
  expect(ex['sub-zero'].q).toMatch(/^4003 \S 1278$/);
  expect(ex['mul-8']).toMatchObject({ a: '19744' });
  expect(ex.add).toMatchObject({ a: '1690' });
});

test('column-math: near the daily cap — 36 units spent, a perfect fixed round pays 6 + bonus 2 = +8', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await fixRound(page);
  await open(page, `/games/${SLUG}/`);
  await spendBudget(page, SLUG, 36);
  const wallet0 = await coins(page);
  await trackRound(page);
  await tap(page.locator('#start'));
  for (let i = 0; i < 12; i++) {
    await answerRight(page, tap);
    await next(page, tap);
  }
  await expect(page.locator('#final-score')).toHaveText('12 / 12');
  // 36 → 47.5 units: 40 + ⌊7.5 / 3⌋ − 36 = 6; bonus 47.5 → 52.5: 44 − 42 = 2
  await expectSettledOnce(page, { wallet0, held: 6, credited: 8 });
});

test('column-math: a seeded round played from the column — 6/3/3, perfect, settles once; again = a fresh purse', async ({ page, tap }) => {
  await open(page, `/games/${SLUG}/`);
  const wallet0 = await coins(page);
  expect(await record(page, SLUG)).toBeNull();
  await trackRound(page);
  await tap(page.locator('#start'));
  const seen = [];
  let lastPurse = 0;
  for (let i = 0; i < 12; i++) {
    const t = await taskOf(page);
    seen.push(t);
    expect(t.cells, `${t.a}${t.op}${t.b}`).toBe((t.op === '×' ? String(t.a).length : Math.max(String(t.a).length, String(t.b).length)) + 1);
    await expect(page.locator('#column .cell.ans')).toHaveCount(t.cells);
    await expect(page.locator('#column .cell.memo')).toHaveCount(t.cells);
    await answerRight(page, tap);
    const p = await purse(page);
    expect(p).toBeGreaterThanOrEqual(lastPurse);
    lastPurse = p;
    await next(page, tap);
  }
  const n = (op) => seen.filter((t) => t.op === op).length;
  expect([n('×'), n('+'), n('-')]).toEqual([6, 3, 3]);
  // 1 coin a task, ½ for ×0/×1 (at most one a round); perfect bonus 5
  const easy = seen.filter((t) => t.op === '×' && t.b <= 1).length;
  expect(easy).toBeLessThanOrEqual(1);
  await expect(page.locator('#final-score')).toHaveText('12 / 12');
  await expectSettledOnce(page, { wallet0, held: easy ? 11 : 12, credited: easy ? 16 : 17 });

  await tap(page.locator('#again'));
  await expect(page.locator('#round-label')).toHaveText('ПРИКЛАД 1 ІЗ 12');
  expect(await openRound(page)).toMatchObject({ slug: SLUG, coins: 0, status: 'open' });
});

test('column-math: Spanish site — Spanish texts, no Cyrillic, a round with a miss and a solution', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await fixRound(page);
  await start(page, tap, { lang: 'es' });
  await expect(page).toHaveTitle('¡En columna! — Keeper Fun Games');
  await expect(page.locator('#round-label')).toHaveText('OPERACIÓN 1 DE 12');
  await expectNoCyrillic(page, 'on the first task');
  // 1: wrong twice → the solution
  await keyIn(page, tap, [1, 1, 1, 1, 1]);
  await check(page, tap);
  await expectNoCyrillic(page, 'on the wrong feedback');
  await keyIn(page, tap, [2]);
  await check(page, tap);
  await expect(feedback(page)).toHaveClass(/\bsolve\b/);
  await expectNoCyrillic(page, 'on the solution');
  await next(page, tap);
  for (let i = 1; i < 12; i++) {
    await answerRight(page, tap);
    await next(page, tap);
  }
  await expect(page.locator('#final-score')).toHaveText('11 / 12');
  await expect(page.locator('#final-message')).toContainText('Has ganado');
  await expectNoCyrillic(page, 'on the finish screen');
});
