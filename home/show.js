// Two short shows on the map: a coin jumps into the purse, a present opens. Each is a small element in the scene that is moved by the
// browser alone (transform and opacity, no frames of ours) and is gone at the end; any number of them may run at the same time.
import { drawBox, drawFind, drawLid } from './finds-art.js';
import { FIND_SIZE } from './finds.js';
import { Pixels } from './pixel.js';
import { el, pixelImage } from './ui.js';

/** The card may be shown this long after a present was touched: the lid has flown away by then. */
export const GIFT_MS = 640;
/** The coin jumps so many scene px up: over his head. */
const JUMP = 31;
/** Without movement «+1» is only there for a moment. */
const CALM_MS = 900;
/** The pictures of half a turn of the coin (home/finds-art.js). */
const TURN = [0, 6, 7, 8, 9, 10];

/** «+1» in the letters of the signs, with an outline. */
const plusOne = () => {
  const text = '+1';
  const g = new Pixels(new Pixels(1, 1).textWidth(text) + 2, 9);
  for (const [x, y] of [
    [0, 1],
    [2, 1],
    [1, 0],
    [1, 2],
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ])
    g.text(text, x, y, 'k0');
  return g.text(text, 1, 1, 'l2');
};

/** An element whose middle is at (x, y) of its parent, CSS px. */
const put = (/** @type {HTMLElement} */ part, /** @type {number} */ x, /** @type {number} */ y) => {
  const [w, h] = [part.style.width, part.style.height].map(Number.parseFloat);
  Object.assign(part.style, { left: `${x - w / 2}px`, top: `${y - h / 2}px` });
  return part;
};

/** `count` square sparks fly apart from (x, y) after `delay` ms. */
const spark = (
  /** @type {HTMLElement} */ show,
  /** @type {{ x: number, y: number, px: number, count: number, far: number, delay: number }} */ { x, y, px, count, far, delay },
) => {
  for (let i = 0; i < count; i++) {
    const size = (i % 2 ? 3 : 2) * px;
    const dot = el('i', i % 3 ? '' : 'is-white');
    Object.assign(dot.style, { width: `${size}px`, height: `${size}px` });
    show.append(put(dot, x, y));
    const angle = ((i + 0.25) / count) * Math.PI * 2;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)].map((part) => Math.round(part * far * (i % 2 ? 1 : 0.7)) * px);
    dot.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px)`, opacity: 1, offset: 0.7 },
        { transform: `translate(${dx}px, ${dy + 3 * px}px)`, opacity: 0 },
      ],
      { duration: 380, delay, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' },
    );
  }
};

/** Starts a show at the upper left corner of `find`. @param {HTMLElement} scene @param {SchoolFindSpot} find @param {number} px CSS px per scene px */
const begin = (scene, { x, y }, px) => {
  const show = el('div', 'school-show');
  show.setAttribute('aria-hidden', 'true');
  Object.assign(show.style, { left: `${x * px}px`, top: `${y * px}px` });
  scene.append(show);
  return show;
};

/**
 * He takes a coin: it jumps up, turns fast and bursts, «+1» stays a little longer.
 * @param {HTMLElement} scene @param {SchoolFindSpot} find @param {{ scale: number, evening: boolean, calm: boolean }} options calm = no movement
 */
export const showCoin = (scene, find, { scale: px, evening, calm }) => {
  const show = begin(scene, find, px);
  const { w } = FIND_SIZE.coin;
  const middle = (w / 2) * px;
  const number = put(pixelImage(plusOne(), Math.max(2, Math.round(px * 1.4))), middle, (3 - JUMP) * px);
  show.append(number);
  if (calm) {
    window.setTimeout(() => show.remove(), CALM_MS);
    return;
  }

  // all pictures of a turn on one strip, moved picture by picture behind a window
  const strip = new Pixels(w * TURN.length, 14);
  const wholeStrip = pixelImage(strip, px, { evening });
  const ink = wholeStrip.getContext('2d');
  for (const [i, picture] of TURN.entries())
    ink?.drawImage(drawFind('coin', picture, false).toCanvas({ evening }), 0, 0, w, 14, i * w, 0, w, 14);
  const coin = el('span', 'school-show-coin', wholeStrip);
  Object.assign(coin.style, { width: `${w * px}px`, height: `${14 * px}px` });
  show.append(coin);
  wholeStrip.animate([{ transform: 'none' }, { transform: `translateX(${-w * TURN.length * px}px)` }], {
    duration: 180,
    iterations: 3,
    easing: `steps(${TURN.length})`,
  });
  coin.animate(
    [
      { transform: 'none', opacity: 1, easing: 'cubic-bezier(.1,.7,.4,1)' },
      { transform: `translateY(${-JUMP * px}px)`, opacity: 1, offset: 0.7, easing: 'ease-in' },
      { transform: `translateY(${(3 - JUMP) * px}px)`, opacity: 1, offset: 0.98 },
      { transform: `translateY(${(3 - JUMP) * px}px)`, opacity: 0 },
    ],
    { duration: 400, fill: 'both' },
  );
  spark(show, { x: middle, y: (10 - JUMP) * px, px, count: 8, far: 16, delay: 370 });
  number.animate(
    [
      { transform: `translateY(${5 * px}px) scale(.4)`, opacity: 0, easing: 'cubic-bezier(.2,.9,.3,1.5)' },
      { transform: `translateY(${-4 * px}px)`, opacity: 1, offset: 0.25 },
      { transform: `translateY(${-6 * px}px)`, opacity: 1, offset: 0.75, easing: 'ease-in' },
      { transform: `translateY(${-10 * px}px)`, opacity: 0 },
    ],
    { duration: 850, delay: 300, fill: 'both' },
  ).onfinish = () => show.remove();
};

/** Light that comes out of the box: a fan of rays, 31 × 26. */
const rays = () => {
  const g = new Pixels(31, 26);
  const fan = (/** @type {number} */ from, /** @type {number} */ to, /** @type {string} */ color) =>
    g.poly(
      [
        [11, 25],
        [from, 0],
        [to, 0],
        [19, 25],
      ],
      color,
    );
  fan(0, 30, 'l1');
  fan(4, 26, 'l2');
  fan(9, 21, 'l3');
  // every second pixel, he is seen through it; it melts away upwards
  for (let y = 0; y < 26; y++) for (let x = 0; x < 31; x++) if ((x + y) & 1 && (y < 21 || Math.abs(x - 15) > 6)) g.ink[y * 31 + x] = 0;
  for (let y = 0; y < 5; y++) for (let x = 0; x < 31; x++) if ((x + y * 3) % 4) g.ink[y * 31 + x] = 0;
  return g;
};

/**
 * A present opens: it trembles, the lid flies off, light comes out. The card follows after GIFT_MS.
 * @param {HTMLElement} scene @param {SchoolFindSpot} find @param {{ scale: number, evening: boolean }} options
 */
export const showGift = (scene, find, { scale: px, evening }) => {
  const show = begin(scene, find, px);
  const { w, h } = FIND_SIZE.gift;
  const middle = (w / 2) * px;
  const picture = (/** @type {(g: Pixels) => void} */ draw) => {
    const g = new Pixels(w, h);
    g.lighting = true;
    draw(g);
    const image = pixelImage(g, px, { evening });
    Object.assign(image.style, { left: '0', top: '0' });
    return image;
  };
  const light = put(pixelImage(rays(), px), middle, (h - 9 - 13) * px);
  light.style.transformOrigin = '50% 100%';
  const box = picture((g) => {
    drawBox(g, 2, h - 9);
    g.row(3, h - 9, 11, 'l3').row(3, h - 8, 11, 'l2');
  });
  const lid = picture((g) => drawLid(g, 1, h - 16));
  show.append(light, box, lid);

  const shake = [0, -1, 1, -1, 1, 0].map((x) => ({ transform: `translateX(${x * px}px)` }));
  box.animate(shake, { duration: 240, easing: 'steps(1)' });
  lid.animate(
    [
      { transform: 'none', opacity: 1, easing: 'steps(1)' },
      ...[-1, 1, -1, 1].map((x, i) => ({
        transform: `translate(${x * px}px, ${-(i % 2) * px}px)`,
        opacity: 1,
        offset: 0.07 + i * 0.07,
        easing: 'steps(1)',
      })),
      { transform: 'none', opacity: 1, offset: 0.36, easing: 'cubic-bezier(.1,.7,.4,1)' },
      { transform: `translate(${10 * px}px, ${-24 * px}px) rotate(50deg)`, opacity: 1, offset: 0.8 },
      { transform: `translate(${14 * px}px, ${-20 * px}px) rotate(80deg)`, opacity: 0 },
    ],
    { duration: 700, fill: 'both' },
  );
  light.animate(
    [
      { transform: 'scale(.5, 0)', opacity: 0 },
      { transform: 'none', opacity: 1, offset: 0.45 },
      { transform: 'scale(1.1, 1.15)', opacity: 1 },
    ],
    { duration: 420, delay: 250, easing: 'ease-out', fill: 'both' },
  );
  spark(show, { x: middle, y: (h - 12) * px, px, count: 12, far: 22, delay: 260 });
  show.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, delay: GIFT_MS + 200, fill: 'both' }).onfinish = () => show.remove();
};
