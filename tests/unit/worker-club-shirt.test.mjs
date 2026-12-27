// POST /api/me/club-shirt, the protected wardrobe in PUT /api/progress and wearing a club shirt.
// Contract: .pi/plan-shirts-contract.md («Server», «Progress state»). Prices: std 30, rare 60; the first shirt can be free.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FOOTBALL_CARDS, makeServer, progressOf } from './club-env.mjs';

const LOOK = 'l:tail:ginger:s2:1';
const [CARD] = FOOTBALL_CARDS.filter((c) => c.cat === 'common').map((c) => c.id);
const buying = (id, expectedPrice, baseRev = 1) => ({ id, mode: 'buy', expectedPrice, baseRev });
const free = (id, baseRev = 1) => ({ id, mode: 'free', expectedPrice: 0, baseRev });
const wardrobe = (s) => [s.state.clubShirts ?? [], s.state.freeClub ?? null];
const refused = (r, error) => {
  assert.equal(r.data.error, error, JSON.stringify(r));
  assert.equal(r.status, error === 'locked' ? 403 : 409);
};
const accepted = (r, { id, charged, alreadyOwned, rev }) => {
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual([r.data.ok, r.data.id, r.data.charged, r.data.alreadyOwned, r.data.rev], [true, id, charged, alreadyOwned, rev]);
};

// ---- Buying ----

test('buy: 100 − 30 = 70, the shirt is owned, the answer is the stored state', async () => {
  const p = await makeServer().player(progressOf({ coins: 100 }));
  const r = await p.buy(buying('oviedo', 30));
  accepted(r, { id: 'oviedo', charged: 30, alreadyOwned: false, rev: 2 });
  assert.equal(r.data.state.coins, 70);
  assert.deepEqual(r.data.state.clubShirts, ['oviedo']);
  assert.deepEqual([p.stored().rev, p.stored().state], [2, r.data.state]);
  assert.deepEqual(wardrobe(p.stored()), [['oviedo'], null], 'a bought shirt is not the free one');
});

test('buy: the same shirt again is a success without a charge and without a new rev, with a fresh or an old baseRev', async () => {
  const p = await makeServer().player(progressOf({ coins: 100 }));
  await p.buy(buying('oviedo', 30));
  for (const baseRev of [2, 1]) {
    const r = await p.buy(buying('oviedo', 30, baseRev));
    accepted(r, { id: 'oviedo', charged: 0, alreadyOwned: true, rev: 2 });
    assert.equal(r.data.state.coins, 70);
  }
  assert.deepEqual([p.stored().rev, p.stored().state.coins, p.stored().state.clubShirts], [2, 70, ['oviedo']]);
});

test('buy: an owned shirt is still a success when the wallet is empty', async () => {
  const p = await makeServer().player(progressOf({ coins: 30 }));
  accepted(await p.buy(buying('oviedo', 30)), { id: 'oviedo', charged: 30, alreadyOwned: false, rev: 2 });
  accepted(await p.buy(buying('oviedo', 30, 2)), { id: 'oviedo', charged: 0, alreadyOwned: true, rev: 2 });
  assert.equal(p.stored().state.coins, 0);
});

for (const [id, price] of [
  ['bilbao', 30],
  ['barcelona', 60],
]) {
  test(`buy: ${id} for ${price}: ${price - 1} coins are not enough, ${price} leave 0`, async () => {
    const srv = makeServer();
    const poor = await srv.player(progressOf({ coins: price - 1 }));
    refused(await poor.buy(buying(id, price)), 'insufficient_coins');
    assert.deepEqual([poor.stored().rev, poor.stored().state], [1, progressOf({ coins: price - 1 })]);
    const exact = await srv.player(progressOf({ coins: price }));
    accepted(await exact.buy(buying(id, price)), { id, charged: price, alreadyOwned: false, rev: 2 });
    assert.equal(exact.stored().state.coins, 0);
  });
}

test('buy: two shirts add up: 100 − 30 − 60 = 10', async () => {
  const p = await makeServer().player(progressOf({ coins: 100 }));
  await p.buy(buying('gijon', 30));
  accepted(await p.buy(buying('mallorca', 60, 2)), { id: 'mallorca', charged: 60, alreadyOwned: false, rev: 3 });
  assert.equal(p.stored().state.coins, 10);
  assert.deepEqual(p.stored().state.clubShirts.toSorted(), ['gijon', 'mallorca']);
});

test('buy: nothing else in the state changes; write_ack is kept', async () => {
  const p = await makeServer().player(null);
  const before = progressOf({
    coins: 100,
    cards: { [CARD]: 2 },
    creatures: { c001: 1 },
    achievements: { 'goals-10': 5 },
    games: { quiz: { plays: 3, best: 7, max: 10, lastPlayed: 9 } },
    gameData: { goalkeeper: { saves: 4 } },
    earned: { '2026-12-25': { quiz: 40 } },
    mistakes: { quiz: { days: { '2026-12-25': { k: { r: 1, s: 0, w: 2 } } }, ex: {} } },
    newsSeen: ['n1'],
    look: LOOK,
    futureField: { kept: true },
  });
  assert.equal((await p.put({ baseRev: 0, state: before, writerId: 'w1', writeSeq: 7 })).status, 200);
  accepted(await p.buy(buying('oviedo', 30)), { id: 'oviedo', charged: 30, alreadyOwned: false, rev: 2 });
  const { clubShirts, freeClub, coins, ...rest } = p.stored().state;
  const { coins: _coins, ...restBefore } = before;
  assert.deepEqual([clubShirts, freeClub ?? null, coins], [['oviedo'], null, 70]);
  assert.deepEqual(rest, restBefore);
  assert.equal(p.stored().ack, '{"w1":7}');
  // the accepted PUT, sent again because its answer was lost, does not bring the coins back
  const again = await p.put({ baseRev: 0, state: before, writerId: 'w1', writeSeq: 7 });
  assert.deepEqual([again.status, again.data.rev, again.data.state.coins], [200, 2, 70]);
  assert.equal(p.stored().state.coins, 70);
});

// ---- The free one ----

for (const id of ['oviedo', 'barcelona']) {
  test(`free: ${id} costs nothing, even with 0 coins, and the choice is recorded`, async () => {
    const p = await makeServer().player(progressOf({ coins: 0 }));
    const r = await p.buy(free(id));
    accepted(r, { id, charged: 0, alreadyOwned: false, rev: 2 });
    assert.deepEqual(wardrobe(p.stored()), [[id], id]);
    assert.equal(p.stored().state.coins, 0);
  });
}

test('free: a player without any saved progress can take the free shirt', async () => {
  const p = await makeServer().player(null);
  accepted(await p.buy(free('oviedo', 0)), { id: 'oviedo', charged: 0, alreadyOwned: false, rev: 1 });
  assert.deepEqual(wardrobe(p.stored()), [['oviedo'], 'oviedo']);
});

test('free: the price sent along is not compared', async () => {
  const p = await makeServer().player(progressOf({ coins: 100 }));
  accepted(await p.buy({ ...free('barcelona'), expectedPrice: 60 }), { id: 'barcelona', charged: 0, alreadyOwned: false, rev: 2 });
  assert.equal(p.stored().state.coins, 100);
});

test('free: only once; the same again is an owned shirt; the second choice is never sold silently', async () => {
  const p = await makeServer().player(progressOf({ coins: 100 }));
  await p.buy(free('oviedo'));
  accepted(await p.buy(free('oviedo', 2)), { id: 'oviedo', charged: 0, alreadyOwned: true, rev: 2 });
  refused(await p.buy(free('gijon', 2)), 'free_used');
  assert.deepEqual([p.stored().rev, p.stored().state.coins, ...wardrobe(p.stored())], [2, 100, ['oviedo'], 'oviedo']);
});

test('free: for a shirt already bought the choice is not used up', async () => {
  const p = await makeServer().player(progressOf({ coins: 100 }));
  await p.buy(buying('oviedo', 30));
  accepted(await p.buy(free('oviedo', 2)), { id: 'oviedo', charged: 0, alreadyOwned: true, rev: 2 });
  assert.equal(p.stored().state.freeClub ?? null, null);
  accepted(await p.buy(free('eibar', 2)), { id: 'eibar', charged: 0, alreadyOwned: false, rev: 3 });
  assert.deepEqual([p.stored().state.coins, p.stored().state.freeClub], [70, 'eibar']);
});

test('free: after the free one other shirts can still be bought', async () => {
  const p = await makeServer().player(progressOf({ coins: 30 }));
  await p.buy(free('barcelona'));
  accepted(await p.buy(buying('oviedo', 30, 2)), { id: 'oviedo', charged: 30, alreadyOwned: false, rev: 3 });
  assert.deepEqual([p.stored().state.coins, p.stored().state.freeClub], [0, 'barcelona']);
});

// ---- Refusals ----

test('prizes are locked, bought or free, and cost nothing', async () => {
  const p = await makeServer().player(progressOf({ coins: 500 }));
  for (const id of ['madrid-stripes', 'villarreal', 'london-red', 'liverpool-red', 'manchester-sky', 'newcastle'])
    for (const body of [buying(id, 0), free(id)]) refused(await p.buy(body), 'locked');
  assert.deepEqual([p.stored().rev, p.stored().state], [1, progressOf({ coins: 500 })]);
});

test('a wrong price: price_changed, no charge', async () => {
  const p = await makeServer().player(progressOf({ coins: 100 }));
  for (const [id, price] of [
    ['oviedo', 29],
    ['oviedo', 0],
    ['oviedo', 60],
    ['barcelona', 30],
  ])
    refused(await p.buy(buying(id, price)), 'price_changed');
  assert.deepEqual([p.stored().rev, p.stored().state.coins], [1, 100]);
});

test('bad requests: unknown shirt, mode, broken fields, no body', async () => {
  const p = await makeServer().player(progressOf({ coins: 100 }));
  for (const body of [
    buying('madrid', 30),
    buying('constructor', 30),
    buying(['oviedo'], 30),
    buying(undefined, 30),
    { ...buying('oviedo', 30), mode: 'gift' },
    { ...buying('oviedo', 30), mode: undefined },
    { ...buying('oviedo', 30), baseRev: undefined },
    { ...buying('oviedo', 30), baseRev: -1 },
    { ...buying('oviedo', 30), baseRev: '1' },
    {},
    [],
    null,
  ]) {
    const r = await p.buy(body);
    assert.deepEqual([r.status, r.data.error], [400, 'bad_request'], JSON.stringify(body));
  }
  assert.equal((await p.buy(undefined)).status, 400, 'no body at all');
  assert.deepEqual([p.stored().rev, p.stored().state], [1, progressOf({ coins: 100 })]);
});

test('no session and a disabled player: auth, nothing changes', async () => {
  const srv = makeServer();
  const p = await srv.player(progressOf({ coins: 100 }));
  const guest = await srv.call({ cookie: null }, 'POST', '/api/me/club-shirt', buying('oviedo', 30));
  assert.deepEqual([guest.status, guest.data.error], [401, 'auth']);
  srv.db.prepare('UPDATE users SET disabled = 1 WHERE id = ?').run(p.id);
  const r = await p.buy(buying('oviedo', 30));
  assert.deepEqual([r.status, r.data.error], [401, 'auth']);
  assert.deepEqual([p.stored().rev, p.stored().state.coins], [1, 100]);
});

test('a purchase belongs to its player only', async () => {
  const srv = makeServer();
  const a = await srv.player(progressOf({ coins: 100 }));
  const b = await srv.player(progressOf({ coins: 100 }));
  await a.buy(buying('oviedo', 30));
  assert.deepEqual([b.stored().rev, b.stored().state], [1, progressOf({ coins: 100 })]);
});

test('an old baseRev: conflict with the current progress, no charge, bought or free; then it works with the new one', async () => {
  const p = await makeServer().player(progressOf({ coins: 100 }));
  await p.put({ baseRev: 1, state: progressOf({ coins: 90 }) });
  for (const body of [buying('oviedo', 30, 1), free('oviedo', 1), buying('oviedo', 30, 3)]) {
    const r = await p.buy(body);
    refused(r, 'conflict');
    assert.deepEqual([r.data.rev, r.data.state.coins], [2, 90]);
  }
  assert.deepEqual([p.stored().rev, p.stored().state.coins, ...wardrobe(p.stored())], [2, 90, [], null]);
  accepted(await p.buy(buying('oviedo', 30, 2)), { id: 'oviedo', charged: 30, alreadyOwned: false, rev: 3 });
  assert.equal(p.stored().state.coins, 60);
});

// ---- Races ----

const inParallel = (p, a, b) => Promise.all([p.buy(a), p.buy(b)]);

test('race: the same shirt bought twice at once is paid once', async () => {
  const p = await makeServer().player(progressOf({ coins: 100 }));
  const both = await inParallel(p, buying('oviedo', 30), buying('oviedo', 30));
  assert.equal(
    both.reduce((sum, r) => sum + (r.data.charged || 0), 0),
    30,
  );
  assert.deepEqual([p.stored().rev, p.stored().state.coins, p.stored().state.clubShirts], [2, 70, ['oviedo']]);
});

test('race: two different shirts with coins for one: exactly one is sold', async () => {
  const p = await makeServer().player(progressOf({ coins: 40 }));
  const both = await inParallel(p, buying('oviedo', 30), buying('gijon', 30));
  assert.deepEqual(both.map((r) => r.status === 200).toSorted(), [false, true]);
  assert.match(both.find((r) => r.status !== 200).data.error, /^conflict$/);
  assert.deepEqual(p.stored().state.clubShirts, [both.find((r) => r.status === 200).data.id]);
  assert.equal(p.stored().state.coins, 10);
});

test('race: two free choices at once: one shirt, and it is the recorded one', async () => {
  const p = await makeServer().player(progressOf({ coins: 0 }));
  const both = await inParallel(p, free('oviedo'), free('gijon'));
  const won = both.filter((r) => r.status === 200).map((r) => r.data.id);
  assert.equal(won.length, 1);
  assert.match(both.find((r) => r.status !== 200).data.error, /^conflict$/);
  assert.deepEqual(wardrobe(p.stored()), [won, won[0]]);
});

// `beforeWrite` puts the other request exactly between the Worker's read and its write.
test('race: progress saved between the read and the write of a purchase is not lost', async () => {
  const srv = makeServer();
  const p = await srv.player(progressOf({ coins: 100 }));
  let put;
  srv.beforeWrite = async () => {
    put = await p.put({ baseRev: 1, state: progressOf({ coins: 105, newsSeen: ['n1'] }) });
  };
  const r = await p.buy(buying('oviedo', 30));
  assert.equal(put.status, 200);
  refused(r, 'conflict');
  assert.deepEqual([r.data.rev, r.data.state.coins, p.stored().state.coins], [2, 105, 105]);
  accepted(await p.buy(buying('oviedo', 30, 2)), { id: 'oviedo', charged: 30, alreadyOwned: false, rev: 3 });
  assert.deepEqual([p.stored().state.coins, p.stored().state.newsSeen, p.stored().rev], [75, ['n1'], 3]);
});

test('race: a purchase between the read and the write of a progress PUT is not undone', async () => {
  const srv = makeServer();
  const p = await srv.player(progressOf({ coins: 100 }));
  let bought;
  srv.beforeWrite = async () => {
    bought = await p.buy(buying('oviedo', 30));
  };
  const put = await p.put({ baseRev: 1, state: progressOf({ coins: 105 }), writerId: 'w1', writeSeq: 1 });
  accepted(bought, { id: 'oviedo', charged: 30, alreadyOwned: false, rev: 2 });
  assert.deepEqual([put.status, put.data.error, put.data.rev, put.data.state.coins], [409, 'conflict', 2, 70]);
  assert.deepEqual([p.stored().state.coins, p.stored().state.clubShirts], [70, ['oviedo']]);
});

test('race: the first PUT of a new player does not undo a free shirt taken in between', async () => {
  const srv = makeServer();
  const p = await srv.player(null);
  srv.beforeWrite = async () => {
    assert.equal((await p.buy(free('oviedo', 0))).status, 200);
  };
  const put = await p.put({ baseRev: 0, state: progressOf({ coins: 5 }) });
  assert.deepEqual([put.status, put.data.error], [409, 'conflict']);
  assert.deepEqual(wardrobe(p.stored()), [['oviedo'], 'oviedo']);
});

const deposit = (p, baseRev, operationId) =>
  p.call('POST', '/api/trade/1/deposit', { operationId, baseRev, collection: 'cards', cardId: CARD });

test('race: a purchase and a card put into the exchanger: neither is lost', async () => {
  const srv = makeServer();
  const p = await srv.player(progressOf({ coins: 100, cards: { [CARD]: 2 } }));
  let dep;
  srv.beforeWrite = async () => {
    dep = await deposit(p, 1, 'op-00000001');
  };
  const r = await p.buy(buying('oviedo', 30));
  assert.equal(dep.status, 200, JSON.stringify(dep.data));
  refused(r, 'conflict');
  accepted(await p.buy(buying('oviedo', 30, 2)), { id: 'oviedo', charged: 30, alreadyOwned: false, rev: 3 });
  assert.deepEqual([p.stored().state.coins, p.stored().state.cards[CARD]], [70, 1]);
});

test('race: the other way round, a purchase in the middle of a deposit is kept', async () => {
  const srv = makeServer();
  const p = await srv.player(progressOf({ coins: 100, cards: { [CARD]: 2 } }));
  let bought;
  srv.beforeWrite = async () => {
    bought = await p.buy(buying('oviedo', 30));
  };
  await deposit(p, 1, 'op-00000002');
  accepted(bought, { id: 'oviedo', charged: 30, alreadyOwned: false, rev: 2 });
  await deposit(p, p.stored().rev, 'op-00000003'); // the client's retry
  assert.deepEqual([p.stored().state.coins, p.stored().state.clubShirts], [70, ['oviedo']]);
  assert.equal(p.stored().state.cards[CARD], 1, 'deposited once: the last copy cannot be given away');
});

// ---- PUT /api/progress never touches the wardrobe ----

const owner = () => makeServer().player(progressOf({ coins: 70, clubShirts: ['oviedo', 'barcelona'], freeClub: 'barcelona', look: LOOK }));

for (const [what, fields] of [
  ['without them (an old cached page)', {}],
  ['adding shirts and moving the free choice', { clubShirts: ['oviedo', 'barcelona', 'eibar'], freeClub: 'eibar' }],
  ['dropping them', { clubShirts: [], freeClub: null }],
  ['with garbage', { clubShirts: 'all', freeClub: { id: 'eibar' } }],
  ['with null', { clubShirts: null, freeClub: null }],
]) {
  test(`PUT ${what}: the owned shirts and the free choice stay, the rest is saved`, async () => {
    const p = await owner();
    const r = await p.put({ baseRev: 1, state: progressOf({ coins: 75, newsSeen: ['n1'], look: LOOK, ...fields }) });
    assert.deepEqual([r.status, r.data.rev], [200, 2], JSON.stringify(r.data));
    assert.deepEqual(wardrobe(p.stored()), [['oviedo', 'barcelona'], 'barcelona']);
    assert.deepEqual([p.stored().state.coins, p.stored().state.newsSeen], [75, ['n1']]);
  });

  test(`PUT ${what}: a player who owns nothing still owns nothing`, async () => {
    const srv = makeServer();
    const state = progressOf({ coins: 5, ...fields });
    const fresh = await srv.player(null);
    assert.equal((await fresh.put({ baseRev: 0, state })).status, 200);
    assert.deepEqual(wardrobe(fresh.stored()), [[], null], 'the first PUT');
    const old = await srv.player(progressOf()); // saved before the shirts existed
    assert.equal((await old.put({ baseRev: 1, state, writerId: 'w1', writeSeq: 1 })).status, 200);
    assert.deepEqual(wardrobe(old.stored()), [[], null], 'a later PUT');
  });
}

test('PUT: the free choice cannot be reset to take a second free shirt', async () => {
  const p = await makeServer().player(progressOf({ coins: 0 }));
  await p.buy(free('oviedo'));
  await p.put({ baseRev: 2, state: progressOf({ coins: 0, clubShirts: [], freeClub: null }) });
  refused(await p.buy(free('barcelona', 3)), 'free_used');
});

test('PUT: a stale one conflicts and shows the wardrobe', async () => {
  const p = await owner();
  await p.put({ baseRev: 1, state: progressOf({ coins: 71 }) });
  const r = await p.put({ baseRev: 1, state: progressOf({ coins: 100 }) });
  assert.deepEqual([r.status, r.data.error, r.data.rev, r.data.state.coins], [409, 'conflict', 2, 71]);
  assert.deepEqual([r.data.state.clubShirts, r.data.state.freeClub], [['oviedo', 'barcelona'], 'barcelona']);
});

test('PUT: the look is saved, and kept when the body has none', async () => {
  const p = await owner();
  assert.equal((await p.put({ baseRev: 1, state: progressOf() })).status, 200);
  assert.equal(p.stored().state.look, LOOK);
  assert.equal((await p.put({ baseRev: 2, state: progressOf({ look: 'l:bob:pink:s5:0' }) })).status, 200);
  assert.equal(p.stored().state.look, 'l:bob:pink:s5:0');
});

test('PUT: look null is the default look, stored as such', async () => {
  const p = await owner();
  assert.equal((await p.put({ baseRev: 1, state: progressOf({ look: null }) })).status, 200);
  assert.equal(p.stored().state.look, null);
});

test('PUT: an invalid look is never stored', async () => {
  for (const look of ['l:mohawk:ginger:s2:1', 'l:tail:ginger:s2:2', '', 'x'.repeat(1000), 5, true, { hair: 'tail' }, ['l']]) {
    const p = await owner();
    await p.put({ baseRev: 1, state: progressOf({ look }) });
    assert.equal(p.stored().state.look, LOOK, JSON.stringify(look));
    const q = await makeServer().player(null);
    await q.put({ baseRev: 0, state: progressOf({ look }) });
    assert.equal(q.stored()?.state.look ?? null, null, `first PUT ${JSON.stringify(look)}`);
  }
});

test('PUT: everything else is stored as sent', async () => {
  const srv = makeServer();
  const p = await srv.player(null);
  const state = progressOf({ coins: 12, cards: { [CARD]: 2 }, achievements: { 'goals-10': 5 }, unknown: [1, { a: 2 }] });
  const results = [{ id: 'r1', slug: 'quiz', score: 3, max: 8, at: 9 }];
  assert.deepEqual((await p.put({ baseRev: 0, state, results })).data, { rev: 1 });
  const { clubShirts: _c, freeClub: _f, look: _l, ...rest } = p.stored().state;
  assert.deepEqual(rest, state);
  assert.deepEqual({ ...srv.db.prepare('SELECT id, user_id, slug, score, max, at FROM results').get() }, { ...results[0], user_id: p.id });
});

// ---- Wearing ----

const notWorn = async (srv, p, avatar, error = 'locked') => {
  const before = srv.avatar(p.id);
  const r = await p.wear(avatar);
  assert.deepEqual([r.status, r.data.error], error === 'locked' ? [403, 'locked'] : [400, 'bad_avatar'], avatar);
  assert.equal(srv.avatar(p.id), before);
};
const worn = async (srv, p, avatar) => {
  const r = await p.wear(avatar);
  assert.deepEqual([r.status, r.data.user?.avatar], [200, avatar], JSON.stringify(r.data));
  assert.equal(srv.avatar(p.id), avatar);
};

test('wear: a club shirt only when bought or taken for free, with any number', async () => {
  const srv = makeServer();
  const p = await srv.player(progressOf({ coins: 100 }));
  await notWorn(srv, p, 'k:club:oviedo::7');
  await p.buy(buying('oviedo', 30));
  await worn(srv, p, 'k:club:oviedo::7');
  await worn(srv, p, 'k:club:oviedo::⚽');
  await notWorn(srv, p, 'k:club:gijon::7');
  await p.buy(free('gijon', 2));
  await worn(srv, p, 'k:club:gijon::99');
  await notWorn(srv, p, 'k:club:gijon::100', 'bad_avatar');
});

test('wear: a prize shirt only with its own achievement in the saved progress', async () => {
  const srv = makeServer();
  const p = await srv.player(progressOf({ achievements: { 'goals-50': 1 }, stats: { correct: 50 } }));
  await worn(srv, p, 'k:club:villarreal::9');
  await notWorn(srv, p, 'k:club:manchester-sky::9');
  await notWorn(srv, p, 'k:club:newcastle::9');
});

test('wear: a player without progress has no club shirt', async () => {
  const srv = makeServer();
  const p = await srv.player(null);
  await notWorn(srv, p, 'k:club:oviedo::7');
  await notWorn(srv, p, 'k:club:villarreal::7');
});

test('wear: a PUT that claims shirts does not open them', async () => {
  const srv = makeServer();
  const p = await srv.player(progressOf());
  await p.put({ baseRev: 1, state: progressOf({ clubShirts: ['oviedo'], freeClub: 'oviedo' }) });
  await notWorn(srv, p, 'k:club:oviedo::7');
});

test('wear: old shirts as before, special ones without a check on the server', async () => {
  const srv = makeServer();
  const p = await srv.player(null);
  for (const avatar of ['k:stripes:red:white:10', 'k:champion:red:blue:⚽', 'k:galaxy:red:blue:1', '🧤']) await worn(srv, p, avatar);
  await notWorn(srv, p, 'k:tartan:red:blue:1', 'bad_avatar');
});

test('registration: a club shirt is refused and no account appears; a special one is fine as before', async () => {
  const srv = makeServer();
  const register = (name, avatar) => srv.call({ cookie: null }, 'POST', '/api/register', { name, pin: '1234', avatar });
  for (const avatar of ['k:club:oviedo::7', 'k:club:villarreal::7']) {
    const r = await register('Zoe', avatar);
    assert.deepEqual([r.status, r.data.error], [400, 'bad_avatar'], avatar);
  }
  assert.equal(srv.db.prepare('SELECT count(*) AS n FROM users').get().n, 0);
  assert.equal((await register('Zoe', 'k:champion:red:blue:7')).status, 201);
});
