-- Card exchanger (plan .pi/plan-trade.md) + sync write watermark (progress.write_ack). See BACKEND.md.

-- Sticky eligibility: set once the accepted progress has stats.correct + stats.wrong > 0 or stats.packs > 0.
ALTER TABLE users ADD COLUMN trade_eligible INTEGER NOT NULL DEFAULT 0;
UPDATE users SET trade_eligible = 1 WHERE id IN (
  SELECT user_id FROM progress
  WHERE CASE WHEN json_valid(state)
    THEN COALESCE(json_extract(state, '$.stats.correct'), 0) + COALESCE(json_extract(state, '$.stats.wrong'), 0) > 0
      OR COALESCE(json_extract(state, '$.stats.packs'), 0) > 0
    ELSE 0 END
);

-- writerId -> last accepted writeSeq (JSON object).
ALTER TABLE progress ADD COLUMN write_ack TEXT NOT NULL DEFAULT '{}';

CREATE TABLE trade_exchangers (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('general', 'friend')),
  user_a INTEGER REFERENCES users(id),
  user_b INTEGER REFERENCES users(id),
  inviter INTEGER REFERENCES users(id),
  closer INTEGER REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('pending', 'active', 'closing', 'closed', 'declined', 'expired')),
  rev INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  closing_at INTEGER,
  closed_at INTEGER,
  CHECK ((kind = 'general' AND user_a IS NULL AND user_b IS NULL) OR (kind = 'friend' AND user_a < user_b))
);
-- One open exchanger per unordered pair.
CREATE UNIQUE INDEX trade_pair_open ON trade_exchangers (user_a, user_b)
  WHERE kind = 'friend' AND status IN ('pending', 'active', 'closing');
CREATE INDEX trade_ex_user_a ON trade_exchangers (user_a, status);
CREATE INDEX trade_ex_user_b ON trade_exchangers (user_b, status);
CREATE INDEX trade_ex_inviter ON trade_exchangers (inviter, created_at);
INSERT INTO trade_exchangers (id, kind, status, rev, created_at) VALUES (1, 'general', 'active', 0, 0);

-- One deposited copy (the offer) + its token.
CREATE TABLE trade_entries (
  id INTEGER PRIMARY KEY,
  owner INTEGER NOT NULL REFERENCES users(id),
  origin_exchanger INTEGER NOT NULL REFERENCES trade_exchangers(id),
  token_exchanger INTEGER NOT NULL REFERENCES trade_exchangers(id),
  collection TEXT NOT NULL CHECK (collection IN ('cards', 'creatures')),
  card_id TEXT NOT NULL,
  rarity TEXT NOT NULL,
  deposited_at INTEGER NOT NULL,
  offer_status TEXT NOT NULL DEFAULT 'available' CHECK (offer_status IN ('available', 'taken', 'returned')),
  token_status TEXT NOT NULL DEFAULT 'waiting' CHECK (token_status IN ('waiting', 'redeemed', 'cancelled')),
  received_card TEXT,
  received_source TEXT CHECK (received_source IS NULL OR received_source IN ('player', 'system')),
  received_offer INTEGER UNIQUE REFERENCES trade_entries(id),
  done_at INTEGER
);
CREATE INDEX trade_entries_owner ON trade_entries (owner, token_status, offer_status);
CREATE INDEX trade_entries_tokens ON trade_entries (token_exchanger, token_status, collection, rarity, deposited_at);
CREATE INDEX trade_entries_offers ON trade_entries (origin_exchanger, offer_status, collection, rarity);

-- Idempotency: one row per accepted mutating operation. request_hash = semantic hash (baseRev excluded).
CREATE TABLE trade_ops (
  user_id INTEGER NOT NULL REFERENCES users(id),
  operation_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  outcome TEXT NOT NULL,
  entry_id INTEGER,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, operation_id)
);

CREATE TABLE trade_notifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  ref TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  acked_at INTEGER,
  UNIQUE (user_id, kind, ref)
);
CREATE INDEX trade_notif_user ON trade_notifications (user_id, acked_at);

CREATE TABLE trade_rate (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);

-- Batch assertion: `INSERT INTO trade_guard SELECT CASE WHEN <condition> THEN 1 ELSE 0 END` fails (CHECK) and rolls
-- the whole D1 batch back when the condition does not hold (a 0-row UPDATE would not). Rows are deleted at the end of a batch.
CREATE TABLE trade_guard (
  ok INTEGER NOT NULL CONSTRAINT guard_ok CHECK (ok = 1)
);
