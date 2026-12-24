-- Third card collection «starwars» (plan .pi/plan-starwars.md): widen trade_entries.collection CHECK to
-- ('cards', 'creatures', 'starwars'). SQLite cannot alter a CHECK, so the table is rebuilt (columns, constraints and
-- indexes exactly as in 0004). Only trade_entries.received_offer references trade_entries (self); trade_ops.entry_id has no FK.
-- No `foreign_keys = OFF` (D1 ignores it inside a migration transaction): the checks are deferred to the commit instead.
PRAGMA defer_foreign_keys = ON;

CREATE TABLE trade_entries_new (
  id INTEGER PRIMARY KEY,
  owner INTEGER NOT NULL REFERENCES users(id),
  origin_exchanger INTEGER NOT NULL REFERENCES trade_exchangers(id),
  token_exchanger INTEGER NOT NULL REFERENCES trade_exchangers(id),
  collection TEXT NOT NULL CHECK (collection IN ('cards', 'creatures', 'starwars')),
  card_id TEXT NOT NULL,
  rarity TEXT NOT NULL,
  deposited_at INTEGER NOT NULL,
  offer_status TEXT NOT NULL DEFAULT 'available' CHECK (offer_status IN ('available', 'taken', 'returned')),
  token_status TEXT NOT NULL DEFAULT 'waiting' CHECK (token_status IN ('waiting', 'redeemed', 'cancelled')),
  received_card TEXT,
  received_source TEXT CHECK (received_source IS NULL OR received_source IN ('player', 'system')),
  received_offer INTEGER UNIQUE REFERENCES trade_entries_new(id),
  done_at INTEGER
);

INSERT INTO trade_entries_new (id, owner, origin_exchanger, token_exchanger, collection, card_id, rarity, deposited_at,
  offer_status, token_status, received_card, received_source, received_offer, done_at)
SELECT id, owner, origin_exchanger, token_exchanger, collection, card_id, rarity, deposited_at,
  offer_status, token_status, received_card, received_source, received_offer, done_at
FROM trade_entries;

DROP TABLE trade_entries;
ALTER TABLE trade_entries_new RENAME TO trade_entries;

CREATE INDEX trade_entries_owner ON trade_entries (owner, token_status, offer_status);
CREATE INDEX trade_entries_tokens ON trade_entries (token_exchanger, token_status, collection, rarity, deposited_at);
CREATE INDEX trade_entries_offers ON trade_entries (origin_exchanger, offer_status, collection, rarity);
