// Daily coin budget, half coins, perfect-round bonus and the merge of per-day budgets — with the round purse
// (.pi/plan-round-purse.md): coins wait in the round's purse and land in the wallet at the paying finish.
//
// Budget EQUIVALENCE: a completed round must pay exactly what the pre-purse code paid. Every expected value below is
// worked out by hand from the existing rule (shared/kf.js, DAY_CAP = 40):
//   paidFor(u) = floor(min(u, 40) + max(0, u − 40) / 3)      gain of n units at ledger u = paidFor(u + n) − paidFor(u)
// Ordinary rounds consume the ledger at answer time (an abandoned round's units stay used, as today);
// `budgetAtFinish` rounds (today's held modes) consume it only at a paying finish, against the ledger of that moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, answers, plain } from './kf-boot.mjs';

const DAY = '2026-12-03';
const ledger = (KF, slug, day = DAY) => KF.get().earned?.[day]?.[slug] ?? 0;
const wallet = (KF) => KF.get().coins;

// Sets the g ledger to `units` with a finished ordinary round (no bonus: imperfect).
const spend = (KF, slug, units) => {
  KF.roundStart(slug);
  answers(KF, slug, units);
  KF.finishGame(slug, { score: 0, max: 1 });
};

test('daily budget: 40 coins in full, then a third; other games unaffected', () => {
  const { KF } = boot();
  const caps = [];
  KF.on('earn-cap', (s) => caps.push(s));
  KF.roundStart('g');
  answers(KF, 'g', 40);
  assert.equal(wallet(KF), 0, 'nothing in the wallet during the round');
  assert.equal(KF.round().coins, 40);
  assert.deepEqual(caps, ['g']);
  answers(KF, 'g', 9);
  assert.equal(KF.round().coins, 43, 'after cap: 1 coin per 3 — paidFor(49) = 40 + 3');
  const r = KF.finishGame('g', { score: 9, max: 10 });
  assert.equal(r.credited, 43);
  assert.equal(wallet(KF), 43);
  KF.roundStart('h');
  KF.answer('h', true);
  assert.equal(KF.finishGame('h', { score: 0, max: 1 }).credited, 1, 'other game unaffected');
  assert.equal(wallet(KF), 44);
});

test('half coins and no-coin answers', () => {
  const { KF } = boot();
  KF.roundStart('p');
  KF.answer('p', true, { coin: 0.5 });
  assert.equal(KF.round().coins, 0, 'paidFor(0.5) = 0');
  KF.answer('p', true, { coin: 0.5 });
  assert.equal(KF.round().coins, 1, 'paidFor(1) = 1');
  KF.answer('p', true, { coin: false });
  assert.equal(KF.round().coins, 1);
  assert.equal(KF.finishGame('p', { score: 2, max: 3 }).credited, 1);
  assert.equal(wallet(KF), 1);
});

test('perfect-round bonus: default 5, explicit 0, none for imperfect', () => {
  const { KF } = boot();
  KF.roundStart('q');
  let r = KF.finishGame('q', { score: 5, max: 5, bonus: 0 });
  assert.equal(r.perfect, true);
  assert.equal(r.bonus, 0);
  assert.equal(r.credited, 0);
  KF.roundStart('q');
  r = KF.finishGame('q', { score: 5, max: 5 });
  assert.equal(r.bonus, 5);
  assert.equal(r.credited, 5);
  KF.roundStart('q');
  r = KF.finishGame('q', { score: 4, max: 5 });
  assert.equal(r.perfect, false);
  assert.equal(r.bonus, 0);
  assert.equal(wallet(KF), 5);
});

test('after the cap the bonus is a third; KF.earn pays by the same budget (pending)', () => {
  const { KF } = boot();
  KF.roundStart('g');
  answers(KF, 'g', 49);
  // g at 49 units -> +5 => paidFor(54) - paidFor(49) = 44 - 43 = 1
  const r = KF.finishGame('g', { score: 1, max: 1 });
  assert.equal(r.bonus, 1);
  assert.equal(r.credited, 44, 'paidFor(54) = 44');
  KF.roundStart('g');
  // g at 54 -> +3 => paidFor(57) - paidFor(54) = 45 - 44 = 1
  assert.equal(KF.earn('g', 3), 1, 'earn returns the pending gain');
  assert.equal(wallet(KF), 44, 'earn goes to the purse, not the wallet');
  assert.equal(KF.round().coins, 1);
});

test('thirds carry across rounds: 41 then 2 units', () => {
  const { KF } = boot();
  spend(KF, 'g', 41); // paidFor(41) = 40
  assert.equal(wallet(KF), 40);
  KF.roundStart('g');
  answers(KF, 'g', 2);
  // paidFor(43) - paidFor(41) = 41 - 40 = 1
  assert.equal(KF.finishGame('g', { score: 0, max: 2 }).credited, 1);
  assert.equal(wallet(KF), 41);
});

test("bonus order: the bonus is budgeted after the round's answers", () => {
  const { KF } = boot();
  spend(KF, 'g', 38);
  KF.roundStart('g');
  answers(KF, 'g', 2); // 38 -> 40: gains 1 + 1
  const r = KF.finishGame('g', { score: 2, max: 2 });
  // bonus at 40: paidFor(45) - paidFor(40) = 41 - 40 = 1 (budgeted first it would be paidFor(43) - paidFor(38) = 2)
  assert.equal(r.bonus, 1);
  assert.equal(r.credited, 3);
  assert.equal(ledger(KF, 'g'), 45);
});

test('answer-time budget: an abandoned ordinary round loses its coins but its units stay used', () => {
  const { KF } = boot();
  KF.roundStart('g');
  answers(KF, 'g', 40);
  KF.roundAbandon();
  assert.equal(wallet(KF), 0);
  assert.equal(KF.round(), null);
  assert.equal(ledger(KF, 'g'), 40, 'as today: units counted when answered');
  KF.roundStart('g');
  answers(KF, 'g', 3);
  // paidFor(43) - paidFor(40) = 1
  assert.equal(KF.round().coins, 1);
  assert.equal(KF.finishGame('g', { score: 1, max: 3 }).credited, 1);
});

test('fractional carry: a half coin left in one round pays in the next (ordinary and abandoned)', () => {
  const { KF } = boot();
  KF.roundStart('r');
  KF.answer('r', true, { coin: 0.5 });
  assert.equal(KF.finishGame('r', { score: 1, max: 2 }).credited, 0, 'paidFor(0.5) = 0');
  KF.roundStart('r');
  KF.answer('r', true, { coin: 0.5 });
  assert.equal(KF.finishGame('r', { score: 1, max: 2 }).credited, 1, 'paidFor(1) - paidFor(0.5) = 1');
  // review: an abandoned round's half still counts as used
  KF.roundStart('r');
  KF.answer('r', true, { coin: 0.5 });
  KF.roundAbandon();
  KF.roundStart('r');
  KF.answer('r', true, { coin: 0.5 });
  assert.equal(KF.finishGame('r', { score: 1, max: 1, bonus: 0 }).credited, 1, 'paidFor(2) - paidFor(1.5) = 1');
  assert.equal(wallet(KF), 2);
  assert.equal(ledger(KF, 'r'), 2);
});

test('budgetAtFinish: preview from the budget, ledger untouched until the paying finish', () => {
  const { KF } = boot();
  spend(KF, 'g', 39);
  KF.roundStart('g', { budgetAtFinish: true });
  answers(KF, 'g', 4);
  assert.equal(ledger(KF, 'g'), 39, 'held units are not in the ledger during play');
  assert.equal(KF.round().coins, 2, 'preview: paidFor(43) - paidFor(39) = 41 - 39');
  const r = KF.finishGame('g', { score: 4, max: 5 });
  assert.equal(r.credited, 2, 'the finish pays the previewed amount');
  assert.equal(ledger(KF, 'g'), 43);
  assert.equal(wallet(KF), 41);
});

test('budgetAtFinish: bonus budgeted after the held units', () => {
  const { KF } = boot();
  spend(KF, 'g', 39);
  KF.roundStart('g', { budgetAtFinish: true });
  answers(KF, 'g', 4);
  const r = KF.finishGame('g', { score: 4, max: 4 });
  // held 4 at 39: paidFor(43) - paidFor(39) = 41 - 39 = 2; bonus 5 at 43: paidFor(48) - paidFor(43) = 42 - 41 = 1
  // (budgeted before the held units it would be paidFor(44) - paidFor(39) = 2)
  assert.equal(r.bonus, 1);
  assert.equal(r.credited, 3);
  assert.equal(ledger(KF, 'g'), 48);
});

test('budgetAtFinish: abandon and credit:false consume no budget', () => {
  const { KF } = boot();
  KF.roundStart('g', { budgetAtFinish: true });
  answers(KF, 'g', 40);
  KF.roundAbandon();
  assert.equal(ledger(KF, 'g'), 0);
  KF.roundStart('g', { budgetAtFinish: true });
  answers(KF, 'g', 40);
  const r = KF.finishGame('g', { score: 40, max: 41, credit: false });
  assert.equal(r.credited, 0);
  assert.equal(ledger(KF, 'g'), 0);
  assert.equal(wallet(KF), 0);
  KF.roundStart('g', { budgetAtFinish: true });
  answers(KF, 'g', 40);
  assert.equal(KF.finishGame('g', { score: 40, max: 41 }).credited, 40, 'a full 40 still available');
});

test('budgetAtFinish: half units carry in the ledger', () => {
  const { KF } = boot();
  KF.roundStart('h', { budgetAtFinish: true });
  answers(KF, 'h', 3, true, { coin: 0.5 });
  assert.equal(KF.finishGame('h', { score: 3, max: 4 }).credited, 1, 'paidFor(1.5) = 1');
  KF.roundStart('h', { budgetAtFinish: true });
  KF.answer('h', true, { coin: 0.5 });
  assert.equal(KF.finishGame('h', { score: 1, max: 4 }).credited, 1, 'paidFor(2) - paidFor(1.5) = 1');
});

test('budgetAtFinish at UTC midnight: the finish uses the then-current (new) day', () => {
  const { KF, clock } = boot({ at: `${DAY}T23:50:00Z` });
  spend(KF, 'g', 40);
  KF.roundStart('g', { budgetAtFinish: true });
  answers(KF, 'g', 3);
  assert.equal(KF.round().coins, 1, 'preview on 12-03: paidFor(43) - paidFor(40)');
  clock.set('2026-12-04T00:00:10Z');
  const r = KF.finishGame('g', { score: 3, max: 4 });
  assert.equal(r.credited, 3, 'new day, empty ledger: 3 in full');
  assert.deepEqual(plain(KF.get().earned), { '2026-12-04': { g: 3 } });
});

test('ordinary round at UTC midnight: each answer uses its own day', () => {
  const { KF, clock } = boot({ at: `${DAY}T23:50:00Z` });
  spend(KF, 'g', 39);
  KF.roundStart('g');
  answers(KF, 'g', 3); // 12-03: 39 -> 42: gains 1, 0, 0
  clock.set('2026-12-04T00:00:10Z');
  KF.answer('g', true); // 12-04: 0 -> 1: gain 1
  const r = KF.finishGame('g', { score: 4, max: 4 }); // bonus at 1: paidFor(6) - paidFor(1) = 5
  assert.equal(r.bonus, 5);
  assert.equal(r.credited, 7);
  assert.equal(wallet(KF), 39 + 7);
  assert.deepEqual(plain(KF.get().earned), { '2026-12-04': { g: 6 } });
});

test('only today is kept; units add up on merge', () => {
  const { KF } = boot();
  KF.roundStart('g');
  KF.answer('g', true);
  const days = Object.keys(KF.get().earned);
  assert.deepEqual(days, [DAY]);
  const base = { earned: { '2000-01-01': { g: 5 }, [DAY]: { g: 10 } } };
  const local = { earned: { [DAY]: { g: 30 } } };
  const server = { earned: { '2000-01-01': { g: 5 }, [DAY]: { g: 20 } } };
  assert.deepEqual(plain(KF._merge3(base, local, server).earned), { [DAY]: { g: 40 } });
});
