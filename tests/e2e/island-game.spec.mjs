// «Острів знань», games/island/ (?parent only): the way of the game — first visit, wishes, a really played round, reward, building, saving.
// Requirement: .pi/plan-island-1.md. The engine and both views: island.spec.mjs; the rules and the merge: tests/unit/island-*.test.mjs.
// The words of the leave question without data-kf-round: tests/unit/island-words.test.mjs.
// Proving red: KF_E2E_SWAP='games/island/game.js=/tmp/x.js' (helpers.mjs).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, coins, purse, openRound, leaveDialog, pursePill, expectNoCyrillic } from './helpers.mjs';
import { examPlayer } from './drivers.mjs';
import { routeGames } from './school-helpers.mjs';

const NOW = '2026-12-28T12:00:00Z';
const TODAY = NOW.slice(0, 10);
const WALLET = 100; // the sandbox starts with it
const MIDDLE = 7; // of the first land, 15 × 15: grass up to 5.7 cells from it, sand up to 6.9, then the sea

test.beforeEach(({ page }) => page.clock.setFixedTime(new Date(NOW))); // the timers still run

// ---------- a saved town ----------

/** The family of h7 wants a road, then books, then water (an order made from the id, tests/unit/island-town.test.mjs). */
const STREET = { h7: 'house:0:0:0', w1: 'road:0:1:0' };
const THANKED = { 'h7:road': 1 };
const save = (things = {}, more = {}) => ({ v: 1, things, offers: {}, thanked: {}, levels: {}, days: {}, ...more });
/** Only mathematics was played: «play» starts a round at once. */
const MATH = { mistakes: { 'column-math': { days: { '2026-12-26': { 'mul-7': { r: 0, s: 0, w: 1, lw: 9 } } }, ex: {} } } };

/** Opens the island of a child with this saved town and progress. */
const openIsland = async (page, { island, progress = {}, query = '&view=2d' } = {}) => {
  await page.addInitScript(
    ([key, text]) => {
      if (text && !sessionStorage.getItem(key)) sessionStorage.setItem(key, text);
    },
    [
      'kf-progress-test',
      island || progress.mistakes
        ? JSON.stringify({ v: 1, coins: WALLET, ...progress, gameData: { ...progress.gameData, ...(island ? { island } : {}) } })
        : '',
    ],
  );
  await page.goto(`/games/island/?parent${query}`);
  await ready(page);
};
const ready = async (page) => {
  await expect(isl(page)).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await still(page);
};
const reload = async (page) => {
  await page.reload();
  await ready(page);
};

const isl = (page) => page.locator('#isl');
const main = (page) => page.locator('#isl-main');
const hint = (page) => page.locator('#isl-hint');
const tile = (page, thing) => page.locator(`#isl-shelf .isl-tile[data-thing="${thing}"]`);
const bubble = (page, house, need) => page.locator(`button.isl-bubble[data-house="${house}"][data-need="${need}"]`);
const cards = (page) => page.locator('#isl-offer .isl-card');
const mode = (page, name) => expect(isl(page)).toHaveAttribute('data-mode', name, { timeout: 15_000 });

const still = (page) => page.waitForFunction(() => KFIsland.view?.still());
/** A number that stands for the drawn island itself, without anything that lies over it. */
const painted = (page) =>
  page.evaluate(() => {
    let hash = 0;
    for (const letter of document.querySelector('.isl-canvas').toDataURL()) hash = (Math.imul(hash, 31) + letter.charCodeAt(0)) | 0;
    return hash;
  });
/** A quarter turn is really drawn: the view does not sleep any more. It is turned back. */
const expectAwake = async (page, tap, when) => {
  await still(page);
  const before = await painted(page);
  await tap(page.locator('#isl-left'));
  await expect.poll(() => painted(page), when).not.toBe(before);
  await tap(page.locator('#isl-right'));
  await still(page);
};
/** What is really saved, not what the page remembers. */
const saved = (page) => page.evaluate(() => JSON.parse(JSON.stringify(KF.gameData('island'))));
const things = async (page) => (await saved(page)).things ?? {};
const hand = (page) =>
  page.evaluate(
    () => KFIsland.hand && { id: KFIsland.hand.id, thing: KFIsland.hand.thing, turn: KFIsland.hand.turn, from: KFIsland.hand.from },
  );
const at = (x, y) => ({ x: MIDDLE + x, y: MIDDLE + y });
/** The point of a cell given from the middle; nothing of the page lies over it. */
const pointOf = async (page, x, y) => {
  await still(page);
  const [point, over] = await page.evaluate(
    (cell) => {
      const p = KFIsland.view.screenOf(cell);
      return [p, document.elementFromPoint(p.x, p.y)?.className];
    },
    at(x, y),
  );
  expect(over, `over the cell ${x},${y}`).toBe('isl-canvas');
  return point;
};
const press = async (page, hasTouch, x, y) => {
  const p = await pointOf(page, x, y);
  if (hasTouch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
};
const dragTo = async (page, from, x, y) => {
  const box = await from.boundingBox();
  const to = await pointOf(page, x, y);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
};
/** «kind:x:y:turn» → its place. */
const place = (value) => {
  const [thing, x, y] = value.split(':');
  return { thing, x: Number(x), y: Number(y) };
};
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ---------- a round, really answered ----------

/** The tasks of the round are known to the page only: round.js is served with one more line that shows them to the test. */
const showTasks = async (page) => {
  const swap = (process.env.KF_E2E_SWAP || '').split(',').find((p) => p.startsWith('shared/mixer/round.js='));
  const source = fs.readFileSync(
    swap ? swap.split('=')[1] : fileURLToPath(new URL('../../shared/mixer/round.js', import.meta.url)),
    'utf8',
  );
  const line = 'const tasks = [...items];';
  expect(source, 'the list of tasks in shared/mixer/round.js').toContain(line);
  await page.route('**/shared/mixer/round.js', (r) =>
    r.fulfill({ contentType: 'text/javascript', body: source.replace(line, `${line} window.__tasks = tasks;`) }),
  );
};
const player = examPlayer('__isl');
const math = (page, selector) => page.locator(`.mix-math ${selector}`);
const type = async (page, tap, keyboard, keys) => {
  for (const k of keys)
    if (keyboard) await page.keyboard.press({ ok: 'Enter' }[k] ?? k);
    else await tap(math(page, `.mix-key[data-key="${k}"]`));
};
const answerMath = async (page, tap, task, { keyboard, wrong }) => {
  const digits = task.answerText.replace(/\D/g, '');
  const other = digits === '1' ? '2' : '1';
  if (task.kind === 'choice') {
    const labels = await math(page, '.choice').evaluateAll((els) => els.map((el) => el.lastChild.textContent));
    const right = labels.indexOf(task.answerText);
    expect(right, `«${task.answerText}» among ${labels}`).toBeGreaterThanOrEqual(0);
    const i = wrong ? (right + 1) % labels.length : right;
    if (keyboard) await page.keyboard.press(String(i + 1));
    else await tap(math(page, '.choice').nth(i));
    return;
  }
  if (task.kind === 'number') return type(page, tap, keyboard, wrong ? [other, 'ok'] : [...digits, 'ok']);
  if (task.kind === 'problem') {
    if (keyboard) await page.keyboard.press(task.op);
    else await tap(math(page, `[data-op="${task.op}"]`));
  }
  // a column is written from the units
  return type(page, tap, keyboard, wrong ? [other, 'ok'] : [...String(task.answer), 'ok'].reverse().slice(1).concat('ok'));
};
/** Plays the running round of 8 to its end; `right` = how many of the first answers are right. Returns the subjects of the tasks. */
const playRound = async (page, tap, { keyboard, right = 8 }) => {
  await mode(page, 'round');
  const subjects = [];
  for (let i = 0; i < 8; i++) {
    await expect(page.locator('.mix-count')).toHaveText(`${i + 1}/8`);
    await expect(page.locator('.mix-round')).not.toHaveClass(/is-answered/);
    const wrong = i >= right;
    const { subject, task } = await page.evaluate((n) => {
      const { subject, exam, math: m } = window.__tasks[n];
      if (!m) {
        document.querySelector('.mix-stage .work').id = 'work'; // for examPlayer
        window.__isl = {
          session: {
            task: exam.task,
            get answered() {
              return !!document.querySelector('.mix-round.is-answered');
            },
          },
        };
      }
      return { subject, task: m && { kind: m.kind, answer: m.answer, answerText: m.answerText, op: m.column?.op } };
    }, i);
    subjects.push(subject);
    if (task) await answerMath(page, tap, task, { keyboard, wrong });
    else await player.answerTask(page, tap, { keyboard, wrong });
    await expect(page.locator('.mix-round .feedback .fb'), `task ${i + 1}, ${subject}`).toHaveClass(wrong ? /\bmiss\b/ : /\bok\b/);
    expect(await coins(page), 'the wallet waits for the end').toBe(WALLET);
    if (keyboard) await page.keyboard.press('Enter');
    else await tap(page.locator('.mix-next'));
  }
  await mode(page, 'sheet');
  return subjects;
};
/** The id of the round that has just been played, by its roads: exactly four, in the bag. */
const roundId = async (page) => {
  const roads = Object.entries(await things(page)).filter(([id]) => /^r\w+-r\d$/.test(id));
  expect(roads.map(([id, kind]) => `${id.slice(-3)} ${kind}`).sort()).toEqual(['-r1 road', '-r2 road', '-r3 road', '-r4 road']);
  return roads[0][0].slice(0, -3);
};

// ---------- 1, 2: the first minutes ----------

test('while it is a beta, without ?parent: to the catalog, nothing is written', { tag: '@laptop' }, async ({ page }) => {
  await routeGames(page, { statuses: { island: 'beta' } }); // also after the release
  await page.goto('/');
  const before = await page.evaluate(() => {
    KF.addCoins(7);
    return localStorage.getItem('kf-progress-v1');
  });
  await page.goto('/games/island/').catch(() => {}); // the page leaves while it loads
  await page.waitForURL((url) => url.pathname === '/');
  await expect(page.locator('.game-card, .school-door').filter({ visible: true }).first()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('kf-progress-v1'))).toBe(before);
});

test('first visit: the house, the roads, the first wish; a reload keeps everything', async ({ page, tap }) => {
  await openIsland(page);
  expect(await hand(page)).toMatchObject({ id: 'start-house', thing: 'house', from: 'bag' });
  await expect(hint(page)).toHaveText('Постав дім для родини');
  await expect(main(page)).toHaveText('Поставити');
  expect(await things(page), 'the gift is not written until it is touched').toEqual({});

  await tap(main(page));
  expect(Object.keys(await things(page))).toEqual(['start-house']);
  expect(await hand(page)).toMatchObject({ thing: 'road', from: 'bag' });
  // it waits at the door already, so the line may speak of the road or of the joy it brings
  await expect(hint(page)).toHaveText(/Проведи дорогу до дому|Тут родина зрадіє!/);
  await expect(page.locator('span.isl-bubble.is-happy[data-house=start-house][data-need=road]')).toHaveCount(1);
  await expect(page.locator('.isl-held .isl-count')).toHaveText('4');

  await tap(main(page)); // the first road goes to the door by itself: the family says thanks
  await expect(hint(page)).toHaveText('Родина дякує!');
  await expect(hint(page)).toHaveClass(/is-good/);
  expect((await saved(page)).thanked).toEqual({ 'start-house:road': 1 });
  await expect(page.locator('.isl-held .isl-count')).toHaveText('3');
  for (let i = 0; i < 3; i++) await tap(main(page)); // a street: the next one is in the hand already
  expect(await hand(page)).toBeNull();
  await expect(isl(page)).toHaveAttribute('data-empty', '');

  const town = await saved(page);
  expect(Object.keys(town.things).sort()).toEqual(['start-house', 'start-road-1', 'start-road-2', 'start-road-3', 'start-road-4']);
  const [house, ...roads] = Object.keys(town.things)
    .sort()
    .map((id) => place(town.things[id]));
  expect(new Set([house, ...roads].map(({ x, y }) => `${x},${y}`)).size, 'each on its own cell').toBe(5);
  expect(roads.some((road) => far(road, house) === 1)).toBe(true);

  await expect(bubble(page, 'start-house', 'school')).toBeVisible();
  await expect(page.locator('.isl-bubble')).toHaveCount(1);
  await expect(main(page)).toHaveText('Грати');
  await expect(hint(page)).toHaveText('Зіграй раунд — і отримаєш будівлю');

  await reload(page);
  expect(await saved(page)).toEqual(town);
  expect(await page.evaluate(() => KFIsland.model.placed.length)).toBe(5);
  expect(await hand(page)).toBeNull();
  await expect(bubble(page, 'start-house', 'school')).toBeVisible({ timeout: 1000 });
});

// ---------- 3, 4, 5: rounds and rewards ----------

test('the whole loop: wish → round all right → coins, three cards → the building stands, thanks, the next wish', async ({
  page,
  tap,
  hasTouch,
}) => {
  test.slow();
  await showTasks(page);
  await openIsland(page, { island: save(STREET, { thanked: THANKED }) });
  await tap(bubble(page, 'h7', 'books'));
  await expect(page.locator('#isl-wish')).toHaveAttribute('data-need', 'books');
  await expect(page.locator('#isl-wish p')).toHaveText('Родина хоче бібліотеку');
  await expect(page.locator('#isl-wish-put'), 'no library in the bag').toHaveCount(0);
  await tap(page.locator('#isl-wish-play'));

  const subjects = await playRound(page, tap, { keyboard: !hasTouch });
  expect(subjects[0], 'the round begins with the subject of the wish').toBe('lengua');
  expect(new Set(subjects).size, `the others are mixed: ${subjects}`).toBeGreaterThan(1);

  // saved before it is shown
  const id = await roundId(page);
  const offered = (await saved(page)).offers[id].split(',');
  expect(offered).toHaveLength(3);
  await expect(page.locator('#isl-offer .isl-score')).toHaveText('Правильно: 8 з 8');
  await expect(page.locator('#isl-offer .kf-settle-amount')).toHaveText('+8 🪙');
  expect(await cards(page).evaluateAll((els) => els.map((el) => el.dataset.thing))).toEqual(offered);
  await expect(page.locator('#isl-offer .is-wanted')).toHaveCount(1);
  await expect(page.locator('#isl-offer .isl-card[data-thing=library]')).toHaveClass(/is-wanted/);
  const paid = await page.evaluate(() => {
    const { coins: wallet, earned, games } = KF.get();
    return JSON.parse(JSON.stringify({ wallet, earned, games: Object.keys(games) }));
  });
  expect(paid).toEqual({ wallet: WALLET + 8, earned: { [TODAY]: { island: 8 } }, games: ['island'] });
  expect(await openRound(page)).toBeNull();
  expect((await saved(page)).days).toEqual({ [TODAY]: { [id]: 1 } });

  await tap(cards(page).and(page.locator('[data-thing=library]')));
  expect(await hand(page)).toMatchObject({ id: `${id}-b-library`, thing: 'library', from: 'bag' });
  expect((await saved(page)).offers).toEqual({});
  await expect(page.locator('span.isl-bubble.is-happy[data-house=h7][data-need=books]')).toHaveCount(1);
  await still(page);
  const empty = await painted(page);
  await tap(main(page)); // it waits at a place near the family
  await expect.poll(() => painted(page), 'the building is drawn').not.toBe(empty);
  const town = await saved(page);
  const library = place(town.things[`${id}-b-library`]);
  expect(library.thing).toBe('library');
  expect(far(library, place(STREET.h7))).toBeLessThanOrEqual(4);
  expect(town.thanked).toEqual({ ...THANKED, 'h7:books': 1 });
  await expect(hint(page)).toHaveText('Родина дякує!');
  await expect(bubble(page, 'h7', 'water')).toBeVisible();
  await expect(page.locator('button.isl-bubble')).toHaveCount(1);
  await expect(tile(page, 'road').locator('.isl-count')).toHaveText('8'); // 4 of the gift + 4 of the round
  await expectAwake(page, tap, 'after the reward');

  await reload(page);
  await expect(bubble(page, 'h7', 'water'), 'no hearts first').toBeVisible({ timeout: 1000 });
  await page.waitForTimeout(400); // hearts would come with a line after 250 ms
  await expect(hint(page)).not.toHaveClass(/is-good/);
  expect(await saved(page)).toEqual(town);
  expect(await coins(page)).toBe(WALLET + 8);
});

test('es: a weak round, 4 of 8: a gift and four roads, no building, the day is not counted', { tag: '@laptop' }, async ({
  page,
  tap,
  hasTouch,
}) => {
  test.slow();
  await showTasks(page);
  await openIsland(page, { island: save(STREET, { thanked: THANKED }), progress: MATH, query: '&view=2d&lang=es' });
  await tap(main(page));
  await playRound(page, tap, { keyboard: !hasTouch, right: 4 });

  await expect(page.locator('#isl-gift .isl-score')).toHaveText('Aciertos: 4 de 8');
  await expect(page.locator('#isl-offer')).toHaveCount(0);
  await expectNoCyrillic(page, 'gift');
  const id = await roundId(page);
  const town = await saved(page);
  const gift = town.things[`${id}-g`];
  expect(['tree', 'bench', 'lantern', 'flag', 'flowers', 'fountain', 'statue', 'pitch', 'xmastree']).toContain(gift);
  await expect(page.locator('#isl-gift .isl-present')).toHaveAttribute('data-thing', gift);
  expect(Object.keys(town.things)).toHaveLength(2 + 4 + 1);
  expect([town.offers, town.days]).toEqual([{}, {}]);
  expect(await coins(page), 'the right answers are paid').toBe(WALLET + 4);

  await tap(page.locator('#isl-take'));
  await mode(page, 'island');
  await expect(tile(page, gift)).toBeVisible();
  await expect(tile(page, 'road').locator('.isl-count')).toHaveText('8');
  expect(await saved(page)).toEqual(town);
});

test('five buildings today: a gift although all is right', { tag: '@laptop' }, async ({ page, tap, hasTouch }) => {
  test.slow();
  await showTasks(page);
  const days = { [TODAY]: { a: 1, b: 1, c: 1, d: 1, e: 1 } };
  await openIsland(page, { island: save(STREET, { thanked: THANKED, days }), progress: MATH });
  await tap(main(page));
  await playRound(page, tap, { keyboard: !hasTouch });
  await expect(page.locator('#isl-gift .isl-score')).toHaveText('Правильно: 8 з 8');
  await expect(page.locator('#isl-gift .isl-words')).toHaveText('Нові будівлі — завтра. А це тобі зараз.');
  await roundId(page);
  const town = await saved(page);
  expect(town.offers).toEqual({});
  expect(town.days).toEqual(days);
});

/** Twelve roads in the bag, the four of the gift among them: a round brings no more. */
const TWELVE = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`w-${i}`, 'road']));
const FULL = { thanked: THANKED, levels: { 3: 1 } };

for (const { name, lang, more, right, title } of [
  { name: '300 buildings', lang: 'uk', more: ['c', 'church', 298], right: 8, title: 'Місто збудовано!' }, // + h7 and the house of the gift
  { name: '80 decorations and a weak round', lang: 'es', more: ['t', 'tree', 80], right: 4, title: '¡Ronda terminada!' },
])
  test(`${name}: the coins as always, but no building, no gift and no roads`, { tag: '@laptop' }, async ({ page, tap, hasTouch }) => {
    test.slow();
    const [letter, kind, count] = more;
    const things = { ...STREET, ...TWELVE, ...Object.fromEntries(Array.from({ length: count }, (_, i) => [`${letter}${i}`, kind])) };
    const start = save(things, FULL);
    await showTasks(page);
    await openIsland(page, { island: start, progress: MATH, query: `&view=2d&lang=${lang}` });
    await tap(main(page));
    await playRound(page, tap, { keyboard: !hasTouch, right });
    const sheet = page.locator('#isl-gift');
    await expect(sheet.locator('h2')).toHaveText(title);
    await expect(sheet.locator('.isl-score')).toContainText(String(right));
    await expect(sheet.locator('.isl-present, .isl-roads')).toHaveCount(0);
    await expect(sheet.locator('.isl-buttons button')).toHaveCount(1);
    await expect(page.locator('#isl-take')).toHaveText(lang === 'es' ? 'Seguir' : 'Далі');
    if (lang === 'es') await expectNoCyrillic(page, 'nothing to give');
    expect(await coins(page)).toBe(WALLET + right);
    expect(await saved(page)).toEqual(start);
    await tap(page.locator('#isl-take'));
    await mode(page, 'island');
    await expect(main(page)).toBeEnabled();
  });

// ---------- 6, 7: the offer and building ----------

test('an offer with buildings of a newer page only does not hold back the next one, and is not lost', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  const town = save(STREET, { thanked: THANKED, offers: { r1: 'moonbase,rocket', r2: 'shop,park,cafe' } });
  await openIsland(page, { island: town });
  expect(await cards(page).evaluateAll((els) => els.map((el) => el.dataset.thing))).toEqual(['shop', 'park', 'cafe']);
  await tap(cards(page).first());
  await tap(page.locator('#isl-drop'));
  await mode(page, 'island');
  await expect(main(page)).toHaveText('Грати');
  await expect(page.locator('#isl-offer')).toHaveCount(0);
  expect((await saved(page)).offers).toEqual({ r1: 'moonbase,rocket' });
});

test('an offer waits through a reload and is answered once', { tag: '@laptop' }, async ({ page, tap }) => {
  // the family of h3 wants food
  const start = save({ h3: 'house:0:0:0', w1: 'road:0:1:0' }, { thanked: { 'h3:road': 1 }, offers: { r7: 'house,shop,cafe' } });
  await openIsland(page, { island: start });
  const shown = () => cards(page).evaluateAll((els) => els.map((el) => `${el.dataset.thing}${el.matches('.is-wanted') ? ' wanted' : ''}`));
  const three = ['house', 'shop wanted', 'cafe wanted'];
  expect(await shown()).toEqual(three);
  await page.keyboard.press('Escape'); // no way past it
  expect(await shown()).toEqual(three);
  await reload(page);
  expect(await shown()).toEqual(three);
  expect(await saved(page)).toEqual(start);

  await tap(cards(page).nth(1));
  await mode(page, 'island');
  expect(await hand(page)).toMatchObject({ id: 'r7-b-shop', thing: 'shop' });
  await tap(page.locator('#isl-drop'));
  const after = { ...start, things: { ...start.things, 'r7-b-shop': 'shop' }, offers: {} };
  expect(await saved(page)).toEqual(after);
  await reload(page);
  await expect(page.locator('#isl-offer')).toHaveCount(0);
  await expect(tile(page, 'shop')).toBeVisible();
  expect(await saved(page)).toEqual(after);
});

test('an offer that came back after it was answered (a merge) is not asked again', { tag: '@laptop' }, async ({ page }) => {
  const town = save({ ...STREET, 'r7-b-shop': 'shop:3:-2:0' }, { thanked: THANKED, offers: { r7: 'house,shop,cafe' } });
  await openIsland(page, { island: town });
  await expect(page.locator('#isl-offer')).toHaveCount(0);
});

test('the open offer is answered on another device: the cards close, nothing is taken twice', { tag: '@laptop' }, async ({ page }) => {
  await openIsland(page, { island: save(STREET, { thanked: THANKED, offers: { r7: 'house,shop,cafe' } }) });
  await expect(cards(page)).toHaveCount(3);
  const answered = save({ ...STREET, 'r7-b-shop': 'shop:3:-2:0' }, { thanked: THANKED });
  await page.evaluate((town) => KF.gameData('island', town), answered);
  await expect(page.locator('#isl-offer')).toHaveCount(0);
  await mode(page, 'island');
  expect(await hand(page)).toBeNull();
  await expect(main(page)).toHaveText('Грати');
  expect(await saved(page)).toEqual(answered);
});

test('one offer answered on two devices: one building, the one that stands, else the smaller id', { tag: '@laptop' }, async ({ page }) => {
  const seen = () =>
    page.evaluate(() => [
      ...KFIsland.model.placed.map((p) => `${p.id} stands`),
      ...Object.values(KFIsland.bag)
        .flat()
        .filter((id) => id.startsWith('r7')),
    ]);
  await openIsland(page, { island: save({ h7: 'house:0:0:0', 'r7-b-cafe': 'cafe', 'r7-b-shop': 'shop:3:-2:0' }) });
  expect((await seen()).sort()).toEqual(['h7 stands', 'r7-b-shop stands']);
  await expect(tile(page, 'cafe')).toHaveCount(0);
  await page.evaluate((town) => KF.gameData('island', town), save({ h7: 'house:0:0:0', 'r7-b-shop': 'shop', 'r7-b-cafe': 'cafe' }));
  expect((await seen()).sort()).toEqual(['h7 stands', 'r7-b-cafe']);
  await expect(tile(page, 'cafe')).toBeVisible();
  await expect(tile(page, 'shop')).toHaveCount(0);
});

test('a wish and a thing for it in the bag: put it from the card, near the family', async ({ page, tap }) => {
  // at the edge; without a family in mind a thing would go to the other street, nearer to the middle
  const h7 = 'house:-3:-4:0';
  await openIsland(page, {
    island: save(
      { h7, w1: 'road:-3:-3:0', w2: 'road:2:2:0', w3: 'road:2:1:0', w4: 'road:2:0:0', l: 'library', c: 'cafe' },
      { thanked: THANKED },
    ),
  });
  await tap(bubble(page, 'h7', 'books'));
  await tap(page.locator('#isl-wish-put'));
  expect(await hand(page)).toMatchObject({ id: 'l', thing: 'library', from: 'bag' });
  await tap(main(page));
  const { l } = await things(page);
  expect(l).toMatch(/^library:-?\d+:-?\d+:[0-3]$/);
  expect(far(place(l), place(h7))).toBeLessThanOrEqual(4);
  expect((await saved(page)).thanked).toEqual({ ...THANKED, 'h7:books': 1 });
});

test('a building is moved, turned, put into the bag and out again; forbidden cells change nothing', async ({ page, tap, hasTouch }) => {
  await openIsland(page, { island: save({ ...STREET, s: 'shop:3:-2:0' }, { thanked: THANKED }) });
  const shop = async () => (await things(page)).s;
  await press(page, hasTouch, 3, -2);
  expect(await hand(page)).toEqual({ id: 's', thing: 'shop', turn: 0, from: 'island' });
  for (const [x, y, text] of [
    [6, 0, 'Постав на траву'], // sand
    [7, 0, 'Тут вода'],
    [0, 0, 'Тут уже зайнято'],
  ]) {
    await press(page, hasTouch, x, y);
    await expect(hint(page)).toHaveText(text);
    await expect(hint(page)).toHaveClass(/is-bad/);
    expect(await hand(page), text).toMatchObject({ id: 's' });
    expect(await shop(), text).toBe('shop:3:-2:0');
  }
  await tap(page.locator('#isl-turn'));
  await press(page, hasTouch, -3, 1);
  expect(await shop()).toBe('shop:-3:1:1');
  expect(await hand(page)).toBeNull();

  await press(page, hasTouch, -3, 1);
  await tap(page.locator('#isl-drop')); // back where it was
  expect(await shop()).toBe('shop:-3:1:1');
  await press(page, hasTouch, -3, 1);
  await tap(page.locator('#isl-bag'));
  expect(await shop()).toBe('shop');
  await tap(tile(page, 'shop'));
  expect(await hand(page)).toMatchObject({ id: 's', from: 'bag' });
  await press(page, hasTouch, 2, 3);
  expect(await shop()).toMatch(/^shop:2:3:[0-3]$/);
  await expect(tile(page, 'shop')).toHaveCount(0);
  expect(Object.keys(await things(page)).sort()).toEqual(['h7', 's', 'w1']);
});

test('from the bag with the mouse: onto a free cell; on a taken one it stays in the bag', async ({ page }) => {
  await openIsland(page, { island: save({ ...STREET, t: 'tree' }, { thanked: THANKED }) });
  await dragTo(page, tile(page, 'tree'), 0, 0);
  await expect(hint(page)).toHaveClass(/is-bad/);
  expect((await things(page)).t).toBe('tree');
  expect(await hand(page)).toBeNull();
  await dragTo(page, tile(page, 'tree'), -2, 3);
  expect((await things(page)).t).toBe('tree:-2:3:0');
  await expect(tile(page, 'tree')).toHaveCount(0);
  await expect(page.locator('.isl-drag')).toHaveCount(0);
});

test('keys do nothing while a thing is dragged; it stands where the mouse lets it go', { tag: '@laptop' }, async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'a keyboard: laptop');
  await openIsland(page, { island: save({ ...STREET, s: 'shop', t: 'tree' }, { thanked: THANKED }) });
  const before = await saved(page);
  const box = await tile(page, 'shop').boundingBox();
  const [over, to] = [await pointOf(page, 3, -2), await pointOf(page, -3, -2)];
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(over.x, over.y, { steps: 5 });
  const held = await hand(page);
  expect(held).toMatchObject({ id: 's', thing: 'shop' });
  const camera = await page.evaluate(() => KFIsland.view.facing());
  for (const key of ['r', 'ArrowLeft', 'q', 'Delete', '1', '2', 'Enter', 'Space', 'p', 'Escape']) {
    await page.keyboard.press(key);
    expect(await hand(page), key).toEqual(held);
    expect(await page.evaluate(() => ({ ...KFIsland.cell })), key).toEqual(at(3, -2));
    expect(await saved(page), key).toEqual(before);
  }
  expect(await page.evaluate(() => KFIsland.view.facing())).toBe(camera);
  await expect(page.locator('#isl-choose')).toHaveCount(0);
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  expect((await things(page)).s).toBe('shop:-3:-2:0');
  expect(await hand(page)).toBeNull();
  await page.evaluate(() => new Promise((done) => setTimeout(done))); // the drag is over in the next task of the page
  await page.keyboard.press('p'); // and they work again
  await expect(page.locator('#isl-choose')).toBeVisible();
});

// ---------- 8, 9, 10 ----------

test('one subject starts at once; leaving a round: stay goes on, leave pays and gives nothing', async ({ page, tap, hasTouch }) => {
  await showTasks(page);
  await openIsland(page, { island: save(STREET, { thanked: THANKED }), progress: MATH });
  const before = await saved(page);
  await tap(main(page));
  await mode(page, 'round');
  await expect(page.locator('#isl-choose')).toHaveCount(0);
  await expect(page.locator('html')).toHaveClass(/is-round/);
  expect([...new Set(await page.evaluate(() => window.__tasks.map((t) => t.subject)))]).toEqual(['math']);

  const task = await page.evaluate(() => {
    const { kind, answer, answerText, column } = window.__tasks[0].math;
    return { kind, answer, answerText, op: column?.op };
  });
  await answerMath(page, tap, task, { keyboard: !hasTouch, wrong: false });
  await expect(pursePill(page)).toHaveText('+1за раунд');
  await tap(page.locator('.play-quit'));
  await expect(leaveDialog(page).locator('h2')).toHaveText('Вийти з раунду?');
  await tap(leaveDialog(page).locator('[data-no]'));
  await expect(leaveDialog(page)).toBeHidden();
  await mode(page, 'round');
  expect(await purse(page)).toBe(1);

  await tap(page.locator('.play-quit'));
  await tap(leaveDialog(page).locator('[data-yes]'));
  await mode(page, 'island');
  await expect(page.locator('html')).not.toHaveClass(/is-round/);
  await expect(page.locator('#isl-round')).toBeHidden();
  expect(await openRound(page)).toBeNull();
  expect(await coins(page)).toBe(WALLET);
  expect(await page.evaluate(() => Object.keys(KF.get().games))).toEqual([]);
  expect(await saved(page)).toEqual(before);
  await expect(bubble(page, 'h7', 'books')).toBeVisible();
  await expectAwake(page, tap, 'after a round that was left');
});

test.describe('offline', () => {
  test.use({ expectedErrors: /ERR_INTERNET_DISCONNECTED|mixer: tasks did not load/ }); // the browser's own and the page's note

  test('before the first round: a short line, the island stays; with the internet back the same button plays', { tag: '@laptop' }, async ({
    page,
    tap,
    context,
  }) => {
    await openIsland(page, { island: save(STREET, { thanked: THANKED }), progress: MATH });
    const before = await saved(page);
    await context.setOffline(true);
    await tap(main(page));
    await expect(hint(page)).toHaveText('Зараз немає інтернету. Спробуй пізніше.');
    await expect(hint(page)).toHaveClass(/is-bad/);
    await mode(page, 'island');
    await expect(main(page)).toBeEnabled();
    expect(await openRound(page)).toBeNull();
    expect(await saved(page)).toEqual(before);
    await context.setOffline(false);
    await tap(main(page));
    await mode(page, 'round');
  });

  test('a running round ends, is paid and saved', { tag: '@laptop' }, async ({ page, tap, hasTouch, context }) => {
    test.slow();
    await showTasks(page);
    await openIsland(page, { island: save(STREET, { thanked: THANKED }), progress: MATH });
    await tap(main(page));
    await mode(page, 'round');
    await context.setOffline(true);
    await playRound(page, tap, { keyboard: !hasTouch });
    const id = await roundId(page);
    await expect(cards(page)).toHaveCount(3);
    expect(await coins(page)).toBe(WALLET + 8);
    const [, building] = (await saved(page)).offers[id].split(',');
    await tap(cards(page).nth(1));
    await tap(main(page));
    expect((await things(page))[`${id}-b-${building}`]).toMatch(new RegExp(`^${building}:`));
    await context.setOffline(false);
    const town = await saved(page);
    await reload(page);
    expect((await saved(page)).things).toEqual(town.things);
    expect(await coins(page)).toBe(WALLET + 8);
  });
});

test('the choice: all together or one of the started subjects', { tag: '@laptop' }, async ({ page, tap }) => {
  await showTasks(page);
  await openIsland(page, { island: save(STREET, { thanked: THANKED }) }); // nothing started: the example history
  await tap(main(page));
  const subjects = await page.locator('#isl-choose [data-subject]').evaluateAll((els) => els.map((el) => el.dataset.subject));
  expect(subjects[0]).toBe('all');
  expect(subjects.slice(1).sort()).toEqual(['english', 'lengua', 'math', 'naturales', 'religion', 'sociales']);
  await tap(page.locator('#isl-choose [data-subject=religion]'));
  await mode(page, 'round');
  expect([...new Set(await page.evaluate(() => window.__tasks.map((t) => t.subject)))]).toEqual(['religion']);
  await tap(page.locator('.play-quit')); // nothing won yet: no question
  await mode(page, 'island');
});

/** The child has answered at these stations. */
const answered = (stations) => ({
  gameData: Object.fromEntries(Object.entries(stations).map(([slug, id]) => [slug, { topics: { [id]: { right: 3, total: 4 } } }])),
});

for (const [slug, id] of Object.entries({ 'lengua-mundo': 'baobab', 'cultura-asturiana': 'lectura' }))
  test(`only ${id} was played, which has no tasks for a round: first to the school, not an error`, { tag: '@laptop' }, async ({
    page,
    tap,
  }) => {
    await openIsland(page, { island: save(STREET, { thanked: THANKED }), progress: answered({ [slug]: id }) });
    await tap(main(page));
    await expect(page.locator('#isl-none h2')).toHaveText('Спершу — до школи');
    await expect(hint(page)).not.toHaveClass(/is-bad/);
    await page.keyboard.press('Escape');
    // the same from the card of a wish
    await tap(bubble(page, 'h7', 'books'));
    await tap(page.locator('#isl-wish-play'));
    await expect(page.locator('#isl-none')).toBeVisible();
  });

test('a subject without tasks for a round is not in the choice; with only one other the round starts at once', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await showTasks(page);
  const progress = answered({ 'lengua-mundo': 'baobab', 'english-animals': 'animals' });
  await openIsland(page, { island: save(STREET, { thanked: THANKED }), progress: { ...MATH, ...progress } });
  await tap(main(page));
  await expect(page.locator('#isl-choose')).toBeVisible();
  const subjects = await page.locator('#isl-choose [data-subject]').evaluateAll((els) => els.map((el) => el.dataset.subject));
  expect(subjects.sort()).toEqual(['all', 'english', 'math']);
  await page.keyboard.press('Escape');

  await page.evaluate(() => {
    KF.get().gameData['english-animals'].topics = {};
  });
  await tap(main(page));
  await mode(page, 'round');
  expect([...new Set(await page.evaluate(() => window.__tasks.map((t) => t.subject)))]).toEqual(['math']);
});

test.describe('the tasks do not load', () => {
  test.use({ expectedErrors: /ERR_FAILED|mixer: tasks did not load/ });
  test('with the internet on: «try again», and it works then', { tag: '@laptop' }, async ({ page, tap }) => {
    await page.route('**/games/column-math/engine.js', (r) => r.abort());
    await openIsland(page, { island: save(STREET, { thanked: THANKED }), progress: MATH });
    await tap(main(page));
    await expect(hint(page)).toHaveText('Завдання не завантажились. Спробуй ще раз.');
    await expect(page.locator('#isl-none')).toHaveCount(0);
    await mode(page, 'island');
    await page.unroute('**/games/column-math/engine.js');
    await tap(main(page));
    await mode(page, 'round');
  });
});

test('nothing started: first to the school', { tag: '@laptop' }, async ({ page, tap }) => {
  await openIsland(page, { island: save(STREET, { thanked: THANKED }), query: '&view=2d&example=off' });
  await tap(main(page));
  await expect(page.locator('#isl-none h2')).toHaveText('Спершу — до школи');
  await expect(page.locator('#isl-school')).toHaveAttribute('href', '../../');
  await page.keyboard.press('Escape');
  await expect(page.locator('#isl-none')).toHaveCount(0);
  await mode(page, 'island');
});

test('a save from another device: the island is redrawn, the thing in hand stays, or is let go when it is gone', {
  tag: '@laptop',
}, async ({ page, tap, hasTouch }) => {
  const town = save({ ...STREET, t: 'tree' }, { thanked: THANKED });
  await openIsland(page, { island: town });
  const sync = (next) => page.evaluate((value) => KF.gameData('island', value), next);
  const more = { ...town, things: { ...town.things, h9: 'house:3:-2:0', b: 'bench' } };
  await sync(more);
  await expect(tile(page, 'bench')).toBeVisible();
  // the new house is in the picture: it is taken by its roof, behind which another cell lies
  await still(page);
  const roof = await page.evaluate((cell) => KFIsland.view.screenOf(cell, 0.8), at(3, -2));
  expect(await page.evaluate(({ x, y }) => KFIsland.view.cellAt(x, y), roof)).not.toEqual(at(3, -2));
  if (hasTouch) await page.touchscreen.tap(roof.x, roof.y);
  else await page.mouse.click(roof.x, roof.y);
  expect(await hand(page)).toMatchObject({ id: 'h9', from: 'island' });

  await sync(town); // taken away by the other device
  expect(await hand(page)).toBeNull();
  await expect(main(page)).toHaveText('Грати');
  expect(await saved(page)).toEqual(town);
  expect(await page.evaluate(() => KFIsland.model.placed.map((p) => p.id).sort())).toEqual(['h7', 'w1']);

  await tap(tile(page, 'tree'));
  await sync(more);
  expect(await hand(page)).toMatchObject({ id: 't', thing: 'tree' });
  await expect(main(page)).toHaveText('Поставити');
  await press(page, hasTouch, -2, 3);
  expect(await saved(page), 'nothing of the other device is overwritten').toEqual({
    ...more,
    things: { ...more.things, t: 'tree:-2:3:0' },
  });
});

/** Is it still the page that was marked, not a new load of it? */
const mark = (page) =>
  page.evaluate(() => {
    window.__sameLoad = true;
  });
const isSameLoad = (page) => page.evaluate(() => !!window.__sameLoad);
/** After this the page loads itself anew. */
const expectReload = async (page, run) => {
  await mark(page);
  const loaded = page.waitForEvent('load');
  await page.evaluate(run).catch(() => {}); // the page may go away before the answer comes
  await loaded;
  await ready(page);
  expect(await isSameLoad(page)).toBe(false);
};

test('«back» to a page the browser kept: it loads itself anew and shows what was saved meanwhile', { tag: '@laptop' }, async ({ page }) => {
  await openIsland(page, { island: save(STREET, { thanked: THANKED }) });
  await mark(page);
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }))); // an ordinary load
  await page.waitForTimeout(300);
  expect(await isSameLoad(page)).toBe(true);
  // the browser keeps no pages under test, so its event is made here; another page has saved a tree
  await expectReload(page, () => {
    const state = JSON.parse(sessionStorage.getItem('kf-progress-test'));
    state.gameData.island.things.t = 'tree:3:3:0';
    sessionStorage.setItem('kf-progress-test', JSON.stringify(state));
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  expect((await things(page)).t).toBe('tree:3:3:0');
  expect(await page.evaluate(() => KFIsland.model.placed.map((p) => p.id).sort())).toEqual(['h7', 't', 'w1']);
});

test('another player: the page loads itself anew; a change of the same player does not', { tag: '@laptop' }, async ({ page }) => {
  await openIsland(page, { island: save(STREET, { thanked: THANKED }) });
  await expectReload(page, () => KF.auth.login(1, '1234'));
  expect(await page.evaluate(() => KF.auth.user?.id)).toBe(1);

  await mark(page);
  const renamed = await page.evaluate(async () => {
    let heard = 0;
    KF.on('auth', () => heard++);
    const { ok } = await KF.auth.rename('Тест', '1234');
    return { ok, isHeard: heard > 0 };
  });
  expect(renamed).toEqual({ ok: true, isHeard: true });
  await page.waitForTimeout(300);
  expect(await isSameLoad(page)).toBe(true);

  await expectReload(page, () => KF.auth.logout());
  expect(await page.evaluate(() => KF.auth.user ?? null)).toBeNull();
});

// ---------- 11: keyboard ----------

test('keyboard only: from a waiting offer to the standing building, and «play»', { tag: '@laptop' }, async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'a keyboard: laptop');
  await openIsland(page, { island: save(STREET, { thanked: THANKED, offers: { r7: 'house,library,cafe' } }) });
  const key = page.keyboard;
  await key.press('ArrowRight');
  await key.press('ArrowRight');
  await expect(cards(page).nth(1)).toBeFocused();
  await key.press('Enter');
  expect(await hand(page)).toMatchObject({ id: 'r7-b-library', thing: 'library' });
  const from = await page.evaluate(() => ({ ...KFIsland.cell }));
  await key.press('ArrowDown'); // away from the street
  const to = await page.evaluate(() => ({ ...KFIsland.cell }));
  expect(Math.abs(to.x - from.x) + Math.abs(to.y - from.y)).toBe(1);
  await key.press('r');
  const { turn } = await hand(page);
  await key.press('Enter');
  expect((await things(page))['r7-b-library']).toBe(`library:${to.x - MIDDLE}:${to.y - MIDDLE}:${turn}`);
  expect(await hand(page)).toBeNull();
  expect((await saved(page)).thanked).toEqual({ ...THANKED, 'h7:books': 1 });

  await key.press('Enter'); // takes it again
  expect(await hand(page)).toMatchObject({ id: 'r7-b-library', from: 'island' });
  await key.press('Escape');
  expect(await hand(page)).toBeNull();
  await key.press('p');
  await expect(page.locator('#isl-choose [data-subject=all]')).toBeFocused();
  await key.press('Escape');
  await expect(page.locator('#isl-choose')).toHaveCount(0);

  // Tab reaches the wish, Enter opens it, Esc closes it
  await expect(bubble(page, 'h7', 'water')).toBeVisible();
  await expect(async () => {
    await key.press('Tab');
    await expect(bubble(page, 'h7', 'water')).toBeFocused({ timeout: 50 });
  }).toPass({ timeout: 5000, intervals: [0] });
  await key.press('Enter');
  await expect(page.locator('#isl-wish')).toBeVisible();
  await key.press('Escape');
  await expect(page.locator('#isl-wish')).toHaveCount(0);
});

test('keyboard only on a land without one free cell: the cursor starts in the middle and a thing can be taken away', {
  tag: '@laptop',
}, async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'a keyboard: laptop');
  const roads = {};
  for (let x = -7; x <= 7; x++) for (let y = -7; y <= 7; y++) if (Math.hypot(x, y) <= 7.5 - 0.6) roads[`w${x},${y}`] = `road:${x}:${y}:0`; // the land of a hamlet
  await openIsland(page, { island: save({ g: 'tree', ...roads }, { thanked: {} }) });
  expect(await page.evaluate(() => KFIsland.model.land.filter((ground) => ground !== 'sea').length)).toBe(Object.keys(roads).length);
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => ({ ...KFIsland.cell }))).toEqual(at(0, 0));
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => ({ ...KFIsland.cell }))).toEqual(at(1, 0));
  await page.keyboard.press('Enter');
  expect(await hand(page)).toMatchObject({ id: 'w1,0', from: 'island' });
  await page.keyboard.press('Delete');
  expect((await things(page))['w1,0']).toBe('road');
});

// ---------- 12: the screen ----------

for (const lang of ['uk', 'es'])
  test(`${lang}: fits every screen without page scroll, all buttons can be reached`, async ({ page, tap, hasTouch }) => {
    const sizes = hasTouch
      ? [
          [820, 1180],
          [390, 844],
          [360, 740],
        ]
      : [
          [1366, 657],
          [1280, 650],
          [1180, 820],
        ];
    const check = async (state) => {
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await still(page);
        const problems = () =>
          page.evaluate(() => {
            const found = [];
            const root = document.scrollingElement;
            if (root.scrollHeight > innerHeight || root.scrollWidth > innerWidth)
              found.push(`scroll ${root.scrollWidth}×${root.scrollHeight}`);
            const sheet = document.querySelector('.isl-sheet');
            for (const el of (sheet ?? document).querySelectorAll('button, a, h2, .isl-hint, .isl-wish')) {
              const r = el.getBoundingClientRect();
              if (!r.width || getComputedStyle(el).visibility === 'hidden') continue;
              // the bag goes on sideways under the finger
              if (el.closest('.isl-shelf.is-long')) continue;
              const name = `${el.id || el.dataset.thing || el.dataset.subject || el.dataset.need || el.className} «${el.textContent.slice(0, 20)}»`;
              if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) found.push(`${name} is outside`);
              if (el.scrollWidth > el.clientWidth + 1) found.push(`${name}: the text is wider than its place`);
              if (!el.matches('button, a')) continue;
              const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              if (!el.contains(top)) found.push(`${name} is covered by ${top?.id || top?.className}`);
            }
            return found;
          });
        await expect.poll(problems, `${state}, ${lang}, ${width}×${height}`).toEqual([]);
      }
      if (lang === 'es') await expectNoCyrillic(page, state);
    };
    await page.setViewportSize({ width: sizes[0][0], height: sizes[0][1] });
    await openIsland(page, { query: `&view=2d&lang=${lang}` });
    await check('first visit');

    const bag = { t: 'tree', b: 'bench', l: 'lantern', f: 'flag', c: 'cafe', s: 'shop' };
    const load = async (town) => {
      await page.evaluate((value) => KF.gameData('island', value), town);
      await reload(page);
    };
    await load(save({ ...STREET, ...bag }, { thanked: THANKED }));
    await check('island with a bag');
    await tap(bubble(page, 'h7', 'books'));
    await expect(page.locator('#isl-wish')).toBeVisible();
    await check('wish');
    await page.keyboard.press('Escape');
    await tap(main(page));
    await expect(page.locator('#isl-choose')).toBeVisible();
    await check('choice');
    await load(save({ ...STREET, ...bag }, { thanked: THANKED, offers: { r7: 'watertower,library,horreo' } }));
    await expect(page.locator('#isl-offer')).toBeVisible();
    await check('offer');
  });

// ---------- 13: 3D ----------

test('3D: ready, the first house is put, a reload keeps it', { tag: '@laptop' }, async ({ page, tap, hasTouch }) => {
  test.skip(hasTouch, 'software WebGL: once is enough');
  await openIsland(page, { query: '&view=3d&quality=0' });
  await expect(page.locator('#isl-view')).toHaveAttribute('data-kind', '3d');
  await tap(main(page));
  const town = await saved(page);
  expect(Object.keys(town.things)).toEqual(['start-house']);
  await reload(page);
  await expect(page.locator('#isl-view')).toHaveAttribute('data-kind', '3d');
  expect(await saved(page)).toEqual(town);
  expect(await page.evaluate(() => KFIsland.model.placed.map((p) => p.id))).toEqual(['start-house']);
});
