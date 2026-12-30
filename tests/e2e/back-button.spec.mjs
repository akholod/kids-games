// KG-24: the one way back of every page, `a.kf-back` in the header (shared/kf-ui.js: KFUI.setBack and the leave question).
// Expected values: .pi/plan-restyle.md («Contract») and .pi/plan-round-purse.md (coins of a round are lost when it is left, the wallet
// never moves). More of the leave dialog of a simple game (words, Esc, empty purse, reload): round-purse.spec.mjs.
import {
  test,
  expect,
  open,
  coins,
  purse,
  openRound,
  budgetUnits,
  backButton,
  leaveDialog,
  notDouble,
  readableSigns,
  TO_SCHOOL,
} from './helpers.mjs';
import {
  answerCurrentTask,
  chooseTables,
  examPlayer,
  playGoalkeeperMatch,
  playMathSession,
  simonInput,
  solveMathTask,
  startSimon,
  unitPage,
} from './drivers.mjs';

// ---------- what is asked, and how often ----------

/** Every question of the page is written down, also over a navigation: ids or classes of the dialogs that were opened. */
const watchQuestions = (page) =>
  page.addInitScript(() => {
    const show = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () {
      const list = JSON.parse(sessionStorage.getItem('test-asked') || '[]');
      sessionStorage.setItem('test-asked', JSON.stringify([...list, this.id || this.className]));
      return show.call(this);
    };
    window.confirm = () => {
      throw new Error('the browser itself asks');
    };
  });
const asked = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('test-asked') || '[]'));
const forget = (page) => page.evaluate(() => sessionStorage.removeItem('test-asked'));
const openDialogs = (page) => page.locator('dialog[open]');
const isSchool = async (page) => {
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#tab-games')).toBeVisible(); // helpers.mjs keeps the old list for this spec
};
const expectToSchool = async (page, lang = 'uk') => {
  await expect(backButton(page)).toHaveAccessibleName(TO_SCHOOL[lang]);
  await expect(backButton(page)).toHaveAttribute('href', '../../');
};

const sp = examPlayer('__sp');

/** Rounds with coins in the purse: how to get there, which dialog asks, where «leave» leads. */
const ROUNDS = {
  'a simple game (penalty)': {
    slug: 'penalty-multiply',
    dialog: 'ask kf-leave',
    async play(page, tap) {
      await chooseTables(page, [7]);
      await tap(page.locator('#start'));
      for (let i = 0; i < 3 && (await purse(page)) < 1; i++) {
        const [a, b] = (await page.textContent('#question')).match(/\d+/g).map(Number);
        await tap(page.locator(`#goal button[data-value="${a * b}"]`));
        await tap(page.locator('#feedback button'));
      }
    },
  },
  'a station of a school unit': {
    slug: 'sociales-planeta',
    dialog: 'quit-dlg',
    hub: true,
    held: true,
    async play(page, tap) {
      await page.evaluate(() => __sp.startStation('curiosidades'));
      await answerCurrentTask(page, tap);
      await tap(page.locator('#feedback .fb-actions .btn').first());
    },
  },
  'the exam of a school unit': {
    slug: 'sociales-planeta',
    dialog: 'quit-dlg',
    hub: true,
    async play(page, tap) {
      await tap(page.locator('#exam-btn'));
      await sp.answerTask(page, tap);
      await sp.next(page, tap);
    },
  },
  'a training of math-exam': {
    slug: 'math-exam',
    dialog: 'ask kf-leave',
    hub: true,
    held: true,
    async play(page, tap) {
      await tap(page.locator('#stations .station').first().locator('.level').first());
      await solveMathTask(page, tap);
      await tap(page.locator('#feedback button').first());
    },
  },
};

for (const [name, { slug, dialog, hub, held, play }] of Object.entries(ROUNDS))
  test(`money: back out of ${name}: asked once, «stay» changes nothing, «leave» loses the purse and leads to the ${hub ? 'stations' : 'school'}`, async ({
    page,
    tap,
  }) => {
    await watchQuestions(page);
    await open(page, `/games/${slug}/`);
    const wallet = await coins(page);
    await play(page, tap);
    const round = await openRound(page);
    expect(round.coins).toBeGreaterThanOrEqual(1);
    expect(round.slug).toBe(slug);
    await forget(page);
    const url = page.url();
    const task = () => page.evaluate(() => document.querySelector('#play').innerText);
    const before = await task();

    // stay, with both ways to say it
    for (const [i, stay] of [() => tap(openDialogs(page).locator('[data-no], #quit-no')), () => page.keyboard.press('Escape')].entries()) {
      await tap(backButton(page));
      await expect(openDialogs(page)).toHaveCount(1);
      await expect(openDialogs(page)).toBeVisible();
      await stay();
      await expect(openDialogs(page)).toHaveCount(0);
      expect(await asked(page), 'one press = one question').toEqual(Array(i + 1).fill(dialog));
      expect(page.url()).toBe(url);
      expect(await openRound(page), 'the same round, the same purse').toEqual(round);
      expect(await task(), 'the same task').toBe(before);
      expect(await coins(page)).toBe(wallet);
    }

    // two quick presses: still one question, and one answer is enough
    await backButton(page).evaluate((a) => {
      a.click();
      a.click();
    });
    await expect(openDialogs(page)).toHaveCount(1);
    await tap(openDialogs(page).locator('[data-no], #quit-no'));
    await expect(openDialogs(page)).toHaveCount(0);
    expect(await openRound(page)).toEqual(round);
    await forget(page);

    // leave
    await tap(backButton(page));
    await tap(openDialogs(page).locator('[data-yes], #quit-yes'));
    if (hub) {
      await expect(page.locator('#hub')).toBeVisible();
      await expect(page.locator('#play')).toBeHidden();
      expect(page.url()).toBe(url);
      await expectToSchool(page);
      expect(await openRound(page)).toBeNull();
      expect(await coins(page)).toBe(wallet);
      await notDouble(page);
      await tap(backButton(page)); // the same button, now without a question
    }
    await isSchool(page);
    expect(await asked(page), 'asked once for all of it').toEqual([dialog]);
    expect(await openRound(page)).toBeNull();
    expect(await coins(page)).toBe(wallet);
    if (held) expect(await budgetUnits(page, slug), 'a round that pays at its end has used no budget').toBe(0);
  });

test('money: Ctrl + click and the middle button open the school in another tab, the round goes on', { tag: '@laptop' }, async ({
  page,
  tap,
  context,
}) => {
  await watchQuestions(page);
  for (const { slug, play } of [ROUNDS['a simple game (penalty)'], ROUNDS['a station of a school unit']]) {
    await open(page, `/games/${slug}/`);
    const wallet = await coins(page);
    await play(page, tap);
    const round = await openRound(page);
    expect(round.coins).toBeGreaterThanOrEqual(1);
    await forget(page);
    const url = page.url();
    for (const press of [{ modifiers: ['ControlOrMeta'] }, { button: 'middle' }]) {
      const [tab] = await Promise.all([context.waitForEvent('page'), backButton(page).click(press)]);
      await expect(tab).toHaveURL(/\/$/);
      await tab.close();
      expect(page.url()).toBe(url);
      expect(await asked(page), JSON.stringify(press)).toEqual([]);
      expect(await openRound(page), JSON.stringify(press)).toEqual(round);
      expect(await coins(page)).toBe(wallet);
      await expect(page.locator('#play')).toBeVisible();
    }
  }
});

test('nothing in the purse: a unit does not ask before the first answer; later only about the round, not about coins', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await watchQuestions(page);
  await open(page, '/games/sociales-planeta/');
  await page.evaluate(() => __sp.startStation('curiosidades'));
  await tap(backButton(page));
  await expect(page.locator('#hub')).toBeVisible();
  expect(await asked(page)).toEqual([]);

  await page.evaluate(() => __sp.startStation('curiosidades'));
  await answerCurrentTask(page, tap, { wrong: true });
  expect(await purse(page)).toBe(0);
  await notDouble(page);
  await tap(backButton(page));
  await expect(page.locator('#quit-dlg')).toBeVisible(); // the record of the station, as before KG-24
  await expect(page.locator('#quit-purse')).toBeHidden();
  await tap(page.locator('#quit-yes'));
  await expect(page.locator('#hub')).toBeVisible();

  // math-exam has no such question: straight to its stations
  await open(page, '/games/math-exam/');
  await forget(page);
  await tap(page.locator('#stations .station').first().locator('.level').first());
  await tap(backButton(page));
  await expect(page.locator('#hub')).toBeVisible();
  expect(await asked(page)).toEqual([]);
});

// ---------- the screens that take the button ----------

/** The words on the sign (readableSigns() before the page opens). */
const signOf = (page) =>
  page.evaluate(() => {
    const sign = document.querySelector('.kf-board .kf-sign');
    return (sign?.querySelector('canvas')?.dataset.words ?? sign?.textContent ?? '').toLocaleUpperCase('uk');
  });

/** Opens a screen of the page, checks the button and the sign, and leaves by the button, by its key and by Esc. */
const expectWayOut = async (page, { enter, on, label, home, opener, title }) => {
  await expectToSchool(page);
  const sign = await signOf(page);
  expect(sign).not.toBe('');
  const url = page.url();
  for (const [how, leave] of [
    ['a press', () => backButton(page).click()],
    [
      'Enter on it',
      async () => {
        await backButton(page).focus();
        await page.keyboard.press('Enter');
      },
    ],
    ['Esc', () => page.keyboard.press('Escape')],
  ]) {
    if (opener) {
      await page.locator(opener).focus();
      await page.keyboard.press('Enter');
    } else await enter();
    await expect(page.locator(on), how).toBeVisible();
    await expect(backButton(page), how).toHaveAccessibleName(label);
    if (title) await expect.poll(() => signOf(page), { message: `${how}: the sign names the screen` }).toBe(title);
    await leave();
    await expect(page.locator(home), how).toBeVisible();
    await expect(page.locator(on), how).toBeHidden();
    expect(page.url(), how).toBe(url);
    await expectToSchool(page);
    await expect.poll(() => signOf(page), { message: `${how}: the title of the page is back` }).toBe(sign);
    if (opener) await expect(page.locator(opener), `${how}: the focus`).toBeFocused();
    await notDouble(page);
  }
};

test('a unit: the button leads out of a round, a reading and the mistakes, and then to the school again', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  const { startFromIntro } = unitPage('LE_CONTENT', '__le');
  await readableSigns(page);
  await open(page, '/games/lengua-mundo/');
  const withText = await page.evaluate(() => LE_CONTENT.stations.find((s) => s.text).id);
  const hub = { home: '#hub', label: 'Volver' };
  await expectWayOut(page, { ...hub, on: '#play', enter: () => page.evaluate((id) => __le.startStation(id), withText) });
  await expectWayOut(page, { ...hub, on: '#read-screen', enter: () => startFromIntro(page, tap, withText) });
  await expectWayOut(page, { ...hub, on: '#mistakes', label: 'Назад', opener: '#mistakes-btn', title: 'МОЇ ПОМИЛКИ' });

  // the finish screen is not a screen of its own way: the button is the school's
  const le = examPlayer('__le');
  await page.evaluate((id) => __le.startStation(id), withText);
  await expect(backButton(page)).toHaveAccessibleName('Volver');
  await le.playSession(page, tap);
  await expect(page.locator('#finish')).toBeVisible();
  await expectToSchool(page);
  await tap(backButton(page));
  await isSchool(page);
});

test('the mistakes opened by their address (?fallos): the button leads to the stations, then to the school', { tag: '@laptop' }, async ({
  page,
}) => {
  for (const slug of ['sociales-planeta', 'math-exam']) {
    await page.goto(`/games/${slug}/?parent&fallos`);
    await expect(page.locator('#mistakes')).toBeVisible();
    await expect(backButton(page)).toHaveAccessibleName('Назад');
    await backButton(page).click();
    await expect(page.locator('#hub')).toBeVisible();
    await expectToSchool(page);
    await notDouble(page);
    await backButton(page).click();
    await isSchool(page);
  }
});

test('a double press on the button leaves only the screen, not the page', { tag: '@laptop' }, async ({ page }) => {
  for (const [slug, enter, home] of [
    ['sociales-planeta', () => page.evaluate(() => __sp.startStation('curiosidades')), '#hub'],
    ['sociales-planeta', () => page.locator('#mistakes-btn').click(), '#hub'],
    ['math-exam', () => page.locator('#stations .level').first().click(), '#hub'],
    ['goalkeeper', () => page.locator('#start-screen [data-shop]').click(), '#start-screen'],
  ]) {
    await open(page, `/games/${slug}/`);
    const url = page.url();
    await enter();
    await expect(page.locator(home)).toBeHidden();
    await backButton(page).click();
    await page.waitForTimeout(120);
    await backButton(page).click();
    await page.waitForTimeout(500);
    expect(page.url(), slug).toBe(url);
    await expect(page.locator(home), slug).toBeVisible();
    await backButton(page).click(); // later it is a press of its own
    await isSchool(page);
  }
});

test('Enter on the button after an answer is the way out, not «next»', { tag: '@laptop' }, async ({ page, tap }) => {
  const enter = async () => {
    await backButton(page).focus();
    await page.keyboard.press('Enter');
  };
  await open(page, '/games/math-exam/');
  await page.locator('#stations .level').first().click();
  await solveMathTask(page, tap);
  await expect(page.locator('#feedback button').first()).toBeVisible();
  await enter();
  await expect(leaveDialog(page), 'math-exam').toBeVisible();

  await open(page, '/games/coach-simon/');
  await startSimon(page, tap, { mode: 'commands', level: 'rookie' });
  await simonInput(page);
  await expect(page.locator('#feedback button')).toBeVisible({ timeout: 15_000 }); // no answer = a goal, then «next»
  await enter();
  await isSchool(page); // nothing in the purse, no question

  // the first lesson opens by itself: Enter elsewhere starts the match
  await open(page, '/games/goalkeeper/');
  await page.locator('#start-btn').click();
  await expect(page.locator('#lesson-screen')).toBeVisible();
  await enter();
  await expect(page.locator('#start-screen')).toBeVisible();
  await expect(page.locator('#match-screen')).toBeHidden();
});

test('math-exam and goalkeeper: a training, the mistakes, the lesson and the shop give the button back', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  test.setTimeout(90_000);
  await readableSigns(page);
  await open(page, '/games/math-exam/');
  const level = page.locator('#stations .station').first().locator('.level').first();
  await expectWayOut(page, { home: '#hub', on: '#play', label: 'Назад', enter: () => level.click() });
  await level.click();
  await playMathSession(page, tap, 'uk');
  await expect(page.locator('#finish')).toBeVisible();
  await expectToSchool(page); // the end of a training: the school's again
  await page.locator('#hub-btn').click();
  await expect(page.locator('#hub')).toBeVisible();
  await expectWayOut(page, { home: '#hub', on: '#mistakes', label: 'Назад', opener: '#mistakes-btn', title: 'МОЇ ПОМИЛКИ' });

  await open(page, '/games/goalkeeper/');
  const start = { home: '#start-screen', label: 'Назад' };
  await expectWayOut(page, { ...start, on: '#lesson-screen', opener: '#lesson-btn', title: 'УРОК ТІБО' });
  await expectWayOut(page, { ...start, on: '#shop-screen', opener: '#start-screen [data-shop]', title: 'РУКАВИЦІ' });

  await playGoalkeeperMatch(page, tap);
  await expect(page.locator('.kf-toast')).toHaveCount(0, { timeout: 15_000 });
  await expectWayOut(page, { ...start, home: '#end-screen', on: '#shop-screen', opener: '#end-screen [data-shop]', title: 'РУКАВИЦІ' });
});

test('es: «Al cole», and the words of the screens', { tag: '@laptop' }, async ({ page }) => {
  await open(page, '/games/sociales-planeta/', { lang: 'es' });
  await expectToSchool(page, 'es');
  await page.locator('#mistakes-btn').click();
  await expect(backButton(page)).toHaveAccessibleName('Volver');
  await backButton(page).click();
  await expectToSchool(page, 'es');
});
