// Coins and gifts on the map of the school: what a day hides, what is paid and when (KF.finds, KF.takeFind in shared/kf.js).
// Expected values: .pi/plan-finds.md («Rules», «API») and the acceptance criteria of backlog KG-19, never the code. Several devices and
// tabs: kf-sync.test.mjs. KF_SRC = a scratch copy of kf.js (to prove red).
import test from 'node:test';
import assert from 'node:assert/strict';
import { answers, boot, CARDS, makeStorage, plain } from './kf-boot.mjs';

const KEY = 'kf-progress-v1';
const DAY = 864e5;
const dayAt = (n) => new Date(Date.parse('2026-12-03T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const noon = (day) => `${day}T12:00:00Z`;
const MEADOWS = ['swings', 'pond'];

/** A stored progress: `rest` = days since the last round of every game (null = never), `except` = the same for some slugs. */
const stored = (day, rest, except = {}, more = {}) => {
  const { KF } = boot({ at: noon(day) });
  const games = {};
  for (const { slug } of KF.siteGames()) {
    const days = Object.hasOwn(except, slug) ? except[slug] : rest;
    if (days !== null) games[slug] = { plays: 1, best: 1, max: 2, lastPlayed: Date.parse(noon(day)) - days * DAY };
  }
  const localStorage = makeStorage();
  localStorage.setItem(KEY, JSON.stringify({ v: 1, coins: 0, games, ...more }));
  return localStorage;
};
const bootOn = (day, localStorage = makeStorage(), search = '') => boot({ at: noon(day), localStorage, search });
const coinsIn = (KF) => plain(KF.finds()).filter(({ kind }) => kind === 'coin');
const giftIn = (KF) => plain(KF.finds()).find(({ kind }) => kind === 'gift');
/** A newcomer on the first day that hides a gift for him; about one day in three has one. */
const onGiftDay = (from = 0) => {
  for (let n = from; n < from + 60; n++) {
    const page = bootOn(dayAt(n));
    if (giftIn(page.KF)) return { ...page, day: dayAt(n), n, gift: giftIn(page.KF) };
  }
  return assert.fail('no gift in 60 days');
};
const events = (KF) => {
  const log = [];
  for (const name of ['coins', 'card', 'pack', 'find', 'gift-ready', 'purse', 'settle', 'earn-cap'])
    KF.on(name, (what) => log.push([name, what === undefined ? null : plain(what)]));
  return log;
};
const wallet = (KF) => KF.get().coins;

// ---- 1. A day ----

test('a day hides 3 to 5 finds in different places, at most one is a gift, at most 5 coins to earn; never in the hall', () => {
  const counts = new Set();
  for (let n = 0; n < 200; n++) {
    const { KF } = bootOn(dayAt(n));
    const finds = plain(KF.finds());
    counts.add(finds.length);
    const why = `${dayAt(n)}: ${JSON.stringify(finds)}`;
    assert.ok(finds.length >= 3 && finds.length <= 5, why);
    assert.equal(new Set(finds.map(({ place }) => place)).size, finds.length, why);
    assert.equal(new Set(finds.map(({ id }) => id)).size, finds.length, why);
    assert.ok(finds.filter(({ kind }) => kind === 'gift').length <= 1, why);
    const places = [...new Set(KF.siteGames().map(({ place }) => place)), ...MEADOWS];
    for (const { id, kind, place, slug, ready } of finds) {
      assert.ok(places.includes(place) && place !== 'hall', why);
      assert.match(id, new RegExp(`^${dayAt(n)}/${kind === 'gift' ? 'g' : '\\d'}$`));
      assert.equal(ready, false, why);
      if (kind === 'coin') assert.equal(slug, '', why);
      else assert.equal(KF.siteGames().find((game) => game.slug === slug).place, place, why);
      if (kind === 'coin') assert.deepEqual(plain(KF.takeFind(id)), { id, kind: 'coin', coins: 1 });
    }
    assert.ok(wallet(KF) <= 5 && wallet(KF) >= 2, why);
  }
  assert.deepEqual([...counts].sort(), [3, 4, 5]);
});

test('the same player, day and records: the same finds on another device; other days are different', () => {
  const sets = new Set();
  for (let n = 0; n < 30; n++) {
    const day = dayAt(n);
    const progress = stored(day, 3, { religion: null, dictado: 20 });
    const again = makeStorage();
    again.setItem(KEY, progress.getItem(KEY));
    const finds = plain(bootOn(day, progress).KF.finds());
    assert.deepEqual(plain(bootOn(day, again).KF.finds()), finds, day);
    assert.deepEqual(plain(boot({ at: `${day}T23:59:00Z`, localStorage: again }).KF.finds()), finds, `${day}, in the evening`);
    sets.add(finds.map(({ kind, place }) => kind + place).join());
  }
  assert.ok(sets.size >= 25, `${sets.size} different days of 30`);
});

test('a coin lies where he has not been: never played far more often than yesterday, 14 days more often than yesterday', () => {
  const at = { never: 0, long: 0, yesterday: 0 };
  for (let n = 0; n < 600; n++) {
    const day = dayAt(n);
    const progress = stored(day, 1, { religion: null, 'cultura-asturiana': 20 });
    const places = plain(bootOn(day, progress).KF.finds()).map(({ place }) => place);
    if (places.includes('ark')) at.never++;
    if (places.includes('horreo')) at.long++;
    if (places.includes('globe')) at.yesterday++;
  }
  assert.ok(at.never > at.yesterday * 1.6, JSON.stringify(at));
  assert.ok(at.long > at.yesterday * 1.6, JSON.stringify(at));
  assert.ok(at.yesterday > 20, 'the others are not forgotten');
});

// ---- 2. Which game has the gift ----

test('about one day in three has a gift', () => {
  let days = 0;
  for (let n = 0; n < 300; n++) if (giftIn(bootOn(dayAt(n)).KF)) days++;
  assert.ok(days > 65 && days < 140, `${days} of 300 days`);
});

test('a gift is for a game never played; if there is none, for one not played for 14 days; else there is no gift', () => {
  const slugs = (rest, except) => {
    const found = new Set();
    for (let n = 0; n < 60; n++) found.add(giftIn(bootOn(dayAt(n), stored(dayAt(n), rest, except)).KF)?.slug);
    found.delete(undefined);
    return [...found].sort();
  };
  assert.deepEqual(slugs(1, { religion: null, dictado: 30 }), ['religion'], 'never played wins');
  assert.deepEqual(slugs(1, { dictado: 16, 'math-exam': 16 }), ['dictado', 'math-exam']);
  assert.deepEqual(slugs(12, {}), []);
});

test('test mode has a gift every day, unless nothing qualifies', () => {
  for (let n = 0; n < 30; n++) {
    const { KF, clock } = bootOn(dayAt(n), makeStorage(), '?parent');
    assert.equal(KF.TEST_MODE, true);
    assert.ok(giftIn(KF), dayAt(n));
    assert.ok(coinsIn(KF).length >= 2);
    for (const { slug } of KF.siteGames()) KF.finishGame(slug, { score: 1, max: 2 });
    clock.set(noon(dayAt(n + 7))); // every game was played a week ago
    assert.equal(giftIn(KF), undefined, dayAt(n));
  }
});

// ---- 3. Looking is free, the set stays ----

test('looking changes nothing: no progress, nothing stored', () => {
  const { KF, localStorage } = onGiftDay();
  const before = plain(KF.get());
  for (let i = 0; i < 3; i++) KF.finds();
  assert.deepEqual(plain(KF.get()), before);
  assert.deepEqual(before.finds, {});
  assert.equal(KF.auth.hasGuestProgress(), false);
  assert.equal(localStorage.getItem(KEY), null);
  assert.equal(KF.takeFind('nonsense'), null);
  assert.equal(KF.auth.hasGuestProgress(), false, 'an attempt is no progress');
});

test('the finds of a day do not move: after finished rounds, after the first one is taken, after a reload', () => {
  for (let n = 0; n < 20; n++) {
    const { KF, localStorage } = bootOn(dayAt(n));
    const spots = (page) => plain(page.finds()).map(({ id, kind, place, slug }) => [id, kind, place, slug].join());
    const before = spots(KF);
    for (const { slug } of KF.siteGames().slice(0, 12)) {
      KF.roundStart(slug);
      KF.finishGame(slug, { score: 1, max: 2 });
    }
    assert.deepEqual(spots(KF), before, `${dayAt(n)}: after rounds`);
    const coin = coinsIn(KF)[0];
    KF.takeFind(coin.id);
    const rest = before.filter((spot) => !spot.startsWith(`${coin.id},`));
    assert.deepEqual(spots(KF), rest, `${dayAt(n)}: after the first one`);
    assert.deepEqual(spots(bootOn(dayAt(n), localStorage).KF), rest, `${dayAt(n)}: after a reload`);
  }
});

// ---- 4. A coin ----

test('a coin pays 1 once: not twice in a row, not after a reload; what is not there pays nothing', () => {
  const page = onGiftDay();
  const { KF, localStorage, day, gift } = page;
  const [coin, other] = coinsIn(KF);
  assert.deepEqual(plain(KF.takeFind(coin.id)), { id: coin.id, kind: 'coin', coins: 1 });
  assert.equal(wallet(KF), 1);
  assert.equal(KF.takeFind(coin.id), null);
  const again = bootOn(day, localStorage).KF;
  assert.equal(wallet(again), 1);
  assert.equal(again.takeFind(coin.id), null);
  assert.ok(!coinsIn(again).some(({ id }) => id === coin.id));

  const before = plain(again.get());
  const wrong = [
    gift.id,
    `${day}/9`,
    `${day}/-1`,
    `${day}/`,
    `${day}`,
    '2026-01-01/0',
    '/',
    '',
    '__proto__/0',
    `${day}/__proto__`,
    null,
    undefined,
    5,
    {},
  ];
  for (const id of wrong) assert.equal(again.takeFind(id), null, String(id));
  assert.deepEqual(plain(again.get()), before);
  assert.deepEqual(plain(again.takeFind(other.id)), { id: other.id, kind: 'coin', coins: 1 });
  assert.equal(wallet(again), 2);
});

test('after midnight UTC the coins of yesterday are gone, without a trace', () => {
  const { KF, clock } = bootOn(dayAt(0));
  const [taken, left] = coinsIn(KF);
  KF.takeFind(taken.id);
  clock.set(`${dayAt(0)}T23:59:59Z`);
  assert.ok(
    coinsIn(KF).some(({ id }) => id === left.id),
    'the last second of the day',
  );
  clock.set(`${dayAt(1)}T00:00:01Z`);
  const before = plain(KF.get());
  assert.equal(KF.takeFind(left.id), null);
  assert.deepEqual(plain(KF.get()), before);
  assert.ok(plain(KF.finds()).every(({ id }) => id.startsWith(`${dayAt(1)}/`)));
  assert.ok(coinsIn(KF).length >= 2);
});

test('a coin makes one event «find» and no toast of the others; games, stats, their daily budget and an open round are left alone', () => {
  const { KF } = bootOn(dayAt(0));
  KF.roundStart('religion');
  answers(KF, 'religion', 3);
  const before = plain(KF.get());
  const round = plain(KF.round());
  assert.equal(round.coins, 3);
  const log = events(KF);
  const { id } = coinsIn(KF)[0];
  KF.takeFind(id);
  assert.deepEqual(log, [['find', { id, kind: 'coin', coins: 1 }]]);
  assert.deepEqual(plain(KF.round()), round);
  const { finds, coins, ...rest } = plain(KF.get());
  const { finds: _, coins: had, ...same } = before;
  assert.deepEqual(rest, same);
  assert.equal(coins, had + 1);
  assert.equal(finds[dayAt(0)].got[id.split('/')[1]], 'c');
  // the round pays as if nothing had happened
  assert.equal(KF.finishGame('religion', { score: 3, max: 4 }).credited, 3);
  assert.equal(wallet(KF), had + 4);
});

// ---- 5. A gift ----

test('a closed gift gives nothing; only a finished round of its own game opens it, and says so once', () => {
  const { KF, gift } = onGiftDay();
  const log = events(KF);
  assert.equal(KF.takeFind(gift.id), null);
  const other = KF.siteGames().find(({ slug }) => slug !== gift.slug).slug;
  KF.roundStart(other);
  KF.finishGame(other, { score: 5, max: 5 });
  assert.equal(giftIn(KF).ready, false, 'another game');
  KF.roundStart(gift.slug);
  answers(KF, gift.slug, 1);
  assert.equal(giftIn(KF).ready, false, 'the round is not over');
  KF.roundAbandon();
  assert.equal(giftIn(KF).ready, false, 'the round was left');
  assert.equal(KF.takeFind(gift.id), null);
  for (let i = 0; i < 2; i++) {
    KF.roundStart(gift.slug);
    KF.finishGame(gift.slug, { score: 1, max: 5 });
  }
  assert.equal(giftIn(KF).ready, true);
  assert.deepEqual(
    log.filter(([name]) => name === 'gift-ready'),
    [['gift-ready', { slug: gift.slug }]],
  );
});

for (const [what, result] of Object.entries({
  'a round that pays nothing': { score: 2, max: 6, credit: false },
  'a round without one right answer': { score: 0, max: 6 },
}))
  test(`${what} opens the gift too`, () => {
    const { KF, gift, localStorage, day } = onGiftDay();
    KF.roundStart(gift.slug);
    KF.finishGame(gift.slug, result);
    assert.equal(giftIn(KF).ready, true);
    assert.equal(giftIn(bootOn(day, localStorage).KF).ready, true, 'after a reload');
  });

const open = (KF, { slug }) => {
  KF.roundStart(slug);
  KF.finishGame(slug, { score: 0, max: 5 });
};

test('a gift gives one card he does not have, once, and no coins; with all cards it gives a second copy', () => {
  assert.deepEqual(
    CARDS.map(({ id }) => id),
    ['a', 'b'],
  );
  for (const [had, wanted] of [
    [{ a: 1 }, ['b']],
    [{ b: 3 }, ['a']],
    [{ a: 1, b: 1 }, ['a', 'b']],
  ]) {
    const { day, gift } = onGiftDay();
    const localStorage = makeStorage();
    localStorage.setItem(KEY, JSON.stringify({ v: 1, coins: 7, cards: had }));
    const { KF } = bootOn(day, localStorage);
    open(KF, gift);
    const coins = wallet(KF);
    const log = events(KF);
    const taken = plain(KF.takeFind(gift.id));
    assert.deepEqual([taken.kind, taken.id, taken.collection], ['gift', gift.id, 'cards']);
    assert.ok(wanted.includes(taken.card.id), taken.card.id);
    assert.equal(taken.card.isNew, wanted.length === 1);
    const cards = plain(KF.get().cards);
    assert.deepEqual(cards, { ...had, [taken.card.id]: (had[taken.card.id] || 0) + 1 });
    assert.equal(wallet(KF), coins);
    assert.deepEqual(
      log.map(([name]) => name),
      ['find'],
    );
    assert.equal(KF.takeFind(gift.id), null, 'only once');
    const again = bootOn(day, localStorage).KF;
    assert.equal(again.takeFind(gift.id), null, 'nor after a reload');
    assert.deepEqual(plain(again.get().cards), cards);
    assert.equal(giftIn(again), undefined);
  }
});

test('a gift that is ready waits for a week, a closed one goes with its day', () => {
  const { KF, localStorage, n, gift } = onGiftDay();
  open(KF, gift);
  const coin = coinsIn(KF)[0];
  for (const later of [1, 6]) {
    const page = bootOn(dayAt(n + later), localStorage).KF;
    const old = plain(page.finds()).find(({ id }) => id === gift.id);
    assert.deepEqual(old, { ...gift, ready: true }, `${later} days later`);
    assert.ok(!plain(page.finds()).some(({ id }) => id === coin.id), 'its coins do not wait');
  }
  const week = bootOn(dayAt(n + 7), localStorage).KF;
  assert.ok(!plain(week.finds()).some(({ id }) => id === gift.id));
  assert.equal(week.takeFind(gift.id), null);
  const copy = makeStorage();
  copy.setItem(KEY, localStorage.getItem(KEY));
  const last = bootOn(dayAt(n + 6), copy).KF;
  assert.equal(last.takeFind(gift.id).kind, 'gift');
  assert.equal(last.takeFind(gift.id), null);

  const closed = onGiftDay();
  closed.KF.takeFind(coinsIn(closed.KF)[0].id); // the day is written down
  const tomorrow = bootOn(dayAt(closed.n + 1), closed.localStorage).KF;
  assert.ok(!plain(tomorrow.finds()).some(({ id }) => id === closed.gift.id));
});

test('only the last 30 days are kept: a device may have been offline', () => {
  const localStorage = makeStorage();
  for (let n = 0; n < 35; n++) {
    const { KF } = bootOn(dayAt(n), localStorage);
    KF.takeFind(coinsIn(KF)[0].id);
  }
  const { KF } = bootOn(dayAt(34), localStorage);
  assert.deepEqual(
    Object.keys(KF.get().finds).sort(),
    Array.from({ length: 30 }, (_, i) => dayAt(5 + i)),
  );
  assert.equal(wallet(KF), 35);
});

// ---- 6. Broken data ----

const day0 = dayAt(0);
for (const [what, finds] of Object.entries({
  'a word': 'x',
  'a list': [1, 2],
  null: null,
  'a number': 5,
  'wrong days': { today: { set: 'c@pond', got: {} }, '2026-1-1': { set: 'c@pond', got: {} }, __proto__x: {} },
  'no got': { [day0]: { set: 'c@pond' } },
  'no set': { [day0]: { got: {} } },
  'a list for got': { [day0]: { set: 'c@pond', got: ['c'] } },
  'a day that is null': { [day0]: null },
}))
  test(`broken finds are thrown away: ${what}`, () => {
    const localStorage = makeStorage();
    localStorage.setItem(KEY, JSON.stringify({ v: 1, coins: 4, finds }));
    const { KF } = bootOn(day0, localStorage);
    assert.deepEqual(plain(KF.get().finds), {});
    assert.deepEqual(plain(KF.finds()), plain(bootOn(day0).KF.finds()), 'the day as it should be');
    assert.equal(KF.takeFind(coinsIn(KF)[0].id).coins, 1);
    assert.equal(wallet(KF), 5);
    KF.finishGame('religion', { score: 1, max: 2 });
  });

test('nonsense inside a set is no find and does not throw', () => {
  const localStorage = makeStorage();
  localStorage.setItem(
    KEY,
    JSON.stringify({ v: 1, coins: 4, finds: { [day0]: { set: 'c@pond g@lab@no-such-game', got: { 7: 'c' }, ready: 'no-such-game' } } }),
  );
  const { KF } = bootOn(day0, localStorage);
  assert.deepEqual(
    plain(KF.finds()).map(({ kind, place }) => [kind, place].join(' ')),
    ['coin pond'],
  );
  for (const slot of [1, 'g']) assert.equal(KF.takeFind(`${day0}/${slot}`), null);
  assert.equal(KF.takeFind(`${day0}/0`).coins, 1);
});

for (const count of [7, 40]) {
  const withFuture = () => {
    const finds = Object.fromEntries(Array.from({ length: count }, (_, i) => [dayAt(1 + i), { set: 'c@pond c@swings', got: { 0: 'c' } }]));
    const localStorage = makeStorage();
    localStorage.setItem(KEY, JSON.stringify({ v: 1, coins: 4, finds }));
    return localStorage;
  };
  test(`${count} days of the future (a device with a wrong clock) do not break today`, () => {
    const { KF } = bootOn(day0, withFuture());
    assert.deepEqual(plain(KF.finds()), plain(bootOn(day0).KF.finds()));
    const [coin] = coinsIn(KF);
    assert.equal(KF.takeFind(coin.id).coins, 1);
    assert.equal(KF.takeFind(coin.id), null);
    assert.equal(wallet(KF), 5);
  });

  test(`${count} days of the future: after a reload the coin of today is still taken`, () => {
    const localStorage = withFuture();
    const { KF } = bootOn(day0, localStorage);
    const [coin] = coinsIn(KF);
    KF.takeFind(coin.id);
    const again = bootOn(day0, localStorage).KF;
    assert.equal(again.takeFind(coin.id), null);
    assert.equal(wallet(again), 5);
  });
}

test('what was taken is a word: an object or a number there is thrown away, the rest stays', () => {
  const localStorage = makeStorage();
  const got = { 0: { a: 1 }, 1: 5, 2: 'c', 3: null, 4: ['c'], g: {} };
  const set = 'c@pond c@swings c@lab c@math c@ark';
  localStorage.setItem(KEY, JSON.stringify({ v: 1, coins: 4, finds: { [day0]: { set, got, ready: 7 } } }));
  const { KF } = bootOn(day0, localStorage);
  assert.deepEqual(plain(KF.get().finds), { [day0]: { set, got: { 2: 'c' } } });
  assert.deepEqual(
    plain(KF.finds()).map(({ id }) => id.split('/')[1]),
    ['0', '1', '3', '4'],
  );
  assert.equal(KF.takeFind(`${day0}/0`).coins, 1);
  assert.equal(wallet(KF), 5);
});

test('midnight UTC comes between any two looks at the clock while a coin is taken: no error, one coin or none', () => {
  let paid = 0;
  let late = 0;
  for (let reads = 0; reads < 30; reads++) {
    const { KF, clock, localStorage } = boot({ at: `${day0}T23:59:59.999Z` });
    const [coin] = coinsIn(KF);
    let left = reads;
    const [before, after] = [clock.t, clock.t + 1];
    Object.defineProperty(clock, 't', { get: () => (left-- > 0 ? before : after) });
    const taken = KF.takeFind(coin.id);
    assert.equal(wallet(KF), taken ? 1 : 0, `${reads} looks before midnight`);
    if (taken) paid++;
    else late++;
    assert.equal(KF.takeFind(coin.id), null);
    assert.equal(wallet(bootOn(dayAt(1), localStorage).KF), taken ? 1 : 0, 'after a reload');
  }
  assert.ok(paid > 0 && late > 0, `${paid} in time, ${late} too late`);
});
