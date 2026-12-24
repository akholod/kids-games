// Migration 0005 (.pi/plan-starwars.md «Lane C» C2): trade_entries is rebuilt to widen the collection CHECK to
// ('cards', 'creatures', 'starwars'); every row, column, id, constraint and index of 0004 must survive.
// Node SQLite with foreign keys ON (like D1), 0001–0004 applied, realistic trade rows seeded, then 0005 inside one
// transaction (D1 applies a migration file as one transaction). MIG_0005_SRC = a scratch copy of 0005 (to prove red).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../../migrations/', import.meta.url));
const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.sql'))
  .sort();
const seedSql = fs.readFileSync(fileURLToPath(new URL('./fixtures/trade-0004-seed.sql', import.meta.url)), 'utf8');
const sql0005 = fs.readFileSync(process.env.MIG_0005_SRC || `${dir}0005_starwars.sql`, 'utf8');
const before5 = files.filter((f) => f < '0005');

const plain = (x) => JSON.parse(JSON.stringify(x));
const rows = (db, sql) => plain(db.prepare(sql).all());

const open = () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const f of before5) db.exec(fs.readFileSync(dir + f, 'utf8'));
  return db;
};
const apply0005 = (db) => {
  db.exec('BEGIN');
  try {
    db.exec(sql0005);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
};

const ENTRY_COLS =
  'id, owner, origin_exchanger, token_exchanger, collection, card_id, rarity, deposited_at, offer_status, token_status, received_card, received_source, received_offer, done_at';

// Seed (all through the 0004 schema with FKs on):
// users 1–3 + progress; exchangers 1 = general (0004 seed), 2 = friend active (1↔2), 3 = friend closed (1↔3), 4 = pending invite.
// entries:
//  1 general · cards legend · available / waiting
//  2 general · creatures rare · taken (by 3) / redeemed from player, received_offer → 5 (forward reference)
//  3 general · creatures rare · available / redeemed from player, received_offer → 2 (backward reference)
//  4 general · cards common · available / redeemed from the system (received_offer NULL)
//  5 friend 2 → moved to general · creatures rare · taken (by 2) / waiting
//  6 friend 2 · cards rare · returned / cancelled
//  7 friend 3 (closed) · cards rare · returned / redeemed, done
const seed = (db) => {
  for (const id of [1, 2, 3]) {
    db.prepare("INSERT INTO users (id, name, pin_hash, created_at, trade_eligible) VALUES (?, ?, 'h', 10, 1)").run(id, `U${id}`);
    db.prepare('INSERT INTO progress (user_id, state, rev, updated_at, write_ack) VALUES (?, ?, ?, 20, \'{"w":3}\')').run(
      id,
      JSON.stringify({ v: 1, coins: id, cards: { a: 2 }, creatures: { c1: 1 } }),
      id + 4,
    );
  }
  const ex = db.prepare(
    'INSERT INTO trade_exchangers (id, kind, user_a, user_b, inviter, closer, status, rev, created_at, expires_at, closing_at, closed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  );
  ex.run(2, 'friend', 1, 2, 1, null, 'active', 7, 100, 200, null, null);
  ex.run(3, 'friend', 1, 3, 3, 1, 'closed', 9, 110, 210, 300, 400);
  ex.run(4, 'friend', 2, 3, 2, null, 'pending', 0, 120, 220, null, null);
  const e = db.prepare(`INSERT INTO trade_entries (${ENTRY_COLS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  e.run(1, 1, 1, 1, 'cards', 'messi', 'legend', 1000, 'available', 'waiting', null, null, null, null);
  e.run(2, 2, 1, 1, 'creatures', 'c010', 'rare', 1001, 'taken', 'redeemed', null, null, null, null); // received_offer set below
  e.run(3, 1, 1, 1, 'creatures', 'c011', 'rare', 1002, 'available', 'redeemed', 'c010', 'player', 2, 1500);
  e.run(4, 3, 1, 1, 'cards', 'pedri', 'common', 1003, 'available', 'redeemed', 'gavi', 'system', null, 1600);
  e.run(5, 1, 2, 1, 'creatures', 'c012', 'rare', 1004, 'taken', 'waiting', null, null, null, null);
  e.run(6, 2, 2, 2, 'cards', 'r1', 'rare', 1005, 'returned', 'cancelled', null, null, null, 1700);
  e.run(7, 1, 3, 3, 'cards', 'r2', 'rare', 1006, 'returned', 'redeemed', 'r3', 'player', null, 1800);
  db.prepare(
    "UPDATE trade_entries SET received_card = 'c012', received_source = 'player', received_offer = 5, done_at = 1550 WHERE id = 2",
  ).run();
  const opIns = db.prepare(
    'INSERT INTO trade_ops (user_id, operation_id, kind, request_hash, outcome, entry_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  opIns.run(1, 'op-00000001', 'deposit', 'h1', '{"kind":"deposit","entryId":1}', 1, 1000);
  opIns.run(2, 'op-00000002', 'redeem', 'h2', '{"kind":"redeem","entryId":2}', 2, 1550);
  opIns.run(1, 'op-00000003', 'invite', 'h3', '{"kind":"invite"}', null, 100);
  const n = db.prepare(
    'INSERT INTO trade_notifications (id, user_id, kind, ref, payload, created_at, acked_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  n.run(1, 1, 'award', 'e3', '{"entryId":3}', 1500, null);
  n.run(2, 3, 'award', 'e4', '{"entryId":4,"source":"system"}', 1600, 1650);
  n.run(3, 1, 'closed', 'x3', '{"exchangerId":3}', 400, null);
  db.prepare('INSERT INTO trade_rate (user_id, window_start, count) VALUES (1, 1000, 4)').run();
};

const TABLES = ['users', 'progress', 'trade_exchangers', 'trade_entries', 'trade_ops', 'trade_notifications', 'trade_rate', 'trade_guard'];
const dump = (db) => Object.fromEntries(TABLES.map((t) => [t, rows(db, `SELECT * FROM ${t} ORDER BY rowid`)]));
const indexSql = (db, table) =>
  rows(db, `SELECT name, sql FROM sqlite_master WHERE type = 'index' AND tbl_name = '${table}' AND sql IS NOT NULL ORDER BY name`);
const entryInsert = (db, id, collection, extra = {}) =>
  db
    .prepare(
      'INSERT INTO trade_entries (id, owner, origin_exchanger, token_exchanger, collection, card_id, rarity, deposited_at, received_offer) VALUES (?, 1, 1, 1, ?, ?, ?, 2000, ?)',
    )
    .run(id, collection, extra.card ?? 's001', extra.rarity ?? 'legend', extra.receivedOffer ?? null);

// The indexes of 0004 on trade_entries, verbatim.
const INDEXES_0004 = [
  {
    name: 'trade_entries_offers',
    sql: 'CREATE INDEX trade_entries_offers ON trade_entries (origin_exchanger, offer_status, collection, rarity)',
  },
  { name: 'trade_entries_owner', sql: 'CREATE INDEX trade_entries_owner ON trade_entries (owner, token_status, offer_status)' },
  {
    name: 'trade_entries_tokens',
    sql: 'CREATE INDEX trade_entries_tokens ON trade_entries (token_exchanger, token_status, collection, rarity, deposited_at)',
  },
];

test('0005 on a live 0004 DB: every row of every table, column and id preserved; FKs clean', () => {
  const db = open();
  seed(db);
  assert.deepEqual(rows(db, 'PRAGMA foreign_key_check'), [], 'the seed itself is consistent');
  const before = dump(db);
  const colsBefore = rows(db, 'PRAGMA table_info(trade_entries)');
  assert.equal(before.trade_entries.length, 7);
  apply0005(db);
  assert.deepEqual(dump(db), before);
  assert.deepEqual(rows(db, 'PRAGMA table_info(trade_entries)'), colsBefore, 'same columns, order, types, NOT NULL, defaults, pk');
  assert.deepEqual(rows(db, 'PRAGMA foreign_key_check'), []);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys, 1, 'FKs never switched off');
  assert.deepEqual(rows(db, "SELECT name FROM sqlite_master WHERE name LIKE '%_new%'"), [], 'no leftover table');
  // the forward and backward references still resolve
  assert.deepEqual(rows(db, 'SELECT id, received_offer FROM trade_entries WHERE received_offer IS NOT NULL ORDER BY id'), [
    { id: 2, received_offer: 5 },
    { id: 3, received_offer: 2 },
  ]);
});

test('0005: foreign keys of trade_entries, the self-reference targets trade_entries (not trade_entries_new)', () => {
  const db = open();
  seed(db);
  const fks = (d) =>
    rows(d, 'PRAGMA foreign_key_list(trade_entries)')
      .map(({ table, from, to }) => `${from}->${table}.${to}`)
      .sort();
  const expected = [
    'origin_exchanger->trade_exchangers.id',
    'owner->users.id',
    'received_offer->trade_entries.id',
    'token_exchanger->trade_exchangers.id',
  ];
  assert.deepEqual(fks(db), expected, '0004 baseline');
  apply0005(db);
  assert.deepEqual(fks(db), expected);
  const tableSql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'trade_entries'").get().sql;
  assert.ok(!/trade_entries_new/.test(tableSql), tableSql);
  // enforced: a received_offer that does not exist is refused
  assert.throws(() => entryInsert(db, 50, 'starwars', { receivedOffer: 999 }), /FOREIGN KEY constraint failed/);
  // another table's references were not broken by the rename (trade_ops.entry_id has no FK, by design)
  assert.deepEqual(
    rows(db, 'PRAGMA foreign_key_list(trade_ops)').map((r) => r.table),
    ['users'],
  );
});

test('0005: the 3 indexes of 0004 exist exactly as before, plus the UNIQUE(received_offer) autoindex', () => {
  const db = open();
  assert.deepEqual(indexSql(db, 'trade_entries'), INDEXES_0004, '0004 baseline');
  seed(db);
  apply0005(db);
  assert.deepEqual(indexSql(db, 'trade_entries'), INDEXES_0004);
  const list = rows(db, 'PRAGMA index_list(trade_entries)');
  const auto = list.filter((i) => i.origin === 'u');
  assert.equal(auto.length, 1, JSON.stringify(list));
  assert.equal(auto[0].unique, 1);
  assert.deepEqual(
    rows(db, `PRAGMA index_info(${auto[0].name})`).map((r) => r.name),
    ['received_offer'],
  );
  assert.equal(list.length, 4);
});

test('0005: constraints — starwars accepted, unknown collection refused, unique received_offer, status CHECKs kept', () => {
  const db = open();
  seed(db);
  assert.throws(() => entryInsert(db, 40, 'starwars'), /CHECK constraint failed/, '0004 refuses starwars');
  apply0005(db);
  entryInsert(db, 40, 'starwars');
  assert.deepEqual(plain(db.prepare('SELECT collection, card_id, offer_status, token_status FROM trade_entries WHERE id = 40').get()), {
    collection: 'starwars',
    card_id: 's001',
    offer_status: 'available',
    token_status: 'waiting',
  });
  entryInsert(db, 41, 'cards', { card: 'pedri', rarity: 'common' });
  entryInsert(db, 42, 'creatures', { card: 'c001', rarity: 'common' });
  for (const bad of ['stickers', 'Starwars', 'starwars ', 'constructor', ''])
    assert.throws(() => entryInsert(db, 43, bad), /CHECK constraint failed/, JSON.stringify(bad));
  assert.throws(() => db.prepare('UPDATE trade_entries SET collection = ? WHERE id = 1').run('football'), /CHECK constraint failed/);
  // entry 2 already took offer 5: nobody else can receive it
  assert.throws(() => entryInsert(db, 44, 'starwars', { receivedOffer: 5 }), /UNIQUE constraint failed: trade_entries.received_offer/);
  entryInsert(db, 44, 'starwars', { receivedOffer: 40 });
  assert.throws(() => db.prepare("UPDATE trade_entries SET offer_status = 'lost' WHERE id = 1").run(), /CHECK constraint failed/);
  assert.throws(() => db.prepare("UPDATE trade_entries SET token_status = 'gone' WHERE id = 1").run(), /CHECK constraint failed/);
  assert.throws(() => db.prepare("UPDATE trade_entries SET received_source = 'gift' WHERE id = 1").run(), /CHECK constraint failed/);
  assert.throws(() => db.prepare('UPDATE trade_entries SET card_id = NULL WHERE id = 1').run(), /NOT NULL constraint failed/);
  assert.throws(() => db.prepare('UPDATE trade_entries SET owner = 99 WHERE id = 1').run(), /FOREIGN KEY constraint failed/);
  assert.throws(() => db.prepare('UPDATE trade_entries SET token_exchanger = 99 WHERE id = 1').run(), /FOREIGN KEY constraint failed/);
  // the INTEGER PRIMARY KEY keeps counting after the highest old id
  const r = db
    .prepare(
      "INSERT INTO trade_entries (owner, origin_exchanger, token_exchanger, collection, card_id, rarity, deposited_at) VALUES (1, 1, 1, 'starwars', 's002', 'legend', 1)",
    )
    .run();
  assert.equal(Number(r.lastInsertRowid), 45);
});

test('0005 on a clean DB: 0001→0005 in order, general exchanger seeded, empty trade_entries ready for starwars', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  assert.deepEqual(files.slice(0, 5), ['0001_init.sql', '0002_signup.sql', '0003_disabled.sql', '0004_trade.sql', '0005_starwars.sql']);
  for (const f of before5) db.exec(fs.readFileSync(dir + f, 'utf8'));
  apply0005(db);
  assert.deepEqual(rows(db, 'SELECT id, kind, status FROM trade_exchangers'), [{ id: 1, kind: 'general', status: 'active' }]);
  assert.equal(db.prepare('SELECT count(*) AS n FROM trade_entries').get().n, 0);
  assert.deepEqual(indexSql(db, 'trade_entries'), INDEXES_0004);
  assert.deepEqual(rows(db, 'PRAGMA foreign_key_check'), []);
  db.prepare("INSERT INTO users (id, name, pin_hash, created_at) VALUES (1, 'A', 'h', 0)").run();
  entryInsert(db, 1, 'starwars');
  assert.equal(db.prepare('SELECT collection FROM trade_entries').get().collection, 'starwars');
});

// The Lane C verifier seed (tests/unit/fixtures/trade-0004-seed.sql): a circular pair 2↔3 and a forward reference 7→9.
// Applied both ways: in one transaction (D1) and statement by statement without a wrapper (autocommit).
for (const mode of ['transaction', 'autocommit']) {
  test(`0005 on the verifier seed (${mode}): rows of every table identical, circular and forward references intact`, () => {
    const db = open();
    db.exec(seedSql);
    assert.deepEqual(rows(db, 'PRAGMA foreign_key_check'), [], 'the seed itself is consistent');
    assert.deepEqual(rows(db, 'SELECT id, received_offer FROM trade_entries WHERE received_offer IS NOT NULL ORDER BY id'), [
      { id: 2, received_offer: 3 },
      { id: 3, received_offer: 2 },
      { id: 7, received_offer: 9 },
    ]);
    const before = dump(db);
    assert.equal(before.trade_entries.length, 8);
    if (mode === 'transaction') apply0005(db);
    else db.exec(sql0005);
    assert.deepEqual(dump(db), before);
    assert.deepEqual(rows(db, 'PRAGMA foreign_key_check'), []);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.deepEqual(indexSql(db, 'trade_entries'), INDEXES_0004);
    // the circular pair still blocks a third taker; a new starwars row fills the free id 8 only when asked
    assert.throws(() => entryInsert(db, 8, 'starwars', { receivedOffer: 3 }), /UNIQUE constraint failed: trade_entries.received_offer/);
    assert.throws(() => entryInsert(db, 8, 'x'), /CHECK constraint failed/);
    entryInsert(db, 8, 'starwars');
    assert.equal(db.prepare('SELECT collection FROM trade_entries WHERE id = 8').get().collection, 'starwars');
  });
}
