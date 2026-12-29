// How the pupil walks inside an open room: the pure module home/room-walk.js.
// Expected values: .pi/plan-room-mobile.md (KG-23: floors, the ladder, points 3–7) and .pi/plan-room-walk.md points 1, 2, 9 (KG-21), not
// the output of the module.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// ROOM_ROOT = a directory with a scratch (broken) copy of home/
const root = process.env.ROOM_ROOT ? pathToFileURL(`${process.env.ROOM_ROOT}/`) : new URL('../../', import.meta.url);
const {
  LADDER_SPEED,
  ROOM_SPEED,
  advanceClimb,
  climbInRoom,
  createRoomWalker,
  endClimb,
  enterPart,
  hopInRoom,
  restInRoom,
  restStop,
  standAt,
  stepInRoom,
  stopAt,
} = await import(new URL('home/room-walk.js', root).href);

const game = (id, x, review = false) => ({ id, x, review });
/** A room of one floor, as on a laptop: a b c, a has 🔁. */
const makeLine = (extra = {}) => ({
  rows: [{ x0: 10, x1: 310, y: 200, stops: [game('a', 60, true), game('b', 160), game('c', 260)] }],
  ladder: null,
  hasPrevious: false,
  hasNext: false,
  ...extra,
});
const LADDER = 150;
/** Two floors, as on a standing phone: the first games a b are below, c d above them; the ladder is between the cards. */
const makeFloors = (extra = {}) => ({
  rows: [
    { x0: 10, x1: 290, y: 200, stops: [game('a', 60), game('b', 240)] },
    { x0: 10, x1: 290, y: 90, stops: [game('c', 64), game('d', 236)] },
  ],
  ladder: LADDER,
  hasPrevious: false,
  hasNext: false,
  ...extra,
});
const emptyPart = (extra = {}) => ({
  rows: [{ x0: 10, x1: 310, y: 200, stops: [] }],
  ladder: null,
  hasPrevious: false,
  hasNext: false,
  ...extra,
});

const walkerAt = (part, { row = 0, x, control = 'play' }) =>
  Object.assign(createRoomWalker(part), { row, x, y: part.rows[row].y, control });
const spot = ({ row, x }) => ({ row, x });
/** Where he is, all of it: a walker who stands has no way left to go. */
const stands = ({ row, x, y, climb }) => ({ row, x, y, climb });
const at = (part, id) => {
  const row = part.rows.findIndex(({ stops }) => stops.some((stop) => stop.id === id));
  return { row, x: part.rows[row].stops.find((stop) => stop.id === id).x, y: part.rows[row].y, climb: null };
};

/** Repeats a move until he leaves the part or meets a wall: the games he was at, in order, and how it ended. */
const visit = (walker, move) => {
  const ids = [stopAt(walker)?.id];
  for (let i = 0; i < 10_000; i++) {
    const result = move(walker);
    if (result !== 'moved') return { ids, result };
    const id = stopAt(walker)?.id;
    if (id !== ids.at(-1)) ids.push(id);
  }
  return assert.fail(`he never arrives: ${ids}`);
};
const hold = (key, seconds) => (walker) => stepInRoom(walker, key, seconds);

// ---- Where he stands ----

test('createRoomWalker: at the first game, which is on the lowest floor; at the given game on any floor; at the first one for an unknown id', () => {
  const part = makeFloors();
  const first = createRoomWalker(part);
  assert.deepEqual([stands(first), first.control, stopAt(first).id], [{ row: 0, x: 60, y: 200, climb: null }, 'play', 'a']);
  const given = createRoomWalker(part, 'd');
  assert.deepEqual([stands(given), given.control, stopAt(given).id], [{ row: 1, x: 236, y: 90, climb: null }, 'play', 'd']);
  assert.deepEqual(stands(createRoomWalker(part, 'nope')), at(part, 'a'));
});

test('stopAt: the nearest game, the change is halfway between two games', () => {
  const ids = [10, 109, 111, 209, 211, 310].map((x) => stopAt(walkerAt(makeLine(), { x })).id);
  assert.deepEqual(ids, ['a', 'a', 'b', 'b', 'c', 'c']);
});

test('stopAt: only the games of his own floor count', () => {
  assert.equal(stopAt(walkerAt(makeFloors(), { row: 0, x: 64 })).id, 'a'); // c is at 64, on the other floor
  assert.equal(stopAt(walkerAt(makeFloors(), { row: 1, x: 60 })).id, 'c');
});

test('a part without games: no game, nothing throws, he walks to both walls', () => {
  const walker = createRoomWalker(emptyPart());
  assert.equal(stopAt(walker), null);
  assert.equal(visit(walker, hold('right', 0.1)).result, 'wall');
  assert.deepEqual(spot(walker), { row: 0, x: 310 });
  assert.equal(visit(walker, hold('left', 0.1)).result, 'wall');
  assert.deepEqual(spot(walker), { row: 0, x: 10 });
  assert.deepEqual([hopInRoom(walker, 'right'), hopInRoom(walker, 'left')], ['wall', 'wall']);
  assert.deepEqual([climbInRoom(walker, 'up'), climbInRoom(walker, 'down')], ['wall', 'exit']);
});

test('a part without games between two others: he can walk and hop out on both sides, and come in', () => {
  const part = emptyPart({ hasPrevious: true, hasNext: true });
  assert.equal(visit(createRoomWalker(part), hold('right', 0.1)).result, 'next');
  assert.equal(visit(createRoomWalker(part), hold('left', 0.1)).result, 'previous');
  assert.equal(hopInRoom(createRoomWalker(part), 'right'), 'next');
  assert.equal(hopInRoom(createRoomWalker(part), 'left'), 'previous');
  const walker = createRoomWalker(makeLine());
  enterPart(walker, part, 'left', true);
  assert.equal(stopAt(walker), null);
});

// ---- ← → held ----

test('stepInRoom: ROOM_SPEED px a second, he looks where he goes', () => {
  assert.ok(ROOM_SPEED > 0, `${ROOM_SPEED}`);
  const walker = walkerAt(makeLine(), { x: 160 });
  assert.equal(stepInRoom(walker, 'right', 0.2), 'moved');
  assert.deepEqual([walker.x, walker.flip], [160 + ROOM_SPEED * 0.2, false]);
  walker.x = 160;
  assert.equal(stepInRoom(walker, 'left', 0.1), 'moved');
  assert.deepEqual([walker.x, walker.flip], [160 - ROOM_SPEED * 0.1, true]);
  stepInRoom(walker, 'right', 0.1);
  assert.equal(walker.flip, false);
});

// every end of every floor: a wall or another part, never the other floor of this one
for (const row of [0, 1])
  for (const [key, x, flag, result] of [
    ['right', 290, 'hasNext', 'next'],
    ['left', 10, 'hasPrevious', 'previous'],
  ])
    test(`stepInRoom: ${key} at the end of floor ${row}: a long step stops there, then ${result} if there is one, else a wall; he stays`, () => {
      const other = flag === 'hasNext' ? 'hasPrevious' : 'hasNext';
      for (const [flags, wanted] of [
        [{ [flag]: true }, result],
        [{ [other]: true }, 'wall'],
        [{}, 'wall'],
      ]) {
        const part = makeFloors(flags);
        const walker = walkerAt(part, { row, x: 150 });
        assert.equal(stepInRoom(walker, key, 10), 'moved');
        assert.deepEqual(spot(walker), { row, x });
        assert.equal(stepInRoom(walker, key, 0), 'moved', 'a frame of 0 seconds is no wall');
        assert.equal(stepInRoom(walker, key, 0.1), wanted);
        assert.deepEqual([spot(walker), walker.y, walker.part], [{ row, x }, part.rows[row].y, part]);
      }
    });

test('stepInRoom: walking selects «play» again', () => {
  const walker = walkerAt(makeLine(), { x: 60, control: 'review' });
  stepInRoom(walker, 'right', 0.01);
  assert.equal(walker.control, 'play');
});

for (const seconds of [1 / 120, 1 / 60, 1 / 30, 0.1])
  test(`holding an arrow, frames of ${seconds.toFixed(3)} s: every game of his floor, one after another, then the end`, () => {
    assert.deepEqual(visit(createRoomWalker(makeLine({ hasNext: true })), hold('right', seconds)), {
      ids: ['a', 'b', 'c'],
      result: 'next',
    });
    assert.deepEqual(visit(createRoomWalker(makeLine(), 'c'), hold('left', seconds)), { ids: ['c', 'b', 'a'], result: 'wall' });
    assert.deepEqual(visit(createRoomWalker(makeFloors()), hold('right', seconds)), { ids: ['a', 'b'], result: 'wall' });
    assert.deepEqual(visit(createRoomWalker(makeFloors(), 'd'), hold('left', seconds)), { ids: ['d', 'c'], result: 'wall' });
  });

// ---- ← → let go: he goes on to a game ----

const goalAt = (where, key, base, part = makeLine()) => restStop(walkerAt(part, where), key, base)?.id ?? null;
/** He goes on by himself until something else than 'moved'. */
const settle = (walker, key, base, seconds = 1 / 60) => visit(walker, (one) => restInRoom(one, key, base, seconds)).result;

test('restStop: a short press leads to the next game after the one where it began', () => {
  assert.equal(goalAt({ x: 62 }, 'right', 'a'), 'b');
  assert.equal(goalAt({ x: 258 }, 'left', 'c'), 'b');
  assert.equal(goalAt({ row: 1, x: 66 }, 'right', 'c', makeFloors()), 'd');
});

test('restStop: a longer press leads to the nearest game he has come to, forwards or backwards', () => {
  assert.deepEqual([goalAt({ x: 120 }, 'right', 'a'), goalAt({ x: 200 }, 'right', 'a')], ['b', 'b']);
  assert.deepEqual([goalAt({ x: 220 }, 'right', 'a'), goalAt({ x: 300 }, 'right', 'a')], ['c', 'c']);
  assert.deepEqual([goalAt({ x: 200 }, 'left', 'c'), goalAt({ x: 120 }, 'left', 'c')], ['b', 'b']);
  assert.deepEqual([goalAt({ x: 100 }, 'left', 'c'), goalAt({ x: 20 }, 'left', 'c')], ['a', 'a']);
});

test('restStop: quick presses add up, the base is the goal of the press before', () => {
  assert.equal(goalAt({ x: 70 }, 'right', 'b'), 'c'); // still at a, on the way to b
  assert.equal(goalAt({ x: 250 }, 'left', 'b'), 'a'); // still at c, on the way to b
});

test('restStop: a base from another floor, another part or none = the nearest game', () => {
  assert.equal(goalAt({ row: 1, x: 30 }, 'right', 'b', makeFloors()), 'c');
  assert.equal(goalAt({ row: 0, x: 280 }, 'left', 'c', makeFloors()), 'b');
  assert.equal(goalAt({ x: 170 }, 'right', 'nope'), 'b');
  assert.equal(goalAt({ x: 150 }, 'left', null), 'b');
});

test('restStop: no game further on his floor = null only when another part follows, else back to the base; the other floor does not count', () => {
  for (const [row, last, first] of [
    [0, 'b', 'a'],
    [1, 'd', 'c'],
  ]) {
    const end = (key, base, flags) => goalAt({ row, x: key === 'right' ? 270 : 30 }, key, base, makeFloors(flags));
    assert.equal(end('right', last, { hasNext: true }), null);
    assert.equal(end('right', last, { hasPrevious: true }), last);
    assert.equal(end('left', first, { hasPrevious: true }), null);
    assert.equal(end('left', first, { hasNext: true }), first);
  }
});

test('restInRoom: ROOM_SPEED px a second towards the goal, he looks where he really goes', () => {
  const on = walkerAt(makeLine(), { x: 70 });
  assert.equal(restInRoom(on, 'right', 'a', 0.1), 'moved');
  assert.deepEqual([on.x, on.flip], [70 + ROOM_SPEED * 0.1, false]);
  const back = walkerAt(makeLine(), { x: 200 }); // past b with →: back to it
  assert.equal(restInRoom(back, 'right', 'a', 0.1), 'moved');
  assert.deepEqual([back.x, back.flip], [200 - ROOM_SPEED * 0.1, true]);
  const forth = Object.assign(walkerAt(makeLine(), { x: 120 }), { flip: true }); // past b with ←
  assert.equal(restInRoom(forth, 'left', 'c', 0.1), 'moved');
  assert.deepEqual([forth.x, forth.flip], [120 + ROOM_SPEED * 0.1, false]);
});

test('restInRoom: a long frame does not carry him past the game; wall only when he already stands there', () => {
  for (const x of [70, 200]) {
    const walker = walkerAt(makeLine(), { x });
    assert.equal(restInRoom(walker, 'right', 'a', 10), 'moved');
    assert.deepEqual(spot(walker), { row: 0, x: 160 });
    assert.equal(restInRoom(walker, 'right', 'a', 0.1), 'wall');
    assert.deepEqual(spot(walker), { row: 0, x: 160 });
  }
});

for (const seconds of [0.007, 1 / 60, 0.05])
  test(`restInRoom: frames of ${seconds.toFixed(3)} s end exactly at the game, also at a fraction of a px`, () => {
    const part = makeLine();
    part.rows[0].stops[1].x = 160.3;
    const walker = walkerAt(part, { x: 61.7 });
    assert.equal(settle(walker, 'right', 'a', seconds), 'wall');
    assert.deepEqual(spot(walker), { row: 0, x: 160.3 });
  });

test('restInRoom: a frame of 0 seconds is no arrival, on the way to a game and at the end of a part', () => {
  const way = walkerAt(makeLine(), { x: 70 });
  assert.equal(restInRoom(way, 'right', 'a', 0), 'moved');
  assert.deepEqual(spot(way), { row: 0, x: 70 });
  const end = walkerAt(makeLine({ hasNext: true }), { x: 310 });
  assert.equal(restInRoom(end, 'right', 'c', 0), 'moved');
  assert.deepEqual(spot(end), { row: 0, x: 310 });
});

test('restInRoom: «play» is selected once he moves, 🔁 stays when he already stands at the goal', () => {
  const moving = walkerAt(makeLine(), { x: 70, control: 'review' });
  restInRoom(moving, 'right', 'a', 0.01);
  assert.equal(moving.control, 'play');
  const standing = walkerAt(makeLine(), { x: 60, control: 'review' });
  assert.equal(restInRoom(standing, 'right', null, 0.01), 'wall');
  assert.equal(standing.control, 'review');
});

test('restInRoom: at the end of a floor he comes back to the game where the press began, on the same floor', () => {
  for (const [row, last, first] of [
    [0, 'b', 'a'],
    [1, 'd', 'c'],
  ]) {
    const part = makeFloors();
    const right = walkerAt(part, { row, x: 280 });
    assert.equal(settle(right, 'right', last), 'wall');
    assert.deepEqual([stands(right), right.flip], [at(part, last), true]);
    const left = Object.assign(walkerAt(part, { row, x: 20 }), { flip: true });
    assert.equal(settle(left, 'left', first), 'wall');
    assert.deepEqual([stands(left), left.flip], [at(part, first), false]);
  }
});

test('rest in a part without games: no goal, a wall at once, he does not move', () => {
  for (const key of ['right', 'left']) {
    const walker = walkerAt(emptyPart({ hasPrevious: true, hasNext: true }), { x: 100 });
    assert.equal(restStop(walker, key, 'a'), null);
    assert.equal(restInRoom(walker, key, 'a', 0.1), 'wall');
    assert.deepEqual(spot(walker), { row: 0, x: 100 });
  }
});

// ---- The next part ----

/** The second part of the room: two floors, or only one game on one floor. */
const second = (floors) =>
  floors === 2
    ? {
        rows: [
          { x0: 20, x1: 280, y: 210, stops: [game('e', 70), game('f', 230)] },
          { x0: 30, x1: 270, y: 80, stops: [game('g', 74), game('h', 226)] },
        ],
        ladder: LADDER,
        hasPrevious: true,
        hasNext: false,
      }
    : { rows: [{ x0: 20, x1: 280, y: 210, stops: [game('e', 150)] }], ladder: null, hasPrevious: true, hasNext: false };

test('enterPart: on the same floor, from its left end with → and from its right end with ←; hop = at its first game there', () => {
  for (const [row, key, end, id] of [
    [0, 'right', 20, 'e'],
    [0, 'left', 280, 'f'],
    [1, 'right', 30, 'g'],
    [1, 'left', 270, 'h'],
  ])
    for (const hop of [false, true]) {
      const part = second(2);
      const walker = walkerAt(makeFloors(), { row, x: 150, control: 'review' });
      enterPart(walker, part, key, hop);
      const wanted = hop ? at(part, id) : { ...at(part, id), x: end };
      assert.deepEqual(
        [stands(walker), stopAt(walker).id, walker.control, walker.part],
        [wanted, id, 'play', part],
        `${row} ${key} ${hop}`,
      );
    }
});

test('enterPart: from the upper floor into a part that has none: its lowest floor', () => {
  for (const hop of [false, true]) {
    const part = second(1);
    const walker = createRoomWalker(makeFloors(), 'd');
    enterPart(walker, part, 'right', hop);
    assert.deepEqual(stands(walker), { row: 0, x: hop ? 150 : 20, y: 210, climb: null });
    assert.equal(stopAt(walker).id, 'e');
  }
});

for (const [row, one, two] of [
  [0, ['a', 'b'], ['e', 'f']],
  [1, ['c', 'd'], ['g', 'h']],
])
  test(`floor ${row} through two parts and back, by short presses, held and by hops: its games only, none left out or repeated`, () => {
    const parts = [makeFloors({ hasNext: true }), second(2)];
    const forth = [...one, ...two];
    const back = [...forth].reverse();
    const tap = (walker, key) => {
      const base = stopAt(walker).id;
      const first = stepInRoom(walker, key, 1 / 60);
      return first === 'moved' ? settle(walker, key, base) : first;
    };
    for (const [name, isHop, press] of [
      ['short presses', false, tap],
      ['hops', true, hopInRoom],
      ['held', false, (walker, key) => stepInRoom(walker, key, 1 / 60)],
    ]) {
      const walker = createRoomWalker(parts[0], one[0]);
      for (const [key, wanted] of [
        ['right', forth],
        ['left', back],
      ]) {
        const ids = [stopAt(walker).id];
        for (let i = 0; i < 5000; i++) {
          const before = spot(walker);
          const result = press(walker, key);
          if (result === 'next' || result === 'previous') {
            enterPart(walker, parts[result === 'next' ? 1 : 0], key, isHop);
            if (name === 'short presses') settle(walker, key, ids.at(-1)); // he walks on to the first game there
          }
          const { id } = stopAt(walker);
          if (id !== ids.at(-1)) ids.push(id);
          else if (JSON.stringify(before) === JSON.stringify(spot(walker))) break;
          assert.equal(walker.row, row, name);
        }
        assert.deepEqual(ids, wanted, `${name}, ${key}`);
      }
    }
  });

// ---- Reduced motion ----

test('hopInRoom: one press = the next game exactly, he looks there and «play» is selected', () => {
  const walker = walkerAt(makeLine(), { x: 60, control: 'review' });
  assert.equal(hopInRoom(walker, 'right'), 'moved');
  assert.deepEqual([spot(walker), walker.flip, walker.control], [{ row: 0, x: 160 }, false, 'play']);
  assert.equal(hopInRoom(walker, 'left'), 'moved');
  assert.deepEqual([spot(walker), walker.flip], [{ row: 0, x: 60 }, true]);
});

test('hopInRoom: past the last and the first game of a floor = the other part or a wall, he stays at his game', () => {
  for (const [first, last] of [
    ['a', 'b'],
    ['c', 'd'],
  ])
    for (const [id, key, flags, result] of [
      [last, 'right', { hasNext: true }, 'next'],
      [last, 'right', { hasPrevious: true }, 'wall'],
      [first, 'left', { hasPrevious: true }, 'previous'],
      [first, 'left', { hasNext: true }, 'wall'],
    ]) {
      const part = makeFloors(flags);
      const walker = createRoomWalker(part, id);
      assert.equal(hopInRoom(walker, key), result);
      assert.deepEqual(stands(walker), at(part, id));
    }
});

// ---- ↑ ↓: 🔁, a wall, the way out ----

test('climbInRoom: ↑ selects 🔁 of a game with `review`, a second ↑ is a wall, ↓ goes back to «play», the next ↓ out; he does not move', () => {
  const walker = walkerAt(makeLine(), { x: 70 }); // near a
  const press = (key) => [climbInRoom(walker, key), walker.control, walker.x, walker.climb];
  assert.deepEqual(press('up'), ['moved', 'review', 70, null]);
  assert.deepEqual(press('up'), ['wall', 'review', 70, null]);
  assert.deepEqual(press('down'), ['moved', 'play', 70, null]);
  assert.deepEqual(press('down'), ['exit', 'play', 70, null]);
});

test('climbInRoom: one floor and no `review`: ↑ = a wall, ↓ = out of the room', () => {
  const walker = createRoomWalker(makeLine(), 'b');
  assert.equal(climbInRoom(walker, 'up'), 'wall');
  assert.equal(climbInRoom(walker, 'down'), 'exit');
  assert.deepEqual([stands(walker), walker.control], [at(walker.part, 'b'), 'play']);
});

test('climbInRoom: two floors: ↑ on the upper one = a wall, ↓ on the lower one = out; he stays where he is', () => {
  const part = makeFloors();
  const high = createRoomWalker(part, 'd');
  assert.equal(climbInRoom(high, 'up'), 'wall');
  assert.deepEqual(stands(high), at(part, 'd'));
  const low = createRoomWalker(part, 'b');
  assert.equal(climbInRoom(low, 'down'), 'exit');
  assert.deepEqual(stands(low), at(part, 'b'));
});

test('climbInRoom: 🔁 selected by Tab or a finger does not stop the ladder: he climbs and «play» of the other game is selected', () => {
  const walker = walkerAt(makeFloors(), { x: 60, control: 'review' });
  assert.equal(climbInRoom(walker, 'up'), 'climb');
  assert.deepEqual([stopAt(walker).id, walker.control], ['c', 'play']);
});

// ---- The ladder ----

/** From game to game: [from, key, to]. */
const CLIMBS = [
  ['a', 'up', 'c'],
  ['b', 'up', 'd'],
  ['c', 'down', 'a'],
  ['d', 'down', 'b'],
];
const opposite = { up: 'down', down: 'up' };

test('climbInRoom: the game over or under him is selected at once, he is still where he was', () => {
  for (const [from, key, to] of CLIMBS) {
    const part = makeFloors();
    const walker = createRoomWalker(part, from);
    assert.equal(climbInRoom(walker, key), 'climb');
    assert.equal(stopAt(walker).id, to);
    assert.deepEqual([walker.x, walker.y, walker.row], [at(part, from).x, at(part, from).y, at(part, to).row]);
    assert.ok(walker.climb);
  }
});

test('the way: along his floor to the ladder, on it, along the other floor to the game; he looks where he walks', () => {
  for (const [from, key, to] of CLIMBS) {
    const part = makeFloors();
    const walker = Object.assign(createRoomWalker(part, from), { flip: at(part, from).x < LADDER }); // he looks away from the ladder
    const [start, end] = [at(part, from), at(part, to)];
    climbInRoom(walker, key);
    const phases = [];
    let last = [walker.x, walker.y];
    for (let result = 'walk'; result; ) {
      result = advanceClimb(walker, 1 / 60);
      const { x, y } = walker;
      const phase = result === 'ladder' ? 'ladder' : result === null ? 'there' : y === start.y ? 'first floor' : 'second floor';
      if (phases.at(-1) !== phase) phases.push(phase);
      if (result === 'ladder') assert.equal(x, LADDER, 'on the ladder');
      else if (result) assert.ok(y === start.y || y === end.y, `he walks in the air at ${y}`);
      if (phase === 'first floor') assert.equal(walker.flip, start.x > LADDER, `${from}: to the ladder`);
      if (phase === 'second floor' && x !== LADDER) assert.equal(walker.flip, end.x < LADDER, `${from}: away from it`);
      // never faster than he can
      const [dx, dy] = [Math.abs(x - last[0]), Math.abs(y - last[1])];
      assert.ok(dx / ROOM_SPEED + dy / LADDER_SPEED <= 1 / 60 + 1e-9, `${from}: ${dx}, ${dy} in one frame`);
      last = [x, y];
    }
    assert.deepEqual(phases, ['first floor', 'ladder', 'second floor', 'there']);
    assert.deepEqual([stands(walker), stopAt(walker).id], [end, to]);
    assert.equal(advanceClimb(walker, 1), null, 'he stands');
    assert.deepEqual(stands(walker), end);
  }
});

/** Seconds of the whole way from a to c. */
const wholeWay = (LADDER - 60) / ROOM_SPEED + (200 - 90) / LADDER_SPEED + (LADDER - 64) / ROOM_SPEED;

for (const seconds of [0.007, 1 / 60, 0.05, 0.25, 10])
  test(`the climb takes the same time with frames of ${seconds.toFixed(3)} s and ends exactly at the game`, () => {
    const part = makeFloors();
    part.ladder = 150.4;
    part.rows[1].stops[0].x = 64.3;
    const walker = createRoomWalker(part);
    climbInRoom(walker, 'up');
    let frames = 1;
    while (advanceClimb(walker, seconds)) assert.ok(++frames < 1000, 'he never arrives');
    assert.deepEqual(stands(walker), { row: 1, x: 64.3, y: 90, climb: null });
    assert.ok(Math.abs(frames - Math.ceil(wholeWay / seconds)) <= 1, `${frames} frames of ${seconds} s for ${wholeWay} s`);
  });

test('advanceClimb: after the same time he is at the same point whatever the frames were; 0 seconds move nothing', () => {
  for (const time of [0.3, 0.8, 1.4]) {
    const points = [1, 4, 50].map((frames) => {
      const walker = createRoomWalker(makeFloors());
      climbInRoom(walker, 'up');
      for (let i = 0; i < frames; i++) advanceClimb(walker, time / frames);
      return walker;
    });
    for (const { x, y } of points) assert.ok(Math.hypot(x - points[0].x, y - points[0].y) < 1e-6, `${time} s: ${x}, ${y}`);
    const [walker] = points;
    const before = [walker.x, walker.y];
    assert.notEqual(advanceClimb(walker, 0), null);
    assert.deepEqual([walker.x, walker.y], before);
  }
});

test('who does not climb: advanceClimb and endClimb change nothing', () => {
  const walker = walkerAt(makeFloors(), { x: 77, control: 'review' });
  const before = { ...walker };
  assert.equal(advanceClimb(walker, 1), null);
  endClimb(walker);
  assert.deepEqual({ ...walker }, before);
});

/** Moments of the way from a to c (and in the same way of the others): before, in the middle and at the ends of every phase. */
const [toLadder, onLadder] = [(LADDER - 60) / ROOM_SPEED, (200 - 90) / LADDER_SPEED];
const MOMENTS = {
  'has only just started': 0,
  'walks to the ladder': toLadder / 2,
  'stands before the ladder': toLadder,
  'is on the ladder': toLadder + onLadder / 2,
  'has nearly climbed it': toLadder + onLadder * 0.98,
  'walks on the other floor': toLadder + onLadder + 0.3,
};
const onTheWay = (part, from, key, seconds) => {
  const walker = createRoomWalker(part, from);
  climbInRoom(walker, key);
  if (seconds) assert.notEqual(advanceClimb(walker, seconds), null, 'he is there already');
  return walker;
};
const finish = (walker) => {
  for (let i = 0; advanceClimb(walker, 1 / 60); i++) assert.ok(i < 1000, 'he never arrives');
};

for (const [moment, seconds] of Object.entries(MOMENTS)) {
  test(`he ${moment}: an opposite press turns him round, back to his game by the ladder only`, () => {
    for (const [from, key, to] of CLIMBS) {
      const part = makeFloors();
      const walker = onTheWay(part, from, key, seconds);
      const [x, y] = [walker.x, walker.y];
      assert.equal(climbInRoom(walker, opposite[key]), 'climb', from);
      assert.deepEqual([walker.x, walker.y, stopAt(walker).id, walker.row], [x, y, from, at(part, from).row], 'he does not jump');
      for (let result = 'walk'; result; ) {
        result = advanceClimb(walker, 1 / 60);
        const isOnFloor = part.rows.some((floor) => floor.y === walker.y);
        assert.ok(isOnFloor || walker.x === LADDER, `${from}: in the air at ${walker.x}, ${walker.y}`);
      }
      assert.deepEqual(stands(walker), at(part, from));
      // and once more: up, back, up again
      const again = onTheWay(part, from, key, seconds);
      climbInRoom(again, opposite[key]);
      advanceClimb(again, 0.1);
      assert.equal(climbInRoom(again, key), 'climb');
      finish(again);
      assert.deepEqual(stands(again), at(part, to));
    }
  });

  test(`he ${moment}: a second ↑ is a wall and does not stop him`, () => {
    const part = makeFloors();
    const walker = onTheWay(part, 'a', 'up', seconds);
    assert.equal(climbInRoom(walker, 'up'), 'wall');
    assert.equal(stopAt(walker).id, 'c');
    finish(walker);
    assert.deepEqual(stands(walker), at(part, 'c'));
  });

  test(`he ${moment}: ← and → wait for the end of the ladder, then he goes there; a short press = the next game from the one he climbs to`, () => {
    for (const [from, key, to] of CLIMBS)
      for (const arrow of ['left', 'right'])
        for (const isHeld of [false, true]) {
          const part = makeFloors();
          const floor = part.rows[at(part, to).row];
          const walker = onTheWay(part, from, key, seconds);
          const why = `${from} → ${to}, ${arrow}, ${isHeld ? 'held' : 'a short press'}`;
          const wanted = floor.stops[arrow === 'left' ? 0 : 1].id;
          for (let i = 0, isOver = false; !isOver; i++) {
            assert.ok(i < 1000, `${why}: he never arrives`);
            const wasOnWay = walker.y !== floor.y;
            const { x } = walker;
            const result = isHeld || !i ? stepInRoom(walker, arrow, 1 / 60) : restInRoom(walker, arrow, to, 1 / 60);
            if (wasOnWay) assert.equal(result, 'moved', why);
            else if (result === 'moved' && isHeld) assert.ok(arrow === 'left' ? walker.x < x : walker.x > x, `${why}: he does not turn`);
            assert.ok(walker.y === floor.y || walker.x === LADDER || walker.y === at(part, from).y, `${why}: in the air`);
            isOver = result !== 'moved';
          }
          assert.equal(walker.climb, null, why);
          if (isHeld) assert.deepEqual(spot(walker), { row: at(part, to).row, x: arrow === 'left' ? 10 : 290 }, why);
          else assert.deepEqual(stands(walker), at(part, wanted), why);
        }
  });

  test(`he ${moment}: an interruption puts him at the game he was going to; another card, part or hop leaves no half climb`, () => {
    for (const [from, key, to] of CLIMBS) {
      const part = makeFloors();
      const ended = onTheWay(part, from, key, seconds);
      endClimb(ended);
      assert.deepEqual([stands(ended), stopAt(ended).id, ended.control], [at(part, to), to, 'play']);

      const card = onTheWay(part, from, key, seconds);
      standAt(card, part, 'b');
      assert.deepEqual([stands(card), advanceClimb(card, 1)], [at(part, 'b'), null]);

      const other = second(2);
      const entered = onTheWay(part, from, key, seconds);
      enterPart(entered, other, 'right');
      const { row } = at(part, to);
      assert.deepEqual(stands(entered), { row, x: other.rows[row].x0, y: other.rows[row].y, climb: null });
      assert.equal(advanceClimb(entered, 1), null);

      const hopped = onTheWay(part, from, key, seconds);
      const { stops } = part.rows[row];
      const index = stops.findIndex((stop) => stop.id === to);
      assert.equal(hopInRoom(hopped, index ? 'left' : 'right'), 'moved');
      assert.deepEqual(stands(hopped), at(part, stops[1 - index].id));
      const atWall = onTheWay(part, from, key, seconds);
      assert.equal(hopInRoom(atWall, index ? 'right' : 'left'), 'wall');
      assert.deepEqual(stands(atWall), at(part, to));
    }
  });
}

test('← and → on the ladder end at the same game with short and long frames, also when the ladder is not quite in the middle', () => {
  for (const ladder of [140, 150, 161])
    for (const seconds of [0.007, 0.05, 0.25, 2])
      for (const [arrow, id] of [
        ['left', 'c'],
        ['right', 'd'],
      ])
        for (const [from, goal] of [
          ['a', 'c'],
          ['b', 'd'],
        ]) {
          const part = makeFloors({ ladder });
          const walker = onTheWay(part, from, 'up', toLadder + 0.1);
          stepInRoom(walker, arrow, 0.01);
          assert.equal(settle(walker, arrow, goal, seconds), 'wall');
          assert.deepEqual(stands(walker), at(part, id), `ladder ${ladder}, ${seconds} s, ${arrow} on the way to ${goal}`);
        }
});

// «↓ on the lowest floor = out of the room»: two quick presses of ↓ upstairs must not throw him out from the ladder.
test('a second ↓ on the way down leads out only once he is on the lower floor', () => {
  for (const [moment, seconds] of Object.entries(MOMENTS)) {
    const walker = onTheWay(makeFloors(), 'c', 'down', seconds);
    const isDown = walker.y === walker.part.rows[0].y;
    assert.equal(climbInRoom(walker, 'down'), isDown ? 'exit' : 'wall', moment);
  }
  assert.equal(climbInRoom(onTheWay(makeFloors(), 'c', 'down', MOMENTS['is on the ladder']), 'down'), 'wall');
  assert.equal(climbInRoom(onTheWay(makeFloors(), 'c', 'down', MOMENTS['walks on the other floor']), 'down'), 'exit');
});

test('from between two games he goes to the game over the nearer one', () => {
  for (const [x, id] of [
    [10, 'c'],
    [140, 'c'],
    [160, 'd'],
    [290, 'd'],
  ]) {
    const walker = walkerAt(makeFloors(), { x });
    climbInRoom(walker, 'up');
    assert.equal(stopAt(walker).id, id, `${x}`);
    finish(walker);
    assert.deepEqual(stands(walker), at(walker.part, id));
  }
});

test('three games: turned round on the way up from the second one, he comes back to it and not to the first', () => {
  for (const [moment, seconds] of Object.entries(MOMENTS)) {
    const part = makeFloors();
    part.rows[1].stops.pop();
    const walker = onTheWay(part, 'b', 'up', seconds);
    assert.equal(climbInRoom(walker, 'down'), 'climb', moment);
    assert.equal(stopAt(walker).id, 'b', moment);
    finish(walker);
    assert.deepEqual(stands(walker), at(part, 'b'), moment);
  }
});

test('three games: over the second one there is none, he goes to the third; from it down to the first', () => {
  const part = makeFloors();
  part.rows[1].stops.pop();
  const walker = createRoomWalker(part, 'b');
  climbInRoom(walker, 'up');
  finish(walker);
  assert.deepEqual(stands(walker), at(part, 'c'));
  assert.equal(restStop(walker, 'right', 'c').id, 'c'); // alone on its floor
  climbInRoom(walker, 'down');
  finish(walker);
  assert.deepEqual(stands(walker), at(part, 'a'));
});

test('a floor without games: he climbs to it and stands on its ground, nothing is selected; down again to a game', () => {
  const part = makeFloors();
  Object.assign(part.rows[1], { stops: [], x0: 100, x1: 200 });
  const walker = createRoomWalker(part); // at 60: the floor above begins at 100
  assert.equal(climbInRoom(walker, 'up'), 'climb');
  assert.equal(stopAt(walker), null);
  finish(walker);
  assert.deepEqual(stands(walker), { row: 1, x: 100, y: 90, climb: null });
  assert.equal(climbInRoom(walker, 'down'), 'climb');
  finish(walker);
  assert.deepEqual(stands(walker), at(part, 'a'));
});
