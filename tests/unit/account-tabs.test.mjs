// Two tabs of one browser when the first one hears of the other too late (a frozen tab gets its `storage` events later or never):
// another player signs in there, or the same player earns coins there while a purchase is on its way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBrowser, makeServer, progressOf } from './club-env.mjs';

const LOOK_B = 'l:tail:ginger:s2:1';
const buy = (tab, id) => tab.KF.acquireClub(id, { mode: 'buy', expectedPrice: 30 });
/** From here the tab hears nothing of the others. */
const deaf = (tab) => {
  tab.listeners.storage = [];
};

const twoPlayers = async () => {
  const srv = makeServer();
  const a = await srv.player(progressOf({ coins: 100 }));
  const b = await srv.player(progressOf({ coins: 55, look: LOOK_B }));
  const browser = makeBrowser(srv);
  const tab = await browser.open().login(a);
  deaf(tab);
  await browser.open().login(b); // the cookie is the other player's now
  return { a, b, tab, before: [a.stored(), b.stored()] };
};

test('another player signed in in a second tab: the first tab neither buys for him nor sees his progress', async () => {
  const { a, b, tab, before } = await twoPlayers();
  const r = await buy(tab, 'oviedo');
  assert.deepEqual([r.ok, r.error], [false, 'auth']);
  assert.deepEqual([a.stored(), b.stored()], before);
  assert.deepEqual([tab.KF.get().coins, tab.KF.look, tab.KF.auth.status], [100, null, 'expired']);
});

test('another player signed in in a second tab: what is earned in the first one does not go to him and is not lost', async () => {
  const { a, b, tab, before } = await twoPlayers();
  tab.KF.addCoins(5);
  tab.fire('online');
  await tab.tick(60_000);
  assert.deepEqual([a.stored(), b.stored()], before);
  assert.equal(tab.KF.get().coins, 105);
  await tab.login(a);
  assert.equal(a.stored().state.coins, 105);
  assert.equal(b.stored().state.coins, 55);
});

test('a request without the header (a page from before the change) works as before; a wrong one is refused', async () => {
  const srv = makeServer();
  const p = await srv.player(progressOf({ coins: 100 }));
  const get = (headers) => srv.fetch(p.jar, '/api/progress', { headers });
  assert.equal((await get({})).status, 200);
  assert.equal((await get({ 'X-KF-User': String(p.id) })).status, 200);
  assert.equal((await get({ 'X-KF-User': String(p.id + 1) })).status, 401);
});

test('coins earned in a second tab while the purchase is on its way are kept', async () => {
  const srv = makeServer();
  const p = await srv.player(progressOf({ coins: 100 }));
  const browser = makeBrowser(srv);
  const tab = await browser.open().login(p);
  const other = browser.open();
  await other.sync();
  deaf(tab);
  srv.fault({ match: (m, path) => m === 'POST' && path === '/api/me/club-shirt', before: async () => void other.KF.addCoins(5) });
  const r = await buy(tab, 'oviedo');
  assert.deepEqual([r.ok, r.charged], [true, 30]);
  await tab.sync();
  await other.sync();
  assert.deepEqual([tab.KF.get().coins, other.KF.get().coins, p.stored().state.coins], [75, 75, 75]);
});
