// Laptop only: every game must be playable with the keyboard (AGENTS.md conventions).
import { test, expect, open, record, purse, openRound, leaveDialog, focusSettled, closing } from './helpers.mjs';
import {
  examPlayer,
  unitPage,
  playChTasks,
  playDcTasks,
  playMathSession,
  playSimonCommands,
  playSimonMemory,
  playWordTasks,
} from './drivers.mjs';
import { M10, PROB, fixRounds } from './column-math-fixtures.mjs';
import { fakeSpeech, quiet as ebQuiet, speak as ebSpeak, lastThem as ebThem, rightShort as ebRight } from './eb-speech.mjs';

const tapNever = () => {
  throw new Error('keyboard test must not tap');
};

test('math-exam: exam answered with number keys + Enter, Esc goes back to the stations', async ({ page }) => {
  await open(page, '/games/math-exam/');
  await page.locator('#exam-btn').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();

  // Esc leaves the round at once, and the exam can be started again from the keyboard
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
  await page.locator('#exam-btn').focus();
  await page.keyboard.press('Enter');

  const { n, kinds } = await playMathSession(page, tapNever, 'uk', { keyboard: true });
  expect(n).toBe(12);
  expect(kinds).toContain('choice');
  expect(kinds).toContain('column');
  await expect(page.locator('#finish-score')).toContainText('12');
  expect(await record(page, 'math-exam')).toMatchObject({ plays: 1 });
});

test('football-quiz: level keys, 1–4 answers, Enter for next, Esc back and out to the catalog', async ({ page }) => {
  await open(page, '/games/football-quiz/');
  await page.keyboard.press('2');
  await expect(page.locator('.level[aria-checked="true"]')).toHaveAttribute('data-level', '2');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.level[aria-checked="true"]')).toHaveAttribute('data-level', '1');
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.__quiz.screen)).toBe('play');

  // 3 questions: answer with the number key (right), Enter for the next one
  for (let i = 0; i < 3; i++) {
    const c = await page.evaluate(() => window.__quiz.correctIndex);
    await page.keyboard.press(String(c + 1));
    await expect(page.locator('#feedback .btn')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('#feedback .btn')).toHaveCount(0);
  }
  expect(await page.evaluate(() => window.__quiz.round.index)).toBe(3);

  // arrows move the focus between the answers
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#choices .choice').first()).toBeFocused();

  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__quiz.screen)).toBe('start');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
});

test('sociales-planeta: choices with 1–4 / V F, Esc closes dialogs and goes back', async ({ page }) => {
  await open(page, '/games/sociales-planeta/');
  const idx = await page.evaluate(() => SP_CONTENT.stations.findIndex((s) => s.id === 'curiosidades'));
  const tile = page.locator('#stations .station').nth(idx);

  // Esc closes the station intro
  await tile.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro-dlg')).toHaveJSProperty('open', true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#intro-dlg')).toHaveJSProperty('open', false);

  // Enter opens it again (focus lands on "start"), Enter starts
  await tile.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();

  const answerByKey = async () => {
    const t = await page.evaluate(() => __sp.session.task);
    if (t.type === 'tf') {
      await page.keyboard.press(t.truth ? 'v' : 'f');
    } else {
      const text = t.options[t.answer];
      const i = await page.evaluate(
        (want) =>
          [...document.querySelectorAll('#work .choice')].findIndex(
            (b) =>
              [...b.childNodes]
                .filter((n) => n.nodeType === 3)
                .map((n) => n.textContent)
                .join('') === want,
          ),
        text,
      );
      await page.keyboard.press(String(i + 1));
    }
    await expect(page.locator('#feedback .fb-actions .btn').first()).toBeVisible();
    await page.keyboard.press('Enter');
  };
  await answerByKey();
  await answerByKey();
  expect(await page.evaluate(() => __sp.session.index)).toBe(2);

  // Esc mid-round asks to quit; Esc closes the question and the round goes on
  await page.keyboard.press('Escape');
  await expect(page.locator('#quit-dlg')).toHaveJSProperty('open', true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#quit-dlg')).toHaveJSProperty('open', false);
  await expect(page.locator('#play')).toBeVisible();
  expect(await page.evaluate(() => __sp.session.index)).toBe(2);

  // Esc, then Tab to "yes" and Enter: back to the hub
  await page.keyboard.press('Escape');
  await expect(page.locator('#quit-no')).toBeFocused();
  await page.locator('#quit-yes').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#hub')).toBeVisible();

  // A whole station by keys, then Esc on the finish screen goes back to the hub
  await tile.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  for (let i = 0; i < 8; i++) await answerByKey();
  await expect(page.locator('#finish')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
});

test('naturales-entorno: stations, dialogs, choice, label, filter and fill by keys only; Esc goes back', async ({ page }) => {
  const cn = examPlayer('__cn');
  await open(page, '/games/naturales-entorno/');
  const tileOf = async (id) =>
    page.locator('#stations .station').nth(await page.evaluate((s) => CN_CONTENT.stations.findIndex((x) => x.id === s), id));

  // Esc closes the station intro (which shows the Ukrainian glossary); Enter opens it again and Enter starts
  const eco = await tileOf('ecosistema');
  await eco.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro-dlg')).toHaveJSProperty('open', true);
  await expect(page.locator('#intro-dlg .vocab .vocab-row').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#intro-dlg')).toHaveJSProperty('open', false);
  await eco.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();

  // The glossary button: Enter opens, Esc closes and gives the focus back; Esc did not ask to quit
  const book = page.locator('#play-vocab');
  await book.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#vocab-dlg')).toHaveJSProperty('open', true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#vocab-dlg')).toHaveCount(0);
  await expect(book).toBeFocused();
  await expect(page.locator('#quit-dlg')).toHaveJSProperty('open', false);
  await book.blur();

  // A whole round with keys only: this station always has its label scene (number + letter), choices by 1–4 / V F, sort, order…
  const types = (await cn.session(page)).tasks.map((t) => t.type);
  expect(types).toContain('label');
  expect(await cn.playSession(page, tapNever, { keyboard: true })).toEqual(types);
  await expect(page.locator('#finish .score-pill')).toContainText('8 / 8');
  await page.keyboard.press('Escape'); // on the finish screen: back to the hub
  await expect(page.locator('#hub')).toBeVisible();

  // The filter station: layers with 1–5, fill words typed, Esc mid-round asks, Esc again goes on, Esc + yes leaves
  const filtro = await tileOf('filtro');
  await filtro.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#quit-dlg')).toHaveJSProperty('open', false); // nothing answered yet: straight back
  await expect(page.locator('#hub')).toBeVisible();
  await filtro.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  const kinds = (await cn.session(page)).tasks.map((t) => t.type);
  expect(kinds).toContain('filter');
  expect(kinds).toContain('fill');
  await cn.answerTask(page, tapNever, { keyboard: true });
  await cn.next(page, tapNever, { keyboard: true });
  await page.keyboard.press('Escape');
  await expect(page.locator('#quit-dlg')).toHaveJSProperty('open', true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#quit-dlg')).toHaveJSProperty('open', false);
  expect((await cn.session(page)).index).toBe(1);
  // the rest of the round with keys
  for (let i = 1; i < kinds.length; i++) {
    await cn.answerTask(page, tapNever, { keyboard: true });
    await cn.next(page, tapNever, { keyboard: true });
  }
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#finish .score-pill')).toContainText('8 / 8');
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();

  // the final exam by keys too
  await page.locator('#exam-btn').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  await cn.playSession(page, tapNever, { keyboard: true });
  await expect(page.locator('#finish .grade b')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
});

test('lengua-mundo: reading by keys, then fix, chat, tone and pick with keys only; Esc goes back', async ({ page }) => {
  const le = examPlayer('__le');
  const { taskWhere, playOnly } = unitPage('LE_CONTENT', '__le');
  await open(page, '/games/lengua-mundo/');
  const tile = page.locator('#stations .station').nth(await page.evaluate(() => LE_CONTENT.stations.findIndex((s) => s.id === 'baobab')));

  // Enter opens the intro, Enter starts: the reading screen comes first; Esc on it goes back to the hub
  await tile.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#read-screen')).toBeVisible();
  await expect(page.locator('#read-start')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
  // again, then Enter on «Empezar las preguntas» starts the round
  await tile.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();

  // 📜: Enter opens the text, Esc closes it and the focus comes back; Esc did not ask to quit
  const book = page.locator('#play-text');
  await book.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#text-dlg')).toHaveJSProperty('open', true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#text-dlg')).toHaveCount(0);
  await expect(book).toBeFocused();
  await expect(page.locator('#quit-dlg')).toHaveJSProperty('open', false);
  await book.blur();

  // the whole baobab round by keys
  await le.playSession(page, tapNever, { keyboard: true });
  await expect(page.locator('#finish .score-pill')).toContainText('8 / 8');
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();

  // the unit's own types and pick, one by one, keys only
  const tasks = [await taskWhere(page, 'fix'), await taskWhere(page, 'chat'), await taskWhere(page, 'tone'), await taskWhere(page, 'pick')];
  await page.evaluate(() => {
    KFG.say = () => true; // no sound needed
    KFG.speaking = () => false;
  });
  await playOnly(page, ...tasks);
  expect(await le.playSession(page, tapNever, { keyboard: true })).toEqual(['fix', 'chat', 'tone', 'pick']);
  await expect(page.locator('#finish .score-pill')).toContainText('4 / 4');

  // the fix by hand: ← → move, Space toggles, ⌫ undoes, Enter checks (also on a focused word)
  await page.keyboard.press('Escape');
  await playOnly(page, tasks[0]);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#work .le-w').first()).toBeFocused();
  await page.keyboard.press(' ');
  await expect(page.locator('#work .le-w').first()).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Backspace');
  await expect(page.locator('#work .le-w').first()).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#work .le-g').first()).toBeFocused();
  await page.keyboard.press('Enter'); // on a focused gap: checks, does not toggle
  await expect(page.locator('#work .is-wrong').first()).toBeVisible();
  await expect(page.locator('#work .le-g').first()).toHaveAttribute('aria-pressed', 'false');
});

test('english-animals: choice 1–4, True / False on T / F, R replays a listening task, picture choice by number — keys only; Esc goes back', async ({
  page,
}) => {
  const ea = examPlayer('__ea');
  const { taskWhere, playOnly } = unitPage('EA_CONTENT', '__ea');
  await open(page, '/games/english-animals/');
  await page.evaluate(() => {
    window.__said = [];
    KFG.say = (t) => {
      window.__said.push(t);
      return true;
    };
    KFG.speaking = () => false;
    KFG.hush = () => {};
  });
  // a station by keys: Enter on the tile, Enter in the intro dialog, then the whole round with keys only
  await page.locator('#stations .station').nth(0).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro-dlg')).toHaveJSProperty('open', true);
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  await ea.playSession(page, tapNever, { keyboard: true });
  await expect(page.locator('#finish .score-pill')).toContainText('8 / 8');
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();

  // True / False: the keys are the first letters of the words on the buttons (T / F), 1 / 2 too, V does nothing
  const tfTask = await taskWhere(page, 'tf', (t) => !t.listen);
  await playOnly(page, tfTask);
  await expect(page.locator('#work .choices.tf kbd')).toHaveText(['T', 'F']);
  await page.keyboard.press('v');
  await expect(page.locator('#feedback .fb')).toHaveCount(0);
  await ea.answerTask(page, tapNever, { keyboard: true });
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  await page.keyboard.press('Enter'); // next → finish
  await expect(page.locator('#finish')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();

  // a listening choice: R replays, 1–4 answer; a listening picture choice answers by number as well
  await playOnly(page, await taskWhere(page, 'choice', (t) => t.listen && !t.pics && t.options.length >= 3));
  await expect.poll(() => page.evaluate(() => __said.length)).toBe(1);
  await page.keyboard.press('r');
  await expect.poll(() => page.evaluate(() => __said.length)).toBe(2);
  await ea.answerTask(page, tapNever, { keyboard: true });
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  await expect(page.locator('#listen-said')).toBeVisible();
  await page.keyboard.press('Enter'); // next → finish
  await expect(page.locator('#finish')).toBeVisible();
  await page.keyboard.press('Escape');

  await playOnly(page, await taskWhere(page, 'choice', (t) => t.pics && t.listen));
  await expect(page.locator('#work .choice.pic kbd')).toHaveText(
    ['1', '2', '3', '4'].slice(0, await page.locator('#work .choice.pic').count()),
  );
  await ea.answerTask(page, tapNever, { keyboard: true });
  await expect(page.locator('#work .choice.pic.right')).toHaveCount(1);
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
});

test('cultura-asturiana: the reading from the dialog and a station by keys, then feed, cook, wordsearch, clues, calendar and cascayu with keys only', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const ca = examPlayer('__ca');
  const { taskWhere, playOnly } = unitPage('CA_CONTENT', '__ca');
  await open(page, '/games/cultura-asturiana/');
  // Enter on the tile opens the dialog («Empezar» has the focus); Shift+Tab reaches «📜 Leer el texto», Enter opens the reading;
  // Esc closes the reading (the dialog stays, its button has the focus again), a second Esc closes the dialog
  const tile = page.locator('#stations .station').nth(await page.evaluate(() => CA_CONTENT.stations.findIndex((s) => s.id === 'juegos')));
  await tile.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro-go')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#intro-read')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#text-dlg')).toHaveJSProperty('open', true);
  await expect(page.locator('#text-close')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#text-dlg')).toHaveCount(0);
  await expect(page.locator('#intro-dlg')).toHaveJSProperty('open', true);
  await expect(page.locator('#intro-read')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#intro-dlg')).toHaveJSProperty('open', false);
  // Enter on the tile, Enter on «Empezar»: straight to the questions, the round played by keys
  await tile.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#read-screen')).toBeHidden();
  const n = (await ca.session(page)).tasks.length;
  await ca.playSession(page, tapNever, { keyboard: true });
  await expect(page.locator('#finish .score-pill')).toContainText(`${n} / ${n}`);
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();

  // the six own types, keys only: right first time
  const types = ['feed', 'cook', 'wordsearch', 'clues', 'calendar', 'cascayu'];
  const tasks = [];
  for (const type of types) tasks.push(await taskWhere(page, type));
  await playOnly(page, ...tasks);
  expect(await ca.playSession(page, tapNever, { keyboard: true })).toEqual(types);
  await expect(page.locator('#finish .score-pill')).toContainText('6 / 6');
  await page.keyboard.press('Escape');

  // and once more with slips: soft (feed, cook, wordsearch, calendar) and wrong (clues, cascayu), still by keys
  await playOnly(page, ...tasks);
  for (const t of tasks) {
    const wrong = t.type === 'clues' || t.type === 'cascayu';
    await ca.answerTask(page, tapNever, { keyboard: true, wrong, mistakes: wrong ? 0 : 1 });
    await expect(page.locator(`#feedback .fb.${wrong ? 'miss' : 'ok'}`), t.type).toBeVisible();
    await ca.next(page, tapNever, { keyboard: true });
  }
  await expect(page.locator('#finish .score-pill')).toContainText('4 / 6');
  await page.keyboard.press('Escape');

  // wordsearch by hand: the first arrow puts the focus on the top-left letter, arrows walk, Enter marks and unmarks
  await playOnly(page, tasks[2]);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#work .ca-ws-cell[data-r="0"][data-c="0"]')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  const cell = page.locator('#work .ca-ws-cell[data-r="1"][data-c="1"]');
  await expect(cell).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(cell).toHaveClass(/is-anchor/);
  await page.keyboard.press(' ');
  await expect(cell).not.toHaveClass(/is-anchor/);
  await page.keyboard.press('Escape'); // nothing answered yet: straight back
  await expect(page.locator('#hub')).toBeVisible();

  // clues: P shows one more clue each time, up to all of them
  const clue = await taskWhere(page, 'clues', (t) => t.clues.length >= 3);
  await playOnly(page, clue);
  for (let i = 1; i <= clue.clues.length; i++) {
    await expect(page.locator('#work .ca-clue:visible')).toHaveCount(i);
    await page.keyboard.press('p');
  }
  await expect(page.locator('#work .ca-more')).toBeDisabled();
});

test('penalty-multiply: Enter starts, 1–3 pick a goal target, Enter = next kick, Esc goes back', async ({ page }) => {
  await open(page, '/games/penalty-multiply/');
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();

  // Esc mid-round goes back to the intro; Enter starts again
  await page.keyboard.press('Escape');
  await expect(page.locator('#intro')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();

  for (let i = 0; i < 12; i++) {
    await expect(page.locator('#round-label')).toContainText(`${i + 1} ІЗ 12`);
    const [a, b] = (await page.textContent('#question')).match(/\d+/g).map(Number);
    const at = await page.$$eval('#goal button', (bs, want) => bs.findIndex((x) => Number(x.dataset.value) === want), a * b);
    await page.keyboard.press(String(at + 1));
    await expect(page.locator('#feedback button')).toBeVisible();
    // a second number key while the shot is resolved does nothing
    await page.keyboard.press('1');
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#final-score')).toHaveText('12 / 12');

  // Enter on the finish screen plays again; Esc leaves the round, then the intro, for the catalog
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#round-label')).toContainText('1 ІЗ 12');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
});

test('column-math: Enter starts, digits fill from the units, Backspace, ↑ = «в уме», Enter checks / next / again, Esc warns with a purse', async ({
  page,
}) => {
  await open(page, '/games/column-math/');
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  // an empty purse: Esc goes straight back to the intro
  await page.keyboard.press('Escape');
  await expect(page.locator('#intro')).toBeVisible();
  await expect(leaveDialog(page)).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();

  const cell = (row, i) => page.locator(`#column .cell.${row}[data-i="${i}"]`);
  const answerOf = () =>
    page.locator('#column').evaluate((c) => {
      const [a, b] = [Number(c.dataset.a), Number(c.dataset.b)];
      return c.dataset.op === '+' ? a + b : c.dataset.op === '-' ? a - b : a * b;
    });
  const typeAnswer = async () => {
    for (const d of String(await answerOf())
      .split('')
      .reverse())
      await page.keyboard.press(d);
  };

  for (let i = 0; i < 12; i++) {
    await expect(page.locator('#round-label')).toHaveText(`ПРИКЛАД ${i + 1} ІЗ 12`);
    if (i === 0) {
      const ds = String(await answerOf())
        .split('')
        .reverse();
      // units first: the first key lands in cell 0, the second in cell 1
      await page.keyboard.press(ds[0]);
      await expect(cell('ans', 0)).toHaveText(ds[0]);
      await page.keyboard.press(String((Number(ds[1] ?? 0) + 1) % 10));
      // Backspace erases the last digit typed
      await page.keyboard.press('Backspace');
      await expect(cell('ans', 1)).toHaveText('');
      await expect(cell('ans', 0)).toHaveText(ds[0]);
      // ↑ = the «в уме» cell above the cursor; a note there, then straight back to the answer row
      await page.keyboard.press('ArrowUp');
      await expect(cell('memo', 1)).toHaveClass(/\bcur\b/);
      await page.keyboard.press('7');
      await expect(cell('memo', 1)).toHaveText('7');
      await expect(cell('ans', 1)).toHaveClass(/\bcur\b/);
      for (const d of ds.slice(1)) await page.keyboard.press(d);
    } else await typeAnswer();
    await page.keyboard.press('Enter');
    await expect(page.locator('#feedback')).toHaveClass(/\bgood\b/);
    // digits do nothing once the task is resolved
    await page.keyboard.press('1');
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#final-score')).toHaveText('12 / 12');
  expect(await record(page, 'column-math')).toMatchObject({ plays: 1, best: 12 });

  // Enter = again; with coins in the purse Esc asks first
  await focusSettled(page);
  await page.keyboard.press('Enter');
  await expect(page.locator('#round-label')).toHaveText('ПРИКЛАД 1 ІЗ 12');
  for (let i = 0; i < 2; i++) {
    await typeAnswer();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
  }
  const held = await purse(page);
  expect(held).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(leaveDialog(page)).toHaveJSProperty('open', true);
  await expect(leaveDialog(page).locator('.kf-leave-stake')).toHaveText(`+${held} 🪙`);
  // Esc in the dialog = stay
  await closing(leaveDialog(page), () => page.keyboard.press('Escape'));
  await expect(leaveDialog(page)).toHaveJSProperty('open', false);
  await expect(page.locator('#play')).toBeVisible();
  expect(await purse(page)).toBe(held);
  await page.keyboard.press('Escape');
  await expect(leaveDialog(page)).toHaveJSProperty('open', true);
  await leaveDialog(page).locator('[data-yes]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro')).toBeVisible();
  expect(await openRound(page)).toBeNull();
  // Esc on the intro = the catalog
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
});

test('coach-simon: arrows pick the mode, Enter starts, 1–9 / numpad for zones, Enter = next / again, Esc back and out', async ({
  page,
}) => {
  await open(page, '/games/coach-simon/');
  await page.evaluate(() => (window.__simon.timeScale = 0.05));
  // memory with the numpad (spatial: 7 = top left … 3 = bottom right)
  await page.locator('[data-mode="memory"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  const numpad = (z) => page.keyboard.press(`Numpad${(2 - Math.floor(z / 3)) * 3 + (z % 3) + 1}`);
  await playSimonMemory(page, tapNever, { press: numpad, missAt: [4, 4] });
  await expect(page.locator('#final-score')).toHaveText('3 / 10');

  // "change" (Enter on the focused button) goes to the intro, arrows switch to commands, top-row digits answer, Enter = next
  await page.locator('#change').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro')).toBeVisible();
  await page.locator('[data-mode="memory"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-mode="commands"]')).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => (window.__simon.timeScale = 0.4));
  await page.keyboard.press('Enter');
  const results = await playSimonCommands(page, tapNever, {
    press: (z) => page.keyboard.press(String(z + 1)),
    next: () => page.keyboard.press('Enter'),
  });
  expect(results.every((v) => v === 'save' || v === 'held')).toBe(true);
  await expect(page.locator('#final-score')).toHaveText('10 / 10');

  // Enter = again, Esc = intro (from a round), Esc = catalog
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#intro')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.waitForURL((u) => !u.pathname.includes('coach-simon'));
});

test('word-match: Enter opens a theme, 1–4 pick, letters + Enter spell, pairs 1–4 + A–D, Enter = next', async ({ page }) => {
  await open(page, '/games/word-match/');
  await page.locator('#stations .station').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro-go')).toBeFocused();
  await page.keyboard.press('Escape');

  await playWordTasks(page, 'animals', ['pic', 'listen', 'spell', 'pairs']);
  // own text of a button (the <kbd> number is not part of it)
  const indexOf = (sel, text) =>
    page.evaluate(
      ([s, want]) =>
        [...document.querySelectorAll(s)].findIndex(
          (b) =>
            [...b.childNodes]
              .filter((n) => n.nodeType === 3)
              .map((n) => n.textContent)
              .join('') === want,
        ),
      [sel, text],
    );
  for (let i = 0; i < 4; i++) {
    const t = await page.evaluate(() => __wm.session.task);
    if (t.type === 'choice') await page.keyboard.press(String((await indexOf('#work .choice', t.options[t.answer])) + 1));
    if (t.type === 'listen') {
      const keys = await page.locator('.wm-opt').evaluateAll((els) => els.map((e) => e.dataset.key));
      await page.keyboard.press(String(keys.indexOf(t.word.key) + 1));
    }
    if (t.type === 'spell') {
      await page.keyboard.type(t.word.en);
      await page.keyboard.press('Enter');
    }
    if (t.type === 'pairs')
      for (const [en, tr] of t.pairs) {
        await page.keyboard.press(String((await indexOf('#work .pairs .col:nth-child(1) .pr', en)) + 1));
        await page.keyboard.press('ABCD'[await indexOf('#work .pairs .col:nth-child(2) .pr', tr)]);
      }
    await expect(page.locator('#feedback .fb-actions .btn').first()).toBeVisible();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  expect(await page.evaluate(() => __wm.session.results)).toEqual([true, true, true, true]);
});

test('chytanka: 1–4 pick, Space splits the word, 1–9 + Enter build, Enter = next', async ({ page }) => {
  await open(page, '/games/chytanka/');
  await page.locator('#stations .station').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro-go')).toBeFocused();
  await page.keyboard.press('Escape');

  await playChTasks(page, 'odesa', ['read', 'hear', 'build', 'gap', 'story']);
  // 1-based position of the button whose data attribute is `value`
  const keyOf = (sel, attr, value) =>
    page.locator(sel).evaluateAll((els, [a, v]) => els.findIndex((e) => e.getAttribute(a) === v) + 1, [attr, value]);
  for (let i = 0; i < 5; i++) {
    const t = await page.evaluate(() => __ch.session.task);
    if (t.type === 'read') {
      await page.keyboard.press(' ');
      await expect(page.locator('.ch-word')).toHaveClass(/is-split/);
      await page.keyboard.press(String(await keyOf('.ch-opt', 'data-key', t.word.key)));
    }
    if (t.type === 'hear') await page.keyboard.press(String(await keyOf('.ch-wopt', 'data-word', t.word.word)));
    if (t.type === 'build') {
      const tiles = await page.locator('.ch-tile').evaluateAll((els) => els.map((e) => e.getAttribute('data-syl')));
      const used = new Set();
      for (const s of t.word.syl) {
        const k = tiles.findIndex((x, j) => x === s && !used.has(j));
        used.add(k);
        await page.keyboard.press(String(k + 1));
      }
      await page.keyboard.press('Enter');
    }
    if (t.type === 'gap') await page.keyboard.press(String(await keyOf('.ch-letter', 'data-letter', t.options[0])));
    if (t.type === 'story') await page.keyboard.press(String(await keyOf('.ch-ans', 'data-answer', t.options[0])));
    await expect(page.locator('#feedback .fb-actions .btn').first()).toBeVisible();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  expect(await page.evaluate(() => __ch.session.results)).toEqual([true, true, true, true, true]);
});

test('dictado: 1–n pick, letters + Enter build the word, 0/1–n tilde, Enter = next; the final typed with Shift and the accent key', async ({
  page,
}) => {
  await open(page, '/games/dictado/');
  await page.locator('#stations .station').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro-go')).toBeFocused();
  await page.keyboard.press('Escape');

  // 1-based position of the option `value` on screen
  const keyOf = (sel, value) =>
    page.locator(sel).evaluateAll((els, v) => els.findIndex((e) => e.getAttribute('data-opt') === v) + 1, value);
  await playDcTasks(page, 'mp-mb', ['gap', 'pick', 'tiles', 'cloze', 'spot']);
  for (let i = 0; i < 5; i++) {
    const t = await page.evaluate(() => __dc.session.task);
    if (t.type === 'gap' || t.type === 'pick') await page.keyboard.press(String(await keyOf('#work .dc-opt', t.options[0])));
    if (t.type === 'tiles') {
      await page.keyboard.type(t.word);
      await page.keyboard.press('Enter');
    }
    if (t.type === 'cloze')
      for (const g of t.parts.filter((p) => typeof p !== 'string'))
        await page.keyboard.press(String(await keyOf('#dc-chooser .dc-opt', g.right)));
    if (t.type === 'spot') await page.keyboard.press(String(t.wrong + 1));
    await expect(page.locator('#feedback .fb-actions .btn').first()).toBeVisible();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  expect(await page.evaluate(() => __dc.session.results)).toEqual([true, true, true, true, true]);

  // tilde (vowel number / 0 = no tilde) and the typed final: Shift for the capital, ' + o = ó
  await page.evaluate(() => {
    const tasks = (id) => DC_CONTENT.stations.find((s) => s.id === id).tasks;
    __dc.play([
      { ...tasks('tilde').find((t) => t.type === 'tilde' && t.word === 'árbol'), station: 'tilde' },
      { ...tasks('tilde').find((t) => t.type === 'tilde' && t.word === 'pelota'), station: 'tilde' },
      { ...tasks('mayusculas').find((t) => t.type === 'write' && t.word === 'Gijón'), station: 'mayusculas' },
    ]);
  });
  await page.keyboard.press('1'); // árbol: the 1st vowel
  await page.keyboard.press('Enter');
  await page.keyboard.press('0'); // pelota: no tilde
  await page.keyboard.press('Enter');
  await page.keyboard.press('Shift+KeyG');
  await page.keyboard.type('ij');
  await page.keyboard.press("'");
  await page.keyboard.type('on');
  await page.keyboard.press('Enter');
  await expect(page.locator('#feedback .fb-actions .btn').first()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#finish')).toBeVisible();
  expect(await page.evaluate(() => __dc.session.results)).toEqual([true, true, true]);
});

test('profile: arrows pick colours, digits set the number, Enter saves; digits + Enter change the PIN; Esc = back', async ({ page }) => {
  await open(page, '/');
  expect(await page.evaluate(() => KF.auth.login(1, '1234').then((r) => r.ok))).toBe(true);
  await page.goto('/profile/');
  const avatar = () => page.evaluate(() => KF.auth.user.avatar); // starts as k:stripes:blue:yellow:1
  await page.locator('#kit-c1 [aria-checked="true"]').focus();
  await page.keyboard.press('ArrowRight'); // blue → navy
  await expect(page.locator('#kit-c1 [data-color="navy"]')).toBeFocused();
  await page.locator('#num-val').focus();
  await page.keyboard.press('ArrowUp'); // 1 → 2
  await page.keyboard.type('7'); // typed like a scoreboard: 7
  await page.locator('#kit-save').focus();
  await page.keyboard.press('Enter');
  await expect.poll(avatar).toBe('k:stripes:navy:yellow:7');

  await page.locator('#tab-kit').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tab-pin')).toBeFocused();
  await page.keyboard.type('123443214321');
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('kf-test-auth')).users[0].pin)).toBe('4321');

  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#games-list')).toBeVisible();
});

test('lengua-poemas: a station by keys from its tile, then forge, save, substitute and fix with keys only (right, one slip, wrong)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const lp = examPlayer('__lp');
  const { taskWhere, playOnly } = unitPage('LP_CONTENT', '__lp');
  await open(page, '/games/lengua-poemas/');
  const tile = page
    .locator('#stations .station')
    .nth(await page.evaluate(() => LP_CONTENT.stations.findIndex((s) => s.id === 'pronombres')));
  await tile.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro-go')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  const n = (await lp.session(page)).tasks.length;
  await lp.playSession(page, tapNever, { keyboard: true });
  await expect(page.locator('#finish .score-pill')).toContainText(`${n} / ${n}`);
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();

  const types = ['forge', 'save', 'substitute', 'fix'];
  const tasks = [];
  for (const type of types) tasks.push(await taskWhere(page, type));
  await playOnly(page, ...tasks);
  expect(await lp.playSession(page, tapNever, { keyboard: true })).toEqual(types);
  await expect(page.locator('#finish .score-pill')).toContainText('4 / 4');
  await page.keyboard.press('Escape');

  // one slip (soft) and wrong twice, by keys
  const own = tasks.slice(0, 3);
  await playOnly(page, ...own, ...own);
  for (const [i, t] of [...own, ...own].entries()) {
    const wrong = i >= 3;
    await lp.answerTask(page, tapNever, { keyboard: true, wrong, mistakes: wrong ? 0 : 1 });
    await expect(page.locator(`#feedback .fb.${wrong ? 'miss' : 'ok'}`), t.type).toBeVisible();
    await lp.next(page, tapNever, { keyboard: true });
  }
  await expect(page.locator('#finish .score-pill')).toContainText('3 / 6');
  await page.keyboard.press('Escape');

  // forge: Backspace takes the last piece back
  const f = tasks[0];
  await playOnly(page, f);
  await page.keyboard.press('1');
  await expect(page.locator('#work .lp-suf[aria-pressed=true]')).toHaveCount(1);
  await page.keyboard.press('Backspace');
  await expect(page.locator('#work .lp-suf[aria-pressed=true]')).toHaveCount(0);
  await page.keyboard.press('Escape'); // nothing answered yet: straight back
  await expect(page.locator('#hub')).toBeVisible();

  // save: B / V fill the current gap and move on, ← goes back, Backspace erases
  const sv = await taskWhere(page, 'save', (t) => t.gaps.length >= 2);
  await playOnly(page, sv);
  const gap = (k) => page.locator(`#work .lp-gap[data-i="${sv.gaps[k]}"]`);
  await page.keyboard.press('b');
  await expect(gap(0)).toHaveText('b');
  await expect(gap(1)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(gap(0)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Backspace');
  await expect(gap(0)).toHaveText('');
});

test('sociales-clima: a station by keys from its tile, then spainMap (weather, climate), climograma (tapMonth, fillBar) and spot with keys only (right, one slip, wrong)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const sc = examPlayer('__sc');
  const { taskWhere, playOnly } = unitPage('SC_CONTENT', '__sc');
  await open(page, '/games/sociales-clima/');
  const tile = page.locator('#stations .station').nth(await page.evaluate(() => SC_CONTENT.stations.findIndex((s) => s.id === 'espana')));
  await tile.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro-go')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  const n = (await sc.session(page)).tasks.length;
  await sc.playSession(page, tapNever, { keyboard: true });
  await expect(page.locator('#finish .score-pill')).toContainText(`${n} / ${n}`);
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();

  const own = [
    await taskWhere(page, 'spainMap', (t) => t.mode === 'weather'),
    await taskWhere(page, 'spainMap', (t) => t.mode === 'climate'),
    await taskWhere(page, 'climograma', (t) => t.mode === 'tapMonth'),
    await taskWhere(page, 'climograma', (t) => t.mode === 'fillBar'),
    await taskWhere(page, 'spot'),
  ];
  await playOnly(page, ...own);
  expect(await sc.playSession(page, tapNever, { keyboard: true })).toEqual(own.map((t) => t.type));
  await expect(page.locator('#finish .score-pill')).toContainText('5 / 5');
  await page.keyboard.press('Escape');

  // one slip (soft), by keys
  await playOnly(page, ...own);
  for (const t of own) {
    await sc.answerTask(page, tapNever, { keyboard: true, mistakes: 1 });
    await expect(page.locator('#feedback .fb.ok'), `${t.type} ${t.mode ?? ''}`).toBeVisible();
    await expect(page.locator('#feedback .fb-title').last()).toHaveText('¡Bien hecho! 🎈');
    await sc.next(page, tapNever, { keyboard: true });
  }
  await expect(page.locator('#finish .score-pill')).toContainText('5 / 5');
  await page.keyboard.press('Escape');
  // wrong, by keys: two a round (the 3rd miss of a station round would end it)
  for (const chunk of [own.slice(0, 2), own.slice(2, 4), own.slice(4)]) {
    await playOnly(page, ...chunk);
    for (const t of chunk) {
      await sc.answerTask(page, tapNever, { keyboard: true, wrong: true, mistakes: 0 });
      await expect(page.locator('#feedback .fb.miss'), `${t.type} ${t.mode ?? ''}`).toBeVisible();
      await sc.next(page, tapNever, { keyboard: true });
    }
    await expect(page.locator('#finish .score-pill')).toContainText(`0 / ${chunk.length}`);
    await page.keyboard.press('Escape');
  }

  // spainMap: a digit picks a token, → walks the asked regions, Space puts, Backspace empties the focused region
  const m = own[0];
  await playOnly(page, m);
  const [r0, a0] = Object.entries(m.answer)[0];
  const k = m.tokens.findIndex((x) => x.id === a0) + 1;
  await page.keyboard.press(String(k));
  await expect(page.locator(`#work .sc-tok[data-token="${a0}"]`)).toHaveAttribute('aria-pressed', 'true');
  for (let j = 0; j < 20 && (await page.evaluate(() => document.activeElement?.getAttribute('data-region'))) !== r0; j++)
    await page.keyboard.press('ArrowRight');
  await page.keyboard.press(' ');
  await expect(page.locator(`#work .sc-reg[data-region="${r0}"]`)).toHaveAttribute('data-token', a0);
  await page.keyboard.press('Backspace');
  await expect(page.locator(`#work .sc-reg[data-region="${r0}"]`)).toHaveAttribute('data-token', '');
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();

  // climograma fill: ↓ / − step down, never below 0
  const f = own[3];
  await playOnly(page, f);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('+');
  await expect(page.locator('#work .sc-step-val')).toHaveText('30 mm');
  await page.keyboard.press('-');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#work .sc-step-val')).toHaveText('0 mm');
});

test('naturales-animales: a station by keys from its tile, then ficha (↑ ↓, digits, Enter) and clave (S / N, ← → + Enter) with keys only', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const na = examPlayer('__na');
  const { taskWhere, playOnly } = unitPage('NA_CONTENT', '__na');
  await open(page, '/games/naturales-animales/');
  const tile = page.locator('#stations .station').nth(await page.evaluate(() => NA_CONTENT.stations.findIndex((s) => s.id === 'ficha')));
  await tile.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro-go')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  const n = (await na.session(page)).tasks.length;
  await na.playSession(page, tapNever, { keyboard: true });
  await expect(page.locator('#finish .score-pill')).toContainText(`${n} / ${n}`);
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();

  // right, one slip (soft), wrong — by keys
  const own = [await taskWhere(page, 'ficha', (t) => t.rows.length >= 3), await taskWhere(page, 'clave', (t) => t.tree === 'vertebrados')];
  await playOnly(page, ...own, ...own, ...own);
  for (const [i, t] of [...own, ...own, ...own].entries()) {
    const kind = Math.floor(i / own.length); // 0 right, 1 soft, 2 wrong
    await na.answerTask(page, tapNever, { keyboard: true, wrong: kind === 2, mistakes: kind === 1 ? 1 : 0 });
    await expect(page.locator(`#feedback .fb.${kind === 2 ? 'miss' : 'ok'}`), `${t.type} ${kind}`).toBeVisible();
    const title = page.locator('#feedback .fb-title').last();
    if (kind === 1) await expect(title).toHaveText('¡Bien hecho! 📸');
    if (kind === 0) await expect(title).not.toHaveText('¡Bien hecho! 📸');
    await na.next(page, tapNever, { keyboard: true });
  }
  await expect(page.locator('#finish .score-pill')).toContainText('4 / 6');
  await page.keyboard.press('Escape');

  // ficha: ↓ ↑ move the current row, a digit picks option n of it and goes on to the next empty row, Enter with an empty row = hint
  const f = own[0];
  await playOnly(page, f);
  const row = (k) => page.locator('#work .na-row').nth(k);
  await page.keyboard.press('ArrowDown');
  await expect(row(1)).toHaveClass(/is-cur/);
  await expect(page.locator('#work .na-ficha')).toHaveClass(/is-kbd/);
  await page.keyboard.press('ArrowUp');
  await expect(row(0)).toHaveClass(/is-cur/);
  await page.keyboard.press('1');
  await expect(row(0).locator('.na-opt').first()).toHaveAttribute('aria-pressed', 'true');
  await expect(row(1)).toHaveClass(/is-cur/);
  await page.keyboard.press('Enter');
  await expect(page.locator('#work .na-actions .inline-hint')).toHaveText('Elige una respuesta en cada fila.');
  expect(await page.evaluate(() => __na.session.answered)).toBe(false);
  // → steps the pick within the current row (the row with the hint: the first empty one)
  await page.keyboard.press('ArrowRight');
  await expect(row(1).locator('.na-opt').first()).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(row(1).locator('.na-opt').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();

  // clave: Enter with no pick = hint; ← picks Sí, → picks No, Enter answers the pick
  const c = own[1];
  await playOnly(page, c);
  const path = await page.evaluate(() => NA_CLAVE_PATH(NA_CONTENT, __na.session.task));
  await page.keyboard.press('Enter');
  await expect(page.locator('#work .na-clave .inline-hint')).toHaveText('Elige Sí o No.');
  for (const side of path) {
    await page.keyboard.press(side === 'yes' ? 'ArrowLeft' : 'ArrowRight');
    await expect(page.locator(`#work .na-yn-btn[data-ans="${side}"]`)).toHaveClass(/is-sel/);
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  await expect(page.locator('#work .na-clave')).toHaveAttribute('data-wrong', '0');
});

test('column-math v2: 1–4 pick the mode, m10 digits / Backspace / Enter / 1–3, U = 🇺🇦, problem built by keys, Esc warns', async ({
  page,
}) => {
  await fixRounds(page, { m10: M10, prob: PROB });
  await open(page, '/games/column-math/');
  await page.keyboard.press('2');
  await expect(page.locator('#modes .mode[data-mode="m10"]')).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Enter');
  await expect(page.locator('#round-label')).toHaveText('ПРИКЛАД 1 ІЗ 6');
  await focusSettled(page);
  const field = page.locator('#m10-field');
  const fb = page.locator('#feedback');
  const typeNum = async (n) => {
    for (const d of String(n)) await page.keyboard.press(d);
  };
  // 1: 185 × 10 — digits left to right, Backspace, Enter checks, Enter = next
  await typeNum(1859);
  await page.keyboard.press('Backspace');
  await expect(field).toHaveText('185');
  await page.keyboard.press('0');
  await page.keyboard.press('Enter');
  await expect(fb).toHaveClass(/\bgood\b/);
  await page.keyboard.press('Enter');
  // 2: 1000 × 7
  await typeNum(7000);
  await page.keyboard.press('Enter');
  await expect(fb).toHaveClass(/\bgood\b/);
  await page.keyboard.press('Enter');
  // 3: 80 × __ = 8000 → key 2 = 100; 4: __ × 300 = 3000 → key 1 = 10
  await expect(page.locator('#choices')).toBeVisible();
  await page.keyboard.press('2');
  await expect(page.locator('#choices .choice[data-value="100"]')).toHaveClass(/\bok\b/);
  await page.keyboard.press('Enter');
  await page.keyboard.press('1');
  await expect(page.locator('#choices .choice[data-value="10"]')).toHaveClass(/\bok\b/);
  await page.keyboard.press('Enter');
  // 5: «doce veces cien»: U opens / closes the translation
  await expect(page.locator('#m10 .m10-ua')).toBeHidden();
  await page.keyboard.press('u');
  await expect(page.locator('#m10 .m10-ua')).toBeVisible();
  await expect(page.locator('#m10 .m10-ua')).toHaveText('дванадцять разів по сто');
  await page.keyboard.press('u');
  await expect(page.locator('#m10 .m10-ua')).toBeHidden();
  await typeNum(1200);
  await page.keyboard.press('Enter');
  await expect(fb).toHaveClass(/\bgood\b/);
  await page.keyboard.press('Enter');
  await typeNum(700);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#final-score')).toHaveText('6 / 6');

  // Problems by keys: 5000 - 1234 Enter, the column units first, U = 🇺🇦; Esc with coins held warns
  await open(page, '/games/column-math/');
  await page.keyboard.press('3');
  await page.keyboard.press('Enter');
  await expect(page.locator('#build')).toBeVisible();
  await focusSettled(page);
  await typeNum(5000);
  await page.keyboard.press('-');
  await typeNum(1234);
  await expect(page.locator('#build .slot[data-slot="x"]')).toHaveText('5000');
  await expect(page.locator('#build .slot[data-slot="op"]')).toHaveText('−');
  await expect(page.locator('#build .slot[data-slot="y"]')).toHaveText('1234');
  await page.keyboard.press('u');
  await expect(page.locator('#prompt-ua')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(fb).toHaveClass(/\bgood\b/);
  await expect(page.locator('#column')).toBeVisible();
  for (const d of '3766'.split('').reverse()) await page.keyboard.press(d);
  await page.keyboard.press('Enter');
  await expect(page.locator('#answer')).toBeVisible();
  await page.keyboard.press('Enter');
  // 2: 356 × 4 with * as the sign
  await typeNum(356);
  await page.keyboard.press('*');
  await typeNum(4);
  await expect(page.locator('#build .slot[data-slot="op"]')).toHaveText('×');
  const held = await purse(page);
  expect(held).toBe(2);
  await page.keyboard.press('Escape');
  await expect(leaveDialog(page)).toHaveJSProperty('open', true);
  await expect(leaveDialog(page).locator('.kf-leave-stake')).toHaveText('+2 🪙');
  await closing(leaveDialog(page), () => page.keyboard.press('Escape'));
  await expect(leaveDialog(page)).toHaveJSProperty('open', false);
  await page.keyboard.press('Enter');
  await expect(fb).toHaveClass(/\bgood\b/);
});

// ---------- english-bedroom: the speaking tasks (a fake microphone, see eb-speech.mjs) ----------

const ebTask = (page, ok) =>
  page.evaluate((src) => {
    const f = new Function(`return ${src}`)();
    for (const s of EB_CONTENT.stations) for (const t of s.tasks) if (f(t)) return { ...t, station: s.id };
    return null;
  }, ok.toString());
// The key of the chip / option with this value (its <kbd> label).
const ebKey = (page, sel) => page.locator(sel).first().getAttribute('data-key');

test('english-bedroom with a mic: Space talks, Esc stops listening (not the round), A–D cross out, digits answer, Space + R in sorry', async ({
  page,
}) => {
  await fakeSpeech(page);
  await open(page, '/games/english-bedroom/');
  await ebQuiet(page);
  await page.evaluate((t) => __eb.play([t]), await ebTask(page, (t) => t.type === 'guessRoom' && t.role === 'ask' && t.set === 'exam'));
  const root = page.locator('#work .eb-game');
  // Space opens the mic; Esc stops it without the «leave?» dialog
  await page.keyboard.press('Space');
  await expect(page.locator('#eb-mic')).toHaveAttribute('data-state', 'listening');
  await page.keyboard.press('Escape');
  await expect(page.locator('#eb-mic')).toHaveAttribute('data-state', 'idle');
  await expect(leaveDialog(page)).toHaveCount(0);
  await expect(page.locator('#play')).toBeVisible();
  await ebSpeak(page, tapNever, 'Is there a bed?', { key: true });
  await expect(ebThem(page)).toHaveText(/^(Yes, there is|No, there isn't)\.$/);
  for (const k of ['a', 'c']) await page.keyboard.press(k);
  await expect(root.locator('.eb-rcard[aria-pressed="true"]')).toHaveCount(2);
  await page.keyboard.press('c');
  await expect(root.locator('.eb-rcard[data-room="C"]')).toHaveAttribute('aria-pressed', 'false');
  const secret = await root.getAttribute('data-secret');
  await ebSpeak(page, tapNever, `It is Room ${secret}!`, { key: true });
  await expect(root).toHaveAttribute('data-phase', 'won');
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();

  // answer role: digits 1–4 pick the short answer
  await page.evaluate((t) => __eb.play([t]), await ebTask(page, (t) => t.type === 'guessRoom' && t.role === 'answer'));
  for (let turn = 0; turn < 6 && (await root.getAttribute('data-phase')) === 'play'; turn++) {
    // the next question, or the end a moment after the last answer
    await expect(page.locator('#eb-answers button:not([disabled]), .eb-game[data-phase="won"]').first()).toBeVisible({ timeout: 10_000 });
    if ((await root.getAttribute('data-phase')) === 'won') break;
    const texts = await page.locator('#eb-answers button span').allTextContents();
    const n = await page.locator('#eb-log .eb-me.is-ok').count();
    await page.keyboard.press(String(texts.indexOf(await ebRight(page)) + 1));
    await expect(page.locator('#eb-log .eb-me.is-ok')).toHaveCount(n + 1);
  }
  await expect(root).toHaveAttribute('data-phase', 'won');
  await expect(page.locator('#feedback .fb.ok')).toBeVisible(); // a moment after the win

  // sorry: the alien's line again with R; Space says the line
  await page.evaluate((t) => __eb.play([t]), await ebTask(page, (t) => t.type === 'sorry' && t.role === 'B'));
  await expect(page.locator('#eb-cue')).toBeVisible();
  const before = await page.evaluate(() => window.__said.length);
  await page.keyboard.press('r');
  await expect.poll(() => page.evaluate(() => window.__said.length)).toBe(before + 1);
  await ebSpeak(page, tapNever, "Don't worry!", { key: true });
  await expect(page.locator('#eb-log .eb-me.is-ok')).toHaveCount(1);
});

test('english-bedroom without a mic: tiles by digits / letters, Backspace erases, Enter asks; sorry options by 1–3', async ({ page }) => {
  await fakeSpeech(page, { mode: 'none' });
  await open(page, '/games/english-bedroom/');
  await ebQuiet(page);
  await page.evaluate((t) => __eb.play([t]), await ebTask(page, (t) => t.type === 'guessRoom' && t.role === 'ask' && t.set === 'exam'));
  const root = page.locator('#work .eb-game');
  await expect(page.locator('#eb-alt')).toBeVisible();
  // «Is there a» + «rug», erase it, «bed», Enter
  await page.keyboard.press(await ebKey(page, '#eb-chips .eb-chip[data-value="is-a"]'));
  await page.keyboard.press(await ebKey(page, '#eb-chips .eb-chip[data-value="rug"]'));
  await expect(page.locator('#eb-strip')).toContainText('rug');
  await page.keyboard.press('Backspace');
  await expect(page.locator('#eb-strip')).not.toContainText('rug');
  await page.keyboard.press(await ebKey(page, '#eb-chips .eb-chip[data-value="bed"]'));
  await page.keyboard.press('Enter');
  await expect(ebThem(page)).toHaveText(/^(Yes, there is|No, there isn't)\.$/);
  // «It is Room» + the secret letter by its digit key, Enter
  const secret = await root.getAttribute('data-secret');
  await page.keyboard.press(await ebKey(page, '#eb-chips .eb-chip[data-value="room"]'));
  await page.keyboard.press(await ebKey(page, `#eb-chips .eb-chip[data-value="${secret}"]`));
  await page.keyboard.press('Enter');
  await expect(root).toHaveAttribute('data-phase', 'won');
  await expect(page.locator('#feedback .fb.ok')).toBeVisible(); // a moment after the win

  await page.evaluate((t) => __eb.play([t]), await ebTask(page, (t) => t.type === 'sorry' && t.role === 'A'));
  for (let k = 0; k < 2; k++) {
    await expect(page.locator('#eb-cue')).toBeVisible();
    await expect(page.locator('#eb-lines .eb-line:not([disabled])')).toHaveCount(3); // not the used lines of the last turn
    const n = await page.locator('#eb-log .eb-me.is-ok').count();
    const i = await page.locator('#eb-lines .eb-line').evaluateAll((els) => els.findIndex((e) => e.dataset.ok === 'true'));
    await page.keyboard.press(String(i + 1));
    await expect(page.locator('#eb-log .eb-me.is-ok')).toHaveCount(n + 1);
  }
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  await expect(root).toHaveAttribute('data-phase', 'won');
  // Enter = next: the one-task round is over
  await page.keyboard.press('Enter');
  await expect(page.locator('#finish')).toBeVisible();
});
