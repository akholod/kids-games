-- Realistic trade rows on the 0004 schema (Lane C verifier seed): circular received_offer 2↔3, forward reference 7→9
-- (id 8 left free), a system redemption, a friend exchanger, ops, notifications, trade_rate. Used by starwars-migration.test.mjs.
INSERT INTO users (id, name, pin_hash, created_at, trade_eligible) VALUES (1,'a','h',0,1),(2,'b','h',0,1),(3,'c','h',0,1);
INSERT INTO trade_exchangers (id, kind, user_a, user_b, inviter, status, rev, created_at) VALUES (2,'friend',1,2,1,'active',3,100);
INSERT INTO trade_entries (id, owner, origin_exchanger, token_exchanger, collection, card_id, rarity, deposited_at, offer_status, token_status, received_card, received_source, done_at) VALUES
 (1,1,1,1,'cards','c001','common',1000,'available','waiting',NULL,NULL,NULL),
 (2,2,1,1,'creatures','k010','rare',1100,'taken','redeemed','k020','player',1200),
 (3,3,1,1,'creatures','k020','rare',1150,'taken','redeemed','k010','player',1200),
 (4,1,2,2,'cards','c050','legend',1300,'available','waiting',NULL,NULL,NULL),
 (5,2,2,2,'cards','c060','legend',1400,'returned','cancelled',NULL,NULL,1500),
 (6,3,1,1,'cards','c070','rare',1600,'available','redeemed','c071','system',1700),
 (7,1,1,1,'creatures','k030','common',1800,'taken','redeemed','k031','player',1900);
UPDATE trade_entries SET received_offer = 3 WHERE id = 2;
UPDATE trade_entries SET received_offer = 2 WHERE id = 3;
INSERT INTO trade_entries (id, owner, origin_exchanger, token_exchanger, collection, card_id, rarity, deposited_at, offer_status, token_status, received_card, received_source, done_at) VALUES
 (9,2,1,1,'creatures','k031','common',1850,'taken','redeemed','k030','player',1900);
UPDATE trade_entries SET received_offer = 9 WHERE id = 7;
INSERT INTO trade_ops (user_id, operation_id, kind, request_hash, outcome, entry_id, created_at) VALUES (1,'op-aaaaaaaa','deposit','h','{}',1,1000),(2,'op-bbbbbbbb','deposit','h','{}',2,1100);
INSERT INTO trade_notifications (id, user_id, kind, ref, payload, created_at) VALUES (1,1,'offer_taken','2','{}',1200),(2,2,'refund','5','{}',1500);
INSERT INTO trade_rate (user_id, window_start, count) VALUES (1,1000,3);
