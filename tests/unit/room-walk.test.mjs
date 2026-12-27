// How the pupil walks inside an open room: the pure module home/room-walk.js.
// Expected values: .pi/plan-room-walk.md points 1, 2, 4, 5, 9 (KG-21) and the contract of the module, not its output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// ROOM_ROOT = a directory with a scratch (broken) copy of home/
const root = process.env.ROOM_ROOT ? pathToFileURL(`${process.env.ROOM_ROOT}/`) : new URL('../../', import.meta.url);
const { ROOM_SPEED, climbInRoom, createRoomWalker, enterPart, hopInRoom, restInRoom, restStop, stepInRoom, stopAt } = await import(
  new URL('home/room-walk.js', root).href
);

const game = (id, x, review = false) => ({ id, x, review });
// Two rows of different length: a b c above, d e below; a and e have 🔁.
const makePart = (extra = {}) => ({
  rows: [
    { x0: 10, x1: 310, stops: [game('a', 60, true), game('b', 160), game('c', 260)] },
    { x0: 30, x1: 230, stops: [game('d', 80), game('e', 180, true)] },
  ],
  hasPrevious: false,
  hasNext: false,
  ...extra,
});
const secondPart = (extra = {}) => ({
  rows: [
    { x0: 20, x1: 220, stops: [game('f', 70), game('g', 170)] },
    { x0: 40, x1: 190, stops: [game('h', 100)] },
  ],
  hasPrevious: true,
  hasNext: false,
  ...extra,
});
const emptyPart = (extra = {}) => ({ rows: [{ x0: 10, x1: 310, stops: [] }], hasPrevious: false, hasNext: false, ...extra });

const walkerAt = (part, { row = 0, x, control = 'play' }) => Object.assign(createRoomWalker(part), { row, x, control });
const spot = ({ row, x }) => ({ row, x });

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

test('createRoomWalker: at the first game without an id, at the given game in any row, at the first one for an unknown id', () => {
  const first = createRoomWalker(makePart());
  assert.deepEqual([spot(first), first.control, stopAt(first).id], [{ row: 0, x: 60 }, 'play', 'a']);
  const given = createRoomWalker(makePart(), 'e');
  assert.deepEqual([spot(given), given.control, stopAt(given).id], [{ row: 1, x: 180 }, 'play', 'e']);
  assert.deepEqual(spot(createRoomWalker(makePart(), 'nope')), { row: 0, x: 60 });
});

test('stopAt: the nearest game, the change is halfway between two games', () => {
  const at = (x) => stopAt(walkerAt(makePart(), { x })).id;
  const ids = [at(10), at(109), at(111), at(209), at(211), at(310)];
  assert.deepEqual(ids, ['a', 'a', 'b', 'b', 'c', 'c']);
});

test('stopAt: only the games of his own row count, even with a nearer one in the other row', () => {
  assert.equal(stopAt(walkerAt(makePart(), { row: 0, x: 80 })).id, 'a'); // d stands at 80 in the row below
  assert.equal(stopAt(walkerAt(makePart(), { row: 1, x: 60 })).id, 'd'); // a stands at 60 in the row above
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
  const walker = createRoomWalker(makePart());
  enterPart(walker, part, 'left', true);
  assert.equal(stopAt(walker), null);
});

// ---- ← → held ----

test('stepInRoom: ROOM_SPEED px a second, he looks where he goes', () => {
  assert.ok(ROOM_SPEED > 0, `${ROOM_SPEED}`);
  const walker = walkerAt(makePart(), { x: 160 });
  assert.equal(stepInRoom(walker, 'right', 0.2), 'moved');
  assert.deepEqual([walker.x, walker.flip], [160 + ROOM_SPEED * 0.2, false]);
  walker.x = 160;
  assert.equal(stepInRoom(walker, 'left', 0.1), 'moved');
  assert.deepEqual([walker.x, walker.flip], [160 - ROOM_SPEED * 0.1, true]);
  stepInRoom(walker, 'right', 0.1);
  assert.equal(walker.flip, false);
});

test('stepInRoom: a long step stops at the end of the row, the next one goes to the start of the next row', () => {
  const walker = walkerAt(makePart(), { x: 300 });
  assert.equal(stepInRoom(walker, 'right', 10), 'moved');
  assert.deepEqual(spot(walker), { row: 0, x: 310 });
  assert.equal(stepInRoom(walker, 'right', 0.1), 'moved');
  assert.deepEqual(spot(walker), { row: 1, x: 30 });
});

test('stepInRoom: ← stops at the left end, the next step goes to the right end of the row above', () => {
  const walker = walkerAt(makePart(), { row: 1, x: 40 });
  assert.equal(stepInRoom(walker, 'left', 10), 'moved');
  assert.deepEqual(spot(walker), { row: 1, x: 30 });
  assert.equal(stepInRoom(walker, 'left', 0.1), 'moved');
  assert.deepEqual(spot(walker), { row: 0, x: 310 });
});

const EDGES = [
  { key: 'right', from: { row: 1, x: 230 }, flags: { hasPrevious: false, hasNext: true }, result: 'next' },
  { key: 'right', from: { row: 1, x: 230 }, flags: { hasPrevious: true, hasNext: false }, result: 'wall' },
  { key: 'left', from: { row: 0, x: 10 }, flags: { hasPrevious: true, hasNext: false }, result: 'previous' },
  { key: 'left', from: { row: 0, x: 10 }, flags: { hasPrevious: false, hasNext: true }, result: 'wall' },
];
for (const { key, from, flags, result } of EDGES) {
  test(`stepInRoom: ${key} past the very end = ${result} (${JSON.stringify(flags)}), he stays where he is`, () => {
    const part = makePart(flags);
    const walker = walkerAt(part, from);
    assert.equal(stepInRoom(walker, key, 0.1), result);
    assert.deepEqual(spot(walker), from);
    assert.equal(walker.part, part);
  });
}

test('stepInRoom: a frame of 0 seconds is no wall and no new row, he stands still', () => {
  const end = walkerAt(makePart(), { row: 1, x: 230 });
  assert.equal(stepInRoom(end, 'right', 0), 'moved');
  assert.deepEqual(spot(end), { row: 1, x: 230 });
  const rowEnd = walkerAt(makePart(), { x: 310 });
  assert.equal(stepInRoom(rowEnd, 'right', 0), 'moved');
  assert.deepEqual(spot(rowEnd), { row: 0, x: 310 });
});

test('stepInRoom: walking selects «play» again, along the row and over its end', () => {
  const along = walkerAt(makePart(), { x: 60, control: 'review' });
  stepInRoom(along, 'right', 0.01);
  assert.equal(along.control, 'play');
  const over = walkerAt(makePart(), { row: 1, x: 30, control: 'review' });
  stepInRoom(over, 'left', 0.01);
  assert.deepEqual([over.row, over.control], [0, 'play']);
});

// ---- ← → let go: he goes on to a game ----

const goalAt = (at, key, base, flags) => restStop(walkerAt(makePart(flags), at), key, base)?.id ?? null;
/** He goes on by himself until something else than 'moved'. */
const settle = (walker, key, base, seconds = 1 / 60) => visit(walker, (one) => restInRoom(one, key, base, seconds)).result;

test('restStop: a short press leads to the next game after the one where it began', () => {
  assert.equal(goalAt({ x: 62 }, 'right', 'a'), 'b');
  assert.equal(goalAt({ x: 258 }, 'left', 'c'), 'b');
  assert.equal(goalAt({ row: 1, x: 82 }, 'right', 'd'), 'e');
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

test('restStop: a base from another row, another part or none = the nearest game', () => {
  assert.equal(goalAt({ row: 1, x: 30 }, 'right', 'c'), 'd');
  assert.equal(goalAt({ row: 0, x: 310 }, 'left', 'd'), 'c');
  assert.equal(goalAt({ x: 170 }, 'right', 'nope'), 'b');
  assert.equal(goalAt({ x: 150 }, 'left', null), 'b');
});

test('restStop: no game further in the row = null while a row or a part follows, else back to the base', () => {
  assert.equal(goalAt({ x: 262 }, 'right', 'c'), null);
  assert.equal(goalAt({ row: 1, x: 78 }, 'left', 'd'), null);
  assert.equal(goalAt({ row: 1, x: 182 }, 'right', 'e', { hasNext: true }), null);
  assert.equal(goalAt({ row: 1, x: 182 }, 'right', 'e', { hasPrevious: true }), 'e');
  assert.equal(goalAt({ x: 58 }, 'left', 'a', { hasPrevious: true }), null);
  assert.equal(goalAt({ x: 58 }, 'left', 'a', { hasNext: true }), 'a');
});

test('restInRoom: ROOM_SPEED px a second towards the goal, he looks where he really goes', () => {
  const on = walkerAt(makePart(), { x: 70 });
  assert.equal(restInRoom(on, 'right', 'a', 0.1), 'moved');
  assert.deepEqual([on.x, on.flip], [70 + ROOM_SPEED * 0.1, false]);
  const back = walkerAt(makePart(), { x: 200 }); // past b with →: back to it
  assert.equal(restInRoom(back, 'right', 'a', 0.1), 'moved');
  assert.deepEqual([back.x, back.flip], [200 - ROOM_SPEED * 0.1, true]);
  const forth = Object.assign(walkerAt(makePart(), { x: 120 }), { flip: true }); // past b with ←
  assert.equal(restInRoom(forth, 'left', 'c', 0.1), 'moved');
  assert.deepEqual([forth.x, forth.flip], [120 + ROOM_SPEED * 0.1, false]);
});

test('restInRoom: a long frame does not carry him past the game; wall only when he already stands there', () => {
  const walker = walkerAt(makePart(), { x: 70 });
  assert.equal(restInRoom(walker, 'right', 'a', 10), 'moved');
  assert.deepEqual(spot(walker), { row: 0, x: 160 });
  assert.equal(restInRoom(walker, 'right', 'a', 0.1), 'wall');
  assert.deepEqual(spot(walker), { row: 0, x: 160 });
  const back = walkerAt(makePart(), { x: 200 });
  assert.equal(restInRoom(back, 'right', 'a', 10), 'moved');
  assert.deepEqual(spot(back), { row: 0, x: 160 });
});

for (const seconds of [0.007, 1 / 60, 0.05]) {
  test(`restInRoom: frames of ${seconds.toFixed(3)} s end exactly at the game, also at a fraction of a px`, () => {
    const part = makePart();
    part.rows[0].stops[1].x = 160.3;
    const walker = walkerAt(part, { x: 61.7 });
    assert.equal(settle(walker, 'right', 'a', seconds), 'wall');
    assert.deepEqual(spot(walker), { row: 0, x: 160.3 });
  });
}

test('restInRoom: a frame of 0 seconds is no arrival, on the way to a game and at the end of a row', () => {
  const way = walkerAt(makePart(), { x: 70 });
  assert.equal(restInRoom(way, 'right', 'a', 0), 'moved');
  assert.deepEqual(spot(way), { row: 0, x: 70 });
  const end = walkerAt(makePart(), { x: 310 });
  assert.equal(restInRoom(end, 'right', 'c', 0), 'moved');
  assert.deepEqual(spot(end), { row: 0, x: 310 });
});

test('restInRoom: «play» is selected once he moves, 🔁 stays when he already stands at the goal', () => {
  const moving = walkerAt(makePart(), { x: 70, control: 'review' });
  restInRoom(moving, 'right', 'a', 0.01);
  assert.equal(moving.control, 'play');
  const standing = walkerAt(makePart(), { x: 60, control: 'review' });
  assert.equal(restInRoom(standing, 'right', null, 0.01), 'wall');
  assert.equal(standing.control, 'review');
});

test('restInRoom: over the end of a row to the first game there, → and ←', () => {
  const right = walkerAt(makePart(), { x: 262 });
  assert.equal(settle(right, 'right', 'c'), 'wall');
  assert.deepEqual(spot(right), { row: 1, x: 80 });
  const left = walkerAt(makePart(), { row: 1, x: 78 });
  assert.equal(settle(left, 'left', 'd'), 'wall');
  assert.deepEqual(spot(left), { row: 0, x: 260 });
});

test('restInRoom: over the end of a part, and in the next one to the first game there, → and ←', () => {
  const one = makePart({ hasNext: true });
  const two = secondPart();
  const walker = walkerAt(one, { row: 1, x: 182 });
  assert.equal(settle(walker, 'right', 'e'), 'next');
  assert.deepEqual(spot(walker), { row: 1, x: 230 });
  enterPart(walker, two, 'right');
  assert.equal(settle(walker, 'right', 'e'), 'wall');
  assert.deepEqual(spot(walker), { row: 0, x: 70 });
  walker.x = 68;
  assert.equal(settle(walker, 'left', 'f'), 'previous');
  enterPart(walker, one, 'left');
  assert.equal(settle(walker, 'left', 'f'), 'wall');
  assert.deepEqual(spot(walker), { row: 1, x: 180 });
});

test('restInRoom: at the very ends of the room he comes back to the game where the press began', () => {
  const last = walkerAt(makePart(), { row: 1, x: 215 });
  assert.equal(settle(last, 'right', 'e'), 'wall');
  assert.deepEqual([spot(last), last.flip], [{ row: 1, x: 180 }, true]);
  const first = Object.assign(walkerAt(makePart(), { x: 20 }), { flip: true });
  assert.equal(settle(first, 'left', 'a'), 'wall');
  assert.deepEqual([spot(first), first.flip], [{ row: 0, x: 60 }, false]);
});

test('rest in a part without games: no goal, a wall at once, he does not move', () => {
  for (const key of ['right', 'left']) {
    const walker = walkerAt(emptyPart({ hasPrevious: true, hasNext: true }), { x: 100 });
    assert.equal(restStop(walker, key, 'a'), null);
    assert.equal(restInRoom(walker, key, 'a', 0.1), 'wall');
    assert.deepEqual(spot(walker), { row: 0, x: 100 });
  }
});

test('short presses one after another: every game of the room in order, → and back with ←', () => {
  const tap = (key) => (walker) => {
    const base = stopAt(walker).id;
    stepInRoom(walker, key, 1 / 60);
    settle(walker, key, base);
    return stopAt(walker).id === base ? 'end' : 'moved';
  };
  const walker = createRoomWalker(makePart());
  assert.deepEqual(visit(walker, tap('right')), { ids: ['a', 'b', 'c', 'd', 'e'], result: 'end' });
  assert.deepEqual(visit(walker, tap('left')), { ids: ['e', 'd', 'c', 'b', 'a'], result: 'end' });
});

// ---- The next part ----

const ENTRIES = [
  { key: 'right', hop: false, at: { row: 0, x: 20 }, id: 'f' },
  { key: 'left', hop: false, at: { row: 1, x: 190 }, id: 'h' },
  { key: 'right', hop: true, at: { row: 0, x: 70 }, id: 'f' },
  { key: 'left', hop: true, at: { row: 1, x: 100 }, id: 'h' },
];
for (const { key, hop, at, id } of ENTRIES) {
  test(`enterPart: ${key}${hop ? ', hop' : ''} = row ${at.row}, x ${at.x}`, () => {
    const walker = walkerAt(makePart(), { x: 160, control: 'review' });
    const part = secondPart();
    enterPart(walker, part, key, hop);
    assert.equal(walker.part, part);
    assert.deepEqual([spot(walker), stopAt(walker).id, walker.control], [at, id, 'play']);
  });
}

// ---- Reduced motion ----

test('hopInRoom: one press = the next game exactly, he looks there and «play» is selected', () => {
  const walker = walkerAt(makePart(), { x: 60, control: 'review' });
  assert.equal(hopInRoom(walker, 'right'), 'moved');
  assert.deepEqual([spot(walker), walker.flip, walker.control], [{ row: 0, x: 160 }, false, 'play']);
  assert.equal(hopInRoom(walker, 'left'), 'moved');
  assert.deepEqual([spot(walker), walker.flip], [{ row: 0, x: 60 }, true]);
});

test('hopInRoom: over the end of a row he lands on a game, not at the end of the floor', () => {
  const walker = createRoomWalker(makePart(), 'c');
  assert.equal(hopInRoom(walker, 'right'), 'moved');
  assert.deepEqual(spot(walker), { row: 1, x: 80 });
  assert.equal(hopInRoom(walker, 'left'), 'moved');
  assert.deepEqual(spot(walker), { row: 0, x: 260 });
});

test('hopInRoom: past the last and the first game = the other part or a wall, he stays at his game', () => {
  const hop = (id, key, flags) => {
    const walker = createRoomWalker(makePart(flags), id);
    const result = hopInRoom(walker, key);
    return [result, stopAt(walker).id, walker.x];
  };
  assert.deepEqual(hop('e', 'right', { hasNext: true }), ['next', 'e', 180]);
  assert.deepEqual(hop('e', 'right', { hasPrevious: true }), ['wall', 'e', 180]);
  assert.deepEqual(hop('a', 'left', { hasPrevious: true }), ['previous', 'a', 60]);
  assert.deepEqual(hop('a', 'left', { hasNext: true }), ['wall', 'a', 60]);
});

// ---- ↑ ↓ ----

test('climbInRoom: ↑ selects 🔁 of his game, ↓ goes back to «play», he does not move', () => {
  const walker = walkerAt(makePart(), { row: 1, x: 170 }); // near e, which has 🔁
  assert.equal(climbInRoom(walker, 'up'), 'moved');
  assert.deepEqual([spot(walker), walker.control], [{ row: 1, x: 170 }, 'review']);
  assert.equal(climbInRoom(walker, 'down'), 'moved');
  assert.deepEqual([spot(walker), walker.control], [{ row: 1, x: 170 }, 'play']);
});

test('climbInRoom: ↑ from 🔁 goes to the row above with «play»', () => {
  const walker = walkerAt(makePart(), { row: 1, x: 180, control: 'review' });
  assert.equal(climbInRoom(walker, 'up'), 'moved');
  assert.deepEqual([spot(walker), walker.control], [{ row: 0, x: 180 }, 'play']);
});

test('climbInRoom: between the rows he keeps his x', () => {
  const walker = createRoomWalker(makePart(), 'b');
  assert.equal(climbInRoom(walker, 'down'), 'moved');
  assert.deepEqual([spot(walker), walker.control], [{ row: 1, x: 160 }, 'play']);
  walker.x = 90; // d has no 🔁
  assert.equal(climbInRoom(walker, 'up'), 'moved');
  assert.deepEqual([spot(walker), walker.control], [{ row: 0, x: 90 }, 'play']);
});

test('climbInRoom: a shorter row keeps him on its floor at both ends', () => {
  const right = walkerAt(makePart(), { x: 300 });
  climbInRoom(right, 'down');
  assert.deepEqual(spot(right), { row: 1, x: 230 });
  const left = walkerAt(makePart(), { x: 12 });
  climbInRoom(left, 'down');
  assert.deepEqual(spot(left), { row: 1, x: 30 });
});

test('climbInRoom: ↑ from the top row = wall, ↓ from the lowest row = exit, he stays', () => {
  const top = createRoomWalker(makePart(), 'b');
  assert.equal(climbInRoom(top, 'up'), 'wall');
  assert.deepEqual(spot(top), { row: 0, x: 160 });
  const topReview = walkerAt(makePart(), { x: 60, control: 'review' });
  assert.equal(climbInRoom(topReview, 'up'), 'wall');
  assert.deepEqual(spot(topReview), { row: 0, x: 60 });
  const low = createRoomWalker(makePart(), 'e');
  assert.equal(climbInRoom(low, 'down'), 'exit');
  assert.deepEqual(spot(low), { row: 1, x: 180 });
});

// ---- The whole way ----

for (const seconds of [1 / 120, 1 / 60, 1 / 30, 0.1]) {
  test(`holding an arrow, frames of ${seconds.toFixed(3)} s: every game of every row in reading order, ← in reverse`, () => {
    const right = visit(createRoomWalker(makePart({ hasNext: true })), hold('right', seconds));
    assert.deepEqual(right, { ids: ['a', 'b', 'c', 'd', 'e'], result: 'next' });
    const left = visit(createRoomWalker(makePart(), 'e'), hold('left', seconds));
    assert.deepEqual(left, { ids: ['e', 'd', 'c', 'b', 'a'], result: 'wall' });
  });
}

for (const [name, hop, move] of [
  ['held', false, (key) => hold(key, 1 / 60)],
  ['one press = one game', true, (key) => (walker) => hopInRoom(walker, key)],
]) {
  test(`through two parts and back, ${name}: no game is left out or repeated`, () => {
    const one = makePart({ hasNext: true });
    const two = secondPart();
    const walker = createRoomWalker(one);
    assert.deepEqual(visit(walker, move('right')), { ids: ['a', 'b', 'c', 'd', 'e'], result: 'next' });
    enterPart(walker, two, 'right', hop);
    assert.deepEqual(visit(walker, move('right')), { ids: ['f', 'g', 'h'], result: 'wall' });
    assert.deepEqual(visit(walker, move('left')), { ids: ['h', 'g', 'f'], result: 'previous' });
    enterPart(walker, one, 'left', hop);
    assert.deepEqual(visit(walker, move('left')), { ids: ['e', 'd', 'c', 'b', 'a'], result: 'wall' });
  });
}
