// Pointers: buttons at the edges of the screen that lead to the places outside of it. pointersFor() decides which ones and where: pure, no
// DOM. createPointers() keeps the buttons. When they are shown is decided in home/school.js: they belong to a camera that stands still.
import { crisp, el, icon } from './ui.js';

/** @typedef {{ x: number, y: number, w: number, h: number }} Box */
/** @typedef {'left' | 'right' | 'up' | 'down'} Edge */
/** @typedef {{ to: string, edge: Edge, x: number, y: number }} Pointer x, y = its upper left corner, CSS px of the screen */

/** The pointer to all rooms together: he runs to the hall and nothing opens. */
export const SCHOOL = 'school';
/** With the outline, CSS px. All pointers of a screen are equal. */
const SIZE = { regular: { w: 154, h: 54 }, compact: { w: 126, h: 52 } };
/** At most so many at one edge. */
const MAX = { regular: 3, compact: 2 };
/** From the edge of the screen to the outline, as the buttons of the HUD; between two outlines (a red tag hangs there). */
const FROM_EDGE = { regular: 10, compact: 5 };
const GAP = 14;
/** Between an outline and one of the HUD (--gap in school.css). */
const HUD_GAP = { regular: 8, compact: 4 };
/** What it costs to find no room, in px of a way. */
const LEFT_OUT = 5000;
/** A sign may be cut off by this part of its height and can still be read. */
const CUT = 0.3;

const touches = (/** @type {Box} */ a, /** @type {Box} */ b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const grown = (/** @type {Box} */ { x, y, w, h }, /** @type {number} */ by) => ({ x: x - by, y: y - by, w: w + by * 2, h: h + by * 2 });

/**
 * What is seen of the map.
 * @typedef {{
 *   plan: SchoolPlan, camera: { x: number, y: number }, signs: Record<string, Box>, screen: { w: number, h: number }, covered: Box[],
 * }} Look
 *   camera, signs: scene px (home/camera.js, painter.signs); screen: of the view, CSS px; covered: buttons that lie over the view, CSS px
 */

const toScreen =
  (/** @type {Look} */ { plan: { scale }, camera }) =>
  (/** @type {Box} */ { x, y, w, h }) => ({ x: (x - camera.x) * scale, y: (y - camera.y) * scale, w: w * scale, h: h * scale });

/** The part of the screen between the rows of the buttons, CSS px. @returns {Box} */
const freePart = (/** @type {Look} */ { plan: { shape, scale, margin }, screen }) => {
  const x = shape === 'tall' ? 0 : margin.left * scale;
  const y = margin.top * scale;
  return { x, y, w: screen.w - x, h: screen.h - y - margin.bottom * scale };
};

/**
 * Is a place seen now: its sign and its middle are on the screen and not under a button. The school is seen when half of what the screen
 * can show of the building is there, or the hall is.
 * @param {string} id a place or SCHOOL @param {Look} look
 */
export const isSeen = (id, look) => {
  const { plan, signs, screen, covered } = look;
  const at = toScreen(look);
  const isFree = (/** @type {Box} */ box) =>
    box.x >= 0 && box.y >= 0 && box.x + box.w <= screen.w && box.y + box.h <= screen.h && !covered.some((other) => touches(box, other));
  const middleOf = (/** @type {Box} */ { x, y, w, h }) => ({ x: x + w / 2, y: y + h / 2, w: 0, h: 0 });
  if (id !== SCHOOL) {
    const sign = signs[id] && at(signs[id]);
    return isFree(middleOf(at(plan.places[id]))) && (!sign || isFree(grown(sign, -sign.h * CUT)));
  }
  if (isFree(middleOf(at(plan.places.hall)))) return true;
  const { x, top, width, ground } = plan.building;
  const house = at({ x, y: top, w: width, h: ground - top });
  const free = freePart(look);
  const share = (/** @type {number} */ from, /** @type {number} */ size, /** @type {number} */ low, /** @type {number} */ room) =>
    Math.max(0, Math.min(from + size, low + room) - Math.max(from, low)) / Math.min(size, room);
  return share(house.x, house.w, free.x, free.w) * share(house.y, house.h, free.y, free.h) >= 0.5;
};

/**
 * Which pointers there are and where. Pure.
 * One for every place that is not seen, all rooms together are one; at the edge the place is behind, at its height (or above, under it)
 * if nothing is there, else as near to that as possible. The school first, then the nearest ones. One that finds no room is left out: they
 * do not cover each other, nor a place that is seen. The first screen of a small phone is full of rooms, so one pointer may lie over them
 * when there would be none at all.
 * @param {Look & { here?: string | null, skip?: string[], keep?: Box[], better?: Box[] }} options
 *   here: the place he stands at, it needs no pointer; skip: places that are not open yet; keep: what must stay visible (the pupil, a
 *   bubble), CSS px of the screen; better: what should stay visible, like the places that are seen
 * @returns {Pointer[]}
 */
export const pointersFor = ({ here = null, skip = [], keep = [], better = [], ...look }) => {
  const { plan, signs, screen, covered } = look;
  const kind = plan.compact ? 'compact' : 'regular';
  const { w, h } = SIZE[kind];
  const at = toScreen(look);
  const free = freePart(look);
  const { x, top, width, ground } = plan.building;
  const outside = Object.values(plan.places).filter((spot) => spot.kind === 'yard' || spot.kind === 'quay');
  const goals = [
    { id: SCHOOL, box: at({ x, y: top, w: width, h: ground - top }) },
    ...outside.filter(({ id }) => id !== here && !skip.includes(id)).map((spot) => ({ id: spot.id, box: at(spot) })),
  ]
    .filter(({ id }) => !isSeen(id, look))
    .map(({ id, box }) => {
      /** How far it sticks out, by edge. @type {[Edge, number, number][]} */
      const out = [
        ['left', free.x - box.x, box.w],
        ['right', box.x + box.w - free.x - free.w, box.w],
        ['up', free.y - box.y, box.h],
        ['down', box.y + box.h - free.y - free.h, box.h],
      ];
      const [edge, far, size] = out.reduce((a, b) => (b[1] > a[1] ? b : a));
      return { id, box, edge, way: id === SCHOOL ? Number.NEGATIVE_INFINITY : far - size };
    })
    .sort((a, b) => a.way - b.way);

  const hard = [...covered.map((box) => grown(box, HUD_GAP[kind])), ...keep.map((box) => grown(box, GAP))];
  const seen = Object.values(plan.places)
    .filter(({ id }) => isSeen(id, look))
    .flatMap((spot) => [at(spot), ...(signs[spot.id] ? [at(signs[spot.id])] : [])])
    .concat(better.filter((box) => box.x >= 0 && box.y >= 0 && box.x + box.w <= screen.w && box.y + box.h <= screen.h));
  const border = FROM_EDGE[kind];
  /** @type {Record<Edge, number>} */
  const count = { left: 0, right: 0, up: 0, down: 0 };
  const chosen = goals.filter(({ edge }) => count[edge]++ < MAX[kind]);

  /** Places them in this order, each one as near to its height as the ones before it and the things in the way let it. */
  const put = (/** @type {typeof chosen} */ order, /** @type {Box[]} */ inTheWay) => {
    /** @type {Pointer[]} */
    const pointers = [];
    let total = 0;
    for (const { id, box, edge } of order) {
      const isBeside = edge === 'left' || edge === 'right';
      const fixed = {
        left: border,
        right: screen.w - border - w,
        up: free.y + GAP,
        down: free.y + free.h - h - border,
      }[edge];
      const [low, high] = isBeside ? [free.y + GAP, free.y + free.h - h - border] : [border, screen.w - border - w];
      const want = Math.max(low, Math.min(high, isBeside ? box.y + (box.h - h) / 2 : box.x + (box.w - w) / 2));
      const taken = [...inTheWay, ...pointers.map((other) => grown({ ...other, w, h }, GAP))];
      // right where it wants to be, or right beside something that is in the way
      const [from, size, length] = isBeside ? /** @type {const} */ (['y', 'h', h]) : /** @type {const} */ (['x', 'w', w]);
      const steps = taken.flatMap((part) => [part[from] - length, part[from] + part[size]]);
      /** @type {{ x: number, y: number } | null} */
      let best = null;
      let least = LEFT_OUT;
      for (const along of [want, ...steps]) {
        if (along < low || along > high) continue;
        const spot = { x: isBeside ? fixed : along, y: isBeside ? along : fixed, w, h };
        if (taken.some((part) => touches(spot, part))) continue;
        if (Math.abs(along - want) < least) [best, least] = [spot, Math.abs(along - want)];
      }
      total += !best && id === SCHOOL ? least * 2 : least; // the way home is the last one to be left out
      if (best) pointers.push({ to: id, edge, x: Math.round(best.x), y: Math.round(best.y) });
    }
    return { pointers, total };
  };
  const { pointers } = ordersOf(chosen)
    .map((order) => put(order, [...hard, ...seen]))
    .reduce((a, b) => (b.total < a.total ? b : a));
  return pointers.length ? pointers : put(chosen.slice(0, 1), hard).pointers;
};

/** Every order of a short list. @template T @param {T[]} list @returns {T[][]} */
const ordersOf = (list) =>
  list.length < 2 ? [list] : list.flatMap((first, i) => ordersOf(list.filter((_, j) => j !== i)).map((rest) => [first, ...rest]));

/** @param {{ onGo: (to: string) => void }} handlers */
export const createPointers = ({ onGo }) => {
  const element = el('div', 'school-pointers');
  /** @type {Map<string, { button: HTMLElement, box: Box, drawn: string }>} */
  const shown = new Map();
  /** @type {Look | null} */
  let look = null;

  const remove = (/** @type {string} */ to) => {
    shown.get(to)?.button.remove();
    shown.delete(to);
  };
  const make = (/** @type {string} */ to) => {
    const button = el('button', 'school-frame school-pointer');
    button.setAttribute('type', 'button');
    button.dataset.to = to;
    button.addEventListener('click', () => onGo(to));
    return button;
  };

  return {
    element,
    clear: () => [...shown.keys()].forEach(remove),

    /**
     * Shows the pointers for a camera that stands still. The ones that stay keep their button and the focus.
     * @param {Parameters<typeof pointersFor>[0]} options
     * @param {(to: string) => { name: string, label: string, due: number }} describe
     */
    show(options, describe) {
      look = options;
      const next = pointersFor(options);
      const { compact } = options.plan;
      const { w, h } = SIZE[compact ? 'compact' : 'regular'];
      for (const to of [...shown.keys()]) if (!next.some((pointer) => pointer.to === to)) remove(to);
      for (const { to, edge, x, y } of next) {
        const { name, label, due } = describe(to);
        const { button, drawn } = shown.get(to) ?? { button: make(to), drawn: '' };
        const now = [edge, name, label, due].join('|');
        if (now !== drawn) {
          const parts = [icon(to, crisp(2)), el('span', 'school-pointer-name', name)];
          const arrow = icon(`to-${edge}`, crisp(2));
          button.dataset.edge = edge;
          button.setAttribute('aria-label', label);
          button.replaceChildren(...(edge === 'left' ? [arrow, ...parts] : [...parts, arrow]), ...(due ? [dueTag(due)] : []));
        }
        Object.assign(button.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
        if (!button.isConnected) element.append(button);
        shown.set(to, { button, box: { x, y, w, h }, drawn: now });
      }
    },

    /**
     * The camera moves: pointers to places that are seen now go at once, and one the pupil walks under. No layout work.
     * @param {{ x: number, y: number }} camera scene px @param {Box} pupil CSS px of the screen
     */
    follow(camera, pupil) {
      for (const [to, { box }] of shown) if (touches(box, pupil) || isSeen(to, { ...look, camera })) remove(to);
    },
  };
};

/** «🔁 3»: the red tag of a button in the pixels of the sign's tag. */
export const dueTag = (/** @type {number} */ due) => el('span', 'school-due', icon('review', crisp(2)), due > 99 ? '99+' : String(due));
