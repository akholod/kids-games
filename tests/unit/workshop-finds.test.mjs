// The discoveries of the workshop: games/workshop/finds.js, alone, with the real circuit of torch.js and through the real three-way merge of shared/kf.js.
// Each pays once for ever. Expected values: the owner's rules of KG-25, not the module's output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { boot, plain } from './kf-boot.mjs';
import { runs } from './amount.mjs';

// WORKSHOP_ROOT = a directory with a scratch (broken) copy of games/workshop/
const root = process.env.WORKSHOP_ROOT ? pathToFileURL(`${process.env.WORKSHOP_ROOT}/`) : new URL('../../', import.meta.url);
const { FINDS, FIND_IDS, createDetective, foundCount, isFound, withFound } = await import(new URL('games/workshop/finds.js', root).href);
const { circuit, newTorch, twist } = await import(new URL('games/workshop/torch.js', root).href);

const IDS = ['current', 'apart', 'build', 'wide', 'loose', 'flipped', 'short', 'water'];
const sorted = (list) => [...list].sort();

/** A pressed torch and what its circuit says. */
const pressed = ({ without = [], flipped = [], loosened = false } = {}) => {
  const t = newTorch();
  for (const id of without) t.parts[id] = false;
  for (const id of flipped) t.flipped[id] = true;
  return Object.assign(t, { loosened, on: true });
};
const dark = (state) => {
  const c = circuit(pressed(state));
  assert.equal(c.lit, false);
  return c;
};

test('eight discoveries, 19 coins in all', () => {
  assert.deepEqual({ ...FINDS }, { current: 2, apart: 2, build: 5, wide: 2, loose: 2, flipped: 2, short: 2, water: 2 });
  assert.deepEqual(sorted(FIND_IDS), sorted(IDS));
  assert.equal(
    FIND_IDS.reduce((sum, id) => sum + FINDS[id], 0),
    19,
  );
});

// ---------- the detective ----------

const CAUSES = [
  ['loose', { loosened: true }],
  ['flipped', { flipped: ['battery1'] }],
  ['short', { without: ['insulator'] }],
];

for (const [why, state] of CAUSES) {
  test(`${why}: counts once when it is shown, not again when it shines`, () => {
    const d = createDetective();
    d.dark(dark(state));
    assert.deepEqual(d.shown(why), [why]);
    assert.deepEqual(d.shown(why), []);
    assert.deepEqual(d.solved(), []);
  });

  test(`${why}: counts once when the child has mended it alone`, () => {
    const d = createDetective();
    d.dark(dark(state));
    assert.deepEqual(d.solved(), [why]);
    assert.deepEqual(d.solved(), []);
    assert.deepEqual(d.shown(why), []);
  });
}

test('nothing was dark: nothing is found', () => {
  const d = createDetective();
  assert.deepEqual(d.solved(), []);
  for (const [why] of CAUSES) assert.deepEqual(d.shown(why), []);
  d.dark(circuit(pressed()));
  assert.deepEqual(d.solved(), []);
});

test('several causes at once: the shown one counts now, the others when it shines', () => {
  const d = createDetective();
  d.dark(dark({ without: ['insulator'], flipped: ['battery1', 'battery2'], loosened: true }));
  assert.deepEqual(d.shown('flipped'), ['flipped'], 'two flipped batteries are one discovery');
  assert.deepEqual(sorted(d.solved()), ['loose', 'short']);
  assert.deepEqual(d.solved(), []);
});

test('mended one after the other, dark in between: all of them count at the first light', () => {
  const d = createDetective();
  d.dark(dark({ without: ['insulator'], loosened: true }));
  d.dark(dark({ loosened: true }));
  assert.deepEqual(sorted(d.solved()), ['loose', 'short']);
});

test('a missing part and parts pulled away are no cause, neither shown nor mended', () => {
  for (const id of ['spring', 'led', 'driver', 'battery1', 'cap']) {
    const d = createDetective();
    d.dark(dark({ without: [id] }));
    assert.deepEqual(d.shown('missing'), [], id);
    assert.deepEqual(d.solved(), [], id);
  }
  const d = createDetective();
  d.dark(circuit(pressed(), { apart: true }));
  assert.deepEqual(d.shown('apart'), [], '«apart» is also the name of another discovery');
  assert.deepEqual(d.solved(), []);
  d.dark(dark({ without: ['spring'], loosened: true }));
  assert.deepEqual(d.solved(), ['loose'], 'a real cause next to a missing part');
});

test('off, mended, on again: it still counts, once however often it was pressed', () => {
  const d = createDetective();
  const t = pressed({ loosened: true });
  for (let i = 0; i < 3; i++) {
    t.on = true;
    d.dark(circuit(t));
    t.on = false;
  }
  twist(t);
  t.on = true;
  assert.equal(circuit(t).lit, true);
  assert.deepEqual(d.solved(), ['loose']);
});

test('two detectives know nothing of each other', () => {
  const [a, b] = [createDetective(), createDetective()];
  a.dark(dark({ loosened: true }));
  assert.deepEqual(b.solved(), []);
  assert.deepEqual(a.solved(), ['loose']);
});

// ---------- the save ----------

test('isFound and foundCount: nothing saved, nonsense, marks and added-up marks', () => {
  for (const data of [undefined, null, {}, { found: undefined }, { found: {} }, { found: { build: 1, 'bike.build': 1 } }]) {
    assert.equal(foundCount(data), 0, JSON.stringify(data));
    for (const id of IDS) assert.equal(isFound(data, id), false);
  }
  const data = { found: { 'torch.build': 2, 'torch.short': 1, 'bike.build': 1 } };
  assert.deepEqual(
    IDS.filter((id) => isFound(data, id)),
    ['build', 'short'],
  );
  assert.equal(foundCount(data), 2, 'discoveries, not the sum of the marks');
  assert.equal(foundCount(withFound({}, IDS)), 8);
});

test('withFound: adds marks, keeps everything else, does not write into what it got', () => {
  const data = Object.freeze({ v: 3, other: Object.freeze({ a: [1] }), found: Object.freeze({ 'torch.wide': 1, 'bike.build': 1 }) });
  assert.deepEqual(withFound(data, ['build', 'loose']), {
    v: 3,
    other: { a: [1] },
    found: { 'torch.wide': 1, 'bike.build': 1, 'torch.build': 1, 'torch.loose': 1 },
  });
  assert.deepEqual(withFound(data, []), data);
  assert.deepEqual(withFound(data, ['wide']), data, 'a mark, not a counter');
  for (const empty of [undefined, null, {}]) assert.deepEqual(withFound(empty, ['water']), { found: { 'torch.water': 1 } });
});

// ---------- two devices, the real merge of kf.js ----------

const SLUG = 'workshop';
const { KF } = boot();
/** One account and devices that sync with it, as kf.js does it. */
const account = () => {
  const server = { state: {} };
  return () => {
    const d = { base: {}, state: {} };
    d.data = () => d.state.gameData?.[SLUG];
    d.write = (data) => {
      d.state = { ...d.state, gameData: { ...d.state.gameData, [SLUG]: plain(data) } };
    };
    d.sync = () => {
      d.state = plain(KF._merge3(plain(d.base), plain(d.state), plain(server.state)));
      server.state = plain(d.state);
      d.base = plain(d.state);
    };
    /** As a page does it: only what is not found yet. @returns what is new */
    d.find = (...ids) => {
      const fresh = ids.filter((id) => !isFound(d.data(), id));
      if (fresh.length) d.write(withFound(d.data(), fresh));
      return fresh;
    };
    return d;
  };
};
const found = (d) => IDS.filter((id) => isFound(d.data(), id));

test('the save goes through KF.gameData', () => {
  const { KF: page } = boot();
  assert.equal(foundCount(page.gameData(SLUG)), 0);
  page.gameData(SLUG, withFound(page.gameData(SLUG), ['build']));
  assert.deepEqual(plain(page.gameData(SLUG)), { found: { 'torch.build': 1 } });
  assert.equal(foundCount(page.gameData(SLUG)), 1);
});

test('two devices: both discoveries stay, the same one found on both is one, and it is not new any more', () => {
  const device = account();
  const [a, b] = [device(), device()];
  a.find('build', 'wide');
  b.find('build', 'short');
  for (const d of [a, b, a, b]) d.sync();
  for (const d of [a, b]) {
    assert.deepEqual(found(d), ['build', 'wide', 'short']);
    assert.equal(foundCount(d.data()), 3);
    assert.deepEqual(d.find('build', 'wide', 'short'), [], 'nothing to pay');
  }
});

test('any play on two devices with syncs in between: no discovery is lost or has to be found again', () => {
  for (let seed = 1; seed <= runs(300, 60); seed++) {
    let s = seed;
    // a small linear generator is enough to mix the steps
    const pick = (list) => list[(s = (s * 48271) % 2147483647) % list.length];
    const device = account();
    const both = [device(), device()];
    const ever = new Set();
    for (let step = 0; step < 30; step++) {
      const d = pick(both);
      if (pick([0, 1, 2]) === 0) d.sync();
      else for (const id of d.find(pick(IDS))) ever.add(id);
    }
    for (const d of [...both, ...both]) d.sync();
    for (const d of both)
      assert.deepEqual(
        found(d),
        IDS.filter((id) => ever.has(id)),
        `seed ${seed}`,
      );
  }
});

// After a merge the mark is 2. withFound writes 1 over it, so each device sends −1 and the sum is 0: not found, and it would pay again.
// It happens only when a caller passes ids that are found already.
test('found again on two devices after a merge, it stays found', () => {
  const device = account();
  const [a, b] = [device(), device()];
  for (const d of [a, b]) d.find('build');
  for (const d of [a, b, a, b]) d.sync();
  for (const d of [a, b]) d.write(withFound(d.data(), ['build']));
  for (const d of [a, b, a, b]) d.sync();
  assert.deepEqual(found(a), ['build']);
});
