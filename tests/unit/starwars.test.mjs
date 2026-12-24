// Star Wars — the third card collection (.pi/plan-starwars.md): state key / openPack arg `starwars`, same economy as the
// creatures, released ('ready'; the 'beta' gate = test mode only is checked on a test-side copy). kf.js booted in a vm with the real shared/starwars.js manifest.
// Expected values come from the plan (200 cards: 25 legend / 50 rare / 125 common, 8 factions, 80/16/4, sell 2/5/15,
// achievements 10 / 50 / full / a legend) — never from kf.js output. KF_SRC = a scratch copy of kf.js (to prove red).
import test from 'node:test';
import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const code = fs.readFileSync(process.env.KF_SRC || `${root}shared/kf.js`, 'utf8');
const swCode = fs.readFileSync(`${root}shared/starwars.js`, 'utf8');
const SW_STATUS = /const STARWARS_STATUS = [^\n]*;/;
assert.match(code, SW_STATUS, 'STARWARS_STATUS line in shared/kf.js changed: update this test');
const codeBeta = code.replace(SW_STATUS, "const STARWARS_STATUS = 'beta';");

const CYR = /[\u0400-\u04FF]/;
const REAL_KEY = 'kf-progress-v1';

const makeStorage = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    _m: m,
  };
};

const FOOTBALL = [
  { id: 'pedri', name: 'Pedri', cat: 'common' },
  { id: 'gavi', name: 'Gavi', cat: 'rare' },
  { id: 'messi', name: 'Messi', cat: 'legend' },
];
const CREATURES = [
  { id: 'c001', n: 1, cat: 'common', el: 'earth', uk: 'Кр1', es: 'Cr1' },
  { id: 'c002', n: 2, cat: 'legend', el: 'fire', uk: 'Кр2', es: 'Cr2' },
];

// The real manifest, read once (data file of the plan).
const MANIFEST = (() => {
  const sb = {};
  vm.createContext(sb);
  vm.runInContext(swCode, sb);
  return JSON.parse(JSON.stringify(sb.KF_STARWARS));
})();
const ofCat = (cat) => MANIFEST.filter((c) => c.cat === cat).map((c) => c.id);
const LEG = ofCat('legend');
const RARE = ofCat('rare');
const COMMON = ofCat('common');

/**
 * parent: ?parent test mode. src: codeBeta = the collection back in beta. starwars: true = the real manifest loaded (catalog), false = a page without it.
 * localStorage: shared between boots = a reload.
 */
const load = ({
  lang = 'uk',
  parent = true,
  starwars = true,
  src = code,
  localStorage = makeStorage(),
  sessionStorage = makeStorage(),
} = {}) => {
  const sandbox = {
    localStorage,
    sessionStorage,
    location: { search: parent ? '?parent' : '' },
    document: { visibilityState: 'visible', addEventListener() {} },
    KF_SITE: { lang },
    KF_CARDS: FOOTBALL,
    KF_CREATURES: CREATURES,
    URLSearchParams,
    btoa,
    atob,
    console,
    crypto: { randomUUID: () => 'x' },
    fetch: async () => {
      throw new TypeError('offline');
    },
    setTimeout: () => 0,
    clearTimeout() {},
    addEventListener() {},
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  if (starwars) vm.runInContext(swCode, sandbox);
  vm.runInContext(src, sandbox);
  return sandbox.KF;
};

const plain = (x) => JSON.parse(JSON.stringify(x));
const SW_ACH = ['starwars-10', 'starwars-50', 'starwars-full', 'starwars-legend'];
// Achievement ids before Star Wars (git 5dbaae8), in order.
const OLD_ACH = [
  'first-game',
  'goals-10',
  'goals-50',
  'goals-200',
  'perfect',
  'streak-5',
  'streak-15',
  'games-10',
  'days-3',
  'first-pack',
  'album-10',
  'album-50',
  'album-full',
  'legend',
  'rare',
  'futsal',
  'ukraine-5',
  'ukraine',
  'keeper-wall',
  'keeper-gloves',
  'words-30',
  'math-exam',
  'planet-notable',
  'creatures-10',
  'creatures-50',
  'creatures-full',
  'creature-legend',
];
const own = (KF, counts) => {
  Object.assign(KF.get().starwars, counts);
  KF.addCoins(0); // commit: runs the achievement checks
};
const owned = (KF) => Object.values(KF.get().starwars).reduce((a, b) => a + b, 0);
const stored = (ls) => JSON.parse(ls.getItem(REAL_KEY));

// ---------- data (the plan's numbers) ----------

test('manifest: 200 cards s001…s200 numbered 1…200; 25 legend, 50 rare, 125 common; 8 factions with the plan counts', () => {
  assert.equal(MANIFEST.length, 200);
  assert.deepEqual([LEG.length, RARE.length, COMMON.length], [25, 50, 125]);
  assert.deepEqual(
    MANIFEST.map((c) => [c.id, c.n]),
    Array.from({ length: 200 }, (_, i) => [`s${String(i + 1).padStart(3, '0')}`, i + 1]),
  );
  const fac = {};
  for (const c of MANIFEST) fac[c.fac] = (fac[c.fac] || 0) + 1;
  assert.deepEqual(fac, { jedi: 27, sith: 10, rebels: 51, empire: 28, republic: 24, separatists: 9, hunters: 41, droids: 10 });
  for (const c of MANIFEST) {
    assert.ok(c.uk && c.es, c.id);
    assert.ok(!CYR.test(c.es), `${c.id} es name has Cyrillic: ${c.es}`);
  }
});

// ---------- released; the beta gate on a copy ----------

test('ready: without ?parent the kids get the 200 cards, the pack (10 coins, 3 cards) and the 4 achievements last', () => {
  const KF = load({ parent: false });
  assert.equal(KF.TEST_MODE, false);
  assert.equal(KF.STARWARS.length, 200);
  KF.addCoins(50);
  assert.equal(KF.openPack('starwars').length, 3);
  assert.equal(KF.get().coins, 40);
  assert.equal(owned(KF), 3);
  assert.deepEqual(plain(KF.ACHIEVEMENTS.map((a) => a.id).slice(-4)), SW_ACH);
  own(KF, Object.fromEntries(COMMON.slice(0, 10).map((id) => [id, 1])));
  assert.ok(KF.get().achievements['starwars-10'], 'the kids can earn them');
});

test('beta: without ?parent the kids get no Star Wars (manifest loaded or not): no pack, no charge, no achievements', () => {
  const KF = load({ parent: false, src: codeBeta });
  assert.equal(KF.TEST_MODE, false);
  assert.equal(KF.STARWARS.length, 0);
  KF.addCoins(50);
  assert.equal(KF.openPack('starwars'), null);
  assert.equal(KF.get().coins, 50);
  assert.equal(KF.get().stats.packs, 0);
  const ids = KF.ACHIEVEMENTS.map((a) => a.id);
  for (const id of SW_ACH) assert.ok(!ids.includes(id), id);
  // the creature collection (ready) is still there for the kids
  for (const id of ['creatures-10', 'creatures-50', 'creatures-full', 'creature-legend']) assert.ok(ids.includes(id), id);
  assert.equal(KF.openPack('creatures').length, 3);
});

test('beta: with ?parent the collection is on: the 200 cards and the 4 achievements after the creature ones', () => {
  const KF = load({ src: codeBeta });
  assert.equal(KF.TEST_MODE, true);
  assert.equal(KF.STARWARS.length, 200);
  assert.equal(KF.STARWARS[0].id, 's001');
  const ids = plain(KF.ACHIEVEMENTS.map((a) => a.id));
  assert.deepEqual(ids.slice(-4), SW_ACH);
  // the achievements from before the collection keep their ids and order
  assert.deepEqual(ids.slice(0, -4), OLD_ACH);
  assert.deepEqual(ids.slice(-8, -4), ['creatures-10', 'creatures-50', 'creatures-full', 'creature-legend']);
});

test('?parent on a page without the manifest: empty collection, nothing charged, public sell refuses', () => {
  const KF = load({ starwars: false });
  assert.equal(KF.STARWARS.length, 0);
  assert.equal(KF.openPack('starwars'), null);
  assert.equal(KF.get().coins, 100);
  assert.equal(KF.get().stats.packs, 0);
  KF.get().starwars.s001 = 3;
  assert.equal(KF.duplicates('starwars'), 0);
  assert.equal(KF.sellDuplicate('s001', 'starwars'), 0);
  assert.equal(KF.sellAllDuplicates('starwars'), 0);
  assert.equal(KF.get().starwars.s001, 3);
  assert.equal(KF.get().coins, 100);
  assert.ok(KF.openPack(), 'football pack still works');
});

test('disabled collection never erases saved Star Wars counts (kids page, page without manifest, other language)', () => {
  const ls = makeStorage();
  ls.setItem(REAL_KEY, JSON.stringify({ v: 1, coins: 40, cards: { pedri: 1 }, creatures: { c001: 1 }, starwars: { s001: 2, s150: 1 } }));
  const cases = {
    'beta, catalog': { src: codeBeta },
    'beta, no manifest': { src: codeBeta, starwars: false },
    'beta, es': { src: codeBeta, lang: 'es' },
    'ready, a page without the manifest': { starwars: false },
  };
  for (const [what, o] of Object.entries(cases)) {
    const opts = { ...o, parent: false };
    const KF = load({ ...opts, localStorage: ls });
    assert.deepEqual(plain(KF.get().starwars), { s001: 2, s150: 1 }, what);
    KF.addCoins(1); // a write
    KF.openPack(); // a football pack is a write too
    KF.sellAllDuplicates('starwars'); // refused while unavailable
    assert.deepEqual(stored(ls).starwars, { s001: 2, s150: 1 }, what);
  }
  assert.equal(stored(ls).coins, 40 + 4 - 4 * 10);
});

// ---------- images and names ----------

test('starwarsImg: localized two-sided paths (front, back, thumb) like the creatures', () => {
  const KF = load();
  const es = load({ lang: 'es' });
  assert.ok(KF.starwarsImg('s001').endsWith('images/starwars/uk/s001.webp'), KF.starwarsImg('s001'));
  assert.ok(KF.starwarsImg('s001', { back: true }).endsWith('images/starwars/uk/s001-b.webp'));
  assert.ok(KF.starwarsImg('s001', { thumb: true }).endsWith('images/starwars/uk/thumb/s001.webp'));
  assert.ok(es.starwarsImg('s200').endsWith('images/starwars/es/s200.webp'));
  assert.ok(es.starwarsImg('s200', { back: true }).endsWith('images/starwars/es/s200-b.webp'));
  assert.ok(es.starwarsImg('s200', { thumb: true }).endsWith('images/starwars/es/thumb/s200.webp'));
  assert.ok(!/creatures/.test(KF.starwarsImg('s001')));
  // creatures unchanged
  assert.ok(KF.creatureImg('c001', { back: true }).endsWith('images/creatures/uk/c001-b.webp'));
  assert.ok(es.creatureImg('c001', { thumb: true }).endsWith('images/creatures/es/thumb/c001.webp'));
});

test('starwarsName: site language, Ukrainian fallback, empty for nothing', () => {
  const KF = load();
  const es = load({ lang: 'es' });
  assert.equal(KF.starwarsName({ uk: 'Люк Скайвокер', es: 'Luke Skywalker' }), 'Люк Скайвокер');
  assert.equal(es.starwarsName({ uk: 'Люк Скайвокер', es: 'Luke Skywalker' }), 'Luke Skywalker');
  assert.equal(es.starwarsName({ uk: 'Люк Скайвокер' }), 'Люк Скайвокер');
  assert.equal(KF.starwarsName({}), '');
});

// ---------- packs ----------

test('pack: charges PACK_PRICE once, 3 Star Wars cards with isNew, one pack event, stats.packs + 1, other inventories untouched', () => {
  const KF = load();
  assert.equal(KF.PACK_PRICE, 10);
  let pack = null;
  let packs = 0;
  let cardEvents = 0;
  KF.on('pack', (p) => {
    pack = p;
    packs++;
  });
  KF.on('card', () => cardEvents++);
  const got = KF.openPack('starwars');
  assert.equal(got.length, 3);
  assert.equal(KF.get().coins, 90);
  assert.equal(packs, 1);
  assert.equal(pack, got);
  assert.equal(cardEvents, 0);
  const ids = new Set(MANIFEST.map((c) => c.id));
  for (const c of got) {
    assert.ok(ids.has(c.id), c.id);
    assert.equal(typeof c.isNew, 'boolean');
    assert.ok(c.fac && c.uk && c.es && c.cat, c.id);
  }
  assert.equal(owned(KF), 3);
  assert.equal(KF.get().stats.packs, 1);
  assert.deepEqual(plain(KF.get().cards), {});
  assert.deepEqual(plain(KF.get().creatures), {});
});

test('pack: isNew is true exactly for the first copy of a card', () => {
  const KF = load();
  KF.addCoins(2000);
  const seen = new Set();
  for (let i = 0; i < 150; i++) {
    for (const c of KF.openPack('starwars')) {
      assert.equal(c.isNew, !seen.has(c.id), c.id);
      seen.add(c.id);
    }
  }
  assert.equal(seen.size, Object.keys(KF.get().starwars).length);
});

test('pack: not enough coins (9 left) → null, nothing charged; exactly PACK_PRICE is enough', () => {
  const KF = load();
  KF.spendCoins(91);
  assert.equal(KF.openPack('starwars'), null);
  assert.equal(KF.get().coins, 9);
  assert.equal(KF.get().stats.packs, 0);
  KF.addCoins(1);
  assert.equal(KF.openPack('starwars').length, 3);
  assert.equal(KF.get().coins, 0);
});

test('a Star Wars pack counts for first-pack', () => {
  const KF = load();
  KF.openPack('starwars');
  assert.ok(KF.get().achievements['first-pack']);
});

test('economy: STARWARS_CATS = common/rare/legend, weights 80/16/4, sell 2/5/15, the shared labels', () => {
  const KF = load();
  const es = load({ lang: 'es' });
  assert.equal(Object.keys(KF.STARWARS_CATS).join(), 'common,rare,legend');
  assert.deepEqual(
    Object.values(KF.STARWARS_CATS).map((c) => [c.weight, c.sell]),
    [
      [80, 2],
      [16, 5],
      [4, 15],
    ],
  );
  assert.deepEqual(
    Object.values(KF.STARWARS_CATS).map((c) => c.label),
    ['Звичайна', 'Рідкісна', 'Легендарна'],
  );
  assert.deepEqual(
    Object.values(es.STARWARS_CATS).map((c) => c.label),
    ['Común', 'Rara', 'Legendaria'],
  );
});

test('pack odds: 80/16/4 by category; every legend can drop, none far above its share', () => {
  const KF = load();
  const n = 10000; // 30 000 draws
  const count = { common: 0, rare: 0, legend: 0 };
  const perLegend = {};
  for (let i = 0; i < n; i++) {
    KF.addCoins(KF.PACK_PRICE);
    for (const c of KF.openPack('starwars')) {
      count[c.cat]++;
      if (c.cat === 'legend') perLegend[c.id] = (perLegend[c.id] || 0) + 1;
    }
  }
  const total = n * 3;
  for (const [k, w] of Object.entries({ common: 80, rare: 16, legend: 4 })) {
    const pct = (count[k] / total) * 100;
    assert.ok(Math.abs(pct - w) < 1.5, `${k}: ${pct.toFixed(2)}% vs ${w}%`);
  }
  // 4% of 30 000 / 25 legends = 48 each on average
  assert.deepEqual(Object.keys(perLegend).sort(), [...LEG].sort(), 'every legend dropped at least once');
  for (const id of LEG) assert.ok(perLegend[id] < 48 * 3, `${id}: ${perLegend[id]}`);
});

// ---------- duplicates / sell ----------

test('sell: prices 2/5/15 by category, the last copy is never sold, ids of other collections are unknown', () => {
  const KF = load();
  KF.get().coins = 0;
  own(KF, { [COMMON[0]]: 1 });
  assert.equal(KF.sellDuplicate(COMMON[0], 'starwars'), 0, 'a single copy is never sold');
  own(KF, { [COMMON[0]]: 3, [RARE[0]]: 2, [LEG[0]]: 2 }); // extras 2 + 1 + 1
  assert.equal(KF.duplicates('starwars'), 4);
  assert.equal(KF.sellDuplicate(COMMON[0], 'starwars'), 2);
  assert.equal(KF.sellDuplicate(RARE[0], 'starwars'), 5);
  assert.equal(KF.sellDuplicate(LEG[0], 'starwars'), 15);
  assert.equal(KF.sellDuplicate(RARE[0], 'starwars'), 0, 'rare: the last copy stays');
  assert.equal(KF.get().coins, 22);
  assert.deepEqual([KF.get().starwars[COMMON[0]], KF.get().starwars[RARE[0]], KF.get().starwars[LEG[0]]], [2, 1, 1]);
  // a Star Wars id is not a football card or a creature, and the other way round
  assert.equal(KF.sellDuplicate(COMMON[0]), 0);
  assert.equal(KF.sellDuplicate(COMMON[0], 'creatures'), 0);
  KF.get().creatures.c001 = 3;
  assert.equal(KF.sellDuplicate('c001', 'starwars'), 0);
  assert.equal(KF.get().starwars[COMMON[0]], 2);
  assert.equal(KF.get().creatures.c001, 3);
  assert.equal(KF.get().coins, 22);
});

test('sellAllDuplicates("starwars"): sells to one copy each, pays by category, leaves cards and creatures alone', () => {
  const KF = load();
  KF.get().coins = 0;
  own(KF, { [COMMON[5]]: 4, [RARE[7]]: 3, [LEG[3]]: 2, [LEG[4]]: 1 }); // 3×2 + 2×5 + 1×15 = 31
  KF.get().cards.pedri = 3;
  KF.get().creatures.c001 = 2;
  assert.equal(KF.duplicates('starwars'), 6);
  assert.equal(KF.duplicates('creatures'), 1);
  assert.equal(KF.duplicates(), 2);
  assert.equal(KF.sellAllDuplicates('starwars'), 31);
  assert.equal(KF.get().coins, 31);
  assert.deepEqual(plain(KF.get().starwars), { [COMMON[5]]: 1, [RARE[7]]: 1, [LEG[3]]: 1, [LEG[4]]: 1 });
  assert.equal(KF.duplicates('starwars'), 0);
  assert.equal(KF.sellAllDuplicates('starwars'), 0);
  assert.deepEqual([KF.get().cards.pedri, KF.get().creatures.c001], [3, 2], 'other collections untouched');
  // and selling the others never touches Star Wars
  own(KF, { [COMMON[5]]: 5 });
  assert.equal(KF.sellAllDuplicates('creatures'), 2);
  assert.equal(KF.sellAllDuplicates(), 4);
  assert.equal(KF.get().starwars[COMMON[5]], 5);
});

test('three inventories are isolated: packs of one never change the others', () => {
  const KF = load();
  KF.addCoins(1000);
  for (let i = 0; i < 20; i++) KF.openPack('creatures');
  for (let i = 0; i < 20; i++) KF.openPack();
  assert.deepEqual(plain(KF.get().starwars), {});
  const before = plain({ cards: KF.get().cards, creatures: KF.get().creatures });
  for (let i = 0; i < 20; i++) KF.openPack('starwars');
  assert.deepEqual(plain({ cards: KF.get().cards, creatures: KF.get().creatures }), before);
  assert.equal(owned(KF), 60);
  for (const id of Object.keys(KF.get().starwars)) assert.match(id, /^s\d{3}$/);
});

// ---------- achievements ----------

test('achievements: 10 and 50 different cards (copies and zero counts do not count)', () => {
  const KF = load();
  const got = () => SW_ACH.filter((id) => KF.get().achievements[id]);
  own(KF, Object.fromEntries(COMMON.slice(0, 9).map((id) => [id, 5])));
  assert.deepEqual(got(), []);
  own(KF, { [COMMON[9]]: 0 });
  assert.deepEqual(got(), [], 'a zero count is not owned');
  own(KF, { [COMMON[9]]: 1 });
  assert.deepEqual(got(), ['starwars-10']);
  own(KF, Object.fromEntries(COMMON.slice(10, 49).map((id) => [id, 1]))); // 49
  assert.deepEqual(got(), ['starwars-10']);
  own(KF, { [COMMON[49]]: 1 });
  assert.deepEqual(got(), ['starwars-10', 'starwars-50']);
  // creatures do not count for Star Wars, and the other way round
  const K2 = load();
  Object.assign(K2.get().creatures, Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`z${i}`, 1])));
  K2.addCoins(0);
  assert.ok(K2.get().achievements['creatures-10']);
  assert.ok(!K2.get().achievements['starwars-10']);
  own(K2, Object.fromEntries(COMMON.slice(0, 10).map((id) => [id, 1])));
  assert.ok(K2.get().achievements['starwars-10']);
  const K3 = load();
  own(K3, Object.fromEntries(COMMON.slice(0, 12).map((id) => [id, 1])));
  assert.ok(!K3.get().achievements['creatures-10']);
  assert.ok(!K3.get().achievements['album-10']);
});

test('achievements: a legend (not a rare), and full = all 200', () => {
  const KF = load();
  own(KF, Object.fromEntries(RARE.map((id) => [id, 1])));
  assert.ok(!KF.get().achievements['starwars-legend'], 'rares are not legends');
  own(KF, { [LEG[24]]: 1 });
  assert.ok(KF.get().achievements['starwars-legend']);
  assert.ok(!KF.get().achievements['creature-legend']);
  assert.ok(!KF.get().achievements.legend);
  const K2 = load();
  own(K2, Object.fromEntries(MANIFEST.slice(0, 199).map((c) => [c.id, 1])));
  assert.ok(!K2.get().achievements['starwars-full'], '199 of 200');
  own(K2, { s200: 1 });
  assert.ok(K2.get().achievements['starwars-full']);
  const K3 = load();
  own(K3, Object.fromEntries(MANIFEST.slice(1).map((c) => [c.id, 1])));
  assert.ok(!K3.get().achievements['starwars-full'], 'all but s001');
});

test('achievements: texts — uk «Юний падаван» for 10, es Spain Spanish without Cyrillic, all distinct', () => {
  const KF = load();
  const es = load({ lang: 'es' });
  const ach = (K, id) => K.ACHIEVEMENTS.find((a) => a.id === id);
  assert.equal(ach(KF, 'starwars-10').title, 'Юний падаван');
  for (const id of SW_ACH) {
    const u = ach(KF, id);
    const e = ach(es, id);
    assert.ok(u.icon && u.title && u.desc, id);
    assert.equal(e.icon, u.icon, id);
    assert.ok(e.title && e.desc, id);
    assert.ok(!CYR.test(e.title + e.desc), `${id}: ${e.title} / ${e.desc}`);
    assert.notEqual(e.title, u.title, id);
  }
  assert.equal(new Set(SW_ACH.map((id) => ach(KF, id).title)).size, 4);
  assert.equal(new Set(SW_ACH.map((id) => ach(es, id).title)).size, 4);
  assert.match(ach(KF, 'starwars-10').desc, /10/);
  assert.match(ach(KF, 'starwars-50').desc, /50/);
  assert.match(ach(es, 'starwars-10').desc, /10/);
  assert.match(ach(es, 'starwars-50').desc, /50/);
});

// ---------- state: fresh, old snapshots, export/import ----------

test('fresh state has an empty starwars map; export/import keep it; old codes and bad maps get {}', () => {
  const KF = load();
  assert.deepEqual(plain(KF.get().starwars), {});
  own(KF, { s001: 3, s150: 1 });
  const exported = KF.exportCode();
  KF.reset();
  assert.deepEqual(plain(KF.get().starwars), {});
  assert.equal(KF.importCode(exported), true);
  assert.deepEqual(plain(KF.get().starwars), { s001: 3, s150: 1 });
  const enc = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
  assert.equal(KF.importCode(enc({ v: 1, coins: 7, cards: { pedri: 2 }, creatures: { c001: 1 } })), true);
  assert.deepEqual(plain(KF.get().starwars), {});
  assert.deepEqual([KF.get().cards.pedri, KF.get().creatures.c001], [2, 1]);
  for (const bad of [null, [1, 2], 'x', 5, true]) {
    assert.equal(KF.importCode(enc({ v: 1, coins: 1, starwars: bad })), true, JSON.stringify(bad));
    assert.deepEqual(plain(KF.get().starwars), {}, JSON.stringify(bad));
  }
  KF.addCoins(10);
  assert.equal(KF.openPack('starwars').length, 3, 'a normalized map works');
});

test('an old stored snapshot (before the collection) loads with an empty map, kids page and ?parent alike', () => {
  for (const parent of [false, true]) {
    const ls = makeStorage();
    const ss = makeStorage();
    const old = JSON.stringify({ v: 1, coins: 12, cards: { pedri: 2 }, creatures: { c001: 1 } });
    ls.setItem(REAL_KEY, old);
    const KF = load({ parent, localStorage: ls, sessionStorage: ss });
    if (!parent) {
      assert.deepEqual(plain(KF.get().starwars), {});
      assert.equal(KF.get().coins, 12);
    } else assert.deepEqual(plain(KF.get().starwars), {}, 'sandbox');
  }
});

// ---------- ?parent exchanger sandbox (plan A7) ----------

const sandboxPlayer = async (opts = {}) => {
  const KF = load(opts);
  const r = await KF.auth.login(1, '1234');
  assert.equal(r.ok, true, JSON.stringify(r));
  KF.answer('x', true); // eligible
  return KF;
};

test('sandbox exchanger: Star Wars offers of the friend appended after the old fixtures; no free cards', async () => {
  const KF = await sandboxPlayer();
  const v = await KF.trade.get(3);
  assert.equal(v.ok, true, JSON.stringify(v));
  const sw = v.offers.filter((o) => o.collection === 'starwars');
  assert.deepEqual(plain(sw.map((o) => o.rarity).sort()), ['common', 'rare']);
  const ids = new Set(MANIFEST.map((c) => c.id));
  for (const o of sw) assert.ok(ids.has(o.cardId), o.cardId);
  const oldIds = v.offers.filter((o) => o.collection !== 'starwars').map((o) => o.id);
  assert.ok(Math.min(...sw.map((o) => o.id)) > Math.max(...oldIds), 'appended last: the old fixture ids stay put');
  // the same fixtures without the collection: identical old offers (ids included), no Star Wars
  const off = await sandboxPlayer({ starwars: false });
  const v0 = await off.trade.get(3);
  const strip = (list) => plain(list).map(({ depositedAt, ...o }) => o); // the sandbox clock is the real one
  assert.deepEqual(strip(v0.offers), strip(v.offers.filter((o) => o.collection !== 'starwars')));
  await KF.trade.load();
  assert.deepEqual(plain(KF.get().starwars), {}, 'fixtures never hand out Star Wars cards');
});

test('sandbox exchanger: a Star Wars duplicate in the general pool is served by a friend offer of the same rarity', async () => {
  const KF = await sandboxPlayer();
  own(KF, { [COMMON[124]]: 2 });
  const r = await KF.trade.deposit(1, COMMON[124], 'starwars');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.outcome.collection, 'starwars');
  assert.deepEqual([r.entry.tokenStatus, r.entry.receivedSource], ['redeemed', 'player']);
  assert.ok(COMMON.includes(r.entry.receivedCard) && r.entry.receivedCard !== COMMON[124], r.entry.receivedCard);
  assert.deepEqual(plain(KF.get().starwars), { [COMMON[124]]: 1, [r.entry.receivedCard]: 1 });
});

test('sandbox exchanger: Star Wars in a friend exchanger — choose the friend offer; other collections refused', async () => {
  const KF = await sandboxPlayer();
  own(KF, { [RARE[49]]: 2 });
  const d = await KF.trade.deposit(3, RARE[49], 'starwars');
  assert.equal(d.ok, true, JSON.stringify(d));
  assert.equal(d.entry.tokenStatus, 'waiting');
  const v = await KF.trade.get(3);
  const swRare = v.offers.find((o) => o.collection === 'starwars' && o.rarity === 'rare');
  const otherRare = v.offers.find((o) => o.collection !== 'starwars' && o.rarity === 'rare');
  assert.ok(otherRare, 'the old fixtures have a football rare');
  const no = await KF.trade.redeem(3, d.entry.id, otherRare.id);
  assert.equal(no.ok, false);
  assert.equal(no.error, 'offer_unavailable');
  const r = await KF.trade.redeem(3, d.entry.id, swRare.id);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(plain(KF.get().starwars), { [RARE[49]]: 1, [swRare.cardId]: 1 });
});

test('sandbox exchanger: starwars refused while unavailable or with an id of another collection', async () => {
  const off = await sandboxPlayer({ starwars: false });
  own(off, { s001: 2 });
  assert.deepEqual(plain(await off.trade.deposit(1, 's001', 'starwars')), { ok: false, error: 'bad_request' });
  assert.equal(off.get().starwars.s001, 2);
  const KF = await sandboxPlayer();
  KF.get().creatures.c001 = 2;
  assert.deepEqual(plain(await KF.trade.deposit(1, 'c001', 'starwars')), { ok: false, error: 'bad_request' });
  own(KF, { s001: 2 });
  assert.deepEqual(plain(await KF.trade.deposit(1, 's001', 'creatures')), { ok: false, error: 'bad_request' });
  assert.deepEqual([KF.get().starwars.s001, KF.get().creatures.c001], [2, 2]);
});
