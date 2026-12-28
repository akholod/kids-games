// Dragging a thing from the shelf onto the island, with a finger or the mouse. A press that does not move stays an ordinary click.
// @ts-check

const FAR = 8; // px: more is a drag
const LIFT = 46; // px: the finger must not cover the place
const HALF = 42; // px: half of the picture under the finger (.isl-drag)

/**
 * @param {{
 *   box: HTMLElement,
 *   view: () => IslandView | null,
 *   onStart: (tile: HTMLElement) => HTMLElement,
 *   onMove: (cell: IslandCell | null) => void,
 *   onEnd: (isMeant: boolean) => void,
 *   isScroller?: () => boolean,
 * }} o onStart gives the picture that goes with the finger; isScroller: the shelf scrolls sideways under a finger, only a drag up is a drag
 */
export const createDrag = ({ box, view, onStart, onMove, onEnd, isScroller = () => false }) => {
  let isDragged = false; // the click after a drag is not a choice
  /** The one finger that drags: a second one on another tile waits until it is up. @type {number | null} */
  let finger = null;
  /** @type {IslandCell | null} */
  let cell = null;

  const watch = (/** @type {HTMLElement} */ tile) => {
    /** @type {{ id: number, x: number, y: number, picture: HTMLElement | null } | null} */
    let drag = null;
    tile.addEventListener('pointerdown', (e) => {
      if (finger !== null || e.button || !view()) return;
      isDragged = false;
      finger = e.pointerId;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, picture: null };
      // at once: a fast mouse leaves the tile with its first move
      try {
        tile.setPointerCapture(e.pointerId);
      } catch {} // an artificial event has no pointer to catch
    });
    tile.addEventListener('pointermove', (e) => {
      if (drag?.id !== e.pointerId) return;
      if (!isDragged) {
        const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
        if (Math.hypot(dx, dy) <= FAR) return;
        if (e.pointerType === 'touch' && isScroller() && Math.abs(dx) > -dy) return;
        isDragged = true;
        cell = null;
        drag.picture = onStart(tile);
      }
      const y = e.clientY - (e.pointerType === 'touch' ? LIFT : 0);
      const over = document.elementFromPoint(e.clientX, y);
      const next = over && box.contains(over) ? view().cellAt(e.clientX, y) : null;
      drag.picture.hidden = !!next;
      drag.picture.style.transform = `translate(${e.clientX - HALF}px,${y - HALF}px)`;
      if (next?.x === cell?.x && next?.y === cell?.y) return;
      cell = next;
      onMove(cell);
    });
    const end = (/** @type {PointerEvent} */ e, /** @type {boolean} */ isMeant) => {
      if (drag?.id !== e.pointerId) return;
      drag.picture?.remove();
      drag = null;
      finger = null;
      if (!isDragged) return;
      // the click comes right after this, or never
      setTimeout(() => {
        isDragged = false;
      });
      onEnd(isMeant);
    };
    tile.addEventListener('pointerup', (e) => end(e, true));
    tile.addEventListener('pointercancel', (e) => end(e, false));
  };

  return {
    watch,
    get isDragged() {
      return isDragged;
    },
  };
};
