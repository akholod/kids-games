// Club shirts and the pupil's look in shared/kit.js: catalogue and stored formats (.pi/plan-shirts-contract.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, makeBrowser } from './club-env.mjs';

const { KFKit } = globalThis; // the Worker imports shared/kit.js
const pupil = await load('home/pupil.js');

const MARKS = ['⚽', '🧤', '🥅', '🏆', '⭐', '🔥', '🦁', '🐯', '🦊', '🐼', '🚀', '⚡', '🦅', '🐺', '🦈', '🐉', '👑', '💎'];
const NUMBERS = Array.from({ length: 99 }, (_, i) => String(i + 1));

// The contract's table: id | league | tier | price | need. The shown names are the real short names of the clubs
// (owner's decision 2026-12-25) and live in KFKit.CLUBS only, so their text is not repeated here.
const CATALOGUE = [
  ['madrid-white', 'laliga', 'rare', 60, null],
  ['barcelona', 'laliga', 'rare', 60, null],
  ['madrid-stripes', 'laliga', 'prize', 0, 'days-3'],
  ['bilbao', 'laliga', 'std', 30, null],
  ['sevilla-green', 'laliga', 'std', 30, null],
  ['san-sebastian', 'laliga', 'std', 30, null],
  ['villarreal', 'laliga', 'prize', 0, 'goals-50'],
  ['sevilla-white', 'laliga', 'std', 30, null],
  ['vigo', 'laliga', 'std', 30, null],
  ['oviedo', 'segunda', 'std', 30, null],
  ['gijon', 'segunda', 'std', 30, null],
  ['mallorca', 'segunda', 'rare', 60, null],
  ['granada', 'segunda', 'std', 30, null],
  ['castellon', 'segunda', 'std', 30, null],
  ['cadiz', 'segunda', 'std', 30, null],
  ['valladolid', 'segunda', 'std', 30, null],
  ['eibar', 'segunda', 'std', 30, null],
  ['london-red', 'premier', 'prize', 0, 'games-10'],
  ['liverpool-red', 'premier', 'prize', 0, 'streak-15'],
  ['london-blue', 'premier', 'rare', 60, null],
  ['manchester-sky', 'premier', 'prize', 0, 'goals-200'],
  ['manchester-red', 'premier', 'rare', 60, null],
  ['london-white', 'premier', 'rare', 60, null],
  ['newcastle', 'premier', 'prize', 0, 'album-50'],
  ['birmingham', 'premier', 'std', 30, null],
  ['liverpool-blue', 'premier', 'std', 30, null],
];

test('catalogue: exactly the 26 shirts of the contract', () => {
  assert.deepEqual(
    KFKit.CLUBS.map((c) => [c.id, c.league, c.tier, c.price, c.need]),
    CATALOGUE,
  );
});

test('catalogue: unique ASCII ids, at least 8 shirts per league', () => {
  const ids = KFKit.CLUBS.map((c) => c.id);
  assert.equal(new Set(ids).size, 26);
  assert.deepEqual(
    ids.filter((id) => !/^[a-z]+(-[a-z]+)*$/.test(id)),
    [],
  );
  for (const league of ['laliga', 'segunda', 'premier'])
    assert.ok(KFKit.CLUBS.filter((c) => c.league === league).length >= 8, `${league}: fewer than 8`);
});

test('catalogue: every shirt has a name of its own in both languages', () => {
  for (const lang of ['uk', 'es']) assert.equal(new Set(KFKit.CLUBS.map((c) => c[lang])).size, 26, lang);
});

test('catalogue: uk names are Cyrillic, es names have no Cyrillic', () => {
  assert.deepEqual(
    KFKit.CLUBS.filter((c) => !/^[А-ЩЬЮЯҐЄІЇа-щьюяґєії’ -]+$/.test(c.uk)).map((c) => c.uk),
    [],
  );
  assert.deepEqual(
    KFKit.CLUBS.filter((c) => !/^[A-Za-zÁÉÍÓÚÑáéíóúñ -]+$/.test(c.es)).map((c) => c.es),
    [],
  );
});

test('catalogue: every prize needs an achievement that exists in kf.js', () => {
  const { KF } = makeBrowser(null, { search: '?parent' }).open();
  const known = KF.ACHIEVEMENTS.map((a) => a.id);
  const needs = KFKit.CLUBS.filter((c) => c.tier === 'prize').map((c) => c.need);
  assert.equal(needs.length, 6);
  assert.deepEqual(
    needs.filter((n) => !known.includes(n)),
    [],
  );
});

test('KFKit.club(id): the entry, null for anything else', () => {
  assert.equal(KFKit.club('oviedo').price, 30);
  assert.equal(KFKit.club('oviedo').league, 'segunda');
  for (const id of ['madrid', '', 'constructor', '__proto__', null, undefined, 5, ['oviedo']])
    assert.equal(KFKit.club(id), null, String(id));
});

test('club codec: every shirt × every picture and number round-trips', () => {
  for (const [id] of CATALOGUE) {
    for (const mark of [...MARKS, ...NUMBERS]) {
      const s = `k:club:${id}::${mark}`;
      assert.equal(KFKit.valid(s), true, s);
      const kit = KFKit.parse(s, { id: 3 });
      assert.deepEqual([kit.pattern, kit.club, kit.mark], ['club', id, mark], s);
      assert.ok(Object.hasOwn(KFKit.COLORS, kit.c1) && Object.hasOwn(KFKit.COLORS, kit.c2), `${s}: two drawable colours`);
      assert.equal(KFKit.format(kit), s);
    }
  }
});

test('club codec: broken strings are refused and drawn as the plain shirt of the player', () => {
  for (const s of [
    'k:club:madrid::7',
    'k:club:Oviedo::7',
    'k:club:constructor::7',
    'k:club:::7',
    'k:club:red:blue:7',
    'k:club:oviedo:red:7',
    'k:club:oviedo: :7',
    'k:club:oviedo:7',
    'k:club:oviedo::7:',
    'k:club:oviedo::7:9',
    'k:club:oviedo::',
    'k:club:oviedo::0',
    'k:club:oviedo::07',
    'k:club:oviedo::100',
    'k:club:oviedo::-1',
    'k:club:oviedo::🍕',
    'x:club:oviedo::7',
    ':club:oviedo::7',
    'club:oviedo::7',
    'k:oviedo:::7',
    ` k:club:oviedo::7`,
    `k:club:oviedo::7${' '.repeat(30)}`,
    `k:club:${'oviedo'.repeat(6)}::7`,
  ]) {
    assert.equal(KFKit.valid(s), false, JSON.stringify(s));
  }
  // user id 1 → LEGACY[1] = blue
  assert.deepEqual({ ...KFKit.parse('k:club:madrid::7', { id: 1 }) }, { pattern: 'plain', c1: 'blue', c2: 'blue', mark: '⚽' });
});

test('club codec: format throws on a kit without a known club', () => {
  for (const club of [undefined, 'madrid', ''])
    assert.throws(() => KFKit.format({ pattern: 'club', club, c1: 'blue', c2: 'white', mark: '7' }), /bad kit/, String(club));
});

test('old avatars: patterns, special shirts and bare pictures stay valid and are read as before', () => {
  const patterns = ['plain', 'stripes', 'hoops', 'halves', 'sash'];
  const specials = ['checker', 'fire', 'retro', 'keeper', 'lightning', 'abc', 'math', 'world', 'galaxy', 'champion'];
  const colors = ['red', 'orange', 'yellow', 'green', 'teal', 'sky', 'blue', 'navy', 'purple', 'pink', 'white', 'black'];
  for (const pattern of [...patterns, ...specials]) {
    for (const c1 of colors) {
      for (const c2 of colors) {
        for (const mark of ['1', '99', '⚽', '💎']) {
          const s = `k:${pattern}:${c1}:${c2}:${mark}`;
          assert.equal(KFKit.valid(s), true, s);
          assert.deepEqual({ ...KFKit.parse(s, { id: 5 }) }, { pattern, c1, c2, mark });
          assert.equal(KFKit.format({ pattern, c1, c2, mark }), s);
        }
      }
    }
  }
  for (const [i, picture] of MARKS.entries()) {
    assert.equal(KFKit.valid(picture), i < 12, `${picture}: only the first 12 were avatars`);
    // user id 2 → LEGACY[2] = yellow
    assert.deepEqual({ ...KFKit.parse(picture, { id: 2 }) }, { pattern: 'plain', c1: 'yellow', c2: 'yellow', mark: picture });
  }
});

// ---- The look ----

const HAIR = ['short', 'spiky', 'curly', 'buzz', 'bob', 'long', 'tail', 'braids'];
const HAIR_COLOR = ['black', 'brown', 'chestnut', 'blond', 'ginger', 'fair', 'blue', 'pink'];
const SKIN = ['s1', 's2', 's3', 's4', 's5', 's6'];

test('look: all 8 × 8 × 6 × 2 = 768 combinations round-trip', () => {
  const seen = new Set();
  for (const hair of HAIR) {
    for (const color of HAIR_COLOR) {
      for (const skin of SKIN) {
        for (const [flag, glasses] of [
          ['0', false],
          ['1', true],
        ]) {
          const s = `l:${hair}:${color}:${skin}:${flag}`;
          assert.equal(KFKit.validLook(s), true, s);
          assert.deepEqual({ ...KFKit.parseLook(s) }, { hair, color, skin, glasses });
          assert.equal(KFKit.formatLook({ hair, color, skin, glasses }), s);
          seen.add(s);
        }
      }
    }
  }
  assert.equal(seen.size, 768);
});

test('look: broken values → null', () => {
  for (const s of [
    null,
    undefined,
    5,
    {},
    ['l', 'tail', 'ginger', 's2', '1'],
    '',
    'l',
    'l:tail:ginger:s2',
    'l:tail:ginger:s2:1:1',
    'l:tail:ginger:s2:1:',
    'l:tail:ginger:s2:2',
    'l:tail:ginger:s2:true',
    'l:tail:ginger:s2:',
    'l:tail:ginger:s7:1',
    'l:tail:green:s2:1',
    'l:mohawk:ginger:s2:1',
    'l:ginger:tail:s2:1',
    'l:constructor:ginger:s2:1',
    'k:tail:ginger:s2:1',
    'L:tail:ginger:s2:1',
    ' l:tail:ginger:s2:1',
  ]) {
    assert.equal(KFKit.parseLook(s), null, JSON.stringify(s));
    assert.equal(KFKit.validLook(s), false, JSON.stringify(s));
  }
});

test('look: the choices are those the school draws (home/pupil.js)', () => {
  assert.deepEqual(KFKit.LOOK, { hair: HAIR, color: HAIR_COLOR, skin: SKIN });
  assert.deepEqual(pupil.HAIR_STYLES, HAIR);
  assert.deepEqual(Object.keys(pupil.HAIR_COLORS), HAIR_COLOR);
  assert.deepEqual(Object.keys(pupil.SKIN_TONES), SKIN);
});
