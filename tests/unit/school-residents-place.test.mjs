// Where the residents of «Моя школа» stand (residentBox of home/residents-art.js) on the plans of every usual screen.
// Expected values: .pi/plan-residents.md («Drawing»), not the code. How they look is not tested.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { sample } from './amount.mjs';

// SCHOOL_HOME = a directory with a scratch (broken) copy of home/*.js
const home = process.env.SCHOOL_HOME ? pathToFileURL(`${process.env.SCHOOL_HOME}/`) : new URL('../../home/', import.meta.url);
const load = (file) => import(new URL(file, home).href);
const { layout, PLACES } = await load('places.js');
const { residentBox } = await load('residents-art.js');
const { badgePoint, drawBadge, drawSchool } = await load('scene.js');

const RESIDENT_PLACES = ['stadium', 'english', 'math', 'lab', 'library', 'globe', 'horreo', 'ark'];
const SCREENS = [
  [1366, 657],
  [1280, 650],
  [1280, 800],
  [1180, 820],
  [820, 1180],
  [390, 844],
  [360, 640],
  [360, 740],
  [844, 390],
  [740, 360],
  [768, 1024],
  [1920, 1080],
];
const RATIOS = [1, 1.25, 1.5, 2, 3];
const COUNTS = [5, 6, 7, 8];
const ROOMS = ['english', 'math', 'lab', 'library', 'globe', 'art', 'music', 'computer'];
/** The pupil who stands at a place, scene px. */
const PUPIL_W = 20;
const PUPIL_H = 30;
/** «Next to» his place: at most this far from its box, scene px. */
const NEAR = 10;

/** All different plans; many screens give the same one. */
const plans = (() => {
  const known = new Map();
  for (const [width, height] of SCREENS)
    for (const dpr of RATIOS)
      for (const count of COUNTS)
        for (const pad of [false, true]) {
          const plan = layout({ width, height, dpr, rooms: ROOMS.slice(0, count), pad });
          const key = JSON.stringify(plan);
          if (!known.has(key)) known.set(key, { plan, name: `${width}x${height} @${dpr}, ${count} rooms${pad ? ', pad' : ''}` });
        }
  return sample([...known.values()], 60);
})();

const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const show = ({ x, y, w, h }) => `${x}, ${y}, ${w} × ${h}`;
const lineOf = (plan, spot) => plan.lines.find(({ id }) => id === spot.line);

/** Every resident on every plan; all that is wrong is listed by place, with the first screen where it is so. */
const eachResident = (problemsOf) => {
  const bad = new Map();
  for (const { plan, name } of plans)
    for (const id of RESIDENT_PLACES) {
      const box = residentBox(plan, id);
      for (const [what, detail] of problemsOf(box, plan.places[id], plan)) {
        const key = `${id} ${what}`;
        const seen = bad.get(key) || { count: 0, first: `${name}: resident ${show(box)}; ${detail}` };
        seen.count++;
        bad.set(key, seen);
      }
    }
  assert.deepEqual(
    [...bad].map(([key, { count, first }]) => `${key} on ${count} of ${plans.length} plans, first ${first}`),
    [],
  );
};

test('every resident has a box inside the scene', () => {
  eachResident((box, _, plan) => {
    const bad = [];
    if (![box.x, box.y, box.w, box.h].every(Number.isFinite) || box.w <= 0 || box.h <= 0) bad.push(['has no real box', show(box)]);
    if (box.x < 0 || box.y < 0 || box.x + box.w > plan.width || box.y + box.h > plan.height)
      bad.push(['leaves the scene', `${plan.width} × ${plan.height}`]);
    return bad;
  });
});

test('he is in his room; in the yard and on the quay at his place or right beside it', () => {
  eachResident((box, spot) => {
    const isRoom = PLACES[spot.id].kind === 'room';
    const across = isRoom ? 0 : NEAR + box.w;
    const down = isRoom ? 0 : NEAR;
    const isThere =
      box.x >= spot.x - across &&
      box.x + box.w <= spot.x + spot.w + across &&
      box.y >= spot.y - down &&
      box.y + box.h <= spot.y + spot.h + down;
    return isThere ? [] : [['is not at his place', show(spot)]];
  });
});

test('he is not in the box of another place', () => {
  eachResident((box, spot, plan) =>
    Object.values(plan.places)
      .filter((other) => other !== spot && overlap(box, other))
      .map((other) => [`stands in ${other.id}`, show(other)]),
  );
});

test('no two residents overlap', () => {
  eachResident((box, spot, plan) =>
    RESIDENT_PLACES.filter((id) => id !== spot.id && overlap(box, residentBox(plan, id))).map((id) => [
      `overlaps the one of ${id}`,
      show(residentBox(plan, id)),
    ]),
  );
});

test('he does not cover the pupil who stands at the place', () => {
  eachResident((box, spot, plan) => {
    const pupil = { x: spot.stand - PUPIL_W / 2, y: lineOf(plan, spot).y - PUPIL_H, w: PUPIL_W, h: PUPIL_H };
    return overlap(box, pupil) ? [['covers the pupil', show(pupil)]] : [];
  });
});

test('he does not stand on the stairs, the steps or the path', () => {
  eachResident((box, _, plan) =>
    plan.links.flatMap(({ kind, a, b, points }) =>
      // each straight piece in small steps, the pupil's half shoe to both sides
      points.slice(1).some(([x1, y1], i) => {
        const [x0, y0] = points[i];
        return Array.from({ length: 41 }, (_, k) => k / 40).some((t) =>
          overlap(box, { x: x0 + (x1 - x0) * t - 4, y: y0 + (y1 - y0) * t - 1, w: 8, h: 1 }),
        );
      })
        ? [[`stands on the ${kind} ${a}–${b}`, JSON.stringify(points)]]
        : [],
    ),
  );
});

for (const lang of ['uk', 'es'])
  test(`he covers no sign and no 🔁 tag (${lang})`, () => {
    const titleOf = (id) => PLACES[id].title[lang].toLocaleUpperCase(lang);
    const tag = drawBadge(100); // «99+», the widest one
    const boards = new Map();
    const boardsOf = (plan) => {
      if (!boards.has(plan)) boards.set(plan, drawSchool(plan, { titleOf, winter: false, tree: false, pierOpen: true }).signs);
      return boards.get(plan);
    };
    eachResident((box, _, plan) => {
      const bad = [];
      for (const [id, sign] of Object.entries(boardsOf(plan))) {
        const [x, y] = badgePoint(plan, plan.places[id], tag.width);
        const badge = { x, y, w: tag.width, h: tag.height };
        if (overlap(box, sign)) bad.push([`covers the sign ${id}`, show(sign)]);
        if (overlap(box, badge)) bad.push([`covers the tag of ${id}`, show(badge)]);
      }
      return bad;
    });
  });
