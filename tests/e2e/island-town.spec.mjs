// «Острів знань», games/island/ (?parent only), stage 2: the town grows — levels, decorations for coins, big things, the people in the streets.
// Requirement: .pi/plan-island-2.md «The page». The first minutes, rounds and saving: island-game.spec.mjs; the rules: tests/unit/island-*.test.mjs.
// The drawn view, and one city in 3D. In a big town view.still() takes long: nothing here waits for it.
// Proving red: KF_E2E_SWAP='games/island/game.js=/tmp/x.js' (helpers.mjs).
import { test, expect, coins, expectNoCyrillic } from './helpers.mjs';
import { fullIsland } from '../../games/island/model.js';
import { met } from '../../games/island/town.js';

const NOW = '2026-12-28T12:00:00Z';
test.beforeEach(({ page }) => page.clock.setFixedTime(new Date(NOW))); // the timers still run

const PRICES = { tree: 5, bench: 5, lantern: 5, flag: 5, flowers: 5, fountain: 15, statue: 15, pitch: 15, xmastree: 10 };
const VILLAGE = ['terrace', 'doctor', 'bank', 'bridge', 'farm', 'windmill', 'townhall', 'firestation', 'post', 'cinema', 'mill', 'ark'];
const TOWN = ['flats', 'pool', 'market', 'vet', 'greenhouse', 'station', 'theatre', 'hotel', 'stage'];
const CITY = ['stadium', 'clocktower', 'observatory', 'lighthouse', 'newspaper', 'airport'];
const HAMLET = ['house', 'school', 'shop', 'watertower', 'park', 'solar', 'library', 'cafe', 'horreo', 'church'];

// ---------- a saved town ----------

/** The family of h7 wants a road, then books, then water. With `start-house` in everybody's bag these are 2 buildings. */
const STREET = { h7: 'house:0:0:0', w1: 'road:0:1:0' };
const THANKED = { 'h7:road': 1 };
/** This level and all below are celebrated: nothing comes by itself. */
const QUIET = { levels: { 3: 1 } };
const save = (things = {}, more = {}) => ({ v: 1, things, offers: {}, thanked: { ...THANKED }, levels: {}, days: {}, ...more });
/** n churches in the bag: buildings no family asks for. */
const churches = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`c${i}`, 'church']));
const trees = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`t${i}`, 'tree']));
/** A town with n buildings. */
const townOf = (n, more) => save({ ...STREET, ...churches(n - 2) }, more);

const isl = (page) => page.locator('#isl');
const ready = (page) => expect(isl(page)).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
const openIsland = async (page, island, { wallet = 100, query = '', view = '2d', progress = {} } = {}) => {
  await page.addInitScript(
    ([key, text]) => {
      if (!sessionStorage.getItem(key)) sessionStorage.setItem(key, text);
    },
    ['kf-progress-test', JSON.stringify({ v: 1, coins: wallet, ...progress, gameData: { island } })],
  );
  await page.goto(`/games/island/?parent&view=${view}${query}`);
  await ready(page);
};
const reload = async (page) => {
  await page.reload();
  await ready(page);
};
/** Another device or tab has saved this. */
const sync = (page, island) => page.evaluate((value) => KF.gameData('island', value), island);
/** What is really saved, not what the page remembers. */
const saved = (page) => page.evaluate(() => JSON.parse(JSON.stringify(KF.gameData('island'))));
const things = async (page) => (await saved(page)).things;
const hand = (page) => page.evaluate(() => KFIsland.hand && { id: KFIsland.hand.id, turn: KFIsland.hand.turn, from: KFIsland.hand.from });
const main = (page) => page.locator('#isl-main');
const hint = (page) => page.locator('#isl-hint');
const chip = (page) => page.locator('#isl-town');
const grown = (page) => page.locator('#isl-grown');
const decor = (page) => page.locator('#isl-decor');
const good = (page, thing) => page.locator(`.isl-good[data-thing="${thing}"]`);
const tile = (page, thing) => page.locator(`#isl-shelf .isl-tile[data-thing="${thing}"]`);
const card = (page, thing) => page.locator(`#isl-offer .isl-card[data-thing="${thing}"]`);
const bubbles = (page) => page.locator('button.isl-bubble').evaluateAll((els) => els.map((el) => `${el.dataset.house} ${el.dataset.need}`));
const mode = (page, name) => expect(isl(page)).toHaveAttribute('data-mode', name, { timeout: 15_000 });
const kinds = (locator) => locator.evaluateAll((els) => els.map((el) => el.dataset.thing).sort());
/** Time enough for something that would come by itself (the card of a level: hearts 2.5 s apart, 400 ms). */
const nothingComes = (page) => page.waitForTimeout(600);

/** Taps the ground of a cell given from the middle, also under a big thing; nothing of the page lies over it. */
const press = async (page, hasTouch, x, y) => {
  const { p, cell, over } = await page.evaluate(
    ([dx, dy]) => {
      const middle = (KFIsland.model.size - 1) / 2;
      // screenOf() of a thing that stands is the middle of the thing: the ground is measured on a free row
      const at = (cx, cy) => KFIsland.view.screenOf({ x: middle + cx, y: middle + cy });
      const [o, right, down] = [at(0, -4), at(1, -4), at(0, -5)];
      const p = {
        x: o.x + (right.x - o.x) * dx + (o.x - down.x) * (dy + 4),
        y: o.y + (right.y - o.y) * dx + (o.y - down.y) * (dy + 4),
      };
      const under = KFIsland.view.cellAt(p.x, p.y);
      return {
        p,
        cell: under && [under.x - middle, under.y - middle],
        over: document.elementFromPoint(p.x, p.y)?.className,
      };
    },
    [x, y],
  );
  expect(cell, 'the ground that is tapped').toEqual([x, y]);
  expect(over, `over the cell ${x},${y}`).toBe('isl-canvas');
  if (hasTouch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
};

// ---------- 1: the town chip ----------

for (const [lang, names] of [
  ['uk', ['Хутір', 'Село', 'Містечко', 'Місто']],
  ['es', ['Aldea', 'Pueblo', 'Villa', 'Ciudad']],
])
  test(`${lang}: the chip says what the town is and how far the next level is`, async ({ page }) => {
    await openIsland(page, townOf(7, QUIET), { query: `&lang=${lang}` });
    for (const [n, level, text, next] of [
      [7, 0, '7 / 8', 8],
      [8, 1, '8 / 20', 20],
      [19, 1, '19 / 20', 20],
      [20, 2, '20 / 40', 40],
      [39, 2, '39 / 40', 40],
      [40, 3, '40', null],
    ]) {
      await sync(page, townOf(n, QUIET));
      await expect(chip(page)).toHaveAttribute('data-level', String(level));
      await expect(chip(page).locator('b')).toHaveText(names[level]);
      await expect(chip(page).locator('span')).toHaveText(text);
      const label = await chip(page).getAttribute('aria-label');
      expect(label.match(/\d+/g).map(Number), label).toEqual(next ? [n, next] : [n]);
      expect(label).toContain(names[level]);
      const bar = chip(page).locator('i');
      if (next) await expect(bar).toBeVisible();
      else await expect(bar).toBeHidden();
    }
    if (lang === 'es') await expectNoCyrillic(page);
  });

// ---------- 2: a new level ----------

test('the eighth building: placed, hearts, then the card of the village; it comes back until «Ура!», then never', async ({ page, tap }) => {
  await openIsland(page, townOf(7, { offers: { r1: 'library,shop,cafe' } }));
  await expect(chip(page)).toHaveAttribute('data-level', '0');
  await tap(card(page, 'library'));
  await expect(chip(page).locator('span')).toHaveText('8 / 20');
  const now = await saved(page);
  await sync(page, { ...now, things: { ...now.things, x: 'tree' } }); // another device saves something meanwhile
  await expect(tile(page, 'tree')).toBeAttached();
  await nothingComes(page);
  await expect(grown(page), 'not while the building is in hand').toHaveCount(0);
  await tap(main(page));
  await expect(hint(page)).toHaveText('Родина дякує!');
  await expect(grown(page), 'the hearts come first').toHaveCount(0);

  const expectVillage = async () => {
    await expect(grown(page)).toHaveAttribute('data-level', '1');
    await expect(grown(page).locator('h2')).toHaveText('Тепер це село!');
    expect(await kinds(page.locator('.isl-fresh li'))).toEqual([...VILLAGE].sort());
    expect((await saved(page)).levels, 'not celebrated yet').toEqual({});
  };
  await expectVillage();
  expect(await page.evaluate(() => KFIsland.model.size), 'more land').toBe(19);
  await page.keyboard.press('Escape'); // it has one button and no other way
  await expect(grown(page)).toBeVisible();
  await reload(page);
  await expectVillage();

  await tap(page.locator('#isl-hooray'));
  await expect(grown(page)).toHaveCount(0);
  await mode(page, 'island');
  expect((await saved(page)).levels).toEqual({ 1: 1 });
  await reload(page);
  await nothingComes(page);
  await expect(grown(page)).toHaveCount(0);
  await expect(main(page)).toHaveText('Грати');
});

test('es: the twentieth building makes a town; one that is only taken and goes into the bag counts too', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await openIsland(page, townOf(19, { levels: { 1: 1 }, offers: { r1: 'hotel,shop,cafe' } }), { query: '&lang=es' });
  await tap(card(page, 'hotel'));
  await tap(page.locator('#isl-drop'));
  await expect(grown(page)).toHaveAttribute('data-level', '2');
  await expect(grown(page).locator('h2')).toHaveText('¡Ya es una villa!');
  expect(await kinds(page.locator('.isl-fresh li'))).toEqual([...TOWN].sort());
  await expectNoCyrillic(page, 'new level');
  await tap(page.locator('#isl-hooray'));
  expect((await saved(page)).levels).toEqual({ 1: 1, 2: 1 });
});

test('a level reached on another device: the card waits for the shop to close; celebrated there: it does not come', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await openIsland(page, townOf(5));
  await tap(page.locator('#isl-buy'));
  await sync(page, townOf(8));
  await nothingComes(page);
  await expect(decor(page)).toBeVisible();
  await expect(grown(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(grown(page)).toHaveAttribute('data-level', '1');
  await tap(page.locator('#isl-hooray'));

  await sync(page, townOf(20, { levels: { 1: 1, 2: 1 } }));
  await expect(chip(page)).toHaveAttribute('data-level', '2');
  await nothingComes(page);
  await expect(grown(page)).toHaveCount(0);
  await mode(page, 'island');
});

test('a level reached on another device during a round: nothing over the round, no shop in it; the card comes after it', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  const math = { mistakes: { 'column-math': { days: { '2026-12-26': { 'mul-7': { r: 0, s: 0, w: 1, lw: 9 } } }, ex: {} } } };
  await openIsland(page, townOf(5), { progress: math });
  await tap(main(page)); // one subject: it starts at once
  await mode(page, 'round');
  await expect(page.locator('.mix-count')).toHaveText('1/8');
  await sync(page, townOf(8));
  await nothingComes(page);
  await expect(grown(page)).toHaveCount(0);
  await expect(page.locator('#isl-buy')).toBeHidden();
  await page.keyboard.press('b');
  await expect(decor(page)).toHaveCount(0);
  await mode(page, 'round');
  await tap(page.locator('.play-quit')); // nothing won yet: no question
  await expect(grown(page)).toHaveAttribute('data-level', '1');
});

// ---------- 3: decorations for coins ----------

test('shop: prices, bought into the bag, the coins are gone, what is too dear says how much is missing', async ({ page, tap }) => {
  await openIsland(page, townOf(5, QUIET), { wallet: 17 });
  const before = await things(page);
  await tap(page.locator('#isl-buy'));
  const shown = await page
    .locator('.isl-good')
    .evaluateAll((els) => Object.fromEntries(els.map((el) => [el.dataset.thing, Number(el.dataset.price)])));
  expect(shown).toEqual(PRICES);
  await expect(page.locator('.isl-good[aria-disabled=true]')).toHaveCount(0);
  await expect(good(page, 'fountain').locator('.isl-count')).toBeHidden();

  await tap(good(page, 'fountain'));
  await expect(decor(page), 'it stays open').toBeVisible();
  await expect(good(page, 'fountain').locator('.isl-count')).toHaveText('1');
  await expect(page.locator('[data-kf-coins]')).toHaveText('2');
  await expect(page.locator('.isl-good[aria-disabled=true]')).toHaveCount(9);
  for (const [thing, missing] of [
    ['tree', 3],
    ['xmastree', 8],
    ['statue', 13],
  ])
    await expect(good(page, thing)).toContainText(`ще ${missing} 🪙`);

  const bought = await saved(page);
  const fresh = Object.entries(bought.things).filter(([id]) => !(id in before));
  expect(fresh.map(([, value]) => value)).toEqual(['fountain']);
  await good(page, 'tree').click({ force: true }); // too dear
  await expect(decor(page)).toBeVisible();
  expect(await coins(page)).toBe(2);
  expect(await saved(page)).toEqual(bought);

  await page.keyboard.press('Escape');
  await expect(decor(page)).toHaveCount(0);
  await mode(page, 'island');
  await expect(tile(page, 'fountain')).toBeVisible();
  await reload(page);
  expect(await coins(page), 'really gone').toBe(2);
  expect(await saved(page)).toEqual(bought);
  await expect(tile(page, 'fountain')).toBeVisible();
});

test('shop: exactly enough coins buy, one too few do not', { tag: '@laptop' }, async ({ page, tap }) => {
  await openIsland(page, townOf(5, QUIET), { wallet: 15 });
  await tap(page.locator('#isl-buy'));
  await tap(good(page, 'xmastree')); // 10
  await expect(good(page, 'tree')).toHaveAttribute('aria-disabled', 'false');
  await tap(good(page, 'tree')); // 5
  expect(await coins(page)).toBe(0);
  await page.evaluate(() => KF.addCoins(4)); // coins that come from elsewhere are seen at once
  await expect(good(page, 'bench')).toContainText('ще 1 🪙');
  await good(page, 'bench').click({ force: true });
  expect(await coins(page)).toBe(4);
  expect(Object.values(await things(page)).filter((value) => value in PRICES)).toEqual(['xmastree', 'tree']);
});

test('shop: a double tap buys once, a second tap later buys one more', async ({ page, hasTouch }) => {
  await openIsland(page, townOf(5, QUIET), { wallet: 100 });
  await page.locator('#isl-buy').click();
  const box = await good(page, 'flag').boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  if (hasTouch) {
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
  } else await page.mouse.dblclick(x, y);
  await expect(good(page, 'flag').locator('.isl-count')).toHaveText('1');
  expect(await coins(page)).toBe(95);
  await page.waitForTimeout(600);
  await good(page, 'flag').click();
  await expect(good(page, 'flag').locator('.isl-count')).toHaveText('2');
  expect(await coins(page)).toBe(90);
});

test('shop: the eightieth decoration is sold, the next one takes no coins and says why', { tag: '@laptop' }, async ({ page, tap }) => {
  await openIsland(page, save({ ...STREET, ...trees(79) }, QUIET), { wallet: 50 });
  await tap(page.locator('#isl-buy'));
  await expect(good(page, 'tree').locator('.isl-count')).toHaveText('79');
  await tap(good(page, 'bench'));
  expect(await coins(page)).toBe(45);
  await expect(page.locator('.isl-line')).toBeEmpty();
  const full = await saved(page);
  expect(Object.keys(full.things)).toHaveLength(2 + 80);
  await tap(good(page, 'flag'));
  await expect(page.locator('.isl-line')).not.toBeEmpty();
  expect(await coins(page)).toBe(45);
  expect(await saved(page)).toEqual(full);
});

test('shop: closed by ✕ and by Esc, opened by B; not there on the first visit', { tag: '@laptop' }, async ({ page, tap, hasTouch }) => {
  await openIsland(page, save({}, { thanked: {} }));
  await tap(page.locator('#isl-drop')); // with a thing in hand the button is never there
  expect(await hand(page)).toBeNull();
  await expect(page.locator('#isl-buy')).toBeHidden();
  await sync(page, townOf(5, QUIET));
  await tap(page.locator('#isl-buy'));
  await tap(decor(page).locator('.isl-x'));
  await expect(decor(page)).toHaveCount(0);
  await mode(page, 'island');
  if (hasTouch) return;
  await page.keyboard.press('b');
  await expect(decor(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(decor(page)).toHaveCount(0);
});

test('shop: the New Year tree only from 6 December to 7 January', { tag: '@laptop' }, async ({ page, tap }) => {
  await openIsland(page, townOf(5, QUIET));
  for (const [day, isSold] of [
    ['2026-12-05', false],
    ['2026-12-06', true],
    ['2027-01-07', true],
    ['2027-01-08', false],
  ]) {
    await page.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
    await tap(page.locator('#isl-buy'));
    await expect(good(page, 'tree')).toBeVisible();
    await expect(good(page, 'xmastree'), day).toHaveCount(isSold ? 1 : 0);
    await page.keyboard.press('Escape');
    await expect(decor(page)).toHaveCount(0);
  }
});

test('shop: a change from another device only changes the numbers, nothing is bought', { tag: '@laptop' }, async ({ page, tap }) => {
  await openIsland(page, townOf(5, QUIET), { wallet: 40 });
  await tap(page.locator('#isl-buy'));
  await tap(good(page, 'tree'));
  const mine = await saved(page);
  const more = { ...mine, things: { ...mine.things, x1: 'tree', x2: 'pitch' } };
  await sync(page, more);
  await expect(good(page, 'tree').locator('.isl-count')).toHaveText('2');
  await expect(good(page, 'pitch').locator('.isl-count')).toHaveText('1');
  expect(await saved(page)).toEqual(more);
  expect(await coins(page)).toBe(35);
});

// ---------- 6: big things, the shore, the bridge ----------

test('the stadium: big and new, on 2 × 2 cells, taken by its far cell, moved, turned, bagged, never offered again', async ({
  page,
  tap,
  hasTouch,
}) => {
  await openIsland(page, townOf(8, { ...QUIET, offers: { r1: 'stadium,house,church' } }));
  await expect(card(page, 'stadium').locator('.isl-tag.is-big')).toBeVisible();
  await expect(card(page, 'stadium').locator('.isl-tag.is-new')).toHaveText('Нове!');
  await expect(page.locator('#isl-offer .isl-tag')).toHaveCount(2); // the other two are small and known
  await tap(card(page, 'stadium'));
  const id = 'r1-b-stadium';
  const place = async () => (await things(page))[id].replace(/:\d$/, '');
  expect(await hand(page)).toMatchObject({ id, from: 'bag' });
  for (const [x, y] of [
    [-1, 1], // its right half would be on the road
    [0, 0], // on the house
    [-1, -1], // its far cell would be on the house
  ]) {
    await press(page, hasTouch, x, y);
    await expect(hint(page), `${x},${y}`).toHaveText('Тут уже зайнято');
    expect(await things(page), `${x},${y}`).toMatchObject({ [id]: 'stadium' });
  }
  await press(page, hasTouch, 2, 2);
  expect(await place()).toBe('stadium:2:2');
  expect(await hand(page)).toBeNull();

  await press(page, hasTouch, 3, 3); // its far cell
  expect(await hand(page)).toMatchObject({ id, from: 'island' });
  await tap(main(page)); // «put» at once: where it was
  expect(await place()).toBe('stadium:2:2');
  await press(page, hasTouch, 3, 3);
  await press(page, hasTouch, 3, 2); // half on its own cells
  expect(await place()).toBe('stadium:3:2');
  await press(page, hasTouch, 4, 2);
  const { turn } = await hand(page);
  await tap(page.locator('#isl-turn'));
  await press(page, hasTouch, 3, 2);
  expect((await things(page))[id]).toBe(`stadium:3:2:${(turn + 1) % 4}`);
  await press(page, hasTouch, 3, 3);
  await tap(page.locator('#isl-bag'));
  expect((await things(page))[id]).toBe('stadium');
  await expect(tile(page, 'stadium')).toBeVisible();

  // an offer of another device that still shows it
  await sync(page, { ...(await saved(page)), offers: { r2: 'stadium,hotel,cafe' } });
  await expect(card(page, 'hotel')).toBeVisible();
  expect(await kinds(page.locator('#isl-offer .isl-card'))).toEqual(['cafe', 'hotel']);
});

test('the ark goes on sand and on nothing else', async ({ page, tap, hasTouch }) => {
  await openIsland(page, save({ ...STREET, a: 'ark' }, QUIET));
  await tap(tile(page, 'ark'));
  await press(page, hasTouch, 3, 0);
  await expect(hint(page)).toHaveText('Постав на пісок');
  await expect(hint(page)).toHaveClass(/is-bad/);
  expect((await things(page)).a).toBe('ark');
  await press(page, hasTouch, 7, 0);
  await expect(hint(page)).toHaveText('Тут вода');
  await press(page, hasTouch, 6, 0);
  expect((await things(page)).a).toMatch(/^ark:6:0:[0-3]$/);
});

test('a terrace has a family with wishes, and a bridge is a road for it', { tag: '@laptop' }, async ({ page, tap }) => {
  await openIsland(page, save({ h7: 'terrace:0:0:0', b: 'bridge' }, { ...QUIET, thanked: {} }));
  expect(await bubbles(page)).toEqual(['h7 road']);
  await tap(tile(page, 'bridge')); // it waits at the door by itself
  await expect(page.locator('span.isl-bubble.is-happy[data-house=h7][data-need=road]')).toHaveCount(1);
  await tap(main(page));
  await expect(hint(page)).toHaveText('Родина дякує!');
  const town = await saved(page);
  expect(town.things.b).toMatch(/^bridge:/);
  expect(town.thanked).toEqual({ 'h7:road': 1 });
  await expect.poll(() => bubbles(page)).toEqual(['h7 books']);
});

test('the cards: «new» only on a kind the child has never had, standing or in the bag', { tag: '@laptop' }, async ({ page }) => {
  await openIsland(page, save({ ...STREET, s: 'shop:3:-2:0', c: 'cafe' }, { ...QUIET, offers: { r1: 'shop,cafe,library' } }), {
    query: '&lang=es',
  });
  await expect(card(page, 'library').locator('.isl-tag.is-new')).toHaveText('¡Nuevo!');
  await expect(page.locator('#isl-offer .isl-tag')).toHaveCount(1);
});

test('three wishes at a time, all different', { tag: '@laptop' }, async ({ page }) => {
  // in the order of the ids: two want books, two water, then light and food; every one has its road
  const families = ['h15', 'h2', 'h20', 'h22', 'h24', 'h3'];
  const town = {};
  for (const [i, id] of families.entries()) {
    const x = (i % 3) * 3 - 3;
    const y = i < 3 ? -3 : 1;
    town[id] = `house:${x}:${y}:0`;
    town[`w${i}`] = `road:${x}:${y + 1}:0`;
  }
  await openIsland(page, save(town, { ...QUIET, thanked: Object.fromEntries(families.map((id) => [`${id}:road`, 1])) }));
  await expect(page.locator('button.isl-bubble')).toHaveCount(3);
  const needs = (await bubbles(page)).map((text) => text.split(' ')[1]);
  expect(new Set(needs).size, needs.join()).toBe(3);
});

// ---------- 5: the people ----------

const people = (page) => page.evaluate(() => KFIsland.people.people.map(({ x, y, look }) => ({ x, y, look })));

test('people: one for every need that is met, one more when a family says thanks, 24 at most', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  // a long street: the house is at one end of it
  const street = Object.fromEntries([1, 2, 3, 4, 5].map((y) => [`w${y}`, `road:0:${y}:0`]));
  const town = { ...STREET, ...street, l: 'library:2:0:0', t: 'watertower' };
  await openIsland(page, save(town, { ...QUIET, thanked: { ...THANKED, 'h7:books': 1 } }));
  const before = await people(page);
  expect(before).toHaveLength(2); // a road and books
  expect(before[0].look, 'the first one is the player').toBe(0);
  await tap(page.locator('button.isl-bubble[data-need=water]'));
  await tap(page.locator('#isl-wish-put'));
  expect(await people(page)).toHaveLength(2);
  await tap(main(page));
  await expect(hint(page)).toHaveText('Родина дякує!');
  const after = await people(page);
  expect(after).toHaveLength(3);
  const home = (await page.evaluate(() => KFIsland.model.placed.find((p) => p.id === 'h7'))) ?? {};
  expect(Math.hypot(after[2].x - home.x, after[2].y - home.y), 'comes out of the house that is thanked').toBeLessThan(2);

  const crowd = {};
  for (let x = -5; x <= 5; x++) {
    crowd[`a${x}`] = `house:${x}:-1:0`;
    crowd[`b${x}`] = `house:${x}:1:0`;
    crowd[`r${x}`] = `road:${x}:0:0`;
  }
  await sync(page, save({ ...crowd, l: 'library:0:2:0' }, QUIET)); // 22 with a road, more than two of them with books
  expect(await people(page)).toHaveLength(24);
});

test('people walk in both views, also after 3D ↔ drawn', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'software WebGL: once is enough');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openIsland(page, save({ ...STREET, w2: 'road:1:1:0', w3: 'road:2:1:0', l: 'library:2:0:0' }, QUIET), { query: '&quality=0' });
  const walked = () => page.evaluate(() => KFIsland.people.people.reduce((sum, p) => sum + p.at, 0));
  for (const kind of ['2d', '3d', '2d']) {
    await page.evaluate((name) => KFIsland.show(name), kind);
    await expect(page.locator('#isl-view')).toHaveAttribute('data-kind', kind, { timeout: 15_000 });
    expect(await people(page), kind).toHaveLength(2);
    const from = await walked();
    await expect.poll(walked, `they walk in ${kind}`).toBeGreaterThan(from + 0.2);
  }
});

// ---------- the screen ----------

/** Every kind once in the bag; one-of-a-kinds too. */
const FULL_BAG = Object.fromEntries([...HAMLET, ...VILLAGE, ...TOWN, ...CITY, ...Object.keys(PRICES)].map((kind) => [`k-${kind}`, kind]));

for (const lang of ['uk', 'es'])
  test(`${lang}: a full bag, the new level and the shop fit every screen without page scroll`, async ({ page, tap, hasTouch }) => {
    const sizes = hasTouch
      ? [
          [820, 1180],
          [390, 844],
          [360, 740],
        ]
      : [
          [1366, 657],
          [1280, 650],
        ];
    const check = async (state) => {
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const isPhone = width < 600;
        const problems = () =>
          page.evaluate((mayScroll) => {
            const found = [];
            const root = document.scrollingElement;
            if (root.scrollHeight > innerHeight || root.scrollWidth > innerWidth)
              found.push(`page ${root.scrollWidth}×${root.scrollHeight}`);
            const shade = document.querySelector('.isl-shade');
            if (shade && !mayScroll && shade.scrollHeight > shade.clientHeight) found.push(`the sheet scrolls: ${shade.scrollHeight}`);
            if (shade && shade.scrollWidth > shade.clientWidth) found.push('the sheet is too wide');
            for (const el of (shade ?? document).querySelectorAll(
              'button, a, h2, .isl-town, .isl-hint, .isl-fresh li, .isl-good b, .isl-price',
            )) {
              const first = el.getBoundingClientRect();
              if (!first.width || getComputedStyle(el).visibility === 'hidden') continue;
              const name = `${el.id || el.dataset.thing || el.className} «${el.textContent.slice(0, 20)}»`;
              // the bag goes on sideways; a sheet on a phone goes on below
              if (el.closest('.is-long') || (shade && mayScroll)) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              const r = el.getBoundingClientRect();
              if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)
                found.push(`${name} is outside`);
              if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth) found.push(`${name}: the text is wider than its place`);
              if (!el.matches('button, a')) continue;
              const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              if (!el.contains(top)) found.push(`${name} is covered by ${top?.id || top?.className}`);
            }
            return found;
          }, isPhone);
        await expect.poll(problems, `${state}, ${lang}, ${width}×${height}`).toEqual([]);
      }
      if (lang === 'es') await expectNoCyrillic(page, state);
    };
    await page.setViewportSize({ width: sizes[0][0], height: sizes[0][1] });
    const bag = save({ ...STREET, ...FULL_BAG }, QUIET);
    await openIsland(page, bag, { query: `&lang=${lang}`, wallet: 7 }); // some tiles are dear: their text is the longest
    await expect(page.locator('#isl-shelf .isl-tile')).toHaveCount(37 + 9 + 1); // and the roads of the gift
    await check('full bag');
    await tap(page.locator('#isl-buy'));
    await expect(page.locator('.isl-good')).toHaveCount(9);
    await check('shop');
    await page.keyboard.press('Escape');
    for (const [n, level, count] of [
      [8, 1, 12],
      [20, 2, 9],
      [40, 3, 6],
    ]) {
      await sync(page, townOf(n, { levels: level > 1 ? { [level - 1]: 1 } : {} }));
      await expect(grown(page)).toHaveAttribute('data-level', String(level));
      await expect(page.locator('.isl-fresh li')).toHaveCount(count);
      await check(`level ${level}`);
      await page.locator('#isl-hooray').scrollIntoViewIfNeeded();
      await tap(page.locator('#isl-hooray'));
      await expect(grown(page)).toHaveCount(0);
    }
  });

// ---------- 3D ----------

/** The budget of the plan for the full island, without the picture of the shadows. */
const expectBudget = async (page) => {
  await page.waitForFunction(() => KFIsland.view.info().calls > 0);
  const { calls, triangles } = await page.evaluate(() => KFIsland.view.info());
  expect(calls, 'draw calls').toBeLessThanOrEqual(30);
  expect(triangles, 'triangles').toBeLessThanOrEqual(160_000);
  expect(triangles, 'the whole city is counted').toBeGreaterThan(40_000);
};

test('3D: a city of 60 buildings of every kind: the feast, its card, the people', { tag: '@laptop' }, async ({ page, tap, hasTouch }) => {
  test.skip(hasTouch, 'software WebGL: once is enough');
  const city = Object.fromEntries(fullIsland().placed.map(({ id, thing, x, y, turn }) => [id, `${thing}:${x - 13}:${y - 13}:${turn}`]));
  await openIsland(page, save(city, { levels: { 1: 1, 2: 1 } }), { view: '3d', query: '&quality=0' });
  await expect(page.locator('#isl-view')).toHaveAttribute('data-kind', '3d');
  await expect(grown(page)).toHaveAttribute('data-level', '3', { timeout: 15_000 });
  expect(await kinds(page.locator('.isl-fresh li'))).toEqual([...CITY].sort());
  await tap(page.locator('#isl-hooray'));
  expect((await saved(page)).levels).toEqual({ 1: 1, 2: 1, 3: 1 });
  await expect(chip(page)).toHaveAttribute('data-level', '3');
  const needs = met(fullIsland(), 3).length;
  expect(needs).toBeGreaterThan(10);
  expect(await people(page)).toHaveLength(Math.min(24, needs));
  expect(await things(page)).toEqual(city);
  await page.waitForFunction(() => KFIsland.view.still(), null, { timeout: 15_000 });
  await expectBudget(page);
});

test('3D: the city in a winter evening at a high quality: glow and flakes stay in the budget', { tag: '@laptop' }, async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, 'software WebGL: once is enough');
  test.slow();
  await page.emulateMedia({ reducedMotion: 'no-preference' }); // with the flakes
  const city = Object.fromEntries(fullIsland().placed.map(({ id, thing, x, y, turn }) => [id, `${thing}:${x - 13}:${y - 13}:${turn}`]));
  await openIsland(page, save(city, QUIET), { view: '3d', query: '&quality=2&light=evening&snow=on' });
  await expect(page.locator('#isl-view')).toHaveAttribute('data-kind', '3d');
  await page.waitForTimeout(1500); // every kind has come and the snow falls
  await expectBudget(page);
});
