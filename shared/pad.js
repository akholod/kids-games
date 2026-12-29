// Walking buttons for touch screens: ↑ ↓ ← → and one action button. Knows nothing about the page it is on.
//
//   import { createPad, padBox, wantsPad } from '../shared/pad.js';
//   if (wantsPad().matches) {
//     const pad = createPad({ labels, arrow: 60, onChange: (direction) => { … }, action: 'Зайти', onAction: () => { … } });
//     box.append(pad.element, pad.action);
//   }
//
// Hold = go; the finger may slide to another arrow; the newest finger wins. Everything is let go on release, cancel, blur, a hidden page
// and a changed screen size; the page itself calls cancel() when something else begins (a dialog, another scene).
// Colours: --pad-ink, --pad-face, --pad-light, --pad-shade, --pad-sign, --pad-on (pressed), --pad-act (action button). Types: types/pad.d.ts

/** Touch is the main way to point here. A laptop with a touch screen and a mouse is not such a device. */
export const wantsPad = () => matchMedia('(pointer: coarse)');

/**
 * Browsers make no click while another finger holds an arrow, so a touch on a button beside the pad acts by itself, on release.
 * @param {HTMLElement} button @param {() => void} run @param {AbortSignal} [signal]
 */
export const onTap = (button, run, signal) => {
  button.addEventListener('touchstart', (event) => event.cancelable && event.preventDefault(), { passive: false, signal });
  button.addEventListener(
    'touchend',
    (event) => {
      if (event.cancelable) event.preventDefault(); // no click after it on whatever has opened under the finger
      const [{ clientX, clientY }] = event.changedTouches;
      const { left, top, right, bottom } = button.getBoundingClientRect();
      if (clientX >= left && clientX <= right && clientY >= top && clientY <= bottom) run();
    },
    { signal },
  );
  for (const type of ['contextmenu', 'selectstart']) button.addEventListener(type, (event) => event.preventDefault(), { signal });
};

/** @type {KFPadSize} */
const DEFAULTS = { shape: 'cross', arrow: 56, line: 3 };

/** Column and row of every arrow. @type {Record<KFPadShape, Record<KFPadDirection, [number, number]>>} */
const CELLS = {
  cross: { up: [1, 0], left: [0, 1], right: [2, 1], down: [1, 2] },
  keys: { up: [1, 0], left: [0, 1], down: [1, 1], right: [2, 1] },
};

/** CSS px the arrows take, with their outlines. No DOM: may be used to plan a layout. @param {Partial<KFPadSize>} size */
export const padBox = (size) => {
  const { shape, arrow, line } = { ...DEFAULTS, ...size };
  const side = (/** @type {number} */ cells) => cells * (arrow + line) + line;
  return { width: side(3), height: side(shape === 'cross' ? 3 : 2) };
};

/** An arrow of 9 × 9 pixels that looks up. */
const ARROW = 'M4 0h1v1h1v1h1v1h1v1h1v1H6v4H3V5H0V4h1V3h1V2h1V1h1z';
const TURNS = { up: 0, right: 90, down: 180, left: 270 };

/** A press of a screen reader has no duration: he goes for this long, ms. */
const NUDGE = 260;
/** A finger may leave the arrows by this part of an arrow and still holds the nearest one. */
const REACH = 1;
/** … and has to be this part of an arrow nearer to another one to take it: no trembling on the border. */
const GRIP = 0.14;

const CSS = `
.kf-pad{position:relative;z-index:0;flex:none;pointer-events:auto}
.kf-pad,.kf-pad *,.kf-pad-action{box-sizing:border-box;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.kf-pad button,.kf-pad i,.kf-pad-action{--ink:var(--pad-ink,#1b1830);--l:var(--pad-line,3px);margin:0;border:0;border-radius:0;background:var(--pad-face,#fcf8ea);color:var(--pad-sign,#1b1830);box-shadow:0 calc(var(--l)*-1) 0 var(--ink),0 var(--l) 0 var(--ink),calc(var(--l)*-1) 0 0 var(--ink),var(--l) 0 0 var(--ink),inset 0 var(--l) 0 var(--pad-light,#fff),inset 0 calc(var(--l)*-1) 0 var(--pad-shade,#ccd4e0)}
.kf-pad button{position:absolute;display:grid;place-items:center;padding:0;cursor:pointer}
.kf-pad i{position:absolute;z-index:-1;box-shadow:inset 0 0 0 99px var(--pad-shade,#ccd4e0)}
.kf-pad svg{display:block;pointer-events:none}
.kf-pad button.is-on{background:var(--pad-on,#ffc63e);box-shadow:0 calc(var(--l)*-1) 0 var(--ink),0 var(--l) 0 var(--ink),calc(var(--l)*-1) 0 0 var(--ink),var(--l) 0 0 var(--ink),inset 0 var(--l) 0 var(--pad-on-shade,#f38c36)}
.kf-pad button.is-on svg{translate:0 var(--l)}
.kf-pad-action{--pad-face:var(--pad-act,#9fdc55);--pad-light:var(--pad-act-light,#eaffbf);--pad-shade:var(--pad-act-shade,#5ab548);min-width:48px;min-height:48px;padding:0 16px;display:inline-flex;gap:8px;align-items:center;justify-content:center;font:inherit;font-weight:900;white-space:nowrap;cursor:pointer;pointer-events:auto}
.kf-pad-action.is-off{visibility:hidden}
.kf-pad-action:active{background-image:linear-gradient(#0000001f 0 0)}
`;
const addStyles = () => {
  if (document.querySelector('style[data-kf-pad]')) return;
  const style = document.createElement('style');
  style.dataset.kfPad = '';
  style.textContent = CSS;
  document.head.append(style);
};

const DIRECTIONS = /** @type {KFPadDirection[]} */ (['up', 'left', 'right', 'down']);

/** @param {KFPadOptions} options @returns {KFPad} */
export const createPad = (options) => {
  addStyles();
  /** @type {KFPadSize} */
  const size = { ...DEFAULTS };
  const life = new AbortController();
  const { signal } = life;

  const element = document.createElement('div');
  element.className = 'kf-pad';
  element.setAttribute('role', 'group');
  /** Fills the middle of the cross. */
  const middle = document.createElement('i');
  const buttons = /** @type {Record<KFPadDirection, HTMLButtonElement>} */ ({});
  for (const direction of DIRECTIONS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1; // the arrow keys do the same: no stops for Tab
    button.dataset.pad = direction;
    button.innerHTML = `<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" transform="rotate(${TURNS[direction]} 4.5 4.5)" d="${ARROW}"/></svg>`;
    buttons[direction] = button;
  }
  element.append(middle, ...DIRECTIONS.map((direction) => buttons[direction]));

  // ---- What is held ----

  /** Fingers on the pad and the arrow under each, the newest last. @type {Map<number, KFPadDirection | null>} */
  const fingers = new Map();
  /** @type {KFPadDirection | null} */
  let direction = null;
  let nudge = 0;

  const show = (/** @type {KFPadDirection | null} */ next) => {
    if (next === direction) return;
    if (direction) buttons[direction].classList.remove('is-on');
    if (next) buttons[next].classList.add('is-on');
    direction = next;
    options.onChange(next);
  };
  const look = () => show([...fingers.values()].at(-1) ?? null);
  const cancel = () => {
    clearTimeout(nudge);
    fingers.clear();
    look();
  };

  /** The arrow for a point: the nearest one; null in the very middle of the cross and far away. */
  const arrowAt = (/** @type {PointerEvent} */ event, /** @type {KFPadDirection | null} */ now) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    const { shape, arrow, line } = size;
    const x = event.clientX - left;
    const y = event.clientY - top;
    const far = arrow * REACH;
    if (x < -far || y < -far || x > width + far || y > height + far) return null;
    const middleOf = (/** @type {number} */ cell) => line + cell * (arrow + line) + arrow / 2;
    if (shape === 'cross' && !now && Math.hypot(x - width / 2, y - height / 2) < arrow * 0.25) return null;
    let best = now;
    let least = Number.POSITIVE_INFINITY;
    for (const name of DIRECTIONS) {
      const [column, row] = CELLS[shape][name];
      const distance = Math.hypot(x - middleOf(column), y - middleOf(row)) - (name === now ? arrow * GRIP : 0);
      if (distance < least) [best, least] = [name, distance];
    }
    return best;
  };

  const on = (
    /** @type {EventTarget} */ target,
    /** @type {string} */ types,
    /** @type {(event: any) => void} */ run,
    /** @type {AddEventListenerOptions} */ more = {},
  ) => {
    for (const type of types.split(' ')) target.addEventListener(type, run, { signal, ...more });
  };

  on(element, 'pointerdown', (/** @type {PointerEvent} */ event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault(); // the focus stays where it is
    clearTimeout(nudge);
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      // the finger is gone already
    }
    fingers.delete(event.pointerId);
    fingers.set(event.pointerId, arrowAt(event, null));
    look();
  });
  on(element, 'pointermove', (/** @type {PointerEvent} */ event) => {
    if (!fingers.has(event.pointerId)) return;
    fingers.set(event.pointerId, arrowAt(event, fingers.get(event.pointerId)));
    look();
  });
  on(element, 'pointerup pointercancel lostpointercapture', (/** @type {PointerEvent} */ event) => {
    if (fingers.delete(event.pointerId)) look();
  });
  // no scroll, zoom, selection, magnifier or menu from a finger on the pad
  on(element, 'touchstart touchmove', (/** @type {TouchEvent} */ event) => event.cancelable && event.preventDefault(), { passive: false });
  on(element, 'contextmenu selectstart dragstart', (/** @type {Event} */ event) => event.preventDefault());
  on(element, 'click', (/** @type {MouseEvent} */ event) => {
    const name = /** @type {HTMLElement | null} */ (/** @type {Element} */ (event.target).closest('[data-pad]'))?.dataset.pad;
    if (event.detail || !name || fingers.size) return; // a real finger or mouse has done it already
    clearTimeout(nudge);
    show(/** @type {KFPadDirection} */ (name));
    nudge = window.setTimeout(look, NUDGE);
  });
  on(window, 'blur pagehide resize', cancel);
  on(document, 'visibilitychange', cancel);

  // ---- The action button ----

  /** @type {HTMLButtonElement | null} */
  let action = null;
  /** Only the word: a picture may stand before it. */
  const word = document.createElement('span');
  if (options.action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.className = 'kf-pad-action is-off';
    button.append(word);
    onTap(button, () => options.onAction?.(), signal);
    on(button, 'click', () => options.onAction?.());
    action = button;
  }

  // ---- Size and words ----

  const resize = (/** @type {Partial<KFPadSize>} */ next) => {
    cancel();
    for (const key of /** @type {const} */ (['shape', 'arrow', 'line']))
      if (next[key] !== undefined) Object.assign(size, { [key]: next[key] });
    const { shape, arrow, line } = size;
    const { width, height } = padBox(size);
    const put = (/** @type {HTMLElement} */ part, /** @type {number} */ column, /** @type {number} */ row) =>
      Object.assign(part.style, {
        left: `${line + column * (arrow + line)}px`,
        top: `${line + row * (arrow + line)}px`,
        width: `${arrow}px`,
        height: `${arrow}px`,
      });
    element.dataset.shape = shape;
    Object.assign(element.style, { width: `${width}px`, height: `${height}px` });
    for (const part of [element, action]) part?.style.setProperty('--pad-line', `${line}px`);
    for (const name of DIRECTIONS) put(buttons[name], ...CELLS[shape][name]);
    put(middle, 1, 1);
    middle.hidden = shape !== 'cross';
    const sign = Math.max(2, Math.floor((arrow * 0.6) / 9)) * 9; // whole CSS px per pixel of the arrow
    for (const svg of element.querySelectorAll('svg')) {
      svg.setAttribute('width', String(sign));
      svg.setAttribute('height', String(sign));
    }
  };
  /** @type {KFPad['setAction']} */
  const setAction = (text, picture, label = '') => {
    if (!action) return;
    word.textContent = text;
    if (picture !== undefined) action.replaceChildren(...(picture ? [picture] : []), word);
    if (label) action.setAttribute('aria-label', label);
    else action.removeAttribute('aria-label');
  };
  /** @type {KFPad['rename']} */
  const rename = (labels, text) => {
    element.setAttribute('aria-label', labels.group);
    for (const name of DIRECTIONS) buttons[name].setAttribute('aria-label', labels[name]);
    if (text) word.textContent = text;
  };
  rename(options.labels, options.action);
  resize(options);

  return {
    element,
    action,
    get direction() {
      return direction;
    },
    resize,
    rename,
    setAction,
    showAction: (shown) => void action?.classList.toggle('is-off', !shown),
    cancel,
    destroy() {
      cancel();
      life.abort();
      element.remove();
      action?.remove();
    },
  };
};
