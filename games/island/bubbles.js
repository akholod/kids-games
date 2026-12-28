// The marks over the houses: wishes to tap (buttons) and, while a thing is in hand, what it would do there (pictures only).
// They follow the camera, stay on the free part of the screen and do not lie on each other.
// @ts-check

import { picture } from './pictures.js';
import { wishText } from './texts.js';
import { shapeOf, variant } from './things3d.js';

const OVER = 0.25; // cells between the roof and the point of the bubble
const TAIL = 10; // px between the point over the roof and the bubble

/** @typedef {{ house: IslandPlaced, need: IslandNeed, kind: 'wish' | 'mark' | 'happy' }} Bubble */

/**
 * @param {HTMLElement} root
 * @param {{ box: HTMLElement, view: () => IslandView | null, onWish: (house: string, button: HTMLElement) => void }} o
 */
export const createBubbles = (root, { box, view, onWish }) => {
  const { h } = KFG;
  /** @type {Map<string, { bubble: Bubble, el: HTMLElement }>} */
  const shown = new Map();
  /** @type {(() => void) | null} */
  let onMove = null;

  const layout = () => {
    const now = view();
    if (!now) return;
    const area = box.getBoundingClientRect();
    const css = getComputedStyle(box);
    const pad = (/** @type {string} */ side) => Number.parseFloat(css.getPropertyValue(`padding-${side}`));
    const spots = [...shown.values()].map(({ bubble, el }) => {
      const { solid } = shapeOf(bubble.house.thing, variant(bubble.house).look);
      const top = now.screenOf(bubble.house, solid.height + OVER);
      const half = el.offsetWidth / 2;
      return { el, half, tipX: top.x - area.left, tipY: top.y - area.top, x: top.x - area.left, y: top.y - area.top - TAIL - half };
    });
    const keep = (/** @type {typeof spots[number]} */ s) => {
      s.x = Math.max(s.half + 4, Math.min(area.width - s.half - 4, s.x));
      s.y = Math.max(pad('top') - 20 + s.half, Math.min(area.height - pad('bottom') - s.half, s.y));
    };
    for (const s of spots) keep(s);
    for (let pass = 0; pass < 8; pass++)
      for (let i = 0; i < spots.length; i++)
        for (let j = 0; j < i; j++) {
          const [a, b] = [spots[i], spots[j]];
          const [dx, dy] = [a.x - b.x || 0.1, a.y - b.y];
          const gap = a.half + b.half + 4 - Math.hypot(dx, dy);
          if (gap <= 0) continue;
          const k = gap / 2 / Math.hypot(dx, dy);
          a.x += dx * k;
          b.x -= dx * k;
          a.y += dy * k;
          b.y -= dy * k;
          keep(a);
          keep(b);
        }
    for (const s of spots) {
      // its house is far outside: the bubble would point at nothing
      s.el.hidden = s.tipX < -40 || s.tipY < -40 || s.tipX > area.width + 40 || s.tipY > area.height + 40;
      s.el.style.transform = `translate(${(s.x - s.half).toFixed(1)}px,${(s.y - s.half).toFixed(1)}px)`;
      const angle = Math.atan2(s.tipY - s.y, s.tipX - s.x);
      s.el.style.setProperty('--tail', `${angle.toFixed(3)}rad`);
    }
    onMove?.();
  };

  const make = (/** @type {Bubble} */ bubble) => {
    const { house, need, kind } = bubble;
    const art = picture(kind === 'happy' ? 'heart' : need);
    const data = { 'data-house': house.id, 'data-need': need };
    if (kind !== 'wish') return h('span', { class: `isl-bubble is-${kind}`, 'aria-hidden': 'true', ...data }, art);
    const el = h(
      'button',
      {
        type: 'button',
        class: 'isl-bubble',
        'aria-label': wishText(need),
        'aria-expanded': 'false',
        ...data,
        onclick: () => onWish(house.id, el),
      },
      art,
    );
    return el;
  };

  return {
    layout,
    /** @param {Bubble[]} bubbles */
    show(bubbles) {
      const keys = new Set();
      for (const bubble of bubbles) {
        const key = `${bubble.kind} ${bubble.house.id} ${bubble.need}`;
        keys.add(key);
        const old = shown.get(key);
        if (old) old.bubble = bubble;
        else {
          const el = make(bubble);
          shown.set(key, { bubble, el });
          root.append(el);
        }
      }
      for (const [key, { el }] of shown)
        if (!keys.has(key)) {
          el.remove();
          shown.delete(key);
        }
      layout();
    },
    find: (/** @type {string} */ house) => [...shown.values()].find((b) => b.bubble.house.id === house)?.el ?? null,
    /** Called after every move of the bubbles (the open card goes with its own). @param {(() => void) | null} run */
    follow(run) {
      onMove = run;
      run?.();
    },
  };
};
