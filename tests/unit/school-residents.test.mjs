// What the residents of «Моя школа» say (home/residents.js).
// Expected values: backlog task KG-20 and the phrases the owner approved on 2026-12-29 (.pi/plan-residents.md), not the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// SCHOOL_HOME = a directory with a scratch (broken) copy of home/*.js
const home = process.env.SCHOOL_HOME ? pathToFileURL(`${process.env.SCHOOL_HOME}/`) : new URL('../../home/', import.meta.url);
const { RESIDENTS, LINES, HINTS, worthVisiting, nothingSaid, speak } = await import(new URL('residents.js', home).href);
const { PLACES } = await import(new URL('places.js', home).href);

const game = (over = {}) => ({ slug: 'x', playable: true, reviewHref: 'games/x/?fallos', due: 0, plays: 1, ...over });
const PLAYED = { stadium: [game()], math: [game()], ark: [game()] };

/** The next `count` lines, all at one place or at the places of a list in turn. */
const talk = (here, count, options = {}) => {
  let said = nothingSaid();
  return Array.from({ length: count }, (_, i) => {
    const next = speak(Array.isArray(here) ? here[i % here.length] : here, { lang: 'uk', places: PLAYED, said, ...options });
    said = JSON.parse(JSON.stringify(next.said)); // it lives in sessionStorage
    return next.line;
  });
};
const randoms = [() => 0, () => 0.5, () => 0.999999];

test('eight residents, each at a real place; nobody in the hall and at the pier', () => {
  assert.equal(new Set(Object.values(RESIDENTS)).size, 8);
  for (const id of Object.keys(RESIDENTS)) assert.ok(Object.hasOwn(PLACES, id), id);
  for (const id of ['hall', 'pier', 'art']) assert.equal(speak(id, { lang: 'uk', places: PLAYED, said: nothingSaid() }), null);
});

test('every phrase is short, the Spanish and English ones have no Cyrillic, both languages have the same number', () => {
  const words = (text) => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  for (const who of Object.values(RESIDENTS)) {
    const lines = LINES[who];
    if (!lines.en) assert.equal(lines.uk.length, lines.es.length, who);
    for (const [lang, list] of Object.entries(lines)) {
      assert.equal(new Set(list).size, 4, `${who} ${lang}`);
      for (const text of list) {
        assert.ok(words(text) <= 10, text);
        if (lang !== 'uk') assert.doesNotMatch(text, /\p{Script=Cyrillic}/u);
      }
    }
  }
  for (const lang of ['es', 'en']) assert.doesNotMatch(JSON.stringify(HINTS[lang]), /\p{Script=Cyrillic}/u);
});

test('the frog speaks English on both sites, the others the language of the site', () => {
  for (const lang of ['uk', 'es']) {
    assert.equal(talk('english', 1, { lang })[0].lang, 'en');
    assert.equal(talk('horreo', 1, { lang })[0].lang, lang);
  }
  assert.equal(talk('horreo', 1, { rnd: () => 0 })[0].text, 'Му-у-у! Це означає «добрий день».');
  assert.equal(talk('horreo', 1, { lang: 'es', rnd: () => 0 })[0].text, '¡Muuu! Significa «buenos días».');
  const hint = talk('english', 2, { places: { ...PLAYED, lab: [game({ due: 2 })] } })[1];
  assert.deepEqual([hint.text, hint.lang, hint.to], ["Let's practise there! 🔁", 'en', 'lab']);
});

test('nothing to advise: only greetings, all four before one comes back, never the same twice in a row', () => {
  for (const rnd of randoms) {
    const lines = talk('ark', 12, { rnd });
    assert.ok(lines.every((line) => line.kind === 'chat' && line.to === null));
    const texts = lines.map((line) => line.text);
    assert.equal(new Set(texts.slice(0, 4)).size, 4);
    for (let i = 1; i < texts.length; i++) assert.notEqual(texts[i], texts[i - 1]);
  }
});

test('a greeting first, then a hint at most every second time, in the whole school', () => {
  const places = { stadium: [game({ plays: 0 })], math: [game({ due: 3 })], lab: [game({ due: 1 })], ark: [game({ plays: 0 })] };
  for (const rnd of randoms) {
    const kinds = talk(['ark', 'math', 'stadium', 'horreo', 'english'], 15, { places, rnd }).map((line) => line.kind !== 'chat');
    assert.equal(kinds[0], false);
    for (let i = 1; i < kinds.length; i++) assert.ok(!(kinds[i] && kinds[i - 1]), `two hints in a row at ${i}`);
    assert.ok(kinds.filter(Boolean).length >= 5);
  }
});

test('hints: a review before a new game, his own place before the others, then where the most is waiting', () => {
  const hints = (here, places) =>
    talk(here, 6, { places, rnd: () => 0 })
      .filter((line) => line.kind !== 'chat')
      .map((line) => [line.kind, line.to, line.text]);
  const places = { stadium: [game({ plays: 0 })], math: [game({ due: 2 })], lab: [game({ due: 1 }), game({ due: 4 })], ark: [game()] };
  assert.deepEqual(hints('math', places)[0], ['due', 'math', 'Тут є що повторити 🔁. Зайдеш?']);
  assert.deepEqual(hints('ark', places)[0], ['due', 'lab', 'Там на тебе чекає повторення 🔁']);
  assert.deepEqual(hints('ark', places)[1].slice(0, 2), ['due', 'math'], 'the next hint is another one');
  assert.deepEqual(hints('ark', { ...PLAYED, stadium: [game({ plays: 0 })] })[0], ['fresh', 'stadium', 'Там є нова для тебе гра!']);
  assert.deepEqual(hints('stadium', { stadium: [game({ plays: 0 })] })[0], ['fresh', 'stadium', 'Тут є нова для тебе гра!']);
});

test('the only hint does not come at every hint turn: greetings in between, then again; at the place itself it is another hint', () => {
  const places = { ...PLAYED, math: [game({ due: 2 })] };
  const kinds = talk('ark', 8, { places }).map((line) => line.kind);
  assert.deepEqual(kinds, ['chat', 'due', 'chat', 'chat', 'due', 'chat', 'chat', 'due']);
  assert.deepEqual(
    talk(['ark', 'ark', 'ark', 'math'], 4, { places }).map((line) => `${line.kind} ${line.to}`),
    ['chat null', 'due math', 'chat null', 'due math'],
  );
});

test('worth a visit: only games that can be played, counted like the badge, only places of the school', () => {
  const places = {
    lab: [game({ due: 1 })],
    math: [game({ due: 5 })],
    globe: [game({ due: 9, playable: false, plays: 0 })],
    library: [game({ due: 7, reviewHref: null })],
    pier: [game({ plays: 0 })],
    nowhere: [game({ due: 8, plays: 0 })],
    ark: [],
  };
  assert.deepEqual(worthVisiting(places), { due: ['math', 'lab'], fresh: ['pier'] });
  assert.deepEqual(worthVisiting({}), { due: [], fresh: [] });
});
