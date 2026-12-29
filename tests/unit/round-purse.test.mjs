// Round purse lifecycle (.pi/plan-round-purse.md «Core API»): coins of a round wait in an in-memory purse, the wallet
// changes only at the round's paying finish (once), leaving loses the purse, nothing of it is ever stored.
// Budget equivalence lives in earn.test.mjs; account/sync ownership in kf-sync.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, answers, plain } from './kf-boot.mjs';

const wallet = (KF) => KF.get().coins;
const STATE_KEYS = [
  'achievements',
  'cards',
  'clubShirts',
  'coins',
  'creatures',
  'earned',
  'finds',
  'freeClub',
  'gameData',
  'games',
  'look',
  'mistakes',
  'newsSeen',
  'starwars',
  'stats',
  'v',
];
// Any key anywhere in a stored object that looks like a purse/round.
const roundishKeys = (x, path = '') =>
  x && typeof x === 'object'
    ? Object.entries(x).flatMap(([k, v]) => [...(/purse|round/i.test(k) ? [`${path}${k}`] : []), ...roundishKeys(v, `${path}${k}.`)])
    : [];

test('wallet unchanged during play; finish credits the purse once with a full receipt', () => {
  const { KF } = boot();
  KF.addCoins(10);
  KF.roundStart('g');
  const id = KF.round().id;
  answers(KF, 'g', 3);
  KF.answer('g', false);
  assert.equal(wallet(KF), 10);
  const snap = plain(KF.round());
  assert.equal(snap.slug, 'g');
  assert.equal(snap.coins, 3);
  assert.equal(snap.id, id);
  const r = KF.finishGame('g', { score: 3, max: 4 });
  assert.deepEqual(plain(r), { perfect: false, bonus: 0, coins: 13, credited: 3, walletBefore: 10, roundId: id });
  assert.equal(wallet(KF), 13);
});

test('perfect round: answers + bonus credited together, persisted before the settle event', () => {
  const { KF, localStorage } = boot();
  const seen = [];
  KF.on('settle', (rc) => seen.push({ rc: plain(rc), stored: JSON.parse(localStorage.getItem('kf-progress-v1')).coins }));
  KF.roundStart('g');
  answers(KF, 'g', 4);
  const r = KF.finishGame('g', { score: 4, max: 4 });
  assert.equal(r.credited, 9);
  assert.equal(r.bonus, 5);
  assert.equal(JSON.parse(localStorage.getItem('kf-progress-v1')).coins, 9, 'durable when finishGame returns');
  assert.equal(seen.length, 1);
  assert.equal(seen[0].stored, 9, 'already stored when settle fires');
  assert.deepEqual(seen[0].rc, plain(r));
});

test('duplicate finish of the same round credits once (imperfect and perfect)', () => {
  const { KF } = boot();
  KF.roundStart('g');
  answers(KF, 'g', 2);
  const first = KF.finishGame('g', { score: 2, max: 3 });
  const again = KF.finishGame('g', { score: 2, max: 3 });
  assert.deepEqual(plain(again), plain(first), 'idempotent: the same receipt');
  assert.equal(wallet(KF), 2);
  KF.roundStart('g');
  answers(KF, 'g', 2);
  KF.finishGame('g', { score: 2, max: 2 });
  KF.finishGame('g', { score: 2, max: 2 });
  assert.equal(wallet(KF), 2 + 2 + 5, 'bonus paid once');
});

test('credit:false discards the purse; the result is still recorded', () => {
  const { KF } = boot();
  KF.roundStart('g');
  answers(KF, 'g', 5);
  const r = KF.finishGame('g', { score: 5, max: 12, credit: false });
  assert.equal(r.credited, 0);
  assert.equal(wallet(KF), 0);
  assert.equal(KF.get().games.g.plays, 1);
  assert.equal(KF.round()?.coins ?? 0, 0);
});

test('abandon loses the purse; abandon when closed is safe', () => {
  const { KF } = boot();
  KF.roundAbandon();
  KF.roundStart('g');
  answers(KF, 'g', 5);
  KF.roundAbandon();
  KF.roundAbandon();
  assert.equal(KF.round(), null);
  assert.equal(wallet(KF), 0);
  assert.equal(KF.get().stats.correct, 5, 'answers still count in stats');
});

test('reload loses the purse; nothing of it is stored', () => {
  const first = boot();
  first.KF.addCoins(4);
  first.KF.roundStart('g');
  answers(first.KF, 'g', 6);
  const stored = JSON.parse(first.localStorage.getItem('kf-progress-v1'));
  assert.deepEqual(Object.keys(stored).sort(), STATE_KEYS);
  assert.deepEqual(roundishKeys(stored), []);
  assert.equal(stored.coins, 4);
  assert.equal(first.sessionStorage._m.size, 0, 'no purse in sessionStorage');
  const second = boot({ localStorage: first.localStorage });
  assert.equal(second.KF.round(), null);
  assert.equal(wallet(second.KF), 4);
  assert.equal(second.KF.finishGame('g', { score: 6, max: 7 }).credited, 0);
});

test('export code carries the wallet only', () => {
  const { KF } = boot();
  KF.addCoins(2);
  KF.roundStart('g');
  answers(KF, 'g', 3);
  const data = JSON.parse(decodeURIComponent(escape(atob(KF.exportCode()))));
  assert.equal(data.coins, 2);
  assert.deepEqual(roundishKeys(data), []);
});

test('import and reset (ownership change) discard the purse', () => {
  const a = boot();
  a.KF.addCoins(7);
  const code = a.KF.exportCode();
  const { KF } = boot();
  KF.roundStart('g');
  answers(KF, 'g', 3);
  assert.equal(KF.importCode(code), true);
  assert.equal(KF.round()?.coins ?? 0, 0);
  assert.equal(KF.finishGame('g', { score: 3, max: 4 }).credited, 0);
  assert.equal(wallet(KF), 7);
  KF.roundStart('g');
  answers(KF, 'g', 3);
  KF.reset();
  assert.equal(KF.round()?.coins ?? 0, 0);
  assert.equal(KF.finishGame('g', { score: 3, max: 4 }).credited, 0);
  assert.equal(wallet(KF), 0);
});

test('repeated rounds: new id, empty purse; roundStart discards an unfinished one', () => {
  const { KF } = boot();
  KF.roundStart('g');
  answers(KF, 'g', 3);
  const first = KF.round().id;
  KF.roundStart('g');
  assert.notEqual(KF.round().id, first);
  assert.equal(KF.round().coins, 0);
  answers(KF, 'g', 2);
  assert.equal(KF.finishGame('g', { score: 2, max: 3 }).credited, 2);
  KF.roundStart('g');
  assert.equal(KF.round().coins, 0, 'a finished purse is not reused');
  assert.equal(KF.finishGame('g', { score: 0, max: 3 }).credited, 0);
  assert.equal(wallet(KF), 2);
});

test('zero-earning round credits nothing', () => {
  const { KF } = boot();
  KF.addCoins(3);
  KF.roundStart('g');
  answers(KF, 'g', 4, false);
  const r = KF.finishGame('g', { score: 0, max: 4 });
  assert.equal(r.credited, 0);
  assert.equal(r.walletBefore, 3);
  assert.equal(r.coins, 3);
});

test('implicit open: a coin with no roundStart goes to a purse, not the wallet', () => {
  const { KF } = boot();
  KF.answer('g', true);
  assert.equal(wallet(KF), 0);
  assert.equal(KF.round().slug, 'g');
  assert.equal(KF.round().coins, 1);
  assert.equal(KF.finishGame('g', { score: 1, max: 2 }).credited, 1);
});

test("slug isolation: another game's finish does not take the purse; each game has its own budget", () => {
  const { KF } = boot();
  KF.roundStart('g');
  answers(KF, 'g', 40);
  KF.finishGame('g', { score: 0, max: 1 }); // g ledger at the cap
  KF.roundStart('g');
  answers(KF, 'g', 3);
  const r = KF.finishGame('h', { score: 1, max: 2 });
  assert.equal(r.credited, 0, 'h has no coins of its own');
  assert.equal(wallet(KF), 40, "g's purse not credited by h's finish");
  KF.roundStart('h');
  answers(KF, 'h', 3);
  assert.equal(KF.finishGame('h', { score: 3, max: 4 }).credited, 3, 'h budget untouched by g');
});

test('spending uses the wallet only; abandon never refunds spending', () => {
  const { KF } = boot();
  KF.roundStart('g');
  answers(KF, 'g', 40);
  assert.equal(KF.spendCoins(1), false, 'empty wallet, full purse');
  assert.equal(KF.canBuyPack(), false);
  assert.equal(KF.openPack(), null);
  KF.addCoins(5);
  assert.equal(KF.spendCoins(3), true);
  assert.equal(wallet(KF), 2);
  assert.equal(KF.round().coins, 40, 'spending does not touch the purse');
  KF.roundAbandon();
  assert.equal(wallet(KF), 2);
});

test('immediate wallet changes stay immediate during a round; the credit lands on top', () => {
  const { KF } = boot();
  KF.roundStart('g');
  answers(KF, 'g', 2);
  KF.addCoins(4);
  assert.equal(wallet(KF), 4);
  KF.giveCard('a');
  KF.giveCard('a');
  assert.equal(KF.get().cards.a, 2, 'cards immediate');
  const sell = KF.sellDuplicate('a');
  assert.equal(sell, KF.CARD_CATS.common.sell);
  assert.equal(wallet(KF), 4 + KF.CARD_CATS.common.sell);
  assert.equal(KF.round().coins, 2);
  const r = KF.finishGame('g', { score: 2, max: 3 });
  assert.equal(r.walletBefore, 4 + KF.CARD_CATS.common.sell);
  assert.equal(r.coins, 4 + KF.CARD_CATS.common.sell + 2);
});

test('purse event on change; pagehide clears, visibilitychange does not', () => {
  const { KF, fire, fireDoc, doc } = boot();
  const events = [];
  KF.on('purse', () => events.push(KF.round()?.coins ?? 0));
  KF.roundStart('g');
  KF.answer('g', true);
  assert.equal(events.at(-1), 1);
  doc.visibilityState = 'hidden';
  fireDoc('visibilitychange');
  doc.visibilityState = 'visible';
  fireDoc('visibilitychange');
  fire('blur');
  assert.equal(KF.round().coins, 1);
  fire('pagehide', { persisted: true });
  assert.equal(KF.round()?.coins ?? 0, 0);
  assert.equal(KF.finishGame('g', { score: 1, max: 2 }).credited, 0);
  assert.equal(wallet(KF), 0);
});

test('?parent sandbox: same rules on the 100-coin wallet', () => {
  const { KF } = boot({ search: '?parent' });
  KF.roundStart('g');
  answers(KF, 'g', 2);
  assert.equal(wallet(KF), 100);
  assert.equal(KF.finishGame('g', { score: 2, max: 2 }).credited, 7);
  assert.equal(wallet(KF), 107);
});
