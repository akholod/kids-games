// Shows the island in 3D or drawn, and changes to the drawn one by itself when 3D cannot be: no WebGL 2, Three.js did not load, the graphics
// card was lost, animations are off, too slow. The island and what is in hand live in the page, so nothing is lost in a change.
// @ts-check

import { createGovernor } from './quality.js';
import * as drawn from './view2d.js';
import * as solid from './view3d.js';

/** @typedef {'webgl' | 'bundle' | 'lost' | 'motion' | 'slow'} Reason why the drawn island, when nobody asked for it */

/**
 * @param {HTMLElement} box
 * @param {Omit<IslandViewOptions, 'model' | 'mood' | 'onFail'> & {
 *   model: () => IslandModel,
 *   mood?: () => IslandMood,
 *   asked?: string | null,
 *   fixed?: IslandQuality | null,
 *   isBusy?: () => boolean,
 *   onShown: (isFirst: boolean) => void,
 *   onReason?: () => void,
 * }} options asked: '3d' / '2d' from the address; fixed: this quality and no other; isBusy: not now, please (the speed test);
 *   onShown: another view is there; onReason: 3D was asked for and could not be, the drawn island stays
 */
export const createStage = (
  box,
  { model, mood = () => undefined, asked = null, fixed = null, isBusy = () => false, onShown, onReason, ...options },
) => {
  /** @type {IslandView | null} */
  let view = null;
  /** @type {Reason | null} */
  let reason = null;
  /** @type {IslandGovernor} */
  let governor = createGovernor();
  let mounting = 0;
  let insisted = asked === '3d'; // wants 3D, however slow

  const own = {
    ...options,
    onFail: () => {
      show('2d', 'lost');
    },
    onFrame: (/** @type {number} */ ms) => {
      options.onFrame?.(ms);
      if (view?.kind !== '3d') return;
      const quality = governor.frame(ms);
      if (fixed !== null) return;
      if (quality !== null) view.setQuality(quality);
      if (governor.gaveUp && !isBusy() && !insisted) show('2d', 'slow');
    },
  };

  /** @param {'3d' | '2d'} kind @param {Reason | null} [because] why not 3D */
  const show = async (kind, because = null) => {
    const mine = ++mounting; // also calls off a 3D island that is still being built
    if (view?.kind === kind) return;
    if (kind === '3d' && view) insisted = true; // pressed the button
    /** @type {IslandView | null} */
    let next = null;
    if (kind === '3d') {
      governor = createGovernor();
      try {
        next = await solid.createView(box, { ...own, model: model(), mood: mood() });
      } catch (e) {
        console.warn(String(e), /** @type {any} */ (e).cause ?? '');
        because = /** @type {any} */ (e).reason ?? 'webgl';
      }
      if (mine !== mounting) {
        next?.destroy(); // another view was asked for meanwhile
        return;
      }
      if (!next && view) {
        reason = because;
        onReason?.();
        return;
      }
    }
    const before = view;
    view = next ?? drawn.createView(box, { ...own, model: model(), mood: mood() });
    before?.destroy();
    reason = view.kind === '2d' ? because : null;
    box.dataset.kind = view.kind;
    if (view.kind === '3d' && fixed !== null) view.setQuality(fixed);
    // the island may have changed while the 3D one was being built
    if (next) {
      view.update(model());
      const light = mood();
      if (light) view.mood(light); // …or the evening has come
    }
    onShown(!before);
  };

  return {
    get view() {
      return view;
    },
    get reason() {
      return reason;
    },
    get governor() {
      return governor;
    },
    get insisted() {
      return insisted;
    },
    show,
    /** The quality is found anew (the speed test). */
    restart() {
      governor = createGovernor();
      view?.setQuality(governor.quality);
    },
    start() {
      const kind = asked === '2d' ? '2d' : asked === '3d' || !KFG.reduced() ? '3d' : '2d';
      return show(kind, kind === '2d' && asked !== '2d' ? 'motion' : null);
    },
  };
};
