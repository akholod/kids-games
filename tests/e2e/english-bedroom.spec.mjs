// «Bedroom» (English, Open Up 3 Unit 2): the two speaking task types (guessRoom, sorry) with a fake microphone, the fallbacks
// (tiles / options), station rounds, the exam and the Spanish site. Expected lines come from the teacher's speaking sheet
// (books/english/SPEAKING (2).pdf) and .pi/plan-english-bedroom.md, not from the game.
import { test, expect, open, record, purse, backButton, expectNoCyrillic } from './helpers.mjs';
import { examPlayer, unitPage } from './drivers.mjs';
import {
  fakeSpeech,
  quiet,
  speak,
  lastThem,
  lastMe,
  game,
  card,
  SHEET,
  hasQuestion,
  hasAnswer,
  sorryLine,
  repairLine,
  helpLine,
  thingName,
  playTask,
  playWithSecret,
  rightShort,
  playAsk,
  playAnswer,
  playSorry,
  sorryTurn,
  playOwn,
} from './eb-speech.mjs';

const SLUG = 'english-bedroom';
const URL = `/games/${SLUG}/`;
const eb = examPlayer('__eb');
const { taskWhere } = unitPage('EB_CONTENT', '__eb');

test('order: two tiles with the same word may change places, the shown answer has no red tile then', { tag: '@laptop' }, async ({
  page,
}) => {
  await start(page);
  const t = await taskWhere(page, 'order', (task) => new Set(task.items).size < task.items.length);
  expect(t.items.filter((word) => word === 'the')).toHaveLength(2);
  const cards = page.locator('#work .ord-card');
  /** Taps the words of the sentence; `last` = which of the equal tiles goes first: the one that stands later. */
  const build = async (words, last) => {
    for (const word of words) {
      const free = cards.filter({ has: page.getByText(word, { exact: true }) }).and(page.locator('.ord-card:not(.set)'));
      await (last ? free.last() : free.first()).click();
    }
    await page.locator('#work .ord-actions .btn-dark').click();
  };
  // the tiles are shuffled anew each time: in ten rounds both orders of the equal ones come up
  for (let round = 0; round < 10; round++) {
    const last = round % 2 === 1;
    await page.evaluate((task) => __eb.play([task]), t);
    await build(t.items, last);
    await expect(page.locator('#feedback .fb.ok')).toBeVisible();
    await expect(page.locator('#work .ord-card.good')).toHaveCount(t.items.length);
    await expect(page.locator('#work .ord-card.bad')).toHaveCount(0);
    expect(await page.evaluate(() => __eb.session.results)).toEqual([true]);
    await expect(cards.locator('span:not(.ord-num)')).toHaveText(t.items);
    await expect(cards.locator('.ord-num')).toHaveText(t.items.map((_, i) => String(i + 1)));
  }
});

const start = async (page, opts = {}) => {
  await fakeSpeech(page, opts);
  await open(page, URL, opts);
  await quiet(page);
};
const askExam = (page) => taskWhere(page, 'guessRoom', (t) => t.role === 'ask' && t.set === 'exam');
const answerExam = (page) => taskWhere(page, 'guessRoom', (t) => t.role === 'answer' && t.set === 'exam');
const sorryTask = (page, role) => taskWhere(page, 'sorry', (t) => t.role === role);
const results = (page) => page.evaluate(() => [...__eb.session.results]);
const fb = (page) => page.locator('#feedback .fb');

// ---------- guessRoom, role «ask» ----------

test('guess (ask, sheet rooms) by voice: secret Room C answers like the sheet; a wrong form = «Майже», no penalty; first guess right', async ({
  page,
  tap,
}) => {
  await start(page);
  await playWithSecret(page, await askExam(page), 'C');
  const root = game(page);
  await expect(root).toHaveAttribute('data-role', 'ask');
  await expect(root.locator('.eb-rcard')).toHaveCount(4);

  // worked example 1 of the sheet
  await speak(page, tap, "Hello! Let's play! Is there a bed in your bedroom?");
  await expect(lastThem(page)).toHaveText("No, there isn't.");
  await speak(page, tap, 'is there a guitar');
  await expect(lastThem(page)).toHaveText('Yes, there is.');
  // a wrong form: the coach gives the right question, the alien does not answer
  await speak(page, tap, 'Is there lights?');
  await expect(page.locator('#eb-log .eb-coach').last()).toContainText('Майже:');
  await expect(page.locator('#eb-log .eb-coach .eb-fix').last()).toHaveText('Are there lights?');
  await expect(lastMe(page)).toHaveClass(/is-almost/);
  await expect(root).toHaveAttribute('data-asked', '2');
  await speak(page, tap, 'Are there lights?');
  await expect(lastThem(page)).toHaveText("No, there aren't.");
  await speak(page, tap, 'Is there a hammock?');
  await expect(lastThem(page)).toHaveText('Yes, there is.');
  await expect(root).toHaveAttribute('data-asked', '4');

  // crossing out: tap and keys A–D (the same key again = back)
  await tap(card(page, 'A'));
  await expect(card(page, 'A')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('d');
  await expect(card(page, 'D')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('b');
  await page.keyboard.press('b');
  await expect(card(page, 'B')).toHaveAttribute('aria-pressed', 'false');
  await expect(fb(page)).toHaveCount(0); // crossing out is not an answer

  await speak(page, tap, 'I know! It is Room see!');
  await expect(root).toHaveAttribute('data-phase', 'won');
  await expect(lastThem(page)).toHaveText(/^Yes, it is!/);
  await expect(fb(page)).toHaveClass(/\bok\b/);
  expect(await results(page)).toEqual([true]);
  // the «Майже» cost nothing: logged as a clean right answer
  expect(await page.evaluate(() => Object.values(Object.values(KF.mistakes('english-bedroom').days)[0])[0])).toMatchObject({ r: 1 });
});

test('guess (ask, sheet rooms): every room answers the has-questions of the sheet right', { tag: '@laptop' }, async ({ page, tap }) => {
  test.setTimeout(90_000);
  await start(page);
  const task = await askExam(page);
  for (const id of ['A', 'B', 'D']) {
    await playWithSecret(page, task, id);
    for (const [thing, yes] of [...SHEET[id].has.slice(0, 2).map((t) => [t, true]), ...SHEET[id].not.slice(0, 2).map((t) => [t, false])]) {
      await speak(page, tap, hasQuestion(thing));
      await expect(lastThem(page), `Room ${id}: ${hasQuestion(thing)}`).toHaveText(hasAnswer(thing, yes));
    }
  }
  // example 2: Room D, «Is the speaker behind a chair?» → Yes, it is.
  await playWithSecret(page, task, 'D');
  await speak(page, tap, 'Is the speaker behind a chair?');
  await expect(lastThem(page)).toHaveText('Yes, it is.');
});

test('guess (ask): two wrong guesses = resolved wrong, the secret room is shown', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  await playTask(page, await askExam(page));
  const root = game(page);
  const secret = await root.getAttribute('data-secret');
  const [w1, w2] = ['A', 'B', 'C', 'D'].filter((x) => x !== secret);
  await speak(page, tap, `It is Room ${w1}!`);
  await expect(lastThem(page)).toHaveText("No, it isn't!");
  await expect(root).toHaveAttribute('data-phase', 'play');
  await expect(card(page, w1)).toHaveClass(/is-out/);
  await expect(fb(page)).toHaveCount(0); // one more chance
  await speak(page, tap, `It is Room ${w2}!`);
  await expect(root).toHaveAttribute('data-phase', 'lost');
  await expect(card(page, secret)).toHaveClass(/is-found/);
  for (const x of ['A', 'B', 'C', 'D'].filter((y) => y !== secret)) await expect(card(page, x)).toHaveClass(/is-out/);
  await expect(fb(page)).toHaveClass(/\bmiss\b/);
  await expect(fb(page)).toContainText(`Room ${secret}`);
  expect(await results(page)).toEqual([false]);
});

// ---------- guessRoom, role «answer» ----------

test('guess (answer, sheet rooms) by voice: the alien asks, the right short answers match the sheet; it guesses the room', async ({
  page,
  tap,
}) => {
  await start(page);
  await playTask(page, await answerExam(page));
  const root = game(page);
  const secret = await root.getAttribute('data-secret');
  await expect(root.locator('.eb-yours')).toContainText(`Room ${secret}`);
  await expect(root.locator('.eb-rcard.is-secret')).toHaveAttribute('data-room', secret);
  let turns = 0;
  for (;;) {
    await expect(root.locator('#eb-answers button:not([disabled])').first()).toBeVisible();
    await expect(root.locator('#eb-answers button')).toHaveCount(/It is Room/.test(await lastThem(page).textContent()) ? 2 : 4);
    const q = await lastThem(page).textContent();
    const want = await rightShort(page);
    const has = /^(Is there an?|Are there) (.+)\?$/.exec(q);
    const thing = has?.[2];
    // the sheet decides the has-questions about things it lists
    if (thing && (SHEET[secret].has.includes(thing) || SHEET[secret].not.includes(thing)))
      expect(want, `Room ${secret}: ${q}`).toBe(hasAnswer(thing, SHEET[secret].has.includes(thing)));
    if (/It is Room/.test(q)) {
      expect(q).toBe(`I know! It is Room ${secret}!`);
      await speak(page, tap, 'Yes, it is!');
      break;
    }
    turns++;
    // only «yes» / «no» = say the whole short answer (no try lost)
    if (turns === 1) {
      await speak(page, tap, want.startsWith('Yes') ? 'yes' : 'no');
      await expect(page.locator('#eb-log .eb-coach .eb-fix').last()).toHaveText(want);
    }
    await speak(page, tap, want);
    await expect(lastMe(page)).toHaveClass(/is-ok/);
  }
  expect(turns).toBeGreaterThanOrEqual(3);
  expect(turns).toBeLessThanOrEqual(4);
  await expect(root).toHaveAttribute('data-phase', 'won');
  await expect(fb(page)).toHaveClass(/\bok\b/);
  expect(await results(page)).toEqual([true]);
});

test('guess (answer) by the 2×2 buttons: right = won; a wrong button, then the right one = still won (soft)', async ({ page, tap }) => {
  await start(page);
  await playTask(page, await answerExam(page));
  const root = game(page);
  await expect(root.locator('#eb-answers button')).toHaveCount(4);
  const want = await rightShort(page);
  await tap(root.locator('#eb-answers button').filter({ hasNotText: want }).first());
  await expect(root.locator('#eb-answers button.wrong')).toHaveCount(1);
  await tap(root.locator('#eb-answers button').filter({ hasText: want }).first());
  await playAnswer(page, tap, { voice: false });
  await expect(fb(page)).toHaveClass(/\bok\b/);
  expect(await results(page)).toEqual([true]);
  expect(await page.evaluate(() => Object.values(Object.values(KF.mistakes('english-bedroom').days)[0])[0])).toMatchObject({ s: 1 });
});

test('guess (answer): two wrong buttons on every turn = resolved wrong', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  await playTask(page, await answerExam(page));
  await playAnswer(page, tap, { wrong: true });
  await expect(fb(page)).toHaveClass(/\bmiss\b/);
  expect(await results(page)).toEqual([false]);
});

// ---------- sorry ----------

test('sorry, role A by voice: a partial line marks the missing words; the full lines win', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  await playTask(page, await sorryTask(page, 'A'));
  const root = game(page);
  await expect(root).toHaveAttribute('data-role', 'A');
  const thing = thingName(await root.locator('.eb-broken').getAttribute('data-thing'));
  await sorryTurn(page);
  await expect(page.locator('#eb-cue')).toHaveAttribute('data-kind', 'sorry');
  await speak(page, tap, "I'm sorry for brakeing your");
  const fix = page.locator('#eb-log .eb-coach .eb-fix').last();
  await expect(fix).toHaveText(sorryLine(thing));
  await expect(fix.locator('mark')).toHaveText([thing]);
  await expect(page.locator('#eb-cue')).toBeVisible(); // the same turn, say it again
  await speak(page, tap, `oh no im sorry for brakeing your ${thing}`);
  await expect(lastMe(page)).toHaveClass(/is-ok/);
  // B: Don't worry!
  await expect(lastThem(page)).toHaveText("Don't worry!");
  await sorryTurn(page);
  await expect(page.locator('#eb-cue')).toHaveAttribute('data-kind', 'repair');
  await speak(page, tap, repairLine(thing));
  await expect(lastThem(page)).toHaveText(/^Good idea! Maybe my (mum|dad|brother|sister|grandad|grandma|friend|teacher) can help\.$/);
  await expect(root).toHaveAttribute('data-phase', 'won');
  await expect(fb(page)).toHaveClass(/\bok\b/);
  expect(await results(page)).toEqual([true]);
});

test("sorry, role B by voice: «Don't worry!» and the helper line; the alien says the A lines of the sheet", { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await start(page);
  await playTask(page, await sorryTask(page, 'B'));
  const root = game(page);
  const thing = thingName(await root.locator('.eb-broken').getAttribute('data-thing'));
  await sorryTurn(page);
  await expect(lastThem(page)).toHaveText(sorryLine(thing));
  await expect(page.locator('#eb-cue')).toHaveAttribute('data-kind', 'worry');
  await speak(page, tap, 'dont worry');
  await sorryTurn(page);
  await expect(lastThem(page)).toHaveText(repairLine(thing));
  await expect(page.locator('#eb-cue')).toHaveAttribute('data-kind', 'help');
  const helper = (await page.locator('#eb-cue .eb-cue-who').textContent()).trim().split(' ').pop();
  // the wrong helper: the cue's one is marked missing
  await speak(page, tap, `Good idea! Maybe my ${helper === 'dad' ? 'mum' : 'dad'} can help.`);
  await expect(page.locator('#eb-log .eb-coach .eb-fix mark').last()).toHaveText(helper);
  await speak(page, tap, helpLine(helper));
  await expect(root).toHaveAttribute('data-phase', 'won');
  await expect(fb(page)).toHaveClass(/\bok\b/);
});

test('sorry by the options (A and B): the right line wins; two wrong picks lose the turn', async ({ page, tap }) => {
  await start(page);
  await playTask(page, await sorryTask(page, 'A'));
  await playSorry(page, tap, { voice: false });
  await expect(fb(page)).toHaveClass(/\bok\b/);
  await playTask(page, await sorryTask(page, 'B'));
  await sorryTurn(page);
  await tap(page.locator('#eb-alt-btn'));
  await expect(page.locator('#eb-lines .eb-line')).toHaveCount(3);
  await playSorry(page, tap, { voice: false });
  await expect(fb(page)).toHaveClass(/\bok\b/);
  await playTask(page, await sorryTask(page, 'A'));
  await playSorry(page, tap, { wrong: true });
  await expect(fb(page)).toHaveClass(/\bmiss\b/);
});

// ---------- the microphone fallbacks ----------

test('no speech recognition in the browser: tiles from the start; a question built from tiles is answered', async ({ page, tap }) => {
  await start(page, { mode: 'none' });
  await playWithSecret(page, await askExam(page), 'C');
  await expect(page.locator('.eb-talk')).toHaveClass(/mic-off/);
  await expect(page.locator('#eb-mic')).toBeHidden();
  await expect(page.locator('#eb-alt')).toBeVisible();
  await expect(page.locator('#eb-note')).toContainText('Без мікрофона');
  await tap(page.locator('#eb-chips .eb-chip[data-value="is-a"]'));
  await tap(page.locator('#eb-chips .eb-chip[data-value="bed"]'));
  await expect(page.locator('#eb-strip')).toHaveText(/Is there a\s*bed\s*\?/);
  await tap(page.locator('#eb-ask'));
  await expect(lastThem(page)).toHaveText("No, there isn't.");
  // a wrong form from tiles = «Майже» too
  await tap(page.locator('#eb-chips .eb-chip[data-value="is-a"]'));
  await tap(page.locator('#eb-chips .eb-chip[data-value="lights"]'));
  await tap(page.locator('#eb-ask'));
  await expect(page.locator('#eb-log .eb-coach .eb-fix').last()).toHaveText('Are there lights?');
  await tap(page.locator('#eb-chips .eb-chip[data-value="room"]'));
  await tap(page.locator('#eb-chips .eb-chip[data-value="C"]'));
  await tap(page.locator('#eb-ask'));
  await expect(game(page)).toHaveAttribute('data-phase', 'won');

  // sorry without a mic: the options from the start
  await playTask(page, await sorryTask(page, 'A'));
  await sorryTurn(page);
  await expect(page.locator('#eb-mic')).toBeHidden();
  await expect(page.locator('#eb-lines .eb-line')).toHaveCount(3);
  await playSorry(page, tap, { voice: false });
});

test('mic «not-allowed» = tiles for the rest of the page; «no-speech» = try again, twice = tiles open', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await start(page);
  await playTask(page, await askExam(page));
  await speak(page, tap, { error: 'no-speech' });
  await expect(page.locator('#eb-note')).toContainText('Не чую тебе');
  await expect(page.locator('#eb-mic')).toBeVisible();
  await expect(page.locator('#eb-alt')).toBeHidden();
  await speak(page, tap, { error: 'no-speech' });
  await expect(page.locator('#eb-alt')).toBeVisible();
  await expect(page.locator('#eb-mic')).toBeVisible(); // still there to try again

  await playTask(page, await askExam(page));
  await speak(page, tap, { error: 'not-allowed' });
  await expect(page.locator('.eb-talk')).toHaveClass(/mic-off/);
  await expect(page.locator('#eb-mic')).toBeHidden();
  await expect(page.locator('#eb-alt')).toBeVisible();
  // the next task of the page starts without the mic
  await playTask(page, await sorryTask(page, 'B'));
  await sorryTurn(page);
  await expect(page.locator('#eb-mic')).toBeHidden();
  await expect(page.locator('#eb-lines .eb-line')).toHaveCount(3);
});

// ---------- rounds and the exam ----------

for (const id of ['guess', 'sorry']) {
  test(`the ${id} station round to the finish by voice: record and stars`, { tag: '@laptop' }, async ({ page, tap }) => {
    test.setTimeout(120_000);
    await start(page);
    await page.evaluate((s) => __eb.startStation(s), id);
    const s = await eb.session(page);
    expect(s.tasks).toHaveLength(4);
    for (let i = 0; i < s.tasks.length; i++) {
      expect((await eb.session(page)).index).toBe(i);
      if (!(await playOwn(page, tap))) await eb.answerTask(page, tap);
      await eb.next(page, tap);
    }
    await expect(page.locator('#finish')).toBeVisible();
    await expect(page.locator('#finish .score-pill')).toContainText('4 / 4');
    expect(await page.evaluate((st) => KF.gameData('english-bedroom').st[st], id)).toMatchObject({ best: 4, max: 4, plays: 1 });
  });
}

// The talk after a won guess answers about a second later: by then a quick child is in another station, whose question must stay open.
test('money: a guess won, then quickly another station: its first question waits for an answer, no coin', { tag: '@laptop' }, async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await start(page, { mode: 'none' });
  const guess = await taskWhere(page, 'guessRoom', (t) => t.role === 'ask' && t.set === 'exam');
  await page.evaluate((t) => __eb.play([t, t]), guess);
  await page.clock.runFor(1000);
  const secret = await game(page).getAttribute('data-secret');
  for (const value of ['room', secret]) await page.locator(`#eb-chips .eb-chip[data-value="${value}"]`).click();
  await page.locator('#eb-ask').click();
  await expect(game(page)).toHaveAttribute('data-phase', 'won');
  await page.clock.runFor(200);
  await backButton(page).click();
  await page.locator('#stations .station').first().click();
  await page.locator('#intro-go').click();
  await expect(page.locator('#play')).toBeVisible();
  await page.clock.runFor(3000);
  expect(await page.evaluate(() => __eb.session.station)).toBe('things');
  expect(await page.evaluate(() => __eb.session.answered)).toBe(false);
  expect(await purse(page)).toBe(0);
});

test('the exam to the finish: speaking tasks by voice, the rest by the driver; full score', { tag: '@laptop' }, async ({ page, tap }) => {
  test.setTimeout(180_000);
  await start(page);
  await tap(page.locator('#exam-btn'));
  const s = await eb.session(page);
  expect(s.mode).toBe('exam');
  const total = await page.evaluate(() => Object.values(EB_CONTENT.exam.perStation).reduce((a, b) => a + b, 0));
  expect(s.tasks).toHaveLength(total);
  // plan: every exam has a guessRoom and a sorry task
  expect(s.tasks.some((t) => t.type === 'guessRoom')).toBe(true);
  expect(s.tasks.some((t) => t.type === 'sorry')).toBe(true);
  for (let i = 0; i < s.tasks.length; i++) {
    expect((await eb.session(page)).index).toBe(i);
    if (!(await playOwn(page, tap))) await eb.answerTask(page, tap);
    await eb.next(page, tap);
  }
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#finish .score-pill')).toContainText(`${total} / ${total}`);
  expect(await record(page, SLUG)).toMatchObject({ plays: 1 });
});

// ---------- the Spanish site ----------

test('Spanish site (?lang=es): a guess task and a sorry task — no Cyrillic; the coach says «Casi:»', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await start(page, { lang: 'es' });
  await expectNoCyrillic(page, 'on the hub');
  await playTask(page, await askExam(page));
  await expectNoCyrillic(page, 'on a guess task');
  await speak(page, tap, { error: 'no-speech' });
  await expect(page.locator('#eb-note')).toContainText('No te he oído');
  await speak(page, tap, 'Is there lights?');
  await expect(page.locator('#eb-log .eb-coach').last()).toContainText('Casi:');
  await expect(page.locator('#eb-alt')).toBeVisible(); // the 2nd miss of the turn opens the tiles
  await expectNoCyrillic(page, 'after a «Casi» and a no-speech');
  await playAsk(page, tap);
  await expectNoCyrillic(page, 'after the guess');
  await playTask(page, await answerExam(page));
  await expectNoCyrillic(page, 'on an answer task');
  await playAnswer(page, tap);
  await playTask(page, await sorryTask(page, 'A'));
  await sorryTurn(page);
  await expectNoCyrillic(page, 'on a sorry task');
  await speak(page, tap, 'sorry');
  await expectNoCyrillic(page, 'after a partial line');
  await playSorry(page, tap);
  await expectNoCyrillic(page, 'after the sorry task');
});
