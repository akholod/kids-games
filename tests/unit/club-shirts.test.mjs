// KF.clubStatus / KF.acquireClub / KF.look / KF.setLook: the real client against the real Worker.
// Contract: .pi/plan-shirts-contract.md («Client API», «Progress state»). Prices: oviedo, gijon 30 (std); barcelona 60 (rare).
import test from 'node:test';
import assert from 'node:assert/strict';
import { day, FOOTBALL_CARDS, makeBrowser, makeServer, plain, progressOf } from './club-env.mjs';

const buy = (tab, id, expectedPrice = 30) => tab.KF.acquireClub(id, { mode: 'buy', expectedPrice }).then(plain);
const take = (tab, id, expectedPrice = 30) => tab.KF.acquireClub(id, { mode: 'free', expectedPrice }).then(plain);
const wallet = (tab) => tab.KF.get().coins;
const shirts = (tab) => plain(tab.KF.get().clubShirts);
const isShop = (m, p) => m === 'POST' && p === '/api/me/club-shirt';
const isPut = (m, p) => m === 'PUT' && p === '/api/progress';
const sold = (id, coins) => ({ ok: true, id, charged: 30, alreadyOwned: false, coins });
const mine = (id, coins) => ({ ok: true, id, charged: 0, alreadyOwned: true, coins });
const gate = () => {
  let open;
  const wait = new Promise((r) => {
    open = r;
  });
  return { wait, open };
};
const until = async (cond) => {
  for (let i = 0; i < 5000 && !cond(); i++) await new Promise((r) => setImmediate(r));
  assert.ok(cond(), 'never happened');
};

/** A server, a player with `state` and one logged-in page. */
const start = async (state = progressOf({ coins: 100 }), opts = {}) => {
  const srv = makeServer();
  const p = await srv.player(state);
  const browser = makeBrowser(srv, opts);
  const tab = await browser.open().login(p);
  return { srv, p, browser, tab };
};
const device = (srv, p) => makeBrowser(srv).open().login(p);

// ---- Buying ----

test('buy: 100 → 70 here and on the server, the shirt is owned; later syncs change nothing', async () => {
  const { p, tab } = await start();
  assert.deepEqual(await buy(tab, 'oviedo'), sold('oviedo', 70));
  assert.deepEqual([wallet(tab), shirts(tab), tab.KF.get().freeClub], [70, ['oviedo'], null]);
  assert.equal(tab.KF.clubStatus('oviedo').owned, true);
  await tab.sync();
  await tab.sync();
  assert.deepEqual([wallet(tab), p.stored().state.coins, p.stored().state.clubShirts], [70, 70, ['oviedo']]);
});

test('buy: events: `change` with the new wallet, `coins` −30 once; purse and daily budget untouched', async () => {
  const { tab } = await start(progressOf({ coins: 100 }));
  tab.KF.answer('quiz', true); // an open round with 1 coin in the purse and 1 unit in today's budget
  await tab.sync();
  tab.events.length = 0;
  const [round, earned] = [plain(tab.KF.round()), plain(tab.KF.get().earned)];
  assert.equal(round.coins, 1);
  const seen = [];
  tab.KF.on('change', (s) => seen.push(s.coins));
  await buy(tab, 'oviedo');
  await tab.sync();
  assert.deepEqual(tab.coinEvents(), [-30]);
  assert.ok(seen.includes(70), `change: ${seen}`);
  assert.deepEqual(plain(tab.KF.round()), round);
  assert.deepEqual(plain(tab.KF.get().earned), earned);
  assert.deepEqual(
    tab.events.filter((e) => e.type === 'purse' || e.type === 'settle'),
    [],
  );
  assert.equal(tab.KF.finishGame('quiz', { score: 1, max: 2 }).coins, 71);
});

test('buy: an owned shirt costs nothing and makes no `coins` event', async () => {
  const { srv, tab } = await start();
  await buy(tab, 'oviedo');
  tab.events.length = 0;
  assert.deepEqual(await buy(tab, 'oviedo'), mine('oviedo', 70));
  assert.deepEqual(tab.coinEvents(), []);
  assert.equal(srv.stored(1).state.coins, 70);
});

test('free: no charge, no `coins` event, only once', async () => {
  const { p, tab } = await start(progressOf({ coins: 5 }));
  assert.equal(tab.KF.clubStatus('barcelona').canFree, true);
  assert.deepEqual(await take(tab, 'barcelona', 60), { ok: true, id: 'barcelona', charged: 0, alreadyOwned: false, coins: 5 });
  assert.deepEqual([shirts(tab), tab.KF.get().freeClub, wallet(tab)], [['barcelona'], 'barcelona', 5]);
  assert.deepEqual(tab.coinEvents(), []);
  assert.equal(tab.KF.clubStatus('oviedo').canFree, false);
  assert.deepEqual(await take(tab, 'oviedo'), { ok: false, error: 'free_used' });
  assert.deepEqual([p.stored().state.clubShirts, p.stored().state.freeClub], [['barcelona'], 'barcelona']);
});

test('free: a brand-new account that has saved nothing yet can take it', async () => {
  const { p, tab } = await start(null);
  assert.deepEqual(await take(tab, 'oviedo'), { ok: true, id: 'oviedo', charged: 0, alreadyOwned: false, coins: 0 });
  await tab.sync();
  assert.deepEqual([p.stored().state.clubShirts, p.stored().state.freeClub], [['oviedo'], 'oviedo']);
});

test('refusals of the shop: the error, and nothing changes', async () => {
  const { p, tab } = await start(progressOf({ coins: 59 }));
  for (const [id, mode, price, error] of [
    ['barcelona', 'buy', 60, 'insufficient_coins'],
    ['oviedo', 'buy', 29, 'price_changed'],
    ['villarreal', 'buy', 0, 'locked'],
    ['villarreal', 'free', 0, 'locked'],
    ['madrid', 'buy', 30, 'bad_request'],
    ['oviedo', 'gift', 30, 'bad_request'],
  ])
    assert.deepEqual(plain(await tab.KF.acquireClub(id, { mode, expectedPrice: price })), { ok: false, error }, `${mode} ${id}`);
  assert.deepEqual([wallet(tab), shirts(tab), tab.coinEvents()], [59, [], []]);
  assert.deepEqual([p.stored().state.coins, p.stored().state.clubShirts ?? []], [59, []]);
});

test('coins earned here but not sent yet count: they are sent before the purchase', async () => {
  const { p, tab } = await start(progressOf({ coins: 29 }));
  tab.KF.addCoins(1);
  assert.deepEqual(await buy(tab, 'oviedo'), sold('oviedo', 0));
  assert.equal(p.stored().state.coins, 0);
});

// ---- Lost answers ----

test('lost answer, then a retry: charged once, no second debit here', async () => {
  const { srv, p, tab } = await start();
  srv.fault({ match: isShop, lose: true });
  assert.deepEqual(await buy(tab, 'oviedo'), { ok: false, error: 'offline' });
  assert.equal(p.stored().state.coins, 70, 'the server did it');
  assert.deepEqual(await buy(tab, 'oviedo'), mine('oviedo', 70));
  await tab.sync();
  assert.deepEqual([wallet(tab), p.stored().state.coins, p.stored().state.clubShirts], [70, 70, ['oviedo']]);
});

test('a request that never arrived: nothing is charged, the retry buys', async () => {
  const { srv, p, tab } = await start();
  srv.fault({
    match: isShop,
    before: async () => {
      throw new TypeError('network down');
    },
  });
  assert.deepEqual(await buy(tab, 'oviedo'), { ok: false, error: 'offline' });
  assert.deepEqual([wallet(tab), p.stored().state.coins], [100, 100]);
  assert.deepEqual(await buy(tab, 'oviedo'), sold('oviedo', 70));
});

test('lost answer, reload, retry: charged once', async () => {
  const { srv, p, browser, tab } = await start();
  srv.fault({ match: isShop, lose: true });
  await buy(tab, 'oviedo');
  browser.close(tab);
  const again = browser.open();
  assert.equal(again.KF.auth.user.id, p.id);
  assert.deepEqual(await buy(again, 'oviedo'), mine('oviedo', 70));
  await again.sync();
  assert.deepEqual([wallet(again), shirts(again), p.stored().state.coins], [70, ['oviedo'], 70]);
});

test('the page closed in the middle of a purchase: the next page shows it, charged once', async () => {
  const { srv, p, browser, tab } = await start();
  const g = gate();
  srv.fault({ match: isShop, before: () => g.wait });
  buy(tab, 'oviedo');
  await until(() => srv.posts().length === 1);
  browser.close(tab);
  g.open();
  await until(() => p.stored().state.coins === 70);
  const next = browser.open();
  await next.sync();
  assert.deepEqual([wallet(next), shirts(next)], [70, ['oviedo']]);
  assert.deepEqual(await buy(next, 'oviedo'), mine('oviedo', 70));
});

test('a progress PUT whose answer was lost before the purchase does not bring the coins back', async () => {
  const { srv, p, tab } = await start();
  srv.fault({ match: isPut, lose: true });
  tab.KF.addCoins(5);
  await tab.tick(1600); // sent, stored, the answer lost
  assert.equal(p.stored().state.coins, 105);
  assert.deepEqual(await buy(tab, 'oviedo'), sold('oviedo', 75));
  await tab.sync();
  assert.deepEqual([wallet(tab), p.stored().state.coins], [75, 75]);
});

// ---- Tabs and devices ----

test('two tabs buy the same shirt at once: 30 coins in all', async () => {
  const { p, browser, tab } = await start();
  const tab2 = browser.open();
  await tab2.sync();
  const both = await Promise.all([buy(tab, 'oviedo'), buy(tab2, 'oviedo')]);
  assert.deepEqual(both.map((r) => [r.ok, r.charged]).toSorted(), [
    [true, 0],
    [true, 30],
  ]);
  for (const t of [tab, tab2]) await t.sync();
  assert.deepEqual([wallet(tab), wallet(tab2), p.stored().state.coins], [70, 70, 70]);
});

test('two tabs, two shirts, coins for one: one sale, the other is told', async () => {
  const { p, browser, tab } = await start(progressOf({ coins: 40 }));
  const tab2 = browser.open();
  await tab2.sync();
  const both = await Promise.all([buy(tab, 'oviedo'), buy(tab2, 'gijon')]);
  assert.deepEqual(both.map((r) => r.error ?? 'sold').toSorted(), ['insufficient_coins', 'sold']);
  for (const t of [tab, tab2]) await t.sync();
  assert.deepEqual([wallet(tab), wallet(tab2), p.stored().state.coins], [10, 10, 10]);
  assert.equal(p.stored().state.clubShirts.length, 1);
});

test('two devices, the same shirt one after the other: the second gets it without paying', async () => {
  const { srv, p, tab: a } = await start();
  const b = await device(srv, p);
  await buy(a, 'oviedo');
  assert.equal(wallet(b), 100, 'b has not heard of it yet');
  assert.deepEqual(await buy(b, 'oviedo'), mine('oviedo', 70));
  assert.deepEqual(b.coinEvents(), []);
  for (const t of [b, a, b]) await t.sync();
  assert.deepEqual([wallet(a), wallet(b), p.stored().state.coins], [70, 70, 70], 'never 100, never 40');
});

test('two devices, the same shirt at the same moment: 30 coins in all', async () => {
  const { srv, p, tab: a } = await start();
  const b = await device(srv, p);
  await Promise.all([buy(a, 'oviedo'), buy(b, 'oviedo')]);
  for (const t of [a, b, a]) await t.sync();
  assert.deepEqual([wallet(a), wallet(b), p.stored().state.coins], [70, 70, 70]);
  assert.deepEqual([shirts(a), shirts(b)], [['oviedo'], ['oviedo']]);
});

test('two devices take different free shirts: the first one stays, the second is not sold', async () => {
  const { srv, p, tab: a } = await start();
  const b = await device(srv, p);
  await take(a, 'oviedo');
  assert.deepEqual(await take(b, 'gijon'), { ok: false, error: 'free_used' });
  for (const t of [b, a]) await t.sync();
  assert.deepEqual([shirts(a), shirts(b), b.KF.get().freeClub, wallet(b)], [['oviedo'], ['oviedo'], 'oviedo', 100]);
});

test('coins and answers that come while the request is on its way are kept: 100 − 30 + 5', async () => {
  const { srv, p, tab } = await start();
  srv.fault({
    match: isShop,
    before: async () => {
      tab.KF.addCoins(5);
      tab.KF.answer('quiz', false);
    },
  });
  assert.deepEqual(await buy(tab, 'oviedo'), sold('oviedo', 75));
  await tab.sync();
  assert.deepEqual([wallet(tab), p.stored().state.coins, p.stored().state.stats.wrong], [75, 75, 1]);
  assert.deepEqual(p.stored().state.clubShirts, ['oviedo']);
});

test('a device with an old copy and unsent coins: its sync adds only its own coins', async () => {
  const { srv, p, tab: a } = await start();
  const b = await device(srv, p);
  b.KF.addCoins(5);
  await buy(a, 'oviedo');
  await b.tick(1600); // b pushes its old copy (100 + 5, no shirts)
  await b.sync();
  await a.sync();
  assert.deepEqual([wallet(b), wallet(a), p.stored().state.coins], [75, 75, 75]);
  assert.deepEqual([shirts(b), shirts(a), p.stored().state.clubShirts], [['oviedo'], ['oviedo'], ['oviedo']]);
});

test('a tab with an old copy does not write the shirt away', async () => {
  const { p, browser, tab } = await start();
  const tab2 = browser.open();
  await tab2.sync();
  await buy(tab, 'oviedo');
  tab2.KF.addCoins(5);
  for (const t of [tab2, tab, tab2]) await t.sync();
  assert.deepEqual([wallet(tab), wallet(tab2), p.stored().state.coins], [75, 75, 75]);
  assert.deepEqual([shirts(tab2), p.stored().state.clubShirts], [['oviedo'], ['oviedo']]);
});

// ---- Not possible now ----

const unchanged = async (tab, error, requests) => {
  const [before, sent] = [plain(tab.KF.get()), tab.requests];
  tab.events.length = 0;
  assert.deepEqual(await buy(tab, 'oviedo'), { ok: false, error });
  assert.deepEqual(await take(tab, 'gijon'), { ok: false, error });
  assert.deepEqual(plain(tab.KF.get()), before);
  assert.deepEqual(tab.coinEvents(), []);
  if (requests !== undefined) assert.equal(tab.requests - sent, requests);
};

test('offline: refused without a request; after coming back it works', async () => {
  const { tab } = await start();
  tab.navigator.onLine = false;
  await unchanged(tab, 'offline', 0);
  tab.navigator.onLine = true;
  assert.deepEqual(await buy(tab, 'oviedo'), sold('oviedo', 70));
});

test('the network is down although the browser says online: offline', async () => {
  const { srv, p, tab } = await start();
  srv.down = true;
  await unchanged(tab, 'offline');
  assert.deepEqual(srv.posts(), []);
  srv.down = false;
  await tab.sync();
  assert.deepEqual([wallet(tab), p.stored().state.coins], [100, 100]);
});

test('no Web Locks: unsafe, no request', async () => {
  const { tab } = await start(progressOf({ coins: 100 }), { locks: false });
  await unchanged(tab, 'unsafe', 0);
});

test('a guest: preview only', async () => {
  const srv = makeServer();
  const browser = makeBrowser(srv);
  browser.map.set('kf-progress-v1', JSON.stringify(progressOf({ coins: 100 })));
  const tab = browser.open();
  await unchanged(tab, 'guest', 0);
  assert.equal(wallet(tab), 100);
  assert.equal(tab.KF.clubStatus('oviedo').owned, false);
  assert.equal(tab.KF.clubStatus('oviedo').price, 30);
});

test('the session is gone on the server: auth, nothing changes', async () => {
  const { srv, p, tab } = await start();
  srv.db.exec('DELETE FROM sessions');
  await unchanged(tab, 'auth');
  assert.equal(p.stored().state.coins, 100);
});

test('the account changes while the answer of a purchase is on its way: the other player is untouched', async () => {
  const { srv, p, tab } = await start();
  const other = await srv.player(progressOf({ coins: 50 }));
  const g = gate();
  srv.fault({ match: isShop, after: () => g.wait });
  const buying = buy(tab, 'oviedo');
  await until(() => p.stored().state.coins === 70);
  assert.equal((await tab.KF.auth.logout()).ok, true);
  assert.equal((await tab.KF.auth.login(other.id, '1234')).ok, true);
  tab.events.length = 0;
  g.open();
  assert.equal((await buying).ok, false);
  await tab.sync();
  assert.deepEqual([tab.KF.auth.user.id, wallet(tab), shirts(tab), tab.coinEvents()], [other.id, 50, [], []]);
  assert.deepEqual([other.stored().state.coins, other.stored().state.clubShirts ?? []], [50, []]);
  assert.deepEqual([p.stored().state.coins, p.stored().state.clubShirts], [70, ['oviedo']]);
});

// ---- clubStatus ----

test('clubStatus: shirts on sale', async () => {
  const { tab } = await start(progressOf({ clubShirts: ['oviedo'] }));
  const brief = (id) => {
    const { owned, canFree, price, need } = tab.KF.clubStatus(id);
    return { owned, canFree, price, need };
  };
  assert.deepEqual(brief('barcelona'), { owned: false, canFree: true, price: 60, need: null });
  assert.deepEqual(brief('gijon'), { owned: false, canFree: true, price: 30, need: null });
  assert.equal(brief('oviedo').owned, true);
  assert.deepEqual(brief('villarreal'), { owned: false, canFree: false, price: 0, need: 'goals-50' });
});

const ALBUM_49 = Object.fromEntries(FOOTBALL_CARDS.slice(0, 49).map((c) => [c.id, 2])); // doubles do not count
for (const [id, need, target, stats, step, over = {}] of [
  ['villarreal', 'goals-50', 50, { correct: 49 }, (KF) => KF.answer('quiz', true)],
  ['manchester-sky', 'goals-200', 200, { correct: 199 }, (KF) => KF.answer('quiz', true)],
  ['liverpool-red', 'streak-15', 15, { correct: 14, streak: 14, bestStreak: 14 }, (KF) => KF.answer('quiz', true)],
  ['london-red', 'games-10', 10, { games: 9 }, (KF) => KF.finishGame('quiz', { score: 1, max: 2 })],
  ['madrid-stripes', 'days-3', 3, { dayStreak: 2, lastDay: day(-1) }, (KF) => KF.finishGame('quiz', { score: 1, max: 2 })],
  ['newcastle', 'album-50', 50, {}, (KF) => KF.giveCard(FOOTBALL_CARDS[49].id), { cards: ALBUM_49 }],
]) {
  test(`clubStatus: ${id} at ${target - 1}/${target} is closed, at ${target}/${target} it is the player's`, async () => {
    const { srv, p, tab } = await start(progressOf({ ...over, stats }));
    const avatar = `k:club:${id}::7`;
    assert.deepEqual(plain(tab.KF.clubStatus(id)), { owned: false, canFree: false, price: 0, need, current: target - 1, target });
    assert.equal((await tab.KF.auth.setAvatar(avatar)).ok, false);
    step(tab.KF);
    const { owned, current } = tab.KF.clubStatus(id);
    assert.deepEqual([owned, current], [true, target]);
    // worn at once, although the achievement was not on the server yet
    assert.equal((await tab.KF.auth.setAvatar(avatar)).ok, true);
    assert.equal(srv.avatar(p.id), avatar);
    assert.deepEqual(shirts(tab), [], 'prizes are not stored');
  });
}

test('clubStatus: a broken run of days counts from 0, the shirt is still closed', async () => {
  const { tab } = await start(progressOf({ stats: { dayStreak: 2, lastDay: day(-2) } }));
  const { owned, current, target } = tab.KF.clubStatus('madrid-stripes');
  assert.deepEqual([owned, current, target], [false, 0, 3]);
});

test('clubStatus: a prize stays after the run of days is broken', async () => {
  const { srv, p, tab } = await start(progressOf({ achievements: { 'days-3': 1 }, stats: { dayStreak: 1, lastDay: day(-5) } }));
  assert.equal(tab.KF.clubStatus('madrid-stripes').owned, true);
  assert.equal((await tab.KF.auth.setAvatar('k:club:madrid-stripes::9')).ok, true);
  assert.equal(srv.avatar(p.id), 'k:club:madrid-stripes::9');
});

test('setAvatar: a shirt that is not owned is refused, a bought one is worn', async () => {
  const { srv, p, tab } = await start();
  const before = srv.avatar(p.id);
  assert.equal((await tab.KF.auth.setAvatar('k:club:oviedo::7')).ok, false);
  assert.deepEqual([srv.avatar(p.id), tab.KF.auth.user.avatar], [before, before]);
  await buy(tab, 'oviedo');
  assert.equal((await tab.KF.auth.setAvatar('k:club:oviedo::7')).ok, true);
  assert.deepEqual([srv.avatar(p.id), tab.KF.auth.user.avatar, wallet(tab)], ['k:club:oviedo::7', 'k:club:oviedo::7', 70]);
});

// ---- The look ----

const LOOK_A = 'l:tail:ginger:s2:1';
const LOOK_B = 'l:bob:pink:s5:0';

test('look: null at first; saved, synced and read on another device', async () => {
  const { srv, p, tab } = await start();
  assert.equal(tab.KF.look, null);
  tab.events.length = 0;
  assert.equal(tab.KF.setLook(LOOK_A), true);
  assert.equal(tab.KF.look, LOOK_A);
  assert.ok(tab.events.some((e) => e.type === 'change'));
  await tab.sync();
  assert.equal(p.stored().state.look, LOOK_A);
  assert.equal((await device(srv, p)).KF.look, LOOK_A);
});

test('look: broken values and guests are refused', async () => {
  const { tab } = await start(progressOf({ look: LOOK_A }));
  for (const bad of ['l:mohawk:ginger:s2:1', 'l:tail:ginger:s2', '', null, undefined, {}]) assert.equal(tab.KF.setLook(bad), false);
  assert.equal(tab.KF.look, LOOK_A);
  const guest = makeBrowser(makeServer()).open();
  assert.equal(guest.KF.setLook(LOOK_A), false);
  assert.equal(guest.KF.look, null);
});

test('look: changed offline, kept over a reload, sent when the network is back', async () => {
  const { srv, p, browser, tab } = await start();
  srv.down = true;
  tab.navigator.onLine = false;
  assert.equal(tab.KF.setLook(LOOK_A), true);
  await tab.tick(2000);
  browser.close(tab);
  const next = browser.open();
  assert.equal(next.KF.look, LOOK_A);
  srv.down = false;
  await next.sync();
  assert.equal(p.stored().state.look, LOOK_A);
});

test('look: a device that did not touch it takes the new one', async () => {
  const { srv, p, tab: a } = await start(progressOf({ look: LOOK_A }));
  const b = await device(srv, p);
  b.KF.addCoins(1); // unsent change of its own, look untouched
  a.KF.setLook(LOOK_B);
  await a.sync();
  await b.sync();
  assert.deepEqual([b.KF.look, p.stored().state.look], [LOOK_B, LOOK_B]);
});

test('look: two devices changed it: one whole look wins, never a mixture', async () => {
  // from the same start one changes only the hair, the other only the skin and the glasses
  const [start0, hair, skin] = ['l:short:brown:s2:0', 'l:braids:brown:s2:0', 'l:short:brown:s6:1'];
  const { srv, p, tab: a } = await start(progressOf({ look: start0 }));
  const b = await device(srv, p);
  a.KF.setLook(hair);
  b.KF.setLook(skin);
  await a.sync();
  await b.sync();
  await a.sync();
  assert.equal(p.stored().state.look, skin); // the edit that is synced last (its device's own) wins
  assert.deepEqual([a.KF.look, b.KF.look], [p.stored().state.look, p.stored().state.look]);
});

test('look: a purchase and a new look at the same time keep each other', async () => {
  const { srv, p, tab } = await start();
  srv.fault({ match: isShop, before: async () => void tab.KF.setLook(LOOK_A) });
  await buy(tab, 'oviedo');
  await tab.sync();
  assert.deepEqual([p.stored().state.look, p.stored().state.clubShirts, p.stored().state.coins], [LOOK_A, ['oviedo'], 70]);
});

// ---- Guest progress ----

for (const [what, account, want] of [
  ['with a wardrobe', { clubShirts: ['oviedo'], freeClub: 'oviedo', look: LOOK_A }, [['oviedo'], 'oviedo', LOOK_A]],
  ['without one', {}, [[], null, null]],
]) {
  test(`adopting a guest: coins come over, shirts and look do not (an account ${what})`, async () => {
    const srv = makeServer();
    const p = await srv.player(progressOf({ coins: 10, ...account }));
    const browser = makeBrowser(srv);
    const guest = progressOf({ coins: 7, clubShirts: ['eibar', 'gijon'], freeClub: 'eibar', look: LOOK_B });
    browser.map.set('kf-progress-v1', JSON.stringify(guest));
    const tab = await browser.open().login(p);
    assert.equal(tab.KF.auth.adoptGuest(), true);
    const local = () => [shirts(tab), tab.KF.get().freeClub, tab.KF.look];
    assert.deepEqual(local(), want);
    await tab.sync();
    const { clubShirts = [], freeClub = null, look = null, coins } = p.stored().state;
    assert.deepEqual([clubShirts, freeClub, look], want);
    assert.deepEqual([local(), coins], [want, 17]);
  });
}

// ---- ?parent ----

const sandbox = async () => {
  const browser = makeBrowser(null, { search: '?parent' });
  const tab = browser.open();
  assert.equal((await tab.KF.auth.login(1, '1234')).ok, true);
  tab.events.length = 0;
  return { browser, tab };
};

test('?parent: buying: 100 → 70, again for nothing, a reload keeps it, no network', async () => {
  const { browser, tab } = await sandbox();
  assert.deepEqual(await buy(tab, 'oviedo'), sold('oviedo', 70));
  assert.deepEqual(tab.coinEvents(), [-30]);
  assert.ok(tab.events.some((e) => e.type === 'change'));
  assert.deepEqual(await buy(tab, 'oviedo'), mine('oviedo', 70));
  assert.deepEqual(tab.coinEvents(), [-30]);
  browser.close(tab);
  const next = browser.open();
  assert.deepEqual([wallet(next), shirts(next)], [70, ['oviedo']]);
  assert.deepEqual(await buy(next, 'oviedo'), mine('oviedo', 70));
  assert.equal(tab.requests + next.requests, 0);
});

test('?parent: the free one once; an owned one does not use it up', async () => {
  const { tab } = await sandbox();
  await buy(tab, 'oviedo');
  assert.deepEqual(await take(tab, 'oviedo'), mine('oviedo', 70));
  assert.equal(tab.KF.clubStatus('gijon').canFree, true);
  assert.deepEqual(await take(tab, 'gijon'), { ok: true, id: 'gijon', charged: 0, alreadyOwned: false, coins: 70 });
  assert.deepEqual(await take(tab, 'eibar'), { ok: false, error: 'free_used' });
  assert.deepEqual([shirts(tab).toSorted(), tab.KF.get().freeClub, wallet(tab)], [['gijon', 'oviedo'], 'gijon', 70]);
});

test('?parent: the same refusals, nothing charged', async () => {
  const { tab } = await sandbox();
  await buy(tab, 'barcelona', 60); // 40 left
  tab.events.length = 0;
  for (const [id, mode, price, error] of [
    ['mallorca', 'buy', 60, 'insufficient_coins'],
    ['oviedo', 'buy', 29, 'price_changed'],
    ['villarreal', 'buy', 0, 'locked'],
    ['villarreal', 'free', 0, 'locked'],
    ['madrid', 'buy', 30, 'bad_request'],
    ['oviedo', 'gift', 30, 'bad_request'],
  ])
    assert.deepEqual(plain(await tab.KF.acquireClub(id, { mode, expectedPrice: price })), { ok: false, error }, `${mode} ${id}`);
  assert.deepEqual([wallet(tab), shirts(tab), tab.coinEvents()], [40, ['barcelona'], []]);
  await tab.KF.auth.logout();
  assert.deepEqual(await buy(tab, 'oviedo'), { ok: false, error: 'guest' });
  assert.equal(tab.KF.setLook(LOOK_A), false);
  assert.equal(tab.requests, 0);
});

test('?parent: only an owned shirt is worn, registration has none, the look is saved', async () => {
  const { tab } = await sandbox();
  const { setAvatar, register } = tab.KF.auth;
  assert.equal((await setAvatar('k:club:oviedo::7')).ok, false);
  assert.equal((await setAvatar('k:club:villarreal::7')).ok, false);
  await buy(tab, 'oviedo');
  assert.equal((await setAvatar('k:club:oviedo::7')).ok, true);
  assert.equal(tab.KF.auth.user.avatar, 'k:club:oviedo::7');
  assert.equal((await register('Zoe', '1234', 'k:club:gijon::7')).ok, false);
  assert.equal(tab.KF.setLook(LOOK_A), true);
  assert.equal(tab.KF.look, LOOK_A);
  assert.equal(tab.requests, 0);
});

test('?parent: «open every special shirt» opens the prizes and does not make the shop free', async () => {
  const { browser, tab } = await sandbox();
  assert.equal(tab.KF.clubStatus('villarreal').owned, false);
  browser.session.setItem('kf-test-unlock', '1');
  assert.equal(tab.KF.clubStatus('villarreal').owned, true);
  assert.equal((await tab.KF.auth.setAvatar('k:club:villarreal::9')).ok, true);
  assert.equal(tab.KF.clubStatus('oviedo').owned, false);
  assert.deepEqual(await buy(tab, 'oviedo'), sold('oviedo', 70));
});
