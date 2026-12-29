// Card exchanger UI (catalog) on the ?parent sandbox: KF.trade fixtures in shared/kf.js (friends 101–103 eligible, 104 not;
// exchanger 2 = invitation from 101; exchanger 3 = active with 102; general pool of football commons; an overdue creature
// token resolved by the system fallback). Rules: .pi/plan-trade.md. The sandbox never calls the network.
import { test, expect, open, expectNoCyrillic } from './helpers.mjs';

// Every /api/ request the page makes (must stay empty in ?parent).
const watchApi = (page) => {
  const hits = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/')) hits.push(r.url());
  });
  return hits;
};

/** ?parent catalog; eligible = answered once (stats.correct > 0); login = the sandbox demo player (PIN 1234). */
const start = async (page, { lang, eligible = true, login = true } = {}) => {
  const hits = watchApi(page);
  // Proving a test red: KF_E2E_KF / KF_E2E_CATALOG = a scratch copy served instead of shared/kf.js / catalog.js.
  if (process.env.KF_E2E_KF) await page.route('**/shared/kf.js', (r) => r.fulfill({ path: process.env.KF_E2E_KF }));
  if (process.env.KF_E2E_CATALOG) await page.route('**/catalog.js', (r) => r.fulfill({ path: process.env.KF_E2E_CATALOG }));
  await open(page, '/', { lang });
  if (eligible) await page.evaluate(() => KF.answer('word-match', true));
  if (login) await page.evaluate(() => KF.auth.login(1, '1234'));
  return hits;
};

const note = (page) => page.locator('#trade-note[open]');
const noteYes = (page) => page.locator('#trade-note .tn-foot .btn:not(.btn-light)');
const noteNo = (page) => page.locator('#trade-note .tn-foot .btn-light');
const view = (page) => page.evaluate(() => KF.trade.load());
const exStatus = async (page, id) => (await view(page)).exchangers.find((x) => x.id === id)?.status;
const count = (page, col, id) => page.evaluate(([c, i]) => KF.get()[c][i] || 0, [col, id]);
const total = (page, col) => page.evaluate((c) => Object.values(KF.get()[c]).reduce((a, b) => a + b, 0), col);
const cardOf = (page, cat, i) => page.evaluate(([c, n]) => KF.CARDS.filter((x) => x.cat === c)[n].id, [cat, i]);

/** Load-time notices: the invitation (accept or decline), then the award of the overdue token. */
const answerNotices = async (page, tap, accept) => {
  await expect(note(page)).toBeVisible();
  await tap(accept ? noteYes(page) : noteNo(page));
  await expect(page.locator('#trade-note .tn-item')).toBeVisible(); // the award notice
  await tap(noteYes(page));
  await expect(page.locator('dialog[open]')).toHaveCount(0);
};

const openExchanger = async (page, tap) => {
  await tap(page.locator('#tab-album'));
  await tap(page.locator('#col-football [data-trade-open]'));
  await expect(page.locator('#trade-dialog')).toBeVisible();
};

for (const lang of [undefined, 'es']) {
  const L = lang ? ' (es)' : '';

  test(`load-time notices: invitation accepted, then the overdue award; no network${L}`, { tag: '@laptop' }, async ({ page, tap }) => {
    const hits = await start(page, { lang, login: false });
    expect(await total(page, 'creatures')).toBe(0);
    await page.evaluate(() => KF.auth.login(1, '1234'));
    await expect(note(page)).toBeVisible();
    await expect(page.locator('#tn-title')).toContainText(lang ? 'Marco' : 'Марко');
    if (lang) await expectNoCyrillic(page, 'invitation');
    await tap(noteYes(page));
    await expect(page.locator('#trade-note .tn-item')).toBeVisible();
    if (lang) await expectNoCyrillic(page, 'award');
    expect(await total(page, 'creatures'), 'the system fallback gave one creature').toBe(1);
    await tap(noteYes(page));
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    expect(await exStatus(page, 2)).toBe('active');
    await expect.poll(async () => (await view(page)).notifications).toEqual([]);
    expect(hits).toEqual([]);
  });

  test(`card view of a duplicate: sell vs put in the exchanger; general instant match and waiting${L}`, async ({ page, tap }) => {
    const hits = await start(page, { lang });
    await answerNotices(page, tap, false);
    const [match, wait, sell] = [await cardOf(page, 'common', 20), await cardOf(page, 'legend', 3), await cardOf(page, 'legend', 4)];
    const pool = [await cardOf(page, 'common', 1), await cardOf(page, 'common', 2)]; // the friends' general offers
    await page.evaluate((ids) => ids.forEach((id) => [1, 2].forEach(() => KF.giveCard(id))), [match, wait, sell]);
    const coins = await page.evaluate(() => KF.get().coins);
    await tap(page.locator('#tab-album'));

    // sell: coins, one copy left, no trade
    await page.evaluate((id) => window.__album.openDetail(id, 'football'), sell);
    await expect(page.locator('#detail-sell')).toBeVisible();
    await expect(page.locator('#detail-trade')).toBeVisible();
    await tap(page.locator('#detail-sell'));
    expect(await count(page, 'cards', sell)).toBe(1);
    expect(await page.evaluate(() => KF.get().coins)).toBe(coins + 15);
    await expect(page.locator('#detail-trade')).toBeHidden();
    await page.keyboard.press('Escape');

    // put → general: a pool card I miss comes at once
    await page.evaluate((id) => window.__album.openDetail(id, 'football'), match);
    await tap(page.locator('#detail-trade'));
    await expect(page.locator('#deal-panel [data-k="g"]')).toBeVisible();
    await expect(page.locator('#deal-panel [data-k="r3"]'), 'my active friend exchanger is offered too').toBeVisible();
    if (lang) await expectNoCyrillic(page, 'deal panel');
    await tap(page.locator('#deal-panel [data-k="g"]'));
    await expect(page.locator('#deal-panel .deal-won')).toBeVisible();
    if (lang) await expectNoCyrillic(page, 'instant match');
    expect(await count(page, 'cards', match)).toBe(1);
    const got = await page.evaluate((ids) => ids.filter((id) => KF.get().cards[id] === 1), pool);
    expect(got.length, 'exactly one pool card received').toBe(1);
    await tap(page.locator('#deal-panel [data-k="back"]'));
    await page.keyboard.press('Escape');

    // put → general: no legend offered → the ticket waits
    await page.evaluate((id) => window.__album.openDetail(id, 'football'), wait);
    await tap(page.locator('#detail-trade'));
    await tap(page.locator('#deal-panel [data-k="g"]'));
    await expect(page.locator('#deal-panel .deal-msg')).toBeVisible();
    await expect(page.locator('#deal-panel .deal-won')).toHaveCount(0);
    expect(await count(page, 'cards', wait)).toBe(1);
    const t = (await view(page)).entries.find((e) => e.cardId === wait);
    expect([t.exchangerId, t.tokenStatus, t.rarity]).toEqual([1, 'waiting', 'legend']);
    await tap(page.locator('#deal-panel [data-k="back"]'));
    await expect(page.locator('#detail-sell'), 'no duplicate left to sell').toBeHidden();
    expect(await page.evaluate(() => KF.get().coins), 'trading never pays').toBe(coins + 15);
    expect(hits).toEqual([]);
  });

  test(`friend room: only offers with a ticket of that rarity can be taken; closing → 72 h → closed, my offer back${L}`, async ({
    page,
    tap,
  }) => {
    const hits = await start(page, { lang });
    await answerNotices(page, tap, false);
    const yamal = await cardOf(page, 'common', 3); // 102's common offer in exchanger 3
    const mine = await cardOf(page, 'common', 4); // my own waiting offer there
    await openExchanger(page, tap);
    await tap(page.locator('#tr-tab-friends'));
    await tap(page.locator('#tr-body [data-k="x3"]'));
    await expect(page.locator('#tr-body .tr-group').first()).toBeVisible();
    if (lang) await expectNoCyrillic(page, 'room');
    // 102 offers 4 cards; I hold one common ticket → only the football common is a button
    await expect(page.locator('#tr-body button.tr-card')).toHaveCount(1);
    expect(await page.locator('#tr-body .tr-card:not(button):not(.is-mine)').count()).toBeGreaterThan(0);
    await tap(page.locator('#tr-body button.tr-card'));
    await tap(page.locator('#tr-sheet .sheet-acts .btn:not(.btn-light)'));
    await expect(page.locator('#tr-sheet-card.won')).toBeVisible();
    expect(await count(page, 'cards', yamal)).toBe(1);
    await tap(page.locator('#tr-sheet .sheet-acts .btn'));
    await expect(page.locator('#tr-body button.tr-card'), 'the ticket is spent').toHaveCount(0);

    // close: confirm sheet → closing (3 days)
    await tap(page.locator('#tr-body .tr-danger'));
    await expect(page.locator('#tr-sheet-card')).toBeVisible();
    if (lang) await expectNoCyrillic(page, 'close sheet');
    await tap(page.locator('#tr-sheet .sheet-acts .btn-gold'));
    await expect(page.locator('#tr-body .tr-note')).toContainText(lang ? '3 días' : '3 дні');
    expect(await exStatus(page, 3)).toBe('closing');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page.locator('#trade-dialog')).toBeHidden();

    expect(await count(page, 'cards', mine)).toBe(0);
    await page.evaluate(() => KF.trade._sandboxAdvance(71));
    expect(await exStatus(page, 3), 'still closing before 72 h').toBe('closing');
    await page.evaluate(() => KF.trade._sandboxAdvance(1));
    // the notice waits for free dialogs (300 ms polls) and the lazy pass: slow under a full parallel run
    await expect(note(page), 'the closed notice').toBeVisible({ timeout: 20_000 });
    if (lang) await expectNoCyrillic(page, 'closed notice');
    expect(await exStatus(page, 3)).toBe('closed');
    expect(await count(page, 'cards', mine), 'my untaken offer came back').toBe(1);
    expect(await count(page, 'cards', yamal), 'the taken card stays').toBe(1);
    expect(hits).toEqual([]);
  });
}

test('invitation declined → declined; the friend picker lists the eligible friends only and invites', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  const hits = await start(page);
  await answerNotices(page, tap, false);
  expect(await exStatus(page, 2)).toBe('declined');
  await openExchanger(page, tap);
  await tap(page.locator('#tr-tab-friends'));
  await tap(page.locator('#tr-body .tr-actions .btn'));
  await expect(page.locator('#tr-body .player').first()).toBeVisible();
  const names = await page.locator('#tr-body .player').allInnerTexts();
  expect(names.join(' ')).not.toContain('Оля'); // 104 is not eligible
  expect(names.join(' ')).toContain('Данило');
  await expect(page.locator('#tr-body .player svg').first(), 'shirts as on the login screen').toBeVisible();
  await tap(page.locator('#tr-body .player', { hasText: 'Данило' }));
  await expect
    .poll(async () => (await view(page)).exchangers.find((x) => x.friend?.id === 103)?.status, { message: 'invitation to 103' })
    .toBe('pending');
  expect(hits).toEqual([]);
});

test('guest and not-yet-eligible players see a hint instead of the exchanger; no load-time dialog', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  const hits = await start(page, { eligible: false, login: false });
  await openExchanger(page, tap);
  await expect(page.locator('#tr-body .tr-state')).toBeVisible();
  await expect(page.locator('#tr-body .tr-state .btn').first(), 'a sign-in button').toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#trade-dialog')).toBeHidden();
  await page.evaluate(() => KF.auth.login(1, '1234'));
  await page.waitForTimeout(500);
  await expect(note(page)).toHaveCount(0);
  await tap(page.locator('#col-football [data-trade-open]'));
  await expect(page.locator('#tr-body .tr-state')).toContainText('Спочатку');
  await expect(page.locator('#tr-tabs')).toBeHidden();
  expect(hits).toEqual([]);
});

test('parents section: restore/reset hidden with a note when the account forbids them (KF.parentToolsAllowed)', { tag: '@laptop' }, async ({
  page,
}) => {
  await start(page, { eligible: false });
  await expect(page.locator('#reset-btn')).toBeAttached();
  expect(await page.evaluate(() => KF.parentToolsAllowed())).toBe(true); // ?parent: tools stay available
  expect(await page.evaluate(() => !document.getElementById('reset-btn').hidden && !document.getElementById('restore-box').hidden)).toBe(
    true,
  );
  // a real logged-in account answers false (unit: kf-sync.test.mjs); the catalog must hide both tools then
  await page.evaluate(() => {
    KF.parentToolsAllowed = () => false;
    KF.answer('word-match', true);
  });
  expect(
    await page.evaluate(() => ({
      note: !document.getElementById('tools-locked').hidden,
      reset: document.getElementById('reset-btn').hidden,
      restore: document.getElementById('restore-box').hidden,
    })),
  ).toEqual({ note: true, reset: true, restore: true });
});

test('keyboard only: Enter answers the notices, arrows switch tabs, Esc goes back one step at a time', { tag: '@laptop' }, async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'laptop keyboard');
  await start(page);
  await expect(note(page)).toBeVisible();
  await expect(noteYes(page)).toBeFocused();
  await page.keyboard.press('Enter'); // accept
  await expect(page.locator('#trade-note .tn-item')).toBeVisible();
  await page.keyboard.press('Enter'); // award: ok
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(await exStatus(page, 2)).toBe('active');
  await page.locator('#tab-album').focus();
  await page.keyboard.press('Enter');
  const btn = page.locator('#col-football [data-trade-open]');
  await btn.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#tr-tab-general')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tr-tab-friends')).toBeFocused();
  await expect(page.locator('#tr-body button.tr-row')).toHaveCount(2);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter'); // the first room
  await expect(page.locator('#tr-body .tr-sec').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#tr-tab-friends')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#trade-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#trade-dialog')).toBeHidden();
  await expect(btn).toBeFocused();
  // card view: Esc closes the where-to panel first, then the card
  const id = await cardOf(page, 'common', 20);
  await page.evaluate((c) => {
    KF.giveCard(c);
    KF.giveCard(c);
    window.__album.openDetail(c, 'football');
  }, id);
  await page.locator('#detail-trade').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#deal-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#deal-panel')).toBeHidden();
  await expect(page.locator('#card-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#card-dialog')).toBeHidden();
  expect(await count(page, 'cards', id), 'nothing traded').toBe(2);
});
