// Task mixer: a round really played on its check page games/mixer/ (?parent), and chosen math tasks in shared/mixer/round.js.
// Contract: .pi/plan-mixer.md. Choice of tasks and their content are unit-tested (tests/unit/mixer-*.test.mjs).
// Proving red: KF_E2E_SWAP='shared/mixer/mixer.js=/tmp/x.js' (helpers.mjs).
import { test, expect, open, coins, purse, openRound, leaveDialog, expectNoCyrillic } from './helpers.mjs';
import { examPlayer } from './drivers.mjs';

const NOW = '2026-12-28T12:00:00Z';
const TODAY = NOW.slice(0, 10);
const SLUG = 'mixer';
const WALLET = 100; // the sandbox starts with it
const SUBJECT_OF = {
  'math-exam': 'math',
  'column-math': 'math',
  'english-animals': 'english',
  'lengua-mundo': 'lengua',
  'lengua-poemas': 'lengua',
  'naturales-entorno': 'naturales',
  'sociales-planeta': 'sociales',
  religion: 'religion',
};
const CONTENT = {
  'english-animals': 'EA_CONTENT',
  'lengua-mundo': 'LE_CONTENT',
  'lengua-poemas': 'LP_CONTENT',
  'naturales-entorno': 'CN_CONTENT',
  'sociales-planeta': 'SP_CONTENT',
  religion: 'RE_CONTENT',
};

test.beforeEach(({ page }) => page.clock.setFixedTime(new Date(NOW))); // the timers still run

const round = (page) => page.locator('.mix-round');
const math = (page, selector) => page.locator(`.mix-math ${selector}`);
const next = (page) => page.locator('.mix-next');
const overflow = (page) => page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
const state = (page) =>
  page.evaluate(() => {
    const { coins, games, gameData, mistakes, earned } = KF.get();
    return JSON.parse(JSON.stringify({ coins, games, gameData, mistakes, earned }));
  });
/** r / s / w of a task in the log of its game today. */
const logged = (page, { slug, key }) =>
  page.evaluate(
    ([s, k, day]) => {
      const e = KF.mistakes(s).days[day]?.[k];
      return e ? { r: e.r, s: e.s, w: e.w } : null;
    },
    [slug, key, TODAY],
  );
/** The part of the page is on the screen, above the feedback sheet. */
const expectUncovered = (page, selector) =>
  expect
    .poll(
      () =>
        page.evaluate((sel) => {
          const r = document.querySelector(sel).getBoundingClientRect();
          return r.top >= 0 && r.bottom <= document.querySelector('.mix-round .feedback').getBoundingClientRect().top + 1;
        }, selector),
      `${selector} is covered`,
    )
    .toBe(true);

// ---------- answering ----------

/** Types with the keyboard on the laptop, taps the keypad on the phone. keys: digits, 'back', 'ok'. */
const type = async (page, tap, keyboard, keys) => {
  const names = { back: 'Backspace', ok: 'Enter' };
  for (const k of keys) {
    if (keyboard) await page.keyboard.press(names[k] ?? k);
    else await tap(math(page, `.mix-key[data-key="${k}"]`));
  }
};
const pickOp = (page, tap, keyboard, op) => (keyboard ? page.keyboard.press(op) : tap(math(page, `[data-op="${op}"]`)));

/** The column on the screen, computed here: [op, answer]. */
const readColumn = async (page) => {
  const [, a, op, b] = /^(\d+) (\S) (\d+)$/.exec(await math(page, '.mix-sheet').getAttribute('aria-label'));
  return { '+': Number(a) + Number(b), '−': a - b, '×': a * b }[op];
};
const fillColumn = async (page, tap, keyboard) => {
  const answer = await readColumn(page);
  await type(page, tap, keyboard, [...String(answer)].reverse());
  await type(page, tap, keyboard, ['ok']);
  return answer;
};

/** Answers the math task on the screen right. `answerText` = as the task says it, `q` = its question. */
const solveMath = async (page, tap, { q, answerText }, keyboard) => {
  const kind = await page.locator('.mix-math').getAttribute('data-kind');
  if (kind === 'choice') {
    const labels = await math(page, '.choice').evaluateAll((els) => els.map((el) => el.lastChild.textContent));
    const i = labels.indexOf(answerText);
    expect(i, `«${answerText}» among ${labels}`).toBeGreaterThanOrEqual(0);
    if (keyboard) await page.keyboard.press(String(i + 1));
    else await tap(math(page, '.choice').nth(i));
  } else if (kind === 'number') {
    await type(page, tap, keyboard, [...answerText.replace(/\D/g, ''), 'ok']);
  } else {
    if (kind === 'problem') {
      const [a, b] = q.match(/\d[\d.]*/g).map((n) => Number(n.replace(/\./g, '')));
      await pickOp(page, tap, keyboard, a + b === Number(answerText.replace(/\D/g, '')) ? '+' : '-');
    }
    await fillColumn(page, tap, keyboard);
  }
};

const player = examPlayer('__mix');
/** Answers the task of a round of the check page; row = its line in the list of the start screen. */
const answerRow = async (page, tap, row, { keyboard, wrong = false }) => {
  if (SUBJECT_OF[row.slug] === 'math') return solveMath(page, tap, row, keyboard);
  await page.evaluate(
    ([content, key]) => {
      const task = window[content].stations.flatMap((s) => s.tasks.filter((t) => KFExam.taskId(t, s.id) === key))[0];
      document.querySelector('.mix-stage .work').id = 'work'; // for examPlayer
      window.__mix = {
        session: {
          task,
          get answered() {
            return !!document.querySelector('.mix-round.is-answered');
          },
        },
      };
    },
    [CONTENT[row.slug], row.key],
  );
  await player.answerTask(page, tap, { keyboard, wrong });
};
const goNext = (page, tap, keyboard) => (keyboard ? page.keyboard.press('Enter') : tap(next(page)));

// ---------- the check page ----------

const openFilled = async (page, tap, opts) => {
  await open(page, '/games/mixer/', opts);
  await tap(page.locator('#mx-fill'));
  await expect(page.locator('#mx-start')).toBeEnabled();
};
const choose = async (page, tap, subject) => {
  await tap(page.locator('.mx-subject').filter({ has: page.locator(`input[value="${subject}"]`) }));
  await expect(page.locator(`input[name=subject][value="${subject}"]`)).toBeChecked();
  await expect(page.locator('#mx-start')).toBeEnabled();
};
/** The tasks as the parent sees them: game, key, question and answer. */
const rows = (page) =>
  page.locator('#mx-tasks .mx-task').evaluateAll((els) =>
    els.map((el) => {
      const [q, answerText] = el.querySelector('.mx-q').textContent.split(' → ');
      return { slug: el.dataset.slug, key: el.dataset.key, why: el.querySelector('.mx-tag').dataset.kind, q, answerText };
    }),
  );
/** The logs after these answers: before + one right answer today per task (stamps left out). */
const plusRight = (mistakes, list) => {
  const out = structuredClone(mistakes);
  for (const { slug, key } of list) {
    const day = (out[slug].days[TODAY] ??= {});
    day[key] ??= { r: 0, s: 0, w: 0 };
    day[key].r++;
  }
  return out;
};
const noStamps = (mistakes) => JSON.parse(JSON.stringify(mistakes, (k, v) => (k === 'lr' || k === 'lw' ? undefined : v)));

test('without ?parent: to the catalog, the saved progress stays as it was', { tag: '@laptop' }, async ({ page }) => {
  await page.goto('/');
  const before = await page.evaluate(() => {
    KF.addCoins(7);
    KF.mistake('religion', 'noe/x', 'w');
    return localStorage.getItem('kf-progress-v1');
  });
  expect(before).toContain('noe/x');
  await page.goto('/games/mixer/').catch(() => {}); // the page leaves while it loads
  await page.waitForURL((url) => url.pathname === '/');
  await expect(page.locator('.game-card, [data-slug]').first()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('kf-progress-v1'))).toBe(before);
});

for (const lang of ['uk', 'es']) {
  test(`${lang}: a mixed round to the result; coins for one game, answers in the logs of their games`, async ({ page, tap, hasTouch }) => {
    test.slow();
    const keyboard = !hasTouch;
    if (keyboard) await page.setViewportSize({ width: 1366, height: 657 });
    const clean = (label) => (lang === 'es' ? expectNoCyrillic(page, label) : null);
    await openFilled(page, tap, { lang });
    await clean('start');

    const list = await rows(page);
    const subjects = list.map((r) => SUBJECT_OF[r.slug]);
    expect(list).toHaveLength(8);
    expect(new Set(list.map((r) => `${r.slug} ${r.key}`)).size).toBe(8);
    expect([3, 4]).toContain(new Set(subjects).size);
    for (let i = 1; i < 8; i++) expect(subjects[i], `task ${i + 1} after ${subjects[i - 1]}`).not.toBe(subjects[i - 1]);

    const before = await state(page);
    await tap(page.locator('#mx-start'));
    for (const [i, row] of list.entries()) {
      await expect(page.locator('.mix-count')).toHaveText(`${i + 1}/8`);
      await expect(page.locator('.mix-round .dots .dot')).toHaveCount(8);
      await expect(round(page)).not.toHaveClass(/is-answered/);
      if (keyboard) expect(await overflow(page), `task ${i + 1}, ${row.slug} ${row.key}: page scroll`).toBeLessThanOrEqual(0);
      await clean(`${row.slug} ${row.key}`);
      expect(await purse(page)).toBe(i);
      await answerRow(page, tap, row, { keyboard });
      await expect(page.locator('.mix-round .feedback .fb'), `${row.slug} ${row.key}`).toHaveClass(/\bok\b/);
      await clean(`feedback of ${row.slug} ${row.key}`);
      expect(await coins(page), 'the wallet waits for the end').toBe(WALLET);
      await goNext(page, tap, keyboard);
    }

    await expect(page.locator('#mx-score')).toHaveText(lang === 'es' ? 'Aciertos: 8 de 8' : 'Правильно: 8 з 8');
    await expect(page.locator('#mx-coins')).toContainText('8');
    await clean('result');
    const shown = await page
      .locator('.mx-game .mx-task')
      .evaluateAll((els) =>
        els.map((el) => [el.closest('.mx-game').dataset.slug, el.dataset.key, el.querySelector('.mx-tag').dataset.kind].join(' ')),
      );
    expect(shown.sort()).toEqual(list.map((r) => `${r.slug} ${r.key} r`).sort());

    const after = await state(page);
    expect(after.coins).toBe(WALLET + 8);
    expect(await openRound(page)).toBeNull();
    expect(after.earned).toEqual({ [TODAY]: { [SLUG]: 8 } });
    expect(Object.keys(after.games)).toEqual([SLUG]);
    expect(after.games[SLUG]).toMatchObject({ plays: 1, best: 8, max: 8 });
    expect(after.gameData, 'records of the source games').toEqual(before.gameData);
    expect(noStamps(after.mistakes)).toEqual(noStamps(plusRight(before.mistakes, list)));
    expect(await page.evaluate(() => localStorage.getItem('kf-progress-v1')), 'the real progress').toBeNull();

    await tap(page.locator('#mx-again'));
    await expect(page.locator('#mx-start')).toBeEnabled();
  });
}

test('one subject; a wrong answer: the right one is shown, w in the log, no coin', { tag: '@laptop' }, async ({ page, tap, hasTouch }) => {
  test.slow();
  const keyboard = !hasTouch;
  await openFilled(page, tap);
  await choose(page, tap, 'lengua');
  const list = await rows(page);
  expect(list).toHaveLength(8);
  expect([...new Set(list.map((r) => SUBJECT_OF[r.slug]))]).toEqual(['lengua']);

  await tap(page.locator('#mx-start'));
  let missed = null;
  for (const [i, row] of list.entries()) {
    await expect(page.locator('.mix-count')).toHaveText(`${i + 1}/8`);
    await expect(page.locator('.mix-subject')).toHaveText('Іспанська мова');
    const isOneTry = (await page.locator('.mix-stage .choice').count()) > 0; // choice and tf end at the first miss
    const wrong = isOneTry && !missed;
    const had = await purse(page);
    await answerRow(page, tap, row, { keyboard, wrong });
    await expect(page.locator('.mix-round .feedback .fb')).toHaveClass(wrong ? /\bmiss\b/ : /\bok\b/);
    if (wrong) {
      missed = row;
      await expect(page.locator('.mix-answer')).toHaveText(row.answerText);
      await expect(page.locator('.mix-stage .choice.right')).toContainText(row.answerText);
      await expect(page.locator('.mix-stage .choice.wrong')).toHaveCount(1);
      await expectUncovered(page, '.mix-stage .choice.right');
      expect(await logged(page, row)).toEqual({ r: 0, s: 0, w: 1 });
      expect(await purse(page), 'no coin').toBe(had);
    }
    await goNext(page, tap, keyboard);
  }
  expect(missed, 'the round has a choice or tf task').not.toBeNull();
  await expect(page.locator('#mx-score')).toHaveText('Правильно: 7 з 8');
  expect(await coins(page)).toBe(WALLET + 7);
  await expect(page.locator(`.mx-game .mx-task[data-key="${missed.key}"] .mx-tag`)).toHaveAttribute('data-kind', 'w');
});

// ---------- chosen math tasks ----------

/** Loads the engines and puts window.__play(items) there; the round is owned like on the check page. */
const openMath = async (page, opts) => {
  await open(page, '/games/mixer/', opts);
  await page.addScriptTag({ url: '/games/math-exam/engine.js' });
  await page.addScriptTag({ url: '/games/column-math/engine.js' });
  await page.evaluate(async (slug) => {
    const { mathExamTask, columnTask } = await import('/shared/mixer/math.js');
    const { playRound } = await import('/shared/mixer/round.js');
    const root = document.getElementById('mixer');
    document.body.classList.add('is-playing');
    const seeded = (seed) => () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    window.__item = ([source, key, seed = 1]) => ({
      slug: source,
      subject: 'math',
      topic: 't',
      key,
      why: 'topic',
      topicTitle: 'Tema',
      topicIcon: '🧮',
      math:
        source === 'math-exam'
          ? mathExamTask(MathExam, key, seeded(seed * 7919), KF.lang)
          : columnTask(ColumnEngine, key, seeded(seed * 7919), KF.lang),
    });
    window.__play = (items) => {
      root.replaceChildren();
      window.__end = null;
      KF.roundStart(slug);
      window.__round = playRound(root, {
        items,
        slug,
        onFinish: (r) => {
          window.__end = { ...r, credited: KF.finishGame(slug, { ...r, bonus: 0 }).credited };
        },
        onQuit: () => {
          window.__end = 'quit';
        },
      });
    };
  }, SLUG);
};
/** Starts a round of these tasks ([slug, key, seed?]); returns them for solveMath and logged. */
const play = (page, specs) =>
  page.evaluate((list) => {
    const items = list.map(window.__item);
    window.__play(items);
    return items.map(({ slug, key, math }) => ({ slug, key, q: math.q, answerText: math.answerText, op: math.column?.op }));
  }, specs);
const end = (page) => page.evaluate(() => window.__end);
const feedback = (page) => page.locator('.mix-round .feedback .fb');
const cell = (page, place) => math(page, `.mix-cell[data-place="${place}"]`);

test('math: choice, number and a × column, right', async ({ page, tap, hasTouch }) => {
  const keyboard = !hasTouch;
  await openMath(page);
  const [choice, number, column] = await play(page, [
    ['math-exam', 'valor.2.v1'],
    ['column-math', 'm10-product'],
    ['column-math', 'mul-7'],
  ]);

  await expect(page.locator('.mix-math')).toHaveAttribute('data-kind', 'choice');
  await expect(page.locator('.mix-math .prompt-text')).toHaveText(choice.q);
  await solveMath(page, tap, choice, keyboard);
  await expect(feedback(page)).toHaveClass(/\bok\b/);
  await expect(math(page, '.choice.right')).toContainText(choice.answerText);
  await goNext(page, tap, keyboard);

  // number: a slip is erased; nothing to check yet = nothing happens
  await expect(page.locator('.mix-math')).toHaveAttribute('data-kind', 'number');
  await expect(math(page, '.mix-key[data-key=ok]')).toBeDisabled();
  if (keyboard) await page.keyboard.press('Enter');
  await type(page, tap, keyboard, ['9', 'back']);
  await expect(math(page, '.mix-num')).toHaveText('?');
  await type(page, tap, keyboard, ['9', '4', '3', 'back']);
  await expect(math(page, '.mix-num')).toHaveText('94'); // left to right
  await type(page, tap, keyboard, ['back', 'back']);
  await expect(round(page)).not.toHaveClass(/is-answered/);
  await solveMath(page, tap, number, keyboard);
  await expect(feedback(page)).toHaveClass(/\bok\b/);
  await expect(math(page, '.mix-num.is-right')).toHaveCount(1);
  await goNext(page, tap, keyboard);

  // column: every digit goes one place to the left
  await expect(page.locator('.mix-math')).toHaveAttribute('data-kind', 'column');
  expect(column.op).toBe('×');
  const digits = [...String(await readColumn(page))].reverse();
  const places = ['U', 'D', 'C', 'UM', 'DM'].slice(0, digits.length);
  for (const [i, d] of digits.entries()) {
    await expect(math(page, '.mix-cell.is-next')).toHaveAttribute('data-place', places[i]);
    await type(page, tap, keyboard, [d]);
    await expect(cell(page, places[i])).toHaveText(d);
  }
  await type(page, tap, keyboard, ['back']);
  await expect(cell(page, places.at(-1))).toHaveText(''); // erases the last typed one, the leftmost
  await expect(cell(page, 'U')).toHaveText(digits[0]);
  await type(page, tap, keyboard, [digits.at(-1), 'ok']);
  await expect(feedback(page)).toHaveClass(/\bok\b/);
  await expect(math(page, '.mix-cell.is-right')).toHaveCount(digits.length);
  await goNext(page, tap, keyboard);

  expect(await end(page)).toEqual({ score: 3, max: 3, credited: 3 });
  for (const t of [choice, number, column]) expect(await logged(page, t)).toEqual({ r: 1, s: 0, w: 0 });
});

test('math: a problem; a wrong operation first counts as wrong although the sum is right', async ({ page, tap, hasTouch }) => {
  const keyboard = !hasTouch;
  await openMath(page);
  const [slip, right] = await play(page, [
    ['math-exam', 'problemas.1.v1'],
    ['math-exam', 'problemas.2.v1'],
  ]);
  const other = { '+': '-', '-': '+' }[slip.op];
  await pickOp(page, tap, keyboard, other);
  await expect(math(page, `[data-op="${other}"]`)).toBeDisabled();
  await expect(math(page, '.inline-hint')).toHaveText(slip.op === '+' ? /^Це не віднімання/ : /^Це не додавання/);
  await expect(math(page, '.mix-sheet')).toHaveCount(0);
  await expect(round(page)).not.toHaveClass(/is-answered/);
  await pickOp(page, tap, keyboard, slip.op);
  await fillColumn(page, tap, keyboard);
  await expect(feedback(page)).toHaveClass(/\bmiss\b/);
  await expect(feedback(page)).toContainText(slip.op === '+' ? 'додавання' : 'віднімання');
  await expect(math(page, '.mix-cell.is-fixed')).toHaveCount(0); // the sum itself was right
  expect(await logged(page, slip)).toEqual({ r: 0, s: 0, w: 1 });
  expect(await purse(page)).toBe(0);
  await goNext(page, tap, keyboard);

  await solveMath(page, tap, right, keyboard);
  await expect(feedback(page)).toHaveClass(/\bok\b/);
  await goNext(page, tap, keyboard);
  expect(await end(page)).toEqual({ score: 1, max: 2, credited: 1 });
  expect(await logged(page, right)).toEqual({ r: 1, s: 0, w: 0 });
});

test('math: a wrong number and a wrong column show the right answer', { tag: '@laptop' }, async ({ page, tap, hasTouch }) => {
  const keyboard = !hasTouch;
  await openMath(page);
  const [number, column] = await play(page, [
    ['math-exam', 'redondeo.2.v1'],
    ['column-math', 'sub'],
  ]);
  await type(page, tap, keyboard, ['1', 'ok']);
  await expect(feedback(page)).toHaveClass(/\bmiss\b/);
  await expect(page.locator('.mix-answer')).toHaveText(number.answerText);
  await expect(math(page, '.mix-num.is-wrong')).toHaveText('1');
  await expect(math(page, '.mix-num.is-right')).toHaveText(number.answerText);
  await expectUncovered(page, '.mix-num.is-right');
  const ex = await page.evaluate(() => KF.mistakes('math-exam').ex);
  expect(ex['redondeo.2.v1']).toMatchObject({ q: number.q, a: number.answerText });
  await goNext(page, tap, keyboard);

  // only the units are wrong
  const digits = [...String(await readColumn(page))].reverse();
  const slip = String((Number(digits[0]) + 1) % 10);
  await type(page, tap, keyboard, [slip, ...digits.slice(1), 'ok']);
  await expect(feedback(page)).toHaveClass(/\bmiss\b/);
  await expect(math(page, '.mix-cell.is-fixed')).toHaveCount(1);
  await expect(cell(page, 'U')).toHaveClass(/is-fixed/);
  await expect(cell(page, 'U')).toHaveText(digits[0] + slip); // the right digit, the typed one crossed out beside it
  await expect(cell(page, 'U').locator('s')).toHaveText(slip);
  await expect(page.locator('.mix-answer')).toHaveText(column.answerText);
  await expectUncovered(page, '.mix-cell.is-fixed');
  await goNext(page, tap, keyboard);
  expect(await end(page)).toEqual({ score: 0, max: 2, credited: 0 });
  for (const t of [number, column]) expect(await logged(page, t)).toEqual({ r: 0, s: 0, w: 1 });
});

test('math: 💡 before the answer = with help; after it = nothing changes', { tag: '@laptop' }, async ({ page, tap, hasTouch }) => {
  const keyboard = !hasTouch;
  await openMath(page);
  const [helped, late] = await play(page, [
    ['math-exam', 'valor.1.v1'],
    ['math-exam', 'valor.2.v1'],
  ]);
  const help = () => (keyboard ? page.keyboard.press('h') : tap(math(page, '.mix-help-btn')));
  await expect(math(page, '.mix-help')).toBeHidden();
  await help();
  await expect(math(page, '.mix-help')).toContainText('Яка цифра стоїть на місці');
  await help(); // closed again, but it was read
  await expect(math(page, '.mix-help')).toBeHidden();
  await solveMath(page, tap, helped, keyboard);
  await expect(feedback(page)).toHaveClass(/\bok\b/);
  expect(await logged(page, helped)).toEqual({ r: 0, s: 1, w: 0 });
  await goNext(page, tap, keyboard);

  await solveMath(page, tap, late, keyboard);
  await help();
  await expect(math(page, '.mix-help')).toBeVisible();
  expect(await logged(page, late)).toEqual({ r: 1, s: 0, w: 0 });
  await goNext(page, tap, keyboard);
  expect(await end(page)).toEqual({ score: 2, max: 2, credited: 2 });
});

// ---------- leaving, listeners, Enter ----------

test('quit asks; staying keeps the task as it is, leaving pays nothing', { tag: '@laptop' }, async ({ page, tap, hasTouch }) => {
  const keyboard = !hasTouch;
  await openFilled(page, tap);
  const [first] = await rows(page);
  await tap(page.locator('#mx-start'));
  await answerRow(page, tap, first, { keyboard });
  await goNext(page, tap, keyboard);
  await expect(page.locator('.mix-count')).toHaveText('2/8');
  const question = await page.locator('.mix-stage .prompt-text').textContent();

  await tap(page.locator('.play-quit'));
  await expect(leaveDialog(page)).toHaveJSProperty('open', true);
  await tap(leaveDialog(page).locator('[data-no]'));
  await expect(leaveDialog(page)).toHaveJSProperty('open', false);
  await expect(page.locator('.mix-stage .prompt-text')).toHaveText(question);
  await expect(page.locator('.mix-count')).toHaveText('2/8');
  expect(await purse(page)).toBe(1);

  if (keyboard) await page.keyboard.press('Escape');
  else await tap(page.locator('.play-quit'));
  await expect(leaveDialog(page)).toHaveJSProperty('open', true);
  await tap(leaveDialog(page).locator('[data-yes]'));
  await expect(round(page)).toHaveCount(0);
  await expect(page.locator('#mx-start')).toBeVisible();
  expect(await coins(page)).toBe(WALLET);
  expect(await openRound(page)).toBeNull();
  expect((await state(page)).games).toEqual({});
});

test('staying keeps the digits that were typed', async ({ page, tap, hasTouch }) => {
  const keyboard = !hasTouch;
  await openMath(page);
  const [first, column] = await play(page, [
    ['math-exam', 'valor.1.v1'],
    ['column-math', 'add'],
  ]);
  await solveMath(page, tap, first, keyboard);
  await goNext(page, tap, keyboard);
  const [units, ...rest] = [...String(await readColumn(page))].reverse();
  await type(page, tap, keyboard, [units]);
  await tap(page.locator('.play-quit'));
  await expect(leaveDialog(page)).toHaveJSProperty('open', true);
  await page.keyboard.press('5'); // keys belong to the question now
  await tap(leaveDialog(page).locator('[data-no]'));
  await expect(leaveDialog(page)).toHaveJSProperty('open', false);
  await expect(cell(page, 'U')).toHaveText(units);
  await expect(cell(page, 'D')).toHaveText('');
  await type(page, tap, keyboard, rest);
  await tap(math(page, '.mix-key[data-key=ok]')); // not Enter: see the known bug below
  await expect(feedback(page)).toHaveClass(/\bok\b/);
  expect(await logged(page, column)).toEqual({ r: 1, s: 0, w: 0 });
});

// A clicked button keeps the focus and KFG.keys leaves Enter to it: ✕ (after «stay») and 💡 must not catch the Enter that checks the answer.
for (const [name, click] of [
  [
    '✕ and staying',
    async (page) => {
      await page.locator('.play-quit').click();
      await leaveDialog(page).locator('[data-no]').click();
    },
  ],
  ['💡', (page) => math(page, '.mix-help-btn').click()],
])
  test(`Enter checks the typed answer after a click on ${name}`, { tag: '@laptop' }, async ({ page, tap, hasTouch }) => {
    test.skip(hasTouch, 'a keyboard');
    await openMath(page);
    const [first] = await play(page, [
      ['math-exam', 'valor.1.v1'],
      ['math-exam', 'columna.1.v1'],
    ]);
    await solveMath(page, tap, first, true);
    await goNext(page, tap, true);
    await click(page);
    await fillColumn(page, tap, true);
    await expect(round(page)).toHaveClass(/is-answered/, { timeout: 1000 });
  });

// Listeners of the site's own scripts on document and window (as in exam-one.spec.mjs: Chrome also knows those removed by a signal).
const LISTENED = ['keydown', 'keyup', 'pointermove', 'pointerup', 'resize'];
const listeners = async (page) => {
  const cdp = await page.context().newCDPSession(page);
  const out = [];
  const own = new Set();
  cdp.on('Debugger.scriptParsed', (s) => s.url.includes('/shared/') && own.add(s.scriptId));
  await cdp.send('Debugger.enable');
  for (const target of ['document', 'window']) {
    const { result } = await cdp.send('Runtime.evaluate', { expression: target });
    const got = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
    out.push(...got.listeners.filter((l) => own.has(l.scriptId)).map((l) => `${target} ${l.type}`));
  }
  await cdp.detach();
  return out.filter((l) => LISTENED.includes(l.split(' ')[1])).sort();
};

test('destroy() leaves no listener and no element: every math kind, a stopped round, a finished round', { tag: '@laptop' }, async ({
  page,
  tap,
  hasTouch,
}) => {
  await openMath(page);
  await page.evaluate(() => document.getElementById('mixer').replaceChildren());
  const before = await listeners(page);
  for (const spec of [
    ['math-exam', 'valor.1.v1'],
    ['math-exam', 'redondeo.1.v1'],
    ['column-math', 'mul-6'],
    ['math-exam', 'problemas.1.v1'],
  ]) {
    await page.evaluate(async (s) => {
      const { renderMath } = await import('/shared/mixer/math-view.js');
      window.__calls = 0;
      window.__view = renderMath(document.getElementById('mixer'), window.__item(s).math, { lang: 'uk', resolve: () => window.__calls++ });
    }, spec);
    expect((await listeners(page)).length, `${spec[1]}: a shown task listens`).toBeGreaterThan(before.length);
    const button = await page.locator('.mix-math .work button').first().elementHandle();
    await page.evaluate(() => window.__view.destroy());
    expect(await listeners(page), spec[1]).toEqual(before);
    await expect(page.locator('#mixer > *')).toHaveCount(0);
    await button.evaluate((el) => el.click()); // a late tap
    for (const key of ['1', '2', '3', 'Enter']) await page.keyboard.press(key);
    expect(await page.evaluate(() => window.__calls), `${spec[1]}: answered after destroy`).toBe(0);
  }

  await play(page, [['math-exam', 'valor.1.v1']]);
  expect((await listeners(page)).length).toBeGreaterThan(before.length);
  await page.evaluate(() => window.__round.destroy());
  expect(await listeners(page), 'a stopped round').toEqual(before);
  await expect(page.locator('#mixer > *')).toHaveCount(0);
  expect(await end(page), 'a stopped round is not finished').toBeNull();

  const [task] = await play(page, [['math-exam', 'valor.1.v1']]);
  await solveMath(page, tap, task, !hasTouch);
  await goNext(page, tap, !hasTouch);
  expect(await end(page)).toEqual({ score: 1, max: 1, credited: 1 });
  expect(await listeners(page), 'a finished round').toEqual(before);
  await expect(page.locator('#mixer > *')).toHaveCount(0);
});

test('Enter held from the answer does not skip the feedback', { tag: '@laptop' }, async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'a keyboard');
  await openMath(page);
  const [task] = await play(page, [
    ['column-math', 'm10-words'],
    ['math-exam', 'valor.1.v1'],
  ]);
  for (const d of task.answerText) await page.keyboard.press(d);
  await page.keyboard.down('Enter');
  for (let i = 0; i < 5; i++) await page.keyboard.down('Enter'); // repeats of the same press
  await expect(round(page)).toHaveClass(/is-answered/);
  await expect(page.locator('.mix-count')).toHaveText('1/2');
  await page.keyboard.up('Enter');
  await expect(page.locator('.mix-count')).toHaveText('1/2');
  await page.keyboard.press('Enter');
  await expect(page.locator('.mix-count')).toHaveText('2/2');
  await expect(round(page)).not.toHaveClass(/is-answered/);
});

// ---------- size ----------

test('before the answer everything fits: no page scroll on 1366×657, never wider than the screen', async ({ page, hasTouch }) => {
  test.slow();
  if (!hasTouch) await page.setViewportSize({ width: 1366, height: 657 });
  await openMath(page);
  const { problems, kinds } = await page.evaluate(
    async ({ laptop, width }) => {
      const { mathExamSkills, columnSkills } = await import('/shared/mixer/math.js');
      const { prepare, subjects } = await import('/shared/mixer/mixer.js');
      const { fillExample } = await import('/games/mixer/example.js');
      const doc = document.scrollingElement;
      const out = { problems: [], kinds: {} };
      const measure = (name) => {
        if (laptop && doc.scrollHeight > innerHeight) out.problems.push(`${name}: ${doc.scrollHeight - innerHeight}px higher`);
        // not innerWidth: on a phone it grows with a page that is too wide
        const parts = [...document.querySelectorAll('.mix-round, .mix-stage :is(button, p, svg, .mix-sheet, .mix-num, .bin, .slot)')];
        const over = Math.round(Math.max(...parts.map((el) => el.getBoundingClientRect().right)) - width);
        if (over > 0) out.problems.push(`${name}: ${over}px wider`);
      };
      const check = async (item, name) => {
        window.__play([item]);
        await new Promise(requestAnimationFrame); // the sizes follow a ResizeObserver
        const kind = item.math?.kind ?? item.exam.task.type;
        out.kinds[kind] = (out.kinds[kind] || 0) + 1;
        measure(name);
        if (kind === 'problem') {
          document.querySelector(`.mix-math [data-op="${item.math.column.op}"]`).click();
          measure(`${name}, its column`);
        }
        window.__round.destroy();
      };
      const all = { valor: 9, columna: 9, redondeo: 9, problemas: 9 };
      const skills = [
        ...mathExamSkills(MathExam, all).map((s) => ['math-exam', s.key]),
        ...columnSkills(ColumnEngine).map((s) => ['column-math', s.key]),
      ];
      for (const spec of skills)
        for (let seed = 1; seed <= 4; seed++) await check(window.__item([...spec, seed]), `${spec[1]} seed ${seed}`);
      await fillExample();
      for (const subject of [null, ...subjects()])
        for (const item of await prepare({ subject, size: 24 })) await check(item, `${item.slug} ${item.key}`);
      return out;
    },
    { laptop: !hasTouch, width: page.viewportSize().width },
  );
  expect(problems).toEqual([]);
  for (const kind of ['choice', 'number', 'column', 'problem', 'tf', 'sort', 'order', 'pairs', 'fill', 'pick'])
    expect(kinds[kind], `tasks of kind ${kind}`).toBeGreaterThan(0);
});
