// How the pupil walks inside an open room: the pure module home/room-walk.js.
// Expected values: .pi/plan-long-room.md (KG-22: a long row, any number of floors, point 7), .pi/plan-room-mobile.md (KG-23: the ladder,
// points 3–7) and .pi/plan-room-walk.md points 1, 2, 9 (KG-21), not the output of the module.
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
  ...extra,
});
/** So many games, two on a floor from the lowest up: a b, c d, e f, g h. The columns are not quite straight: every x is a game of its own. */
const makeTower = (count) => ({
  rows: Array.from({ length: Math.ceil(count / 2) }, (_, row) => ({
    x0: 10,
    x1: 290,
    y: 420 - 110 * row,
    stops: [game('aceg'[row], 60 + row), game('bdfh'[row], 240 - row)].slice(0, count - row * 2),
  })),
  ladder: LADDER,
});
/** Eight games side by side, as on a laptop. */
const makeLongRow = () => ({
  rows: [{ x0: 10, x1: 850, y: 200, stops: [...'abcdefgh'].map((id, i) => game(id, 60 + 104 * i)) }],
  ladder: null,
});
const emptyPart = () => ({ rows: [{ x0: 10, x1: 310, y: 200, stops: [] }], ladder: null });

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

for (const row of [0, 1, 2])
  for (const [key, x] of [
    ['right', 290],
    ['left', 10],
  ])
    test(`stepInRoom: ${key} at the end of floor ${row}: a long step stops there, then a wall; he stays on his floor`, () => {
      const part = makeTower(6);
      const walker = walkerAt(part, { row, x: 150 });
      assert.equal(stepInRoom(walker, key, 10), 'moved');
      assert.deepEqual(spot(walker), { row, x });
      assert.equal(stepInRoom(walker, key, 0), 'moved', 'a frame of 0 seconds is no wall');
      assert.equal(stepInRoom(walker, key, 0.1), 'wall');
      assert.deepEqual([spot(walker), walker.y, walker.part], [{ row, x }, part.rows[row].y, part]);
    });

test('stepInRoom: walking selects «play» again', () => {
  const walker = walkerAt(makeLine(), { x: 60, control: 'review' });
  stepInRoom(walker, 'right', 0.01);
  assert.equal(walker.control, 'play');
});

for (const seconds of [1 / 120, 1 / 60, 1 / 30, 0.1])
  test(`holding an arrow, frames of ${seconds.toFixed(3)} s: every game of his floor, one after another, then the end`, () => {
    assert.deepEqual(visit(createRoomWalker(makeLine()), hold('right', seconds)), { ids: ['a', 'b', 'c'], result: 'wall' });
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

test('restStop: a base from another floor, an unknown one or none = the nearest game', () => {
  assert.equal(goalAt({ row: 1, x: 30 }, 'right', 'b', makeFloors()), 'c');
  assert.equal(goalAt({ row: 0, x: 280 }, 'left', 'c', makeFloors()), 'b');
  assert.equal(goalAt({ x: 170 }, 'right', 'nope'), 'b');
  assert.equal(goalAt({ x: 150 }, 'left', null), 'b');
});

test('restStop: no game further on his floor = back to the base; the other floors do not count', () => {
  for (const [row, first, last] of [
    [0, 'a', 'b'],
    [1, 'c', 'd'],
    [2, 'e', 'f'],
  ]) {
    assert.equal(goalAt({ row, x: 270 }, 'right', last, makeTower(6)), last);
    assert.equal(goalAt({ row, x: 30 }, 'left', first, makeTower(6)), first);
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

test('restInRoom: a frame of 0 seconds is no arrival, on the way to a game and at the end of the row', () => {
  const way = walkerAt(makeLine(), { x: 70 });
  assert.equal(restInRoom(way, 'right', 'a', 0), 'moved');
  assert.deepEqual(spot(way), { row: 0, x: 70 });
  const end = walkerAt(makeLine(), { x: 310 });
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
    const walker = walkerAt(emptyPart(), { x: 100 });
    assert.equal(restStop(walker, key, 'a'), null);
    assert.equal(restInRoom(walker, key, 'a', 0.1), 'wall');
    assert.deepEqual(spot(walker), { row: 0, x: 100 });
  }
});

// ---- The whole row ----

for (const [name, makePart, ids] of [
  ['a row of eight games', makeLongRow, [...'abcdefgh']],
  ['the lowest of four floors', () => makeTower(8), ['a', 'b']],
  ['the third of four floors', () => makeTower(8), ['e', 'f']],
])
  test(`${name} to its end and back, by short presses, held and by hops: its games only, none left out or repeated, then a wall`, () => {
    const tap = (walker, key) => {
      const base = stopAt(walker).id;
      stepInRoom(walker, key, 1 / 60);
      assert.equal(settle(walker, key, base), 'wall');
      return stopAt(walker).id === base ? 'wall' : 'moved';
    };
    for (const [how, move] of [
      ['short presses', tap],
      ['hops', hopInRoom],
      ['held', (walker, key) => stepInRoom(walker, key, 1 / 60)],
    ]) {
      const part = makePart();
      const walker = createRoomWalker(part, ids[0]);
      const { row } = walker;
      for (const [key, wanted] of [
        ['right', ids],
        ['left', [...ids].reverse()],
      ]) {
        assert.deepEqual(
          visit(walker, (one) => move(one, key)),
          { ids: wanted, result: 'wall' },
          `${how}, ${key}`,
        );
        if (how === 'held') settle(walker, key, wanted.at(-1));
        assert.deepEqual(stands(walker), at(part, wanted.at(-1)), `${how}, ${key}`);
        assert.equal(walker.row, row);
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

test('hopInRoom: past the last and the first game of a floor = a wall, he stays at his game', () => {
  for (const [first, last] of ['ab', 'cd', 'ef'])
    for (const [id, key] of [
      [last, 'right'],
      [first, 'left'],
    ]) {
      const part = makeTower(6);
      const walker = createRoomWalker(part, id);
      assert.equal(hopInRoom(walker, key), 'wall');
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

  test(`he ${moment}: an interruption puts him at the game he was going to; another card or a hop leaves no half climb`, () => {
    for (const [from, key, to] of CLIMBS) {
      const part = makeFloors();
      const ended = onTheWay(part, from, key, seconds);
      endClimb(ended);
      assert.deepEqual([stands(ended), stopAt(ended).id, ended.control], [at(part, to), to, 'play']);

      const card = onTheWay(part, from, key, seconds);
      standAt(card, part, 'b');
      assert.deepEqual([stands(card), advanceClimb(card, 1)], [at(part, 'b'), null]);

      const hopped = onTheWay(part, from, key, seconds);
      const { stops } = part.rows[at(part, to).row];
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

// ---- More than two floors (KG-22, point 7) ----

/** The seconds of a climb from floor to floor by the ladder, as `finish` counts them. */
const secondsOf = (walker) => {
  let frames = 0;
  while (advanceClimb(walker, 1 / 60)) assert.ok(++frames < 2000, 'he never arrives');
  return frames / 60;
};
const press = (walker, keys) => keys.map((key) => climbInRoom(walker, key));

for (const [count, column, top] of [
  [6, 'ace', 2],
  [6, 'bdf', 2],
  [8, 'aceg', 3],
  [8, 'bdfh', 3],
])
  test(`${count} games: ↑ floor by floor and ↓ back in the column of ${column[0]}; ↑ at the top = a wall, ↓ at the bottom = out`, () => {
    const part = makeTower(count);
    const walker = createRoomWalker(part, column[0]);
    for (const id of column.slice(1)) {
      assert.equal(climbInRoom(walker, 'up'), 'climb');
      assert.equal(stopAt(walker).id, id);
      finish(walker);
      assert.deepEqual(stands(walker), at(part, id));
    }
    assert.equal(climbInRoom(walker, 'up'), 'wall');
    assert.deepEqual(stands(walker), at(part, column[top]));
    for (const id of [...column].reverse().slice(1)) {
      assert.equal(climbInRoom(walker, 'down'), 'climb');
      finish(walker);
      assert.deepEqual(stands(walker), at(part, id));
    }
    assert.equal(climbInRoom(walker, 'down'), 'exit');
    assert.deepEqual(stands(walker), at(part, column[0]));
  });

test('quick ↑ add up: the top game of the same column, by one way without a stop on the floors between', () => {
  for (const [count, column] of [
    [6, 'ace'],
    [6, 'bdf'],
    [8, 'aceg'],
    [8, 'bdfh'],
  ])
    for (const pause of [0, 0.2, 0.9]) {
      const part = makeTower(count);
      const walker = createRoomWalker(part, column[0]);
      const top = column.length - 1;
      for (let i = 1; i <= top; i++) {
        assert.equal(climbInRoom(walker, 'up'), 'climb');
        assert.equal(stopAt(walker).id, column[i]);
        advanceClimb(walker, pause);
      }
      assert.equal(climbInRoom(walker, 'up'), 'wall', 'one more');
      assert.equal(stopAt(walker).id, column[top]);
      const floors = new Set();
      for (let i = 0; advanceClimb(walker, 1 / 60); i++) {
        assert.ok(i < 2000, 'he never arrives');
        if (walker.x !== LADDER) floors.add(walker.y);
      }
      floors.delete(part.rows[0].y);
      assert.deepEqual([...floors], [part.rows[top].y], `${column}, ${pause} s: he leaves the ladder only at the top`);
      assert.deepEqual(stands(walker), at(part, column[top]));
    }
  // and it takes as long as the way is
  const walker = createRoomWalker(makeTower(8));
  press(walker, ['up', 'up', 'up']);
  const wanted = (LADDER - 60) / ROOM_SPEED + 330 / LADDER_SPEED + (LADDER - 63) / ROOM_SPEED;
  const real = secondsOf(walker);
  assert.ok(Math.abs(real - wanted) < 0.05, `${real} s, not ${wanted}`);
});

/** Moments on the way from one floor to the next one. */
const PARTS_OF_WAY = [0, 0.3, 0.62, 0.95, 1.22, 1.4];

test('turned round on the way to the 2nd, 3rd or 4th floor: back to the game he has left', () => {
  for (const column of ['aceg', 'bdfh'])
    for (const row of [0, 1, 2])
      for (const seconds of PARTS_OF_WAY)
        for (const [key, from, to] of [
          ['up', column[row], column[row + 1]],
          ['down', column[row + 1], column[row]],
        ]) {
          const part = makeTower(8);
          const walker = onTheWay(part, from, key, seconds);
          const why = `${from} → ${to} for ${seconds} s`;
          assert.equal(stopAt(walker).id, to, why);
          assert.equal(climbInRoom(walker, opposite[key]), 'climb', why);
          assert.equal(stopAt(walker).id, from, why);
          finish(walker);
          assert.deepEqual(stands(walker), at(part, from), why);
        }
});

test('two quick ↑, then ↓: the game of the floor below, wherever he is on the way; ↓ once more: where he began', () => {
  for (const [first, between] of [
    ['a', 'c'],
    ['b', 'd'],
  ])
    for (const count of [5, 6, 8])
      for (const seconds of [0, 0.3, 0.62, 0.95, 1.3, 1.8]) {
        const part = makeTower(count);
        const walker = createRoomWalker(part, first);
        const why = `${first} of ${count}, ${seconds} s`;
        assert.deepEqual(press(walker, ['up', 'up']), ['climb', 'climb'], why);
        advanceClimb(walker, seconds);
        assert.equal(climbInRoom(walker, 'down'), 'climb', why);
        assert.equal(stopAt(walker).id, between, why);
        const again = { ...walker, climb: structuredClone(walker.climb) };
        finish(walker);
        assert.deepEqual(stands(walker), at(part, between), why);
        assert.equal(climbInRoom(again, 'down'), 'climb', why);
        finish(again);
        assert.deepEqual(stands(again), at(part, first), why);
      }
});

test('quick ↓ from the top add up and never lead out; ↓ on the lowest floor does', () => {
  for (const [count, column] of [
    [6, 'ace'],
    [6, 'bdf'],
    [8, 'aceg'],
    [8, 'bdfh'],
  ])
    for (const pause of [0, 0.1, 0.3]) {
      const part = makeTower(count);
      const walker = createRoomWalker(part, column.at(-1));
      // one press more than there are floors under him
      for (let i = 0; i < column.length; i++) {
        assert.equal(climbInRoom(walker, 'down'), i < column.length - 1 ? 'climb' : 'wall', `${count}: press ${i + 1}`);
        advanceClimb(walker, pause);
      }
      assert.equal(stopAt(walker).id, column[0]);
      finish(walker);
      assert.deepEqual(stands(walker), at(part, column[0]));
      assert.equal(climbInRoom(walker, 'down'), 'exit');
    }
});

test('five games: from both columns up to the only game of the highest floor, there he is alone; ↓ later: the nearest game, the first column', () => {
  for (const id of ['c', 'd']) {
    const part = makeTower(5);
    const walker = createRoomWalker(part, id);
    assert.equal(climbInRoom(walker, 'up'), 'climb');
    finish(walker);
    assert.deepEqual(stands(walker), at(part, 'e'), id);
    assert.deepEqual([hopInRoom(walker, 'right'), hopInRoom(walker, 'left')], ['wall', 'wall']);
    stepInRoom(walker, 'right', 0.1);
    assert.equal(settle(walker, 'right', 'e'), 'wall');
    assert.deepEqual(stands(walker), at(part, 'e'), `${id}: a short press`);
    assert.equal(climbInRoom(walker, 'down'), 'climb');
    finish(walker);
    assert.deepEqual(stands(walker), at(part, 'c'), id);
  }
});

test('an interruption in the middle of a long way: at the game he was going to, whatever he passed', () => {
  for (const [from, keys, to] of [
    ['a', ['up', 'up', 'up'], 'g'],
    ['h', ['down', 'down'], 'd'],
    ['b', ['up', 'up', 'down'], 'd'],
  ])
    for (const seconds of [0, 0.4, 0.9, 1.5]) {
      const part = makeTower(8);
      const walker = createRoomWalker(part, from);
      press(walker, keys);
      advanceClimb(walker, seconds);
      endClimb(walker);
      assert.deepEqual([stands(walker), stopAt(walker).id, walker.control], [at(part, to), to, 'play'], `${from} ${keys} ${seconds}`);
      assert.equal(advanceClimb(walker, 1), null);
    }
});

test('← → on the ladder of a high room wait for the floor he climbs to, not for one he passes', () => {
  for (const [arrow, id] of [
    ['left', 'e'],
    ['right', 'f'],
  ])
    for (const seconds of [0.3, 0.7, 1.3]) {
      const part = makeTower(8);
      const walker = createRoomWalker(part, 'a');
      press(walker, ['up', 'up']);
      advanceClimb(walker, seconds);
      stepInRoom(walker, arrow, 1 / 60);
      assert.equal(settle(walker, arrow, 'e'), 'wall');
      assert.deepEqual(stands(walker), at(part, id), `${arrow} after ${seconds} s`);
    }
});
