// Laptop guard: a task screen fits a short laptop window (1366×768 minus browser UI) without page scroll,
// and after answering the "next" button is on screen. Pages open in ?parent mode, so the 48px test ribbon is included.
import { test, expect, open } from './helpers.mjs';
import {
  answerChTask,
  answerCurrentTask,
  answerDcTask,
  answerWordTask,
  examPlayer,
  unitPage,
  openStation,
  playChTasks,
  playDcTasks,
  playWordTasks,
  solveMathTask,
} from './drivers.mjs';
import { M10, PROB, fixRounds } from './column-math-fixtures.mjs';
import { fakeSpeech, quiet as ebQuiet, speak as ebSpeak, playAsk, playAnswer, playSorry, sorryTurn } from './eb-speech.mjs';

test.use({ viewport: { width: 1366, height: 657 } });

const overflow = (page) => page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);

const expectFits = async (page, what) => {
  await page.waitForTimeout(150); // let layout settle (fonts, sizes measured by the engine)
  expect(await overflow(page), `${what}: page scroll`).toBeLessThanOrEqual(2);
};

// The button is fully inside the window (the game may have scrolled itself to show it).
const expectOnScreen = async (page, locator, what) => {
  await expect(locator, what).toBeVisible();
  await page.waitForTimeout(400); // smooth "settle" scroll after answering
  const box = await locator.boundingBox();
  const h = await page.evaluate(() => innerHeight);
  expect(box.y, `${what}: top`).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height, `${what}: bottom`).toBeLessThanOrEqual(h);
};

test('math-exam: first task of every station and of the exam fits; next button visible', async ({ page, tap }) => {
  await open(page, '/games/math-exam/');
  const n = await page.locator('#stations .station').count();
  for (let i = 0; i < n; i++) {
    await open(page, '/games/math-exam/');
    await tap(page.locator('#stations .station').nth(i).locator('.level').first());
    await expect(page.locator('#play')).toBeVisible();
    await expectFits(page, `station ${i + 1}`);
    await solveMathTask(page, tap);
    await expectOnScreen(page, page.locator('#feedback button').first(), `station ${i + 1} next`);
  }
  await open(page, '/games/math-exam/');
  await tap(page.locator('#exam-btn'));
  await expectFits(page, 'exam');
});

test('sociales-planeta: first task of every station fits; next button visible', async ({ page, tap }) => {
  await open(page, '/games/sociales-planeta/');
  const ids = await page.evaluate(() => SP_CONTENT.stations.map((s) => s.id));
  for (const id of ids) {
    await open(page, '/games/sociales-planeta/');
    await page.evaluate((s) => __sp.startStation(s), id);
    await expect(page.locator('#play')).toBeVisible();
    await expectFits(page, id);
  }
  await open(page, '/games/sociales-planeta/');
  await openStation(page, tap, 'curiosidades');
  await answerCurrentTask(page, tap);
  await expectOnScreen(page, page.locator('#feedback .fb-actions .btn').first(), 'curiosidades next');
});

test('football-quiz: question fits; next button visible', async ({ page, tap }) => {
  await open(page, '/games/football-quiz/');
  await tap(page.locator('#start-btn'));
  await expect(page.locator('#choices .choice')).toHaveCount(4);
  await expectFits(page, 'question');
  await tap(page.locator('#choices .choice').first());
  await expectOnScreen(page, page.locator('#feedback button').first(), 'next');
});

test('penalty-multiply: start, kick and feedback fit', async ({ page, tap }) => {
  await open(page, '/games/penalty-multiply/');
  await expectFits(page, 'intro');
  await tap(page.locator('#start'));
  await expectFits(page, 'kick');
  const [a, b] = (await page.textContent('#question')).match(/\d+/g).map(Number);
  await tap(page.locator(`#goal button[data-value="${a * b}"]`));
  await expectOnScreen(page, page.locator('#feedback button'), 'next');
  await expectFits(page, 'feedback');
});

test('column-math: intro, the column, wrong feedback, solution, finish fit', async ({ page, tap }) => {
  await open(page, '/games/column-math/');
  await expectFits(page, 'intro');
  await tap(page.locator('#start'));
  await expect(page.locator('#play')).toBeVisible();
  await expectFits(page, 'column');
  const key = (d) => tap(page.locator(`#keypad [data-key="${d}"]`));
  const cells = Number(await page.locator('#column').getAttribute('data-cells'));
  // a full row of wrong digits: wrong cells + the hint + the keypad
  for (let i = 0; i < cells; i++) await key('9');
  await key('check');
  await expect(page.locator('#feedback')).toHaveClass(/\bbad\b/);
  await expectFits(page, 'wrong feedback');
  await expectOnScreen(page, page.locator('#check'), 'check after a miss');
  await key('8');
  await key('check');
  await expect(page.locator('#feedback')).toHaveClass(/\bsolve\b/);
  await expectFits(page, 'solution');
  await expectOnScreen(page, page.locator('#next'), 'next after the solution');
  // the rest right, to the finish
  for (let i = 1; i <= 12; i++) {
    await tap(page.locator('#next'));
    if (i === 12) break;
    const v = await page.locator('#column').evaluate((c) => {
      const [a, b] = [Number(c.dataset.a), Number(c.dataset.b)];
      return c.dataset.op === '+' ? a + b : c.dataset.op === '-' ? a - b : a * b;
    });
    for (const d of String(v).split('').reverse()) await key(d);
    await key('check');
    await expect(page.locator('#feedback')).toHaveClass(/\bgood\b/);
  }
  await expect(page.locator('#finish')).toBeVisible();
  await expectFits(page, 'finish');
  await expectOnScreen(page, page.locator('#again'), 'again');
});

test('goalkeeper: start screen fits', async ({ page }) => {
  await open(page, '/games/goalkeeper/');
  await expectFits(page, 'start');
  await expectOnScreen(page, page.locator('#start-btn'), 'start button');
});

test('coach-simon: intro, memory play, commands feedback and finish fit', async ({ page, tap }) => {
  await open(page, '/games/coach-simon/');
  await expectFits(page, 'intro memory');
  await tap(page.locator('[data-mode="commands"]'));
  await expectFits(page, 'intro commands');
  await expectOnScreen(page, page.locator('#start'), 'start button');
  await page.evaluate(() => (window.__simon.timeScale = 0.4));
  await tap(page.locator('#start'));
  await page.waitForFunction(() => __simon.phase === 'input');
  await expectFits(page, 'commands shot');
  const cmd = await page.evaluate(() => __simon.cmd);
  await tap(page.locator(`button.zone[data-zone="${cmd.zone}"]`));
  await expectOnScreen(page, page.locator('#feedback button'), 'next');
  await expectFits(page, 'commands feedback');
});

test('word-match: every task type fits; next button visible', async ({ page, tap }) => {
  await open(page, '/games/word-match/');
  const types = await playWordTasks(page, 'clothes', ['pic', 'text', 'listen', 'spell', 'pairs']);
  for (const type of types) {
    await expectFits(page, type);
    await answerWordTask(page, tap);
    await expectOnScreen(page, page.locator('#feedback .fb-actions .btn').first(), `${type} next`);
    await tap(page.locator('#feedback .fb-actions .btn').first());
  }
});

test('chytanka: every task type fits (the longest words); next button visible', async ({ page, tap }) => {
  await open(page, '/games/chytanka/');
  for (const station of ['dnipro', 'kharkiv']) {
    const types = await playChTasks(page, station, ['read', 'pic', 'hear', 'build', 'gap', 'story']);
    for (const type of types) {
      await expectFits(page, `${station} ${type}`);
      await answerChTask(page, tap);
      await expectOnScreen(page, page.locator('#feedback .fb-actions .btn').first(), `${station} ${type} next`);
      await tap(page.locator('#feedback .fb-actions .btn').first());
    }
  }
});

test('dictado: every task type fits (the longest words and sentences, the keyboard); next button visible', async ({ page, tap }) => {
  await open(page, '/games/dictado/');
  for (const [station, types] of [
    ['mp-mb', ['gap', 'pick', 'tiles', 'cloze', 'spot', 'write']],
    ['tilde', ['tilde', 'cloze']],
    ['signos', ['cloze', 'write']],
  ]) {
    await playDcTasks(page, station, types);
    for (const type of types) {
      await expectFits(page, `${station} ${type}`);
      await answerDcTask(page, tap);
      await expectOnScreen(page, page.locator('#feedback .fb-actions .btn').first(), `${station} ${type} next`);
      await tap(page.locator('#feedback .fb-actions .btn').first());
    }
  }
});

test('naturales-entorno: intro dialogs, first task of every station, label / filter / fill tasks fit; next button visible', async ({
  page,
  tap,
}) => {
  const cn = examPlayer('__cn');
  await open(page, '/games/naturales-entorno/');
  // The hub is a list of stations (it scrolls like every exam hub), but it never overflows sideways
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const ids = await page.evaluate(() => CN_CONTENT.stations.map((s) => s.id));

  // The station dialog with its Ukrainian glossary stays inside the window and shows «Empezar» without scrolling
  // (a long glossary may scroll inside the dialog: the dialog is its own scroll box)
  for (const [i, id] of ids.entries()) {
    await tap(page.locator('#stations .station').nth(i));
    await expect(page.locator('#intro-dlg .vocab')).toBeVisible();
    const m = await page.evaluate(() => {
      const d = document.getElementById('intro-dlg').getBoundingClientRect();
      const g = document.getElementById('intro-go').getBoundingClientRect();
      return { top: d.top, bottom: d.bottom, goTop: g.top, goBottom: g.bottom, h: innerHeight };
    });
    expect(m.top, `${id}: dialog top`).toBeGreaterThanOrEqual(0);
    expect(m.bottom, `${id}: dialog bottom`).toBeLessThanOrEqual(m.h);
    expect(m.goTop, `${id}: start button top`).toBeGreaterThanOrEqual(m.top);
    expect(m.goBottom, `${id}: start button bottom`).toBeLessThanOrEqual(m.bottom);
    await tap(page.locator('#intro-back'));
  }

  // First task of every station round (the glossary button is in the head)
  for (const id of ids) {
    await open(page, '/games/naturales-entorno/');
    await page.evaluate((s) => __cn.startStation(s), id);
    await expect(page.locator('#play')).toBeVisible();
    await expect(page.locator('#play-vocab')).toBeVisible();
    await expectFits(page, `${id} first task`);
  }

  // Every label scene, the filter, the longest fill words: fit, and the next button is on screen after the answer
  const tasks = await page.evaluate(() => CN_CONTENT.stations.flatMap((s) => s.tasks.map((t) => ({ ...t, station: s.id }))));
  const fills = tasks.filter((t) => t.type === 'fill').sort((a, b) => b.answer.length - a.answer.length || b.text.length - a.text.length);
  const picks = [
    ...tasks.filter((t) => t.type === 'label'),
    ...tasks.filter((t) => t.type === 'filter'),
    ...fills.slice(0, 3),
    ...tasks.filter((t) => t.type === 'fill' && t.text.length > 90).slice(0, 2),
  ];
  expect(picks.length).toBeGreaterThanOrEqual(7);
  for (const t of picks) {
    await open(page, '/games/naturales-entorno/');
    await page.evaluate((x) => __cn.play([x]), t);
    const what = `${t.type} ${t.scene || t.answer || ''}`;
    await expectFits(page, what);
    await cn.answerTask(page, tap);
    await expectOnScreen(page, page.locator('#feedback .fb-actions .btn').first(), `${what} next`);
  }
});

test('lengua-mundo: hub, readings, the longest fix, a chat after all turns, a tone, the nota label and sort fit; next button visible', async ({
  page,
  tap,
}) => {
  const le = examPlayer('__le');
  const { startFromIntro, allTasks, playOnly } = unitPage('LE_CONTENT', '__le');
  await open(page, '/games/lengua-mundo/');
  await page.evaluate(() => {
    KFG.say = () => true; // no sound needed here
    KFG.speaking = () => false;
  });
  // The hub is a list of stations (it scrolls like every exam hub), but it never overflows sideways
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // The readings: the page does not scroll (a long text scrolls inside its box), «Empezar las preguntas» is on screen
  for (const id of ['baobab', 'midas']) {
    await open(page, '/games/lengua-mundo/');
    await startFromIntro(page, tap, id);
    await expect(page.locator('#read-screen')).toBeVisible();
    await expectFits(page, `${id} reading`);
    await expectOnScreen(page, page.locator('#read-start'), `${id} start button`);
    await tap(page.locator('#read-start'));
    await expect(page.locator('#play')).toBeVisible();
    await expectFits(page, `${id} first task`);
  }

  const tasks = await allTasks(page);
  const by = (type) => tasks.filter((t) => t.type === type);
  const longest = (list, size) => [...list].sort((a, b) => size(b) - size(a))[0];
  const picks = [
    ['the longest fix', longest(by('fix'), (t) => t.text.length)],
    ['the chat with most turns and longest replies', longest(by('chat'), (t) => t.turns.length * 1000 + JSON.stringify(t.turns).length)],
    ['a tone', by('tone')[0]],
    ['the nota label', by('label').find((t) => t.scene === 'nota')],
    ['the aviso label', by('label').find((t) => t.scene === 'aviso')],
    ['the nota / aviso sort', by('sort').find((t) => t.station === 'nota' && /nota o un aviso/.test(t.q))],
    ['the longest pick', longest(by('pick'), (t) => t.text.length)],
  ];
  for (const [what, t] of picks) {
    expect(t, what).toBeTruthy();
    await open(page, '/games/lengua-mundo/');
    await page.evaluate(() => {
      KFG.say = () => true;
      KFG.speaking = () => false;
    });
    await playOnly(page, t);
    await expectFits(page, what);
    await le.answerTask(page, tap);
    // a chat is only over after all its turns: the call, the replies and the sheet are on screen together
    await expectOnScreen(page, page.locator('#feedback .fb-actions .btn').first(), `${what}: next`);
  }

  // The chat once more, looked at after every turn is answered, with the page scroll measured (the sheet may scroll a few px)
  await open(page, '/games/lengua-mundo/');
  await playOnly(page, picks[1][1]);
  await le.answerTask(page, tap, { stopAt: picks[1][1].turns.length - 1 });
  await expectFits(page, 'the chat before its last answer');
});

test('english-animals: hub, readings, listening + pictures, art + listen, labels, the longest fill / order / pick / pairs fit; next button visible', async ({
  page,
  tap,
}) => {
  test.setTimeout(120_000);
  const ea = examPlayer('__ea');
  const { startFromIntro, allTasks, playOnly } = unitPage('EA_CONTENT', '__ea');
  const fresh = async () => {
    await open(page, '/games/english-animals/');
    await page.evaluate(() => {
      KFG.say = () => true; // no sound needed here
      KFG.speaking = () => false;
      KFG.hush = () => {};
    });
  };
  await fresh();
  // The hub is a list of stations (it scrolls like every exam hub), but never sideways
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // The readings: the page does not scroll (a long text scrolls inside its box), «Empezar las preguntas» is on screen
  for (const id of ['story', 'helpers']) {
    await fresh();
    await startFromIntro(page, tap, id);
    await expect(page.locator('#read-screen')).toBeVisible();
    await expectFits(page, `${id} reading`);
    await expectOnScreen(page, page.locator('#read-start'), `${id} start button`);
    await tap(page.locator('#read-start'));
    await expect(page.locator('#play')).toBeVisible();
    await expectFits(page, `${id} first task`);
  }

  const tasks = await allTasks(page);
  const by = (type) => tasks.filter((t) => t.type === type);
  const longest = (list, size) => [...list].sort((a, b) => size(b) - size(a))[0];
  const text = (t) => JSON.stringify(t);
  const picks = [
    ['pictures + listen', tasks.find((t) => t.type === 'choice' && t.pics && t.listen)],
    ['pictures (no listen)', tasks.find((t) => t.type === 'choice' && t.pics && !t.listen)],
    [
      'the picture choice with most options',
      longest(
        tasks.filter((t) => t.pics),
        (t) => t.options.length,
      ),
    ],
    ['art + listen choice', tasks.find((t) => t.type === 'choice' && t.art && t.listen)],
    ['art choice', tasks.find((t) => t.type === 'choice' && t.art && !t.listen)],
    [
      'listen choice with the longest options',
      longest(
        tasks.filter((t) => t.type === 'choice' && t.listen && !t.pics),
        (t) => t.options.join('').length,
      ),
    ],
    ['listen tf', tasks.find((t) => t.type === 'tf' && t.listen)],
    [
      'listen fill',
      longest(
        tasks.filter((t) => t.type === 'fill' && t.listen),
        (t) => t.answer.length,
      ),
    ],
    ['the longest fill', longest(by('fill'), (t) => t.answer.length * 100 + t.text.length)],
    [
      'the longest fill with a picture',
      longest(
        by('fill').filter((t) => t.art),
        (t) => t.answer.length * 100 + t.text.length,
      ),
    ],
    ['a passage choice', tasks.find((t) => t.passage)],
    ['the longest question', longest(tasks, (t) => t.q.length + (t.passage?.length ?? 0))],
    [
      'the longest choice options',
      longest(
        tasks.filter((t) => t.type === 'choice' && !t.pics),
        (t) => t.options.join('').length,
      ),
    ],
    ['the longest order', longest(by('order'), (t) => t.items.join('').length)],
    ['the longest pick', longest(by('pick'), (t) => t.text.length)],
    ['pairs with most pairs', longest(by('pairs'), (t) => t.pairs.length * 1000 + text(t.pairs).length)],
    ['sort', longest(by('sort'), (t) => text(t.items).length)],
    ...by('label').map((t) => [`label scene ${t.scene}`, t]),
  ];
  for (const [what, t] of picks) {
    expect(t, what).toBeTruthy();
    await fresh();
    await playOnly(page, t);
    await expectFits(page, what);
    await ea.answerTask(page, tap);
    await expectOnScreen(page, page.locator('#feedback .fb-actions .btn').first(), `${what}: next`);
    // after the answer the sentence of a listening task is on screen too, and the page still does not scroll much
    if (t.listen) await expect(page.locator('#listen-said')).toBeVisible();
  }
});

test('cultura-asturiana: hub, a reading, every own type (the biggest ones) and both label scenes fit; next button visible', async ({
  page,
  tap,
}) => {
  test.setTimeout(120_000);
  const ca = examPlayer('__ca');
  const { openIntro, allTasks, playOnly } = unitPage('CA_CONTENT', '__ca');
  await open(page, '/games/cultura-asturiana/');
  // The hub is a list of stations (it scrolls like every exam hub), but never sideways
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // Every station dialog (Ukrainian glossary + «📜 Leer el texto») stays inside the window with «Empezar» in it; the longest reading
  // opens over it in the text dialog, which also stays inside the window (a long text scrolls in its box) with «Cerrar» on screen
  const ids = await page.evaluate(() => CA_CONTENT.stations.map((s) => s.id));
  for (const id of ids) {
    await openIntro(page, tap, id);
    await expect(page.locator('#intro-read')).toBeVisible();
    const m = await page.evaluate(() => {
      const d = document.getElementById('intro-dlg').getBoundingClientRect();
      const g = document.getElementById('intro-go').getBoundingClientRect();
      return { top: d.top, bottom: d.bottom, goBottom: g.bottom, h: innerHeight };
    });
    expect(m.top, `${id}: dialog top`).toBeGreaterThanOrEqual(0);
    expect(m.bottom, `${id}: dialog bottom`).toBeLessThanOrEqual(m.h);
    expect(m.goBottom, `${id}: start button bottom`).toBeLessThanOrEqual(m.bottom);
    await tap(page.locator('#intro-back'));
  }
  const longRead = await page.evaluate(
    () => [...CA_CONTENT.stations].sort((a, b) => b.text.paragraphs.join('').length - a.text.paragraphs.join('').length)[0].id,
  );
  await openIntro(page, tap, longRead);
  await tap(page.locator('#intro-read'));
  await expect(page.locator('#text-dlg')).toHaveJSProperty('open', true);
  const t = await page.evaluate(() => document.getElementById('text-dlg').getBoundingClientRect());
  expect(t.top, 'text dialog top').toBeGreaterThanOrEqual(0);
  expect(t.bottom, 'text dialog bottom').toBeLessThanOrEqual(await page.evaluate(() => innerHeight));
  await expectOnScreen(page, page.locator('#text-close'), `${longRead} reading: close button`);
  await tap(page.locator('#text-close'));
  await tap(page.locator('#intro-back'));

  const tasks = await allTasks(page);
  const size = (t) => JSON.stringify(t).length;
  const most = (list) => [...list].sort((a, b) => size(b) - size(a))[0];
  const by = (type, ok = () => true) => tasks.filter((t) => t.type === type && ok(t));
  const picks = [
    ...[...new Set(by('feed').map((t) => t.who))].map((who) => [`feed ${who}`, most(by('feed', (t) => t.who === who))]),
    ...by('cook').map((t) => [`cook ${t.steps.length} steps`, t]),
    ['the biggest wordsearch', most(by('wordsearch'))],
    ['clues with pictures', most(by('clues', (t) => t.pics))],
    ['clues with texts', most(by('clues', (t) => !t.pics))],
    ['the calendar with most months', [...by('calendar')].sort((a, b) => b.months.length - a.months.length || size(b) - size(a))[0]],
    ['the calendar with most cards', [...by('calendar')].sort((a, b) => b.items.length - a.items.length || size(b) - size(a))[0]],
    ['the longest cascayu', most(by('cascayu'))],
    ['the casería scene', most(by('label', (t) => t.scene === 'caseria'))],
    ['the gaita scene', most(by('label', (t) => t.scene === 'gaita'))],
  ];
  for (const [what, t] of picks) {
    expect(t, what).toBeTruthy();
    await open(page, '/games/cultura-asturiana/');
    await playOnly(page, t);
    await expectFits(page, what);
    await ca.answerTask(page, tap);
    await expectOnScreen(page, page.locator('#feedback .fb-actions .btn').first(), `${what}: next`);
  }
});

test('lengua-poemas: every station dialog, the biggest forge / save / substitute / fix fit; next button visible', async ({ page, tap }) => {
  test.setTimeout(120_000);
  const lp = examPlayer('__lp');
  const { openIntro, allTasks, playOnly } = unitPage('LP_CONTENT', '__lp');
  await open(page, '/games/lengua-poemas/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const ids = await page.evaluate(() => LP_CONTENT.stations.map((s) => s.id));
  for (const id of ids) {
    await openIntro(page, tap, id);
    const m = await page.evaluate(() => {
      const d = document.getElementById('intro-dlg').getBoundingClientRect();
      const g = document.getElementById('intro-go').getBoundingClientRect();
      return { top: d.top, bottom: d.bottom, goBottom: g.bottom, h: innerHeight };
    });
    expect(m.top, `${id}: dialog top`).toBeGreaterThanOrEqual(0);
    expect(m.bottom, `${id}: dialog bottom`).toBeLessThanOrEqual(m.h);
    expect(m.goBottom, `${id}: start button bottom`).toBeLessThanOrEqual(m.bottom);
    await tap(page.locator('#intro-back'));
  }
  const tasks = await allTasks(page);
  const size = (t) => JSON.stringify(t).length;
  const most = (type, by = size) => [...tasks.filter((t) => t.type === type)].sort((a, b) => by(b) - by(a))[0];
  const picks = [
    ['the biggest forge', most('forge')],
    ['the forge with the longest word', most('forge', (t) => t.stems.join('').length + t.suffixes.join('').length)],
    ['the biggest save', most('save')],
    ['the save with the longest sentence', most('save', (t) => (t.ctx ?? []).join(' ').length + t.word.length)],
    ['the biggest substitute', most('substitute')],
    ['the substitute with the longest sentence', most('substitute', (t) => t.chunks.join(' ').length)],
    ['the biggest fix', most('fix')],
  ];
  for (const [what, t] of picks) {
    expect(t, what).toBeTruthy();
    for (const wrong of [false, true]) {
      await open(page, '/games/lengua-poemas/');
      await playOnly(page, t);
      await expectFits(page, what);
      await lp.answerTask(page, tap, { wrong: wrong && t.type !== 'fix' });
      await expectOnScreen(page, page.locator('#feedback .fb-actions .btn').first(), `${what}${wrong ? ' (wrong)' : ''}: next`);
      // the contract: the task + feedback + next button fit 1280×650 without page scroll (2 px tolerance, as above).
      await page.waitForTimeout(400);
      expect.soft(await overflow(page), `${what}${wrong ? ' (wrong)' : ''} after the answer: page scroll`).toBeLessThanOrEqual(2);
    }
  }
});

test('sociales-clima: every station dialog and the biggest task of every own type / mode fit 1280×650 before and after the answer', async ({
  page,
  tap,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 650 });
  const sc = examPlayer('__sc');
  const { openIntro, allTasks, playOnly } = unitPage('SC_CONTENT', '__sc');
  await open(page, '/games/sociales-clima/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  for (const id of await page.evaluate(() => SC_CONTENT.stations.map((s) => s.id))) {
    await openIntro(page, tap, id);
    const m = await page.evaluate(() => {
      const d = document.getElementById('intro-dlg').getBoundingClientRect();
      const g = document.getElementById('intro-go').getBoundingClientRect();
      return { top: d.top, bottom: d.bottom, goBottom: g.bottom, h: innerHeight };
    });
    expect(m.top, `${id}: dialog top`).toBeGreaterThanOrEqual(0);
    expect(m.bottom, `${id}: dialog bottom`).toBeLessThanOrEqual(m.h);
    expect(m.goBottom, `${id}: start button bottom`).toBeLessThanOrEqual(m.bottom);
    await tap(page.locator('#intro-back'));
  }
  const tasks = await allTasks(page);
  const most = (ok) => tasks.filter(ok).sort((a, b) => JSON.stringify(b).length - JSON.stringify(a).length)[0];
  const picks = [
    ['the biggest weather map', most((t) => t.type === 'spainMap' && t.mode === 'weather')],
    ['the biggest climate map', most((t) => t.type === 'spainMap' && t.mode === 'climate')],
    ['the biggest climograma tapMonth', most((t) => t.type === 'climograma' && t.mode === 'tapMonth')],
    ['the biggest climograma fillBar', most((t) => t.type === 'climograma' && t.mode === 'fillBar')],
    ...['valle', 'costa', 'llanura'].map((s) => [`spot ${s}`, most((t) => t.type === 'spot' && t.scene === s)]),
  ];
  for (const [what, t] of picks) {
    expect(t, what).toBeTruthy();
    for (const wrong of [false, true]) {
      await open(page, '/games/sociales-clima/');
      await playOnly(page, t);
      await expectFits(page, what);
      await sc.answerTask(page, tap, { wrong });
      await expectOnScreen(page, page.locator('#feedback .fb-actions .btn').first(), `${what}${wrong ? ' (wrong)' : ''}: next`);
      await page.waitForTimeout(400);
      expect.soft(await overflow(page), `${what}${wrong ? ' (wrong)' : ''} after the answer: page scroll`).toBeLessThanOrEqual(2);
    }
  }
});

test('naturales-animales: every station dialog and the biggest ficha / clave fit 1280×650 before and after the answer', async ({
  page,
  tap,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 650 });
  const na = examPlayer('__na');
  const { openIntro, allTasks, playOnly } = unitPage('NA_CONTENT', '__na');
  await open(page, '/games/naturales-animales/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  for (const id of await page.evaluate(() => NA_CONTENT.stations.map((s) => s.id))) {
    await openIntro(page, tap, id);
    const m = await page.evaluate(() => {
      const d = document.getElementById('intro-dlg').getBoundingClientRect();
      const g = document.getElementById('intro-go').getBoundingClientRect();
      return { top: d.top, bottom: d.bottom, goBottom: g.bottom, h: innerHeight };
    });
    expect(m.top, `${id}: dialog top`).toBeGreaterThanOrEqual(0);
    expect(m.bottom, `${id}: dialog bottom`).toBeLessThanOrEqual(m.h);
    expect(m.goBottom, `${id}: start button bottom`).toBeLessThanOrEqual(m.bottom);
    await tap(page.locator('#intro-back'));
  }
  const tasks = await allTasks(page);
  const most = (ok, size) => tasks.filter(ok).sort((a, b) => size(b) - size(a))[0];
  const rowsSize = (t) => t.rows.reduce((a, r) => a + (r.options?.length ?? { come: 3, mueve: 5, nace: 3, grupo: 6 }[r.id]), 0);
  const picks = [
    ['the ficha with the most chips', most((t) => t.type === 'ficha', rowsSize)],
    [
      'the deepest clave',
      most(
        (t) => t.type === 'clave',
        (t) => JSON.stringify(t).length + 1000 * (t.facts?.length ?? 0),
      ),
    ],
    [
      'the invertebrados clave',
      most(
        (t) => t.type === 'clave' && t.tree === 'invertebrados',
        (t) => JSON.stringify(t).length,
      ),
    ],
  ];
  for (const [what, t] of picks) {
    expect(t, what).toBeTruthy();
    for (const wrong of [false, true]) {
      await open(page, '/games/naturales-animales/');
      await playOnly(page, t);
      await expectFits(page, what);
      await na.answerTask(page, tap, { wrong });
      await expectOnScreen(page, page.locator('#feedback .fb-actions .btn').first(), `${what}${wrong ? ' (wrong)' : ''}: next`);
      await page.waitForTimeout(400);
      expect.soft(await overflow(page), `${what}${wrong ? ' (wrong)' : ''} after the answer: page scroll`).toBeLessThanOrEqual(2);
    }
  }
});

// Phase 3: a practice round sent off at the 3rd miss — the finish (title, text, the list of the wrong questions, the buttons)
// fits without scroll. Worst case per unit: the station whose three longest choice / true-false questions are the longest.
const PRACTICE_UNITS = [
  ['sociales-planeta', 'SP_CONTENT', '__sp'],
  ['naturales-entorno', 'CN_CONTENT', '__cn'],
  ['lengua-mundo', 'LE_CONTENT', '__le'],
  ['lengua-poemas', 'LP_CONTENT', '__lp'],
  ['english-animals', 'EA_CONTENT', '__ea'],
  ['cultura-asturiana', 'CA_CONTENT', '__ca'],
  ['sociales-clima', 'SC_CONTENT', '__sc'],
  ['naturales-animales', 'NA_CONTENT', '__na'],
  ['religion', 'RE_CONTENT', '__re'],
  ['english-bedroom', 'EB_CONTENT', '__eb'],
];
for (const [slug, content, hook] of PRACTICE_UNITS) {
  test(`${slug}: the sent-off finish of a station round (the 3 longest wrong questions) fits; its buttons are on screen`, async ({
    page,
    tap,
  }) => {
    const player = examPlayer(hook);
    await open(page, `/games/${slug}/`);
    const tasks = await page.evaluate((c) => {
      let best = [];
      let len = -1;
      for (const s of window[c].stations) {
        const top = s.tasks
          .filter((t) => (t.type === 'choice' && t.options.length > 1) || t.type === 'tf')
          .sort((a, b) => b.q.length - a.q.length)
          .slice(0, 3);
        const n = top.reduce((a, t) => a + t.q.length, 0);
        if (top.length === 3 && n > len) [best, len] = [top.map((t) => ({ ...t, station: s.id })), n];
      }
      return best;
    }, content);
    expect(tasks).toHaveLength(3);
    await page.evaluate(([h, t]) => window[h].play(t), [hook, tasks]);
    for (let i = 0; i < 3; i++) {
      await player.answerTask(page, tap, { wrong: true });
      await player.next(page, tap);
    }
    await expect(page.locator('#finish')).toHaveAttribute('data-sendoff', '1');
    await expect(page.locator('#finish .report .rrow')).toHaveCount(3);
    await expectFits(page, `${slug} sent-off finish`);
    await expectOnScreen(page, page.locator('#finish .actions .btn').last(), `${slug} sent-off last button`);
  });
}

test('math-exam: the sent-off finish of a station round fits; its buttons are on screen', async ({ page, tap }) => {
  await open(page, '/games/math-exam/');
  await tap(page.locator('#stations .station').first().locator('.level').first());
  for (let i = 0; i < 3; i++) {
    const t = await page.evaluate(() => __mathExam.session.task);
    const right = t.choices.findIndex((c) => c.value === t.answer);
    await page.keyboard.press(String(((right + 1) % t.choices.length) + 1));
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toHaveAttribute('data-sendoff', '1');
  await expectFits(page, 'math-exam sent-off finish');
  await expectOnScreen(page, page.locator('#hub-btn'), 'math-exam sent-off «До станцій»');
});

// Phase 4b: the mistakes screen with a full page (rows with passages and long answers) fits in every view; the pager is on screen.
test('mistakes screen (english-animals, sociales-planeta): a full page fits in the day, 7 and 30 day views; pager on screen', async ({
  page,
  tap,
}) => {
  for (const [path, name] of [
    ['/games/english-animals/', 'EA_CONTENT'],
    ['/games/sociales-planeta/', 'SP_CONTENT'],
  ]) {
    await page.clock.setFixedTime(new Date('2026-11-24T12:00:00Z'));
    await open(page, path);
    // 20 tasks with the longest q + passage / text first, a different wrong count each (so every page is full)
    const seedDay = (n) =>
      page.evaluate(
        ([g, k]) => {
          const u = window[g];
          const len = (t) => JSON.stringify([t.q, t.passage, t.text, t.listen, t.options, t.items, t.pairs]).length;
          const all = u.stations.flatMap((s) => s.tasks.map((t) => [t, s.id])).sort((a, b) => len(b[0]) - len(a[0]));
          all.slice(0, 20).forEach(([t, s], i) => {
            for (let j = 0; j < 20 - i + k; j++) KF.mistake(u.slug, KFExam.taskId(t, s), j % 4 ? 'w' : 's');
          });
        },
        [name, n],
      );
    await seedDay(0);
    await page.clock.setFixedTime(new Date('2026-11-25T12:00:00Z'));
    await seedDay(1);
    await tap(page.locator('#mistakes-btn'));
    await expect(page.locator('#mistakes .kfm-row').first()).toBeVisible();
    for (const v of ['day', '7', '30']) {
      await tap(page.locator(`#mistakes .kfm-tab[data-v="${v}"]`));
      await expect(page.locator(`#mistakes .kfm-tab[data-v="${v}"]`)).toHaveAttribute('aria-selected', 'true');
      expect(await page.locator('#mistakes .kfm-row').count(), `${path} ${v}: a full page`).toBeGreaterThanOrEqual(4);
      await expectFits(page, `${path} mistakes ${v}`);
      await expectOnScreen(page, page.locator('#mistakes .kfm-pager'), `${path} mistakes ${v}: pager`);
    }
    await page.evaluate(() => sessionStorage.clear());
  }
});

// Card exchanger (catalog): the catalog itself is a long scrolling page, so the guard is the dialogs — each one stays inside
// the window (its body may scroll inside) and its close / main buttons are on screen.
test('card exchanger: notices, general, friends, a room, the close sheet and the card where-to panel fit', async ({ page, tap }) => {
  const fitsWindow = async (sel, what) => {
    await page.waitForTimeout(150);
    const box = await page.locator(sel).boundingBox();
    const h = await page.evaluate(() => innerHeight);
    expect(box.y, `${what}: top`).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, `${what}: bottom`).toBeLessThanOrEqual(h);
  };
  await open(page, '/');
  await page.evaluate(() => KF.answer('word-match', true));
  await page.evaluate(() => KF.auth.login(1, '1234'));
  for (let i = 0; i < 2; i++) {
    await expect(page.locator('#trade-note[open]')).toBeVisible();
    await fitsWindow('#trade-note', `load-time notice ${i + 1}`);
    await expectOnScreen(page, page.locator('#trade-note .tn-foot .btn').last(), `notice ${i + 1}: button`);
    await tap(page.locator('#trade-note .tn-foot .btn').last());
  }
  const inWindow = async (what) => {
    await fitsWindow('#trade-dialog', what);
    await expectOnScreen(page, page.locator('#tr-close'), `${what}: close`);
  };
  await tap(page.locator('#tab-album'));
  await tap(page.locator('#col-football [data-trade-open]'));
  await expect(page.locator('#tr-body .tr-how')).toBeVisible();
  await inWindow('general');
  await tap(page.locator('#tr-tab-friends'));
  await expect(page.locator('#tr-body button.tr-row').first()).toBeVisible();
  await inWindow('friends');
  await tap(page.locator('#tr-body [data-k="x3"]'));
  await expect(page.locator('#tr-body .tr-group').first()).toBeVisible();
  await inWindow('room');
  await tap(page.locator('#tr-body .tr-danger'));
  await inWindow('close sheet');
  await expectOnScreen(page, page.locator('#tr-sheet .sheet-acts .btn-gold'), 'close sheet: confirm');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('#trade-dialog')).toBeHidden();
  await page.evaluate(() => {
    const c = KF.CARDS.filter((x) => x.cat === 'common')[20].id;
    KF.giveCard(c);
    KF.giveCard(c);
    window.__album.openDetail(c, 'football');
  });
  await tap(page.locator('#detail-trade'));
  await expect(page.locator('#deal-panel [data-k="g"]')).toBeVisible();
  await fitsWindow('#card-dialog', 'card where-to panel');
  await expectOnScreen(page, page.locator('#deal-panel [data-k="back"]'), 'where-to: back');
});

// column-math v2 (.pi/plan-column-math-2.md «UI»: 1280×650 no page scroll in play): the problem builder, the problem's
// column under its text (with and without the 🇺🇦 translation), the 10/100/1000 buttons, a words task.
for (const [w, hgt] of [
  [1366, 657],
  [1280, 650],
]) {
  test(`column-math v2 at ${w}×${hgt}: problem build + column with the text, m10 factor buttons and words fit`, async ({ page, tap }) => {
    await page.setViewportSize({ width: w, height: hgt });
    await fixRounds(page, { prob: PROB, m10: [M10[2], M10[4]] });
    await open(page, '/games/column-math/');
    await tap(page.locator('#modes .mode[data-mode="prob"]'));
    await tap(page.locator('#start'));
    await expect(page.locator('#build')).toBeVisible();
    await expectFits(page, 'problem build');
    await expectOnScreen(page, page.locator('#prompt-es'), 'problem text at the build');
    await expectOnScreen(page, page.locator('#ops .op-btn[data-op="×"]'), 'sign buttons');
    await expectOnScreen(page, page.locator('#check'), 'check at the build');
    await tap(page.locator('#ua-btn'));
    await expect(page.locator('#prompt-ua')).toBeVisible();
    await expectFits(page, 'problem build + 🇺🇦');
    await expectOnScreen(page, page.locator('#check'), 'check at the build + 🇺🇦');
    // 5000 − 1234 → the column under the text (the translation still open)
    await tap(page.locator('#prompt-es .chip[data-n="5000"]'));
    await tap(page.locator('#ops .op-btn[data-op="-"]'));
    await tap(page.locator('#prompt-es .chip[data-n="1234"]'));
    await tap(page.locator('#check'));
    await expect(page.locator('#column')).toBeVisible();
    await expect(page.locator('#build')).toBeHidden();
    await expectFits(page, 'problem column + 🇺🇦');
    await expectOnScreen(page, page.locator('#prompt-es'), 'problem text above the column');
    await expectOnScreen(page, page.locator('#column .cell.ans[data-i="4"]'), 'the top answer cell');
    await expectOnScreen(page, page.locator('#check'), 'check at the column');
    await tap(page.locator('#ua-btn'));
    await expectFits(page, 'problem column');
    for (const d of [6, 6, 7, 3]) await tap(page.locator(`#keypad [data-key="${d}"]`));
    await tap(page.locator('#check'));
    await expect(page.locator('#answer')).toBeVisible();
    await expectFits(page, 'answer sentence');
    await expectOnScreen(page, page.locator('#next'), 'next after the answer');

    await open(page, '/games/column-math/');
    await tap(page.locator('#modes .mode[data-mode="m10"]'));
    await expectFits(page, 'intro with the modes');
    await expectOnScreen(page, page.locator('#start'), 'start');
    await tap(page.locator('#start'));
    await expect(page.locator('#choices')).toBeVisible();
    await expectFits(page, 'm10 factor');
    await expectOnScreen(page, page.locator('#choices .choice[data-value="1000"]'), 'the 1000 button');
    await tap(page.locator('#choices .choice[data-value="1000"]'));
    await tap(page.locator('#choices .choice[data-value="10"]'));
    await expect(page.locator('#feedback')).toHaveClass(/\bsolve\b/);
    await expectFits(page, 'm10 factor solution');
    await expectOnScreen(page, page.locator('#next'), 'next after the factor solution');
    await tap(page.locator('#next'));
    await expect(page.locator('#m10 .m10-es')).toHaveText('doce veces cien');
    await tap(page.locator('#ua-btn'));
    await expectFits(page, 'm10 words + 🇺🇦');
    await expectOnScreen(page, page.locator('#m10-field'), 'the answer field');
    await expectOnScreen(page, page.locator('#check'), 'check at words');
  });
}

// english-bedroom (.pi/plan-english-bedroom.md «UI»: no page scroll at 1280×650 in play): guess ask (mic, tiles open, a long
// chat), guess answer, sorry (mic, options open) fit before the answer, and «next» is on screen after it. `afterAnswer` collects
// the page scroll after each answer (checked by the second test).
const ebNoScroll = async (page, tap, afterAnswer) => {
  await fakeSpeech(page);
  await open(page, '/games/english-bedroom/');
  await ebQuiet(page);
  const task = (ok) =>
    page.evaluate((src) => {
      const f = new Function(`return ${src}`)();
      for (const s of EB_CONTENT.stations) for (const t of s.tasks) if (f(t)) return { ...t, station: s.id };
      return null;
    }, ok.toString());
  const play = async (t) => page.evaluate((x) => __eb.play([x]), t);
  const next = page.locator('#feedback .fb-actions .btn').first();

  // guess, ask: a long chat (6 questions), the tiles open, then the guess
  await play(await task((t) => t.type === 'guessRoom' && t.role === 'ask' && t.set === 'random'));
  await expect(page.locator('#work .eb-rcard')).toHaveCount(4);
  await expectFits(page, 'guess ask');
  for (const q of ['Is there a bed?', 'Is there a rug?', 'Are there lights?', 'Is there lights?', 'Are there photos?', 'Is there a chair?'])
    await ebSpeak(page, tap, q);
  await tap(page.locator('#eb-alt-btn'));
  await expect(page.locator('#eb-alt')).toBeVisible();
  await expectFits(page, 'guess ask: a long chat + the tiles');
  await expectOnScreen(page, page.locator('#eb-ask'), 'guess ask: the ask button');
  await expectOnScreen(page, page.locator('#eb-chips .eb-chip').last(), 'guess ask: the last tile');
  await expectOnScreen(page, page.locator('#eb-log .eb-b').last(), 'guess ask: the last chat line');
  await playAsk(page, tap);
  await expectOnScreen(page, next, 'guess ask: next');
  afterAnswer.push(['guess ask', await overflow(page)]);

  // guess, answer: the 2×2 buttons
  await play(await task((t) => t.type === 'guessRoom' && t.role === 'answer' && t.set === 'random'));
  await expect(page.locator('#eb-answers button')).toHaveCount(4);
  await expectFits(page, 'guess answer');
  await expectOnScreen(page, page.locator('#eb-answers button').last(), 'guess answer: the last short answer');
  await playAnswer(page, tap, { voice: false });
  await expectOnScreen(page, next, 'guess answer: next');
  afterAnswer.push(['guess answer', await overflow(page)]);

  // sorry: the mic, then the options open
  await play(await task((t) => t.type === 'sorry' && t.role === 'A'));
  await sorryTurn(page);
  await expectFits(page, 'sorry');
  await expectOnScreen(page, page.locator('#eb-mic'), 'sorry: the mic');
  await tap(page.locator('#eb-alt-btn'));
  await expectFits(page, 'sorry + options');
  await expectOnScreen(page, page.locator('#eb-lines .eb-line').last(), 'sorry: the last option');
  await playSorry(page, tap, { voice: false });
  await expectOnScreen(page, next, 'sorry: next');
  afterAnswer.push(['sorry', await overflow(page)]);
};

for (const [w, hgt] of [
  [1366, 657],
  [1280, 650],
]) {
  test(`english-bedroom at ${w}×${hgt}: guess ask / answer and sorry fit before the answer; next on screen after it`, async ({
    page,
    tap,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: w, height: hgt });
    await ebNoScroll(page, tap, []);
  });

  // Regression: the feedback bar of the speaking tasks shrinks the task instead of pushing the page (was ~50–60 px of scroll).
  test(`english-bedroom at ${w}×${hgt}: no page scroll after the answer of guess ask / answer and sorry`, async ({ page, tap }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: w, height: hgt });
    const afterAnswer = [];
    await ebNoScroll(page, tap, afterAnswer);
    expect(afterAnswer).toHaveLength(3);
    expect(
      afterAnswer.filter(([, px]) => px > 2),
      'page scroll after the answer',
    ).toEqual([]);
  });
}

// Star Wars (.pi/plan-starwars.md «Lane D»): the galactic pack dialog (sealed, front, back, summary) and the big two-sided
// card (front, back) stay inside short laptop windows with their main buttons on screen.
for (const [w, hgt] of [
  [1366, 657],
  [1280, 650],
]) {
  test(`starwars ${w}×${hgt}: pack dialog and big card fit, main buttons on screen`, async ({ page, tap }) => {
    await page.setViewportSize({ width: w, height: hgt });
    const fitsWindow = async (sel, what) => {
      await page.waitForTimeout(150);
      const box = await page.locator(sel).boundingBox();
      expect(box.y, `${what}: top`).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, `${what}: bottom`).toBeLessThanOrEqual(hgt);
      expect(box.x + box.width, `${what}: right`).toBeLessThanOrEqual(w);
    };
    await open(page, '/');
    await page.evaluate(() => window.__album.setCol('starwars'));
    await tap(page.locator('#tab-album'));
    await tap(page.locator('#sw-open-pack'));
    await expect(page.locator('#pack-dialog')).toHaveAttribute('data-col', 'starwars');
    await fitsWindow('#pack-dialog', 'sealed pack');
    await expectOnScreen(page, page.locator('#pack-hit'), 'sealed pack: the pack');
    for (let i = 0; i < 6 && (await page.evaluate(() => window.__album.pack.phase)) !== 'front'; i++) {
      await page.waitForFunction(() => !window.__album.pack?.busy);
      if ((await page.evaluate(() => window.__album.pack.phase)) !== 'front') await tap(page.locator('#pack-hit'));
    }
    await page.waitForFunction(() => window.__album.pack.phase === 'front' && !window.__album.pack.busy);
    await fitsWindow('#pack-dialog', 'revealed card (front)');
    await expectOnScreen(page, page.locator('#pack-next'), 'front: next');
    await expectOnScreen(page, page.locator('#pack-flip'), 'front: flip');
    await tap(page.locator('#pack-flip'));
    await expect(page.locator('#pack-hit')).toHaveAttribute('data-side', 'back');
    await fitsWindow('#pack-dialog', 'revealed card (back)');
    await expectOnScreen(page, page.locator('#pack-zoom-btn'), 'back: magnifier');
    await expectOnScreen(page, page.locator('#pack-next'), 'back: next');
    await tap(page.locator('#pack-skip'));
    await expect(page.locator('#pack-summary')).toBeVisible();
    await fitsWindow('#pack-dialog', 'summary');
    await expectOnScreen(page, page.locator('#pack-done'), 'summary: done');
    await expectOnScreen(page, page.locator('#pack-again'), 'summary: buy again');
    await tap(page.locator('#sum-cards .sum-card').first());
    await expect(page.locator('#card-dialog')).toHaveAttribute('data-col', 'starwars');
    await fitsWindow('#card-dialog', 'big card (front)');
    await expectOnScreen(page, page.locator('#detail-flip'), 'big card: flip');
    await expectOnScreen(page, page.locator('#detail-close'), 'big card: close');
    await tap(page.locator('#detail-flip'));
    await expect(page.locator('#detail-card')).toHaveAttribute('data-side', 'back');
    await fitsWindow('#card-dialog', 'big card (back)');
    await expectOnScreen(page, page.locator('#detail-zoom'), 'big card back: magnifier');
    // a duplicate: the sell / exchanger buttons join the card
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      const id = window.KF_STARWARS[0].id;
      KF.get().starwars[id] = 3;
      KF.addCoins(0);
      window.__album.openDetail(id, 'starwars');
    });
    await expect(page.locator('#detail-sell')).toBeVisible();
    await fitsWindow('#card-dialog', 'big card with a duplicate');
    await expectOnScreen(page, page.locator('#detail-sell'), 'duplicate: sell');
    await expectOnScreen(page, page.locator('#detail-trade'), 'duplicate: exchanger');
    await expectOnScreen(page, page.locator('#detail-flip'), 'duplicate: flip');
  });
}
