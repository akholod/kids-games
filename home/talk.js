// The speech bubble of a resident: where it fits, how long it stays, his moving mouth. It knows nothing about the school's rules
// (when he speaks: home/school.js) and nothing about the words (home/residents.js). All rectangles are CSS px of the scene.
import { el } from './ui.js';

/** @typedef {{ x: number, y: number, w: number, h: number }} Box */
/** @typedef {'left' | 'right' | 'above' | 'below'} Side where the bubble is, seen from the speaker */
/** @typedef {Box & { side: Side, tail: number }} Placed tail = px from the bubble's left (upper) edge to the middle of its tail */

/** It goes away by itself after this long. */
const STAY_MS = 8000;
/** His mouth: this many pictures in 1.2 s, the last one is silent. */
const MOUTH_MS = 150;
const MOUTH_PICTURES = 8;
/** The shapes it may have, the best first: the greatest width; `isRow` = the button beside the words, for low screens. */
const SHAPES = [
  { width: 290, isRow: false, cost: 0 },
  { width: 240, isRow: false, cost: 6 },
  { width: 200, isRow: false, cost: 12 },
  { width: 172, isRow: false, cost: 18 },
  { width: 420, isRow: true, cost: 60 },
  { width: 330, isRow: true, cost: 66 },
];
/** Length of the tail, how near to a corner it may be, and how far beside the middle of the speaker it may point. */
const TAIL = 12;
const CORNER = 24;
const ASIDE = 14;

const touches = (/** @type {Box} */ a, /** @type {Box} */ b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * The best place for a bubble: it covers nothing of `free`, is inside `screen` and as near to the speaker as possible; at his side if it
 * can be, else over or under him. Pure.
 * @param {{ sizes: { w: number, h: number, cost: number }[], speaker: Box, free: Box[], better: Box[], screen: Box }} options
 *   sizes: cost = how much worse than the first one; free: must stay visible, the speaker first (the tail may touch him); better: should stay visible
 * @returns {(Placed & { size: number }) | null} size = which of the sizes
 */
export const placeBubble = ({ sizes, speaker, free, better, screen }) => {
  /** @type {(Placed & { size: number }) | null} */
  let best = null;
  let bestCost = Number.POSITIVE_INFINITY;
  const [middleX, headY] = [speaker.x + speaker.w / 2, speaker.y + Math.min(speaker.h / 2, 30)];

  /** Slides the bubble along the speaker, the nearest position first. True = it fits at this distance. */
  const slide = (/** @type {Side} */ side, /** @type {number} */ size, /** @type {number} */ gap, /** @type {number} */ cost) => {
    const { w, h } = sizes[size];
    const isBeside = side === 'left' || side === 'right';
    const [length, target] = isBeside ? [h, headY] : [w, middleX];
    const reach = Math.max(0, length / 2 - CORNER + ASIDE);
    for (let step = 0; step <= reach; step += 6)
      for (const shift of step ? [-step, step] : [0]) {
        const start = target - length / 2 + shift;
        const tail = Math.max(CORNER, Math.min(length - CORNER, target - start));
        const box = {
          x: side === 'left' ? speaker.x - TAIL - gap - w : side === 'right' ? speaker.x + speaker.w + TAIL + gap : start,
          y: side === 'above' ? speaker.y - TAIL - gap - h : side === 'below' ? speaker.y + speaker.h + TAIL + gap : start,
          w,
          h,
        };
        const isInside = box.x >= screen.x && box.y >= screen.y && box.x + w <= screen.x + screen.w && box.y + h <= screen.y + screen.h;
        const tip = isBeside
          ? { x: side === 'left' ? box.x + w : box.x - TAIL, y: start + tail - TAIL, w: TAIL, h: TAIL * 2 }
          : { x: start + tail - TAIL, y: side === 'above' ? box.y + h : box.y - TAIL, w: TAIL * 2, h: TAIL };
        if (!isInside || free.some((other, i) => touches(box, other) || (i > 0 && touches(tip, other)))) continue;
        const total = cost + step * 0.2 + better.filter((other) => touches(box, other)).length * 8;
        if (total < bestCost) {
          bestCost = total;
          best = { ...box, side, tail, size };
        }
        if (!better.length) return true;
      }
    return false;
  };

  sizes.forEach((shape, size) => {
    for (const side of /** @type {Side[]} */ (['left', 'right', 'above', 'below'])) {
      const isBeside = side === 'left' || side === 'right';
      const base = shape.cost + (isBeside ? 0 : side === 'above' ? 10 : 40);
      // the sign of a room hangs between him and a bubble over the room
      for (let gap = 0; gap <= (isBeside ? 24 : 260); gap += 6) {
        if (base + gap * 0.6 >= bestCost || slide(side, size, gap, base + gap * 0.6)) break;
      }
    }
  });
  return best;
};

/**
 * @param {{ onGo: (to: string) => void, onSpeaker: (place: string | null) => void, onOver: () => void }} handlers
 *   onSpeaker: whose mouth is open now; onOver: the time of the bubble is over
 */
export const createTalk = ({ onGo, onSpeaker, onOver }) => {
  /** @type {HTMLElement | null} */
  let bubble = null;
  /** Not inside the bubble, or it would count as words that do not fit. */
  const tail = el('i', 'school-tail');
  let overTimer = 0;
  let mouthTimer = 0;

  const waitForOver = () => {
    clearTimeout(overTimer);
    overTimer = window.setTimeout(onOver, STAY_MS);
  };
  const moveMouth = (/** @type {string} */ place, picture = 0) => {
    onSpeaker(picture % 2 ? null : place);
    if (picture < MOUTH_PICTURES - 1) mouthTimer = window.setTimeout(() => moveMouth(place, picture + 1), MOUTH_MS);
  };

  const hide = () => {
    if (!bubble) return false;
    clearTimeout(overTimer);
    clearTimeout(mouthTimer);
    bubble.remove();
    tail.remove();
    bubble = null;
    onSpeaker(null);
    return true;
  };

  return {
    /** Whose bubble is on the screen. */
    place: () => bubble?.dataset.who ?? null,
    /** The bubble that is on the screen now. */
    element: () => bubble,
    /** Is a part of the page inside the bubble? */
    contains: (/** @type {Node} */ node) => !!bubble?.contains(node),
    /** Takes the bubble away; false = there was none. */
    hide,

    /**
     * Shows a line in place of the last one.
     * @param {HTMLElement} scene @param {string} place whose resident speaks
     * @param {SchoolLineSaid} line @param {string} button the words on the button of a hint
     * @param {Omit<Parameters<typeof placeBubble>[0], 'sizes'> & { movable: Box[] }} around movable: like `free`, but it gives way when there
     *   is no other place @param {boolean} isCalm no movement
     * @returns {Box} where it is
     */
    show(scene, place, line, button, around, isCalm) {
      hide();
      // 🔁 stays on the line of its word
      const parts = line.text.split(/(\S+ 🔁\S*)/u);
      const text = el('p', 'school-bubble-text', ...parts.map((part, i) => (i % 2 ? el('span', 'school-bubble-word', part) : part)));
      text.lang = line.lang;
      const box = el('div', 'school-bubble', text);
      box.dataset.who = place;
      box.dataset.kind = line.kind;
      if (line.to) {
        const go = el('button', 'school-frame school-btn is-green school-bubble-go', button);
        go.setAttribute('type', 'button');
        go.dataset.to = line.to;
        go.addEventListener('click', () => onGo(line.to));
        box.append(go);
      }
      // first after the canvas: the next Tab after a walk leads to its button
      scene.firstElementChild.after(box);
      bubble = box;

      const take = (/** @type {typeof SHAPES[number]} */ { width, isRow }) => {
        box.classList.toggle('is-row', isRow);
        box.style.width = 'max-content';
        box.style.maxWidth = `${width}px`;
        box.style.width = `${Math.ceil(box.getBoundingClientRect().width)}px`;
        return { w: box.offsetWidth, h: box.offsetHeight };
      };
      const shapes = SHAPES.filter(({ isRow }) => !isRow || line.to);
      const sizes = shapes.map((shape) => ({ ...take(shape), cost: shape.cost }));
      // so little room that something is covered: at least it is on the screen
      const placed = placeBubble({ sizes, ...around, free: [...around.free, ...around.movable] }) ??
        placeBubble({ sizes, ...around }) ??
        placeBubble({ sizes, ...around, free: around.free.slice(0, 2) }) ??
        placeBubble({ sizes, ...around, free: [] }) ?? {
          ...sizes[0],
          x: around.screen.x,
          y: around.screen.y,
          side: 'above',
          tail: CORNER,
          size: 0,
        };
      take(shapes[placed.size]);
      Object.assign(box.style, { left: `${placed.x}px`, top: `${placed.y}px` });
      box.dataset.side = placed.side;
      const { x, y, w, h, side } = placed;
      tail.dataset.side = side;
      tail.style.left = `${side === 'left' ? x + w : side === 'right' ? x : x + placed.tail}px`;
      tail.style.top = `${side === 'above' ? y + h : side === 'below' ? y : y + placed.tail}px`;
      box.after(tail);

      // it stays while the pointer or the focus is on it; not :hover, which a finger leaves behind
      const uses = new Set();
      for (const [use, begins, ends] of [
        ['pointer', 'pointerenter', 'pointerleave'],
        ['focus', 'focusin', 'focusout'],
      ]) {
        box.addEventListener(begins, () => {
          uses.add(use);
          clearTimeout(overTimer);
        });
        box.addEventListener(ends, () => {
          uses.delete(use);
          if (bubble === box && !uses.size) waitForOver();
        });
      }
      waitForOver();
      if (!isCalm) moveMouth(place);
      return placed;
    },
  };
};
