// Star Wars — the third card collection on the Album tab (.pi/plan-starwars.md «Lane D» e2e), released to the kids.
// Switch (3 / 2 buttons), #starwars deep link, remembered choice, faction filters, the galactic pack (flip, magnifier,
// summary, buy again, not enough coins), sell one / sell all, the exchanger sandbox, the Spanish site, 320 px phones.
// Expected numbers come from the plan / data: 200 cards (25 legend, 50 rare, 125 common), 8 factions (jedi 27, sith 10),
// pack price 10, sell 2 / 5 / 15. Proving red: KF_E2E_SWAP='catalog.js=/tmp/x.js' (helpers.mjs).
import { test, expect, open, coins, expectNoCyrillic, routeStarwarsBeta } from './helpers.mjs';

const FACTIONS = ['all', 'jedi', 'sith', 'rebels', 'empire', 'republic', 'separatists', 'hunters', 'droids'];

// Ids from the data file (shared/starwars.js) loaded on the catalog.
const ids = (page, filter) =>
  page.evaluate(
    ([cat, fac]) => window.KF_STARWARS.filter((c) => (!cat || c.cat === cat) && (!fac || c.fac === fac)).map((c) => c.id),
    [filter.cat, filter.fac],
  );
const count = (page, col, id) => page.evaluate(([c, i]) => KF.get()[c][i] || 0, [col, id]);
const inventory = (page, col) => page.evaluate((c) => JSON.parse(JSON.stringify(KF.get()[c] || {})), col);

// Owned counts set straight in the state, committed, then the page again (no toasts, a fresh album).
const withCards = async (page, { starwars = {}, creatures = {}, cards = {} } = {}, lang) => {
  await open(page, '/', { lang });
  await page.evaluate(
    ([s, cr, f]) => {
      Object.assign(KF.get().starwars, s);
      Object.assign(KF.get().creatures, cr);
      Object.assign(KF.get().cards, f);
      KF.addCoins(0); // commit
    },
    [starwars, creatures, cards],
  );
  await open(page, '/', { lang });
};

const toStarWars = async (page, tap) => {
  await tap(page.locator('#tab-album'));
  await tap(page.locator('#col-btn-starwars'));
  await expect(page.locator('#col-starwars')).toBeVisible();
  await expect(page.locator('#col-football')).toBeHidden();
  await expect(page.locator('#col-creatures')).toBeHidden();
  await expect(page.locator('#col-btn-starwars')).toHaveAttribute('aria-pressed', 'true');
};

// Every request for a creature image from now on (a Star Wars pack / card must never ask for one).
const watchCreatureImages = (page) => {
  const hits = [];
  page.on('request', (r) => {
    if (/\/images\/creatures\//.test(new URL(r.url()).pathname)) hits.push(r.url());
  });
  return hits;
};

const shownTiles = (page) => page.locator('#sw-album .tile:not([hidden])');

// ---------- switch, counts, deep link, memory, beta ----------

test('?parent: three collections in the switch; Star Wars counts 0 / 200 and grows with the album', async ({ page, tap }) => {
  await open(page, '/');
  await tap(page.locator('#tab-album'));
  await expect(page.locator('#col-switch')).toHaveAttribute('data-n', '3');
  await expect(page.locator('#col-switch [data-col]:not([hidden])')).toHaveCount(3);
  await expect(page.locator('#col-btn-starwars')).toBeVisible();
  await expect(page.locator('#col-n-starwars')).toHaveText('0 / 200');
  await toStarWars(page, tap);
  await expect(page.locator('#sw-count')).toHaveText('0');
  await expect(page.locator('#sw-album .tile')).toHaveCount(200);
  await expect(page.locator('#sw-album .ct-missing')).toHaveCount(200);
  await expect(page.locator('#sw-album button.tile')).toHaveCount(0);
  const [s001, s002] = ['s001', 's002'];
  await page.evaluate(
    ([a, b]) => {
      KF.get().starwars[a] = 2;
      KF.get().starwars[b] = 1;
      KF.addCoins(0);
    },
    [s001, s002],
  );
  await expect(page.locator('#col-n-starwars')).toHaveText('2 / 200');
  await expect(page.locator('#sw-count')).toHaveText('2');
  await expect(page.locator('#sw-album button.tile')).toHaveCount(2);
  await expect(page.locator('#sw-album .ct-missing')).toHaveCount(198);
  await expect(page.locator(`#sw-album button.tile[data-id="${s001}"] .dup`)).toHaveText('×2');
  // the other collections did not move
  await expect(page.locator('#col-n-creatures')).toHaveText('0 / 300');
});

test('deep link #starwars opens the album on Star Wars; the choice is remembered after a reload', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await page.goto('/?parent#starwars');
  await expect(page.locator('#tab-album')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#col-starwars')).toBeVisible();
  await expect(page.locator('#col-btn-starwars')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/?parent#football');
  await expect(page.locator('#col-football')).toBeVisible();
  await tap(page.locator('#col-btn-starwars'));
  await page.goto('/?parent');
  await tap(page.locator('#tab-album'));
  await expect(page.locator('#col-starwars')).toBeVisible();
  await page.reload();
  await tap(page.locator('#tab-album'));
  await expect(page.locator('#col-starwars')).toBeVisible();
});

test('ready: without ?parent the kids get three buttons, #starwars, the choice remembered and the awards', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await page.goto('/#starwars');
  await expect(page.locator('#col-starwars')).toBeVisible();
  await expect(page.locator('#col-football')).toBeHidden();
  expect(await page.evaluate(() => [KF.TEST_MODE, KF.STARWARS.length])).toEqual([false, 200]);
  await expect(page.locator('#col-switch')).toHaveAttribute('data-n', '3');
  await expect(page.locator('#col-switch [data-col]:not([hidden])')).toHaveCount(3);
  await expect(page.locator('#col-n-starwars')).toHaveText('0 / 200');
  await expect(page.locator('#sw-album .tile')).toHaveCount(200);
  expect(await page.evaluate(() => KF.ACHIEVEMENTS.filter((a) => a.id.startsWith('starwars')).length)).toBe(4);
  await page.goto('/');
  await tap(page.locator('#tab-album'));
  await expect(page.locator('#col-starwars')).toBeVisible();
});

test('beta copy: without ?parent two buttons, no Star Wars, and #starwars falls back to football', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await routeStarwarsBeta(page);
  await page.goto('/#starwars');
  await expect(page.locator('#panel-album')).toBeVisible();
  expect(await page.evaluate(() => [KF.TEST_MODE, window.KF_STARWARS.length, KF.STARWARS.length])).toEqual([false, 200, 0]);
  await expect(page.locator('#col-switch')).toHaveAttribute('data-n', '2');
  await expect(page.locator('#col-switch [data-col]:not([hidden])')).toHaveCount(2);
  await expect(page.locator('#col-btn-starwars')).toBeHidden();
  await expect(page.locator('#col-starwars')).toBeHidden();
  await expect(page.locator('#col-football')).toBeVisible();
  // a remembered «starwars» from a parents' session does not leak either
  await page.evaluate(() => localStorage.setItem('kf-album-col', 'starwars'));
  await page.goto('/');
  await tap(page.locator('#tab-album'));
  await expect(page.locator('#col-football')).toBeVisible();
  await expect(page.locator('#col-starwars')).toBeHidden();
  expect(await page.evaluate(() => KF.ACHIEVEMENTS.filter((a) => a.id.startsWith('starwars')).length)).toBe(0);
});

// ---------- filters ----------

test('faction chips: all 9 in order; jedi = 27; faction × mine / missing; the creature filter is its own', async ({ page, tap }) => {
  const jedi = await (async () => {
    await open(page, '/');
    return ids(page, { fac: 'jedi' });
  })();
  const sith = await ids(page, { fac: 'sith' });
  expect([jedi.length, sith.length]).toEqual([27, 10]);
  await withCards(page, { starwars: { [jedi[0]]: 1, [jedi[1]]: 3, [sith[0]]: 1 } });
  await toStarWars(page, tap);
  const chips = page.locator('#sw-filter .el-chip');
  await expect(chips).toHaveCount(9);
  expect(await chips.evaluateAll((els) => els.map((e) => e.dataset.fac))).toEqual(FACTIONS);
  await expect(chips.first()).toContainText('3/200');
  await expect(page.locator('#sw-filter .el-chip[data-fac="jedi"]')).toContainText('2/27');
  await expect(page.locator('#sw-filter .el-chip[data-fac="sith"]')).toContainText('1/10');

  await tap(page.locator('#sw-filter .el-chip[data-fac="jedi"]'));
  await expect(page.locator('#sw-filter .el-chip[data-fac="jedi"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(shownTiles(page)).toHaveCount(27);
  await tap(page.locator('#sw-own [data-own="mine"]'));
  await expect(shownTiles(page)).toHaveCount(2);
  expect(await shownTiles(page).evaluateAll((els) => els.map((e) => e.dataset.id))).toEqual([jedi[0], jedi[1]]);
  await tap(page.locator('#sw-own [data-own="missing"]'));
  await expect(shownTiles(page)).toHaveCount(25);
  await tap(page.locator('#sw-filter .el-chip[data-fac="droids"]'));
  await expect(shownTiles(page)).toHaveCount(10);
  await tap(page.locator('#sw-own [data-own="mine"]'));
  await expect(shownTiles(page)).toHaveCount(0);
  await expect(page.locator('#sw-empty')).toBeVisible();
  await tap(page.locator('#sw-filter .el-chip[data-fac="all"]'));
  await expect(shownTiles(page)).toHaveCount(3);
  await expect(page.locator('#sw-empty')).toBeHidden();

  // the creature album kept its own state: all elements, all creatures
  await tap(page.locator('#col-btn-creatures'));
  await expect(page.locator('#cr-filter .el-chip').first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#cr-own [data-own="all"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#cr-album .tile:not([hidden])')).toHaveCount(300);
  // and back: Star Wars still on «all + mine»
  await tap(page.locator('#col-btn-starwars'));
  await expect(page.locator('#sw-own [data-own="mine"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(shownTiles(page)).toHaveCount(3);
});

// ---------- the galactic pack ----------

// Pack stage: up to the next revealed card (special cards wait face down for a tap).
const reveal = async (page, tap) => {
  for (let i = 0; i < 6; i++) {
    await page.waitForFunction(() => !window.__album.pack?.busy);
    const phase = await page.evaluate(() => window.__album.pack.phase);
    if (phase === 'front') return;
    await tap(page.locator('#pack-hit'));
    // a tap reaches the page a little later: a second one would turn the card that the first has opened
    await page.waitForFunction((before) => window.__album.pack.busy || window.__album.pack.phase !== before, phase);
  }
  throw new Error('no card revealed');
};
const packSide = async (page, id, side, lang = 'uk') => {
  await expect(page.locator('#pack-hit')).toHaveAttribute('data-side', side);
  await expect(page.locator('#pack-hit .cr-side.is-shown img')).toHaveAttribute(
    'src',
    new RegExp(`/images/starwars/${lang}/${id}${side === 'back' ? '-b' : ''}\\.webp$`),
  );
};
const detailSide = async (page, id, side, lang = 'uk') => {
  await expect(page.locator('#detail-card')).toHaveAttribute('data-side', side);
  await expect(page.locator('#detail-card .cr-side.is-shown img')).toHaveAttribute(
    'src',
    new RegExp(`/images/starwars/${lang}/${id}${side === 'back' ? '-b' : ''}\\.webp$`),
  );
};

test('pack: 10 coins once, 3 Star Wars cards; flip by tap / F / Space; magnifier; summary → big card; buy again', async ({ page, tap }) => {
  await open(page, '/');
  await toStarWars(page, tap);
  const creatureImgs = watchCreatureImages(page);
  const c0 = await coins(page);
  await expect(page.locator('#sw-pack-price')).toHaveText('10');
  await tap(page.locator('#sw-open-pack'));
  const pd = page.locator('#pack-dialog');
  await expect(pd).toHaveJSProperty('open', true);
  await expect(pd).toHaveAttribute('data-col', 'starwars');
  await expect(pd).toHaveAttribute('data-two', '');
  await expect(page.locator('#pack-hit .pack-sw')).toBeVisible();
  expect(await coins(page), 'charged once, at the start').toBe(c0 - 10);
  const got = await page.evaluate(() => window.__album.pack.ids);
  expect(got).toHaveLength(3);
  for (const id of got) expect(id).toMatch(/^s\d{3}$/);
  const inv = await inventory(page, 'starwars');
  expect(Object.values(inv).reduce((a, b) => a + b, 0)).toBe(3);
  for (const id of got) expect(inv[id]).toBeGreaterThan(0);
  expect(await inventory(page, 'creatures')).toEqual({});
  expect(await inventory(page, 'cards')).toEqual({});

  await reveal(page, tap);
  await packSide(page, got[0], 'front');
  await expect(page.locator('#pack-hit .cr-back-side img')).toHaveAttribute('src', new RegExp(`/starwars/uk/${got[0]}-b\\.webp$`));
  await tap(page.locator('#pack-hit')); // a tap turns it
  await packSide(page, got[0], 'back');
  await page.waitForTimeout(150); // Chrome holds the button pressed for a moment after a touch: a key at once would click it too
  await page.locator('#pack-hit').focus();
  await page.keyboard.press('f');
  await packSide(page, got[0], 'front');
  await page.keyboard.press('F');
  await packSide(page, got[0], 'back');
  await page.keyboard.press('Space');
  await packSide(page, got[0], 'front');
  await page.keyboard.press('Space');
  await packSide(page, got[0], 'back');
  await tap(page.locator('#pack-zoom-btn'));
  await expect(page.locator('#pack-zoom')).toBeVisible();
  await expect(page.locator('#pack-zoom-pic')).toHaveAttribute('src', new RegExp(`/images/starwars/uk/${got[0]}-b\\.webp$`));
  await page.keyboard.press('Escape');
  await expect(page.locator('#pack-zoom')).toBeHidden();
  await expect(pd).toHaveJSProperty('open', true);

  for (const i of [1, 2]) {
    await tap(page.locator('#pack-next'));
    await reveal(page, tap);
    await packSide(page, got[i], 'front');
  }
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#pack-summary')).toBeVisible();
  await expect(page.locator('#sum-cards .sum-card')).toHaveCount(3);

  // summary → the big two-sided card of the first one; Esc back to the summary
  await tap(page.locator('#sum-cards .sum-card').first());
  const dd = page.locator('#card-dialog');
  await expect(dd).toHaveJSProperty('open', true);
  await expect(dd).toHaveAttribute('data-col', 'starwars');
  await expect(dd).toHaveAttribute('data-two', '');
  await detailSide(page, got[0], 'front');
  await tap(page.locator('#detail-flip'));
  await detailSide(page, got[0], 'back');
  await page.keyboard.press('Escape');
  await expect(dd).toHaveJSProperty('open', false);
  await expect(pd).toHaveJSProperty('open', true);

  // buy again: another 10, the same collection
  await expect(page.locator('#pack-again')).toBeEnabled();
  await page.waitForTimeout(400); // for 350 ms after the summary has come «one more» takes no press
  await tap(page.locator('#pack-again'));
  await expect(pd).toHaveAttribute('data-col', 'starwars');
  await expect.poll(() => coins(page)).toBe(c0 - 20);
  expect(Object.values(await inventory(page, 'starwars')).reduce((a, b) => a + b, 0)).toBe(6);
  await tap(page.locator('#pack-skip'));
  await expect(page.locator('#pack-summary')).toBeVisible();
  await tap(page.locator('#pack-done'));
  await expect(pd).toHaveJSProperty('open', false);
  const owned = Object.keys(await inventory(page, 'starwars')).length;
  await expect(page.locator('#sw-album button.tile')).toHaveCount(owned);
  await expect(page.locator('#col-n-starwars')).toHaveText(`${owned} / 200`);
  expect(creatureImgs, 'a Star Wars pack never asks for creature images').toEqual([]);
});

test('pack: not enough coins → disabled button + hint (1 coin short); the summary cannot buy again', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await open(page, '/');
  await page.evaluate(() => KF.spendCoins(KF.get().coins - 19)); // 19: one pack, then 9 left
  await toStarWars(page, tap);
  await expect(page.locator('#sw-open-pack')).toBeEnabled();
  await expect(page.locator('#sw-pack-hint')).toBeHidden();
  await tap(page.locator('#sw-open-pack'));
  await tap(page.locator('#pack-skip'));
  await expect(page.locator('#pack-summary')).toBeVisible();
  expect(await coins(page)).toBe(9);
  await expect(page.locator('#pack-again')).toBeDisabled();
  await expect(page.locator('#again-hint')).toBeVisible();
  await expect(page.locator('#again-hint')).toContainText('1');
  await tap(page.locator('#pack-done'));
  await expect(page.locator('#sw-open-pack')).toBeDisabled();
  await expect(page.locator('#sw-pack-hint')).toBeVisible();
  await expect(page.locator('#sw-pack-hint')).toContainText('1');
  // nothing happens on a click: no charge, no dialog
  await page.evaluate(() => window.__album.buyPack('starwars'));
  await expect(page.locator('#pack-dialog')).toHaveJSProperty('open', false);
  expect(await coins(page)).toBe(9);
  expect(await page.evaluate(() => KF.get().stats.packs)).toBe(1);
});

test('big card from the album: flip (tap, F, Space), magnifier on the back, arrows, Esc; no creature images', async ({ page, tap }) => {
  await open(page, '/');
  const [a, b] = await ids(page, { fac: 'rebels' });
  await withCards(page, { starwars: { [a]: 1, [b]: 1 } });
  await toStarWars(page, tap);
  const creatureImgs = watchCreatureImages(page);
  await tap(page.locator(`#sw-album button.tile[data-id="${a}"]`));
  const dd = page.locator('#card-dialog');
  await expect(dd).toHaveJSProperty('open', true);
  await expect(dd).toHaveAttribute('data-col', 'starwars');
  await detailSide(page, a, 'front');
  await expect(page.locator('#detail-pos')).toHaveText('Картка 1 / 2');
  await tap(page.locator('#detail-card .cr-flip'));
  await detailSide(page, a, 'back');
  await page.keyboard.press('F');
  await detailSide(page, a, 'front');
  await page.locator('#detail-card .cr-flip').focus();
  await page.keyboard.press('Space');
  await detailSide(page, a, 'back');
  await tap(page.locator('#detail-zoom'));
  await expect(page.locator('#zoom-view')).toBeVisible();
  await expect(page.locator('#zoom-pic')).toHaveAttribute('src', new RegExp(`/images/starwars/uk/${a}-b\\.webp$`));
  await page.keyboard.press('Escape');
  await expect(page.locator('#zoom-view')).toBeHidden();
  await page.keyboard.press('ArrowRight');
  await detailSide(page, b, 'front');
  await page.keyboard.press('Escape');
  await expect(dd).toHaveJSProperty('open', false);
  expect(creatureImgs).toEqual([]);
});

// ---------- selling ----------

test('sell: one duplicate from the big card (+2), sell all with a confirm (+2 +5 +15), last copies kept, other albums untouched', async ({
  page,
  tap,
}) => {
  await open(page, '/');
  const [c0] = await ids(page, { cat: 'common' });
  const [r0] = await ids(page, { cat: 'rare' });
  const [l0, l1] = await ids(page, { cat: 'legend' });
  const fb = await page.evaluate(() => KF.CARDS[0].id);
  await withCards(page, {
    starwars: { [c0]: 3, [r0]: 2, [l0]: 2, [l1]: 1 },
    creatures: { c001: 3 },
    cards: { [fb]: 2 },
  });
  await toStarWars(page, tap);
  const w0 = await coins(page);
  await expect(page.locator('#sw-sell-all')).toBeVisible();

  // one copy of the common from its big card
  await page.evaluate((id) => window.__album.openDetail(id, 'starwars'), c0);
  await expect(page.locator('#detail-sell')).toContainText('+2');
  await tap(page.locator('#detail-sell'));
  expect(await count(page, 'starwars', c0)).toBe(2);
  expect(await coins(page)).toBe(w0 + 2);
  await page.keyboard.press('Escape');

  // the single legend has no sell button
  await page.evaluate((id) => window.__album.openDetail(id, 'starwars'), l1);
  await expect(page.locator('#detail-sell')).toBeHidden();
  await page.keyboard.press('Escape');

  // sell all: «no» changes nothing
  await tap(page.locator('#sw-sell-all'));
  await expect(page.locator('#ask-dialog')).toHaveJSProperty('open', true);
  await expect(page.locator('#ask-yes')).toContainText('+22');
  await tap(page.locator('#ask-no'));
  await expect(page.locator('#ask-dialog')).toHaveJSProperty('open', false);
  expect(await coins(page)).toBe(w0 + 2);
  expect(await count(page, 'starwars', c0)).toBe(2);
  // «yes»: common 1 × 2 + rare 1 × 5 + legend 1 × 15
  await tap(page.locator('#sw-sell-all'));
  await tap(page.locator('#ask-yes'));
  await expect(page.locator('#ask-dialog')).toHaveJSProperty('open', false);
  await expect.poll(() => coins(page)).toBe(w0 + 2 + 22); // sold just after the dialog has closed
  expect(await inventory(page, 'starwars')).toEqual({ [c0]: 1, [r0]: 1, [l0]: 1, [l1]: 1 });
  await expect(page.locator('#sw-sell-all')).toBeHidden();
  expect(await inventory(page, 'creatures')).toEqual({ c001: 3 });
  expect(await count(page, 'cards', fb)).toBe(2);
  await expect(page.locator('#sw-album button.tile')).toHaveCount(4);
});

// ---------- exchanger (?parent sandbox, no network) ----------

const watchApi = (page) => {
  const hits = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/')) hits.push(r.url());
  });
  return hits;
};
// Sandbox player: eligible (one answer), logged in; the two load-time notices answered (invitation declined, award ok).
const tradeStart = async (page, tap, { lang, starwars = {} } = {}) => {
  const hits = watchApi(page);
  await withCards(page, { starwars }, lang);
  await page.evaluate(() => KF.answer('word-match', true));
  await page.evaluate(() => KF.auth.login(1, '1234'));
  const note = page.locator('#trade-note[open]');
  await expect(note).toBeVisible();
  await tap(page.locator('#trade-note .tn-foot .btn-light'));
  await expect(page.locator('#trade-note .tn-item')).toBeVisible();
  await tap(page.locator('#trade-note .tn-foot .btn:not(.btn-light)'));
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  return hits;
};

for (const lang of [undefined, 'es']) {
  const L = lang || 'uk';
  test(`exchanger (${L}): Star Wars in the collection switch, friend room offers, a general instant match; no network`, async ({
    page,
    tap,
  }) => {
    await open(page, '/', { lang });
    const commons = await ids(page, { cat: 'common' });
    const mine = commons[40]; // not one of the sandbox offers (they are the first commons)
    const hits = await tradeStart(page, tap, { lang, starwars: { [mine]: 2 } });
    await toStarWars(page, tap);
    await tap(page.locator('#col-starwars [data-trade-open]'));
    await expect(page.locator('#trade-dialog')).toBeVisible();
    const cols = page.locator('#tr-cols');
    await expect(cols).toBeVisible();
    await expect(cols.locator('[data-col]:not([hidden])')).toHaveCount(3);
    await expect(cols.locator('[data-col="starwars"]')).toHaveAttribute('aria-pressed', 'true');

    // the friend room (exchanger 3): 102's two Star Wars offers, drawn from the Star Wars images
    await tap(page.locator('#tr-tab-friends'));
    await tap(page.locator('#tr-body [data-k="x3"]'));
    await expect(page.locator('#tr-body .tr-group').first()).toBeVisible();
    await expect(cols.locator('[data-col="starwars"]')).toHaveAttribute('aria-pressed', 'true');
    const offers = page.locator('#tr-body .tr-group .tr-card');
    await expect(offers).toHaveCount(2);
    for (const src of await offers.locator('img').evaluateAll((els) => els.map((e) => e.getAttribute('src'))))
      expect(src).toMatch(new RegExp(`/images/starwars/${L}/(thumb/)?s\\d{3}\\.webp$`));
    if (lang) await expectNoCyrillic(page, 'Star Wars room');
    // switching the collection shows the other offers, back again
    await tap(cols.locator('[data-col="football"]'));
    await expect(offers.first()).toBeVisible();
    expect(await offers.locator('img[src*="/images/starwars/"]').count()).toBe(0);
    await tap(cols.locator('[data-col="starwars"]'));
    await expect(offers).toHaveCount(2);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page.locator('#trade-dialog')).toBeHidden();

    // a duplicate into the general exchanger: a friend's Star Wars common comes at once
    const w0 = await coins(page);
    await page.evaluate((id) => window.__album.openDetail(id, 'starwars'), mine);
    await tap(page.locator('#detail-trade'));
    await tap(page.locator('#deal-panel [data-k="g"]'));
    await expect(page.locator('#deal-panel .deal-won')).toBeVisible();
    if (lang) await expectNoCyrillic(page, 'Star Wars instant match');
    const inv = await inventory(page, 'starwars');
    expect(inv[mine]).toBe(1);
    const got = Object.keys(inv).filter((id) => id !== mine);
    expect(got).toHaveLength(1);
    expect(commons).toContain(got[0]);
    expect(inv[got[0]]).toBe(1);
    expect(await coins(page), 'trading never pays').toBe(w0);
    expect(hits, 'no network in ?parent').toEqual([]);
  });
}

// ---------- Spanish site ----------

test('?lang=es: the Star Wars album, pack and big card are Spanish only, Spanish images', { tag: '@laptop' }, async ({ page, tap }) => {
  await open(page, '/', { lang: 'es' });
  const [h] = await ids(page, { fac: 'hunters' });
  await withCards(page, { starwars: { [h]: 2 } }, 'es');
  await toStarWars(page, tap);
  await expect(page.locator('#col-starwars h2')).toHaveText('Star Wars');
  await expect(page.locator('#col-btn-starwars')).toContainText('Star Wars');
  await expect(page.locator('#sw-filter .el-chip[data-fac="hunters"]')).toContainText('Cazarre');
  await expectNoCyrillic(page, 'on the Star Wars album');
  await expect(page.locator('#sw-album button.tile img').first()).toHaveAttribute('src', /\/starwars\/es\/thumb\/s\d{3}\.webp$/);
  await tap(page.locator('#sw-sell-all'));
  await expectNoCyrillic(page, 'in the sell-all confirm');
  await tap(page.locator('#ask-no'));

  await tap(page.locator('#sw-open-pack'));
  await expect(page.locator('#pack-dialog')).toHaveJSProperty('open', true);
  await expectNoCyrillic(page, 'in the sealed Star Wars pack');
  const got = await page.evaluate(() => window.__album.pack.ids);
  await reveal(page, tap);
  await packSide(page, got[0], 'front', 'es');
  await expectNoCyrillic(page, 'on a revealed Star Wars card');
  await tap(page.locator('#pack-hit'));
  await packSide(page, got[0], 'back', 'es');
  await expectNoCyrillic(page, 'on the back of a Star Wars card');
  await tap(page.locator('#pack-skip'));
  await expect(page.locator('#pack-summary')).toBeVisible();
  await expectNoCyrillic(page, 'in the Star Wars pack summary');
  await tap(page.locator('#pack-done'));

  await page.evaluate((id) => window.__album.openDetail(id, 'starwars'), h);
  await detailSide(page, h, 'front', 'es');
  await expectNoCyrillic(page, 'on the big Star Wars card');
  await tap(page.locator('#detail-zoom'));
  await expect(page.locator('#zoom-pic')).toHaveAttribute('src', new RegExp(`/images/starwars/es/${h}-b\\.webp$`));
  await expectNoCyrillic(page, 'in the magnifier');
});

// ---------- 320 px phones ----------

test('320 px: the 3-way switch and the faction chips fit without horizontal scroll', async ({ page, tap }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, '/');
  await toStarWars(page, tap);
  const overflowX = () => page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);
  expect(await overflowX(), 'page').toBeLessThanOrEqual(0);
  for (const sel of ['#col-switch', '#sw-filter', '#sw-own']) {
    const r = await page.locator(sel).evaluate((el) => ({
      over: el.scrollWidth - el.clientWidth,
      kids: [...el.children].filter((c) => !c.hidden).map((c) => c.getBoundingClientRect()),
    }));
    expect(r.over, `${sel}: own scroll`).toBeLessThanOrEqual(0);
    for (const b of r.kids) {
      expect(b.left, `${sel}: a child starts inside`).toBeGreaterThanOrEqual(0);
      expect(b.right, `${sel}: a child ends inside`).toBeLessThanOrEqual(320);
    }
  }
  // the three switch buttons are big enough to tap
  for (const b of await page
    .locator('#col-switch [data-col]:not([hidden])')
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect())))
    expect(b.height).toBeGreaterThanOrEqual(44);
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, '/', { lang: 'es' });
  await toStarWars(page, tap);
  expect(await overflowX(), 'page (es: Cazarrecompensas)').toBeLessThanOrEqual(0);
});
