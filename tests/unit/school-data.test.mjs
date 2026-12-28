// What the school («Моя школа», home/) shares with the rest of the site: the shirts of shared/kit.js and the rooms of the games in
// shared/kf.js. Expected values: shared/kit.js is the source of the shirts; .pi/plan-school.md, «Data»: a game without a known
// place «goes to the hall room and a unit test fails» — this one.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { boot } from './kf-boot.mjs';

// Scratch (broken) copies: SCHOOL_HOME = a directory with home/*.js, KIT_SRC = kit.js, KF_SRC = kf.js (kf-boot.mjs)
const home = process.env.SCHOOL_HOME ? pathToFileURL(`${process.env.SCHOOL_HOME}/`) : new URL('../../home/', import.meta.url);
const { KIT_COLORS, DEFAULT_LOOK, drawPortrait, drawPupil, usableKit } = await import(new URL('pupil.js', home).href);
const { Pixels } = await import(new URL('pixel.js', home).href);
const { PLACES } = await import(new URL('places.js', home).href);

const KFKit = (() => {
  const box = vm.createContext({});
  vm.runInContext(fs.readFileSync(process.env.KIT_SRC || new URL('../../shared/kit.js', import.meta.url), 'utf8'), box);
  return box.KFKit;
})();
const plain = (value) => JSON.parse(JSON.stringify(value)); // objects of another vm context have other prototypes
const PATTERNS = [...KFKit.PATTERNS, ...KFKit.SPECIALS.map(({ id }) => id)];
const NUMBERS = Array.from({ length: 99 }, (_, i) => String(i + 1));

/** The drawn portrait as text; `mark: ''` = a shirt without a picture. */
const portrait = (kit) => {
  const pixels = new Pixels(34, 34);
  drawPortrait(pixels, 0, 0, kit, DEFAULT_LOOK);
  return pixels.ink.join();
};

test('the pupil has the same shirt colours as the profile', () => {
  assert.deepEqual(KIT_COLORS, plain(KFKit.COLORS));
});

test('every shirt of the profile is accepted as it is: all patterns, special shirts, colours, pictures and numbers', () => {
  assert.equal(PATTERNS.length, 5 + 10); // plan: «all 5 patterns, 10 specials»
  const kits = [
    ...PATTERNS.map((pattern) => ({ pattern, c1: 'red', c2: 'white', mark: '7' })),
    ...Object.keys(KFKit.COLORS).map((color) => ({ pattern: 'sash', c1: color, c2: color, mark: '7' })),
    ...[...KFKit.MARKS, ...NUMBERS].map((mark) => ({ pattern: 'stripes', c1: 'red', c2: 'white', mark })),
  ];
  for (const kit of kits) {
    assert.ok(KFKit.valid(KFKit.format(kit)), JSON.stringify(kit)); // the profile can really save it
    assert.deepEqual(usableKit(kit), kit);
  }
});

test('every pattern and special shirt looks different from the others', () => {
  const seen = new Map();
  for (const pattern of PATTERNS) {
    const look = portrait({ pattern, c1: 'red', c2: 'white', mark: '' });
    assert.ok(!seen.has(look), `${pattern} looks like ${seen.get(look)}`);
    seen.set(look, pattern);
    drawPupil(new Pixels(34, 46), 17, 43, { pattern, c1: 'red', c2: 'white', mark: '7' }, DEFAULT_LOOK, 'side', 1);
  }
});

test('every picture and number of the profile is drawn on the shirt, each one different', () => {
  const seen = new Map([[portrait({ pattern: 'plain', c1: 'blue', c2: 'blue', mark: '' }), 'an empty shirt']]);
  for (const mark of [...KFKit.MARKS, ...NUMBERS]) {
    const look = portrait({ pattern: 'plain', c1: 'blue', c2: 'blue', mark });
    assert.ok(!seen.has(look), `${mark} looks like ${seen.get(look)}`);
    seen.set(look, mark);
  }
});

test('every game has a place of the school, and never the hall; only the island is at the pier', () => {
  const { KF } = boot();
  assert.ok(KF.GAMES.length >= 19);
  const homeless = KF.GAMES.filter(
    ({ place, slug }) => !Object.hasOwn(PLACES, place ?? '') || place === 'hall' || (place === 'pier' && slug !== 'island'),
  );
  assert.deepEqual(plain(homeless.map(({ slug, place }) => `${slug}: ${place}`)), []);
});
