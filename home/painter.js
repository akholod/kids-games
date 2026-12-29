// Puts the school on a canvas. The scene is baked once into an offscreen canvas; after that only small rectangles are repainted:
// the pupil, a room that lights up, a tag, the patches that move by themselves, snowflakes.
import { drawFind, FIND_PICTURES } from './finds-art.js';
import { noise, Pixels } from './pixel.js';
import { drawPupil, playerColors } from './pupil.js';
import { drawResident, residentBox } from './residents-art.js';
import { RESIDENTS } from './residents.js';
import { badgePoint, drawBadge, drawChoice, drawInFront, drawSchool } from './scene.js';

/** Scene pixels around the pupil's feet that belong to him. */
export const PUPIL = { w: 34, h: 46, footX: 17, footY: 43 };
const SNOW = '#f4f2ff';
/** Coins and open gifts show another picture at every tick (140 ms): a coin rests and turns once in 1.5 s. */
const FIND_EVERY = 1;

/**
 * The pupil with his shadow on a small canvas (PUPIL), for the map and for the rooms.
 * @param {{ kit: KFKit, look: SchoolLook, evening: boolean }} who
 * @param {'side' | 'front' | 'back'} dir @param {number} phase 0 = stands, 1–4 = a step @param {boolean} flip looks to the left
 */
export const pupilPicture = ({ kit, look, evening }, dir, phase, flip) => {
  const g = new Pixels(PUPIL.w, PUPIL.h);
  g.lighting = true;
  for (let x = -7; x <= 7; x++)
    for (let y = -1; y <= 1; y++) if (Math.abs(x) + Math.abs(y) * 3 < 8 && (x + y) & 1) g.dot(PUPIL.footX + x, PUPIL.footY + y, 'k0');
  drawPupil(g, PUPIL.footX, PUPIL.footY, kit, look, dir, phase, flip);
  return g.toCanvas({ evening, colors: playerColors(kit, look) });
};

/** @typedef {{ x: number, y: number, w: number, h: number }} Box */
/** What the scene shows right now. @typedef {{ x: number, y: number, dir: 'side' | 'front' | 'back', phase: number, flip: boolean, onPath: boolean, chosen: string | null }} View */

const touches = (/** @type {Box} */ a, /** @type {Box} */ b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * @param {{
 *   plan: SchoolPlan, titleOf: (id: string) => string, winter: boolean, tree: boolean, evening: boolean, pierOpen: boolean,
 *   kit: KFKit, look: SchoolLook, due: Record<string, number>,
 * }} options
 */
export const createPainter = ({ plan, titleOf, winter, tree, evening, pierOpen, kit, look, due }) => {
  const scene = drawSchool(plan, { titleOf, winter, tree, pierOpen });
  const bake = (/** @type {Pixels} */ pixels) => pixels.toCanvas({ evening });

  let base = bake(scene.pixels);
  /** Pictures made on first use; thrown away when the light or the player changes. @type {Map<string, any>} */
  const cache = new Map();
  const cached = (/** @type {string} */ key, /** @type {() => any} */ make) => {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key);
  };
  const forget = (/** @type {string} */ prefix) => {
    for (const key of cache.keys()) if (key.startsWith(prefix)) cache.delete(key);
  };

  /** Which picture each mover shows. */
  const shownPicture = scene.movers.map(() => 0);
  const moverCanvas = (/** @type {number} */ i) =>
    cached(`mover ${i} ${shownPicture[i]}`, () => bake(scene.movers[i].picture(shownPicture[i])));

  const pupilCanvas = (/** @type {View['dir']} */ dir, /** @type {number} */ phase, /** @type {boolean} */ flip) =>
    cached(`pupil ${dir} ${phase} ${flip}`, () => pupilPicture({ kit, look, evening }, dir, phase, flip));
  const choice = (/** @type {string} */ id) =>
    cached(`choice ${id}`, () => {
      const { pixels, ...box } = drawChoice(plan, id, titleOf(id));
      return { box, canvas: bake(pixels) };
    });
  const inFront = () =>
    cached('front', () => drawInFront(plan, titleOf, winter).map(({ pixels, ...box }) => ({ box, canvas: bake(pixels) })));

  const badge = (/** @type {string} */ id) =>
    cached(`badge ${id} ${due[id]}`, () => {
      const pixels = drawBadge(due[id]);
      const [x, y] = badgePoint(plan, plan.places[id], pixels.width);
      return { box: { x, y, w: pixels.width, h: pixels.height }, canvas: bake(pixels) };
    });
  const badges = () =>
    Object.keys(plan.places)
      .filter((id) => due[id] > 0)
      .map(badge);

  /** Who speaks and shows his second picture now: a place. @type {string | null} */
  let speaker = null;
  /** The residents of the plan. A drawing that fails leaves its place empty, the school goes on. @type {Record<string, Box>} */
  const residents = {};
  const residentCanvas = (/** @type {string} */ id, /** @type {boolean} */ isSpeaking) =>
    cached(`resident ${id} ${isSpeaking}`, () => {
      const g = new Pixels(residents[id].w, residents[id].h);
      drawResident(g, RESIDENTS[id], 0, 0, isSpeaking);
      return bake(g);
    });
  for (const id of Object.keys(plan.places)) {
    try {
      const box = residentBox(plan, id);
      if (!box) continue;
      residents[id] = box;
      residentCanvas(id, false);
      residentCanvas(id, true);
    } catch (error) {
      delete residents[id];
      console.warn(`No resident at ${id}:`, error);
    }
  }

  /** Coins and gifts that lie on the map now. @type {SchoolFindSpot[]} */
  let finds = [];
  let turn = 0;
  const findCanvas = (/** @type {SchoolFindSpot} */ { kind, ready, x }) => {
    // they do not turn all together: each one begins a little later
    const picture = Math.max(0, turn - (x % 8)) % FIND_PICTURES[ready ? 'ready' : kind];
    return cached(`find ${kind} ${ready} ${picture}`, () => bake(drawFind(kind, picture, ready)));
  };

  // Snow falls outside only: at the right of the school, and on a standing screen above and below it, too.
  const { building, shape } = plan;
  const beside = building.x + building.width + (shape === 'tall' ? 5 : 16);
  const outdoors = (/** @type {number} */ x, /** @type {number} */ y) =>
    y < plan.height - 4 && (x > beside || (shape === 'tall' && y > 40 && (y < building.top - 14 || y > building.ground)));
  const flakes = !winter
    ? []
    : Array.from({ length: Math.round((plan.width * plan.height) / 1500) }, (_, i) => ({
        x: Math.floor(noise(i, 31) * plan.width),
        y: Math.floor(noise(i, 47) * plan.height),
        w: i % 4 ? 1 : 2,
        h: i % 4 ? 1 : 2,
        speed: 1 + (i % 3),
      })).filter(({ x, y }) => outdoors(x, y));
  /** A flake falls; one that leaves the seen part of the sky comes back at its top, or it would stop snowing there. */
  const dropFlake = (/** @type {typeof flakes[number]} */ flake, /** @type {Box} */ seen) => {
    flake.y += flake.speed;
    if (flake.y & 4) flake.x += 1;
    if (outdoors(flake.x, flake.y) && touches(flake, seen)) return;
    const [left, top] = [Math.ceil(seen.x), Math.ceil(seen.y)];
    // a lying school has no sky over it: the part beside it
    const from = shape === 'tall' ? left : Math.max(left, beside + 1);
    flake.x = from + ((flake.x * 7 + 13) % Math.max(1, Math.min(plan.width, Math.floor(seen.x + seen.w)) - from - 2));
    // under the open sky, over the roof, or in the yard under the school
    flake.y = [top, Math.max(top, 41), Math.max(top, building.ground + 1)].find((y) => outdoors(flake.x, y)) ?? top;
  };

  const pupilBox = (/** @type {View} */ view) => ({
    x: Math.round(view.x) - PUPIL.footX,
    y: Math.round(view.y) - PUPIL.footY,
    w: PUPIL.w,
    h: PUPIL.h,
  });

  return {
    /** The whole scene. @type {Box} */
    all: { x: 0, y: 0, w: plan.width, h: plan.height },
    pupilBox,
    /** Where the residents are, by place. */
    residents,
    /** The boards with the names, by place; the hall has none. @type {Record<string, Box>} */
    signs: scene.signs,
    /** The red tags that hang now. @returns {Box[]} */
    tags: () => badges().map(({ box }) => box),
    /** The part of the scene that changes when a place lights up. @returns {Box} */
    choiceBox: (/** @type {string} */ id) => choice(id).box,

    /** Repaints rectangles of the scene; everything that touches them is drawn again, in order. */
    paint(/** @type {CanvasRenderingContext2D} */ ctx, /** @type {Box[]} */ boxes, /** @type {View} */ view) {
      if (!boxes.length) return;
      const changed = (/** @type {Box} */ box) => boxes.some((other) => touches(box, other));
      ctx.save();
      ctx.beginPath();
      for (const { x, y, w, h } of boxes) ctx.rect(x, y, w, h);
      ctx.clip();
      for (const { x, y, w, h } of boxes) ctx.drawImage(base, x, y, w, h, x, y, w, h);
      scene.movers.forEach((mover, i) => {
        if (shownPicture[i] && changed(mover)) ctx.drawImage(moverCanvas(i), mover.x, mover.y);
      });
      if (view.chosen) {
        const { box, canvas } = choice(view.chosen);
        if (changed(box)) ctx.drawImage(canvas, box.x, box.y);
      }
      const drawResidents = (/** @type {string[]} */ ids) => {
        for (const id of ids)
          if (residents[id] && changed(residents[id])) ctx.drawImage(residentCanvas(id, id === speaker), residents[id].x, residents[id].y);
      };
      drawResidents(Object.keys(residents));
      for (const { box, canvas } of badges()) if (changed(box)) ctx.drawImage(canvas, box.x, box.y);
      const drawFinds = (/** @type {'coin' | 'gift'} */ kind) => {
        for (const find of finds) if (find.kind === kind && changed(find)) ctx.drawImage(findCanvas(find), find.x, find.y);
      };
      drawFinds('coin');
      const pupil = pupilBox(view);
      if (changed(pupil)) {
        ctx.drawImage(pupilCanvas(view.dir, view.phase, view.dir === 'side' && view.flip), pupil.x, pupil.y);
        if (view.onPath) {
          for (const { box, canvas } of inFront()) if (changed(box)) ctx.drawImage(canvas, box.x, box.y);
          drawResidents(['stadium', 'horreo']); // they stand before the things in front of the path
        }
      }
      drawFinds('gift'); // it stands on the ground before him
      if (flakes.length) {
        ctx.fillStyle = SNOW;
        for (const { x, y, w, h } of flakes) ctx.fillRect(x, y, w, h);
      }
      ctx.restore();
    },

    /** One tick of the small movements in the part of the scene that is seen; returns the rectangles to repaint. @returns {Box[]} */
    tick(/** @type {number} */ n, /** @type {Box} */ seen) {
      /** @type {Box[]} */
      const boxes = [];
      scene.movers.forEach((mover, i) => {
        if (n % mover.every || !touches(mover, seen)) return;
        shownPicture[i] = (shownPicture[i] + 1) % mover.count;
        boxes.push(mover);
      });
      if (n % FIND_EVERY === 0 && finds.length) {
        turn++;
        boxes.push(...finds.filter((find) => (find.kind === 'coin' || find.ready) && touches(find, seen)));
      }
      for (const flake of flakes) {
        if (!touches(flake, seen)) continue;
        boxes.push({ x: flake.x, y: flake.y, w: flake.w, h: flake.h });
        dropFlake(flake, seen);
        boxes.push(flake);
      }
      return boxes;
    },

    /** The small movements end: no coin stops in the middle of its turn. Returns the rectangles to repaint. @returns {Box[]} */
    rest() {
      const boxes = turn ? finds : [];
      turn = 0;
      return boxes;
    },

    /** The second picture of the resident who speaks; null = everybody is silent. Returns the rectangles to repaint. @returns {Box[]} */
    setSpeaker(/** @type {string | null} */ id) {
      const changed = speaker === id ? [] : [speaker, id].filter((place) => place && residents[place]);
      speaker = id;
      return changed.map((place) => residents[place]);
    },

    /** What lies on the map now; returns the rectangles to repaint. @returns {Box[]} */
    setFinds(/** @type {Record<string, SchoolFindSpot>} */ next) {
      const before = finds;
      finds = Object.values(next);
      return [...before, ...finds];
    },

    /** Day ↔ evening: the same drawing through another colour table. */
    setEvening(/** @type {boolean} */ on) {
      evening = on;
      cache.clear();
      base = bake(scene.pixels);
    },

    setPlayer(/** @type {KFKit} */ nextKit, /** @type {SchoolLook} */ nextLook) {
      kit = nextKit;
      look = nextLook;
      forget('pupil');
    },

    /** New numbers on the red tags; returns the rectangles to repaint. @returns {Box[]} */
    setDue(/** @type {Record<string, number>} */ next) {
      const ids = Object.keys(plan.places).filter((id) => (due[id] || 0) !== (next[id] || 0));
      const before = ids.filter((id) => due[id] > 0).map((id) => badge(id).box);
      due = next;
      return [...before, ...ids.filter((id) => due[id] > 0).map((id) => badge(id).box)];
    },

    /** Pictures a walk will need, to be made one by one while the browser is idle. @returns {(() => void)[]} */
    preparations() {
      const steps = [0, 1, 2, 3, 4].flatMap((phase) => [false, true].map((flip) => () => void pupilCanvas('side', phase, flip)));
      const turns = /** @type {const} */ (['back', 'front']).flatMap((dir) =>
        [0, 1, 2].map((phase) => () => void pupilCanvas(dir, phase, false)),
      );
      return [...steps, ...turns, () => void inFront(), ...Object.keys(plan.places).map((id) => () => void choice(id))];
    },

    /** Bytes held by the canvases and buffers (for the performance notes). */
    memory() {
      const canvases = [base, ...[...cache.values()].flat().map((item) => item.canvas || item)];
      return canvases.reduce((sum, canvas) => sum + canvas.width * canvas.height * 4, 0) + scene.pixels.ink.length * 2;
    },
  };
};
