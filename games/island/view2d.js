// The drawn island: no graphics card needed. Every picture is painted once from the shapes of things3d.js — the same things, light
// and place of the camera as in 3D, plus an ink line — and then only copied. It draws only when something changes.
// Also here, because this module is always loaded: `gestures`, the fingers and the mouse on the island for both views.
// @ts-check

import { drift, lightOf, NIGHT_SEA, SNOW, WARM } from './things/mood.js';
import { FOLK, person, STRIDE, wearOf, whoIs } from './things/people.js';
import { SHOW, SPARK_COLORS, showLength, sparkAt } from './things/show.js';
import {
  area,
  boat,
  bridgeForm,
  CAMERA,
  COLORS,
  chance,
  clay,
  coast,
  formOf,
  grow,
  isMade,
  isWay,
  joinsOf,
  laneHeight,
  lawn,
  LEVEL,
  LIGHT,
  middleOf,
  plant,
  ROAD,
  rgb,
  roadPlan,
  rock,
  rocks,
  shapeOf,
  spanOf,
  tilt,
  toWorld,
  variant,
  wild,
  wildAround,
} from './things3d.js';

/** @typedef {import('./things3d.js').Shape} Shape */
/** @typedef {{ ok?: boolean, thing?: IslandThing, turn?: 0 | 1 | 2 | 3, reach?: number, id?: string, cell: IslandCell }} Ghost */

const TAU = Math.PI * 2;
const QUARTER = Math.PI / 2;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));

// ---------- Fingers and mouse ----------

const TAP = 8; // px: more is a drag

/**
 * One finger or the mouse drags, two fingers pinch and move, a short press that did not move is a tap.
 * @param {HTMLElement} el
 * @param {{
 *   grab(): void, drag(dx: number, dy: number): void, drop(vx: number): void,
 *   pinch(k: number, x: number, y: number, dx: number, dy: number): void,
 *   tap(x: number, y: number): void, hover(x: number, y: number): void, leave(): void,
 * }} on all numbers in CSS px of the page; k = how much bigger; vx = px per ms when let go
 * @returns {() => void} takes the listeners away
 */
export const gestures = (el, on) => {
  /** @type {{ id: number, x: number, y: number }[]} */
  const held = [];
  let [startX, startY, far, many] = [0, 0, false, false];
  let [speed, last] = [0, 0];
  const quit = new AbortController();
  const listen = (/** @type {string} */ type, /** @type {(e: any) => void} */ run) =>
    el.addEventListener(type, run, { passive: false, signal: quit.signal });
  const find = (/** @type {PointerEvent} */ e) => held.find((p) => p.id === e.pointerId);

  listen('pointerdown', (/** @type {PointerEvent} */ e) => {
    if (e.pointerType === 'mouse' && e.button > 0) return;
    if (held.length === 2) return;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {} // an artificial event has no pointer to catch
    held.push({ id: e.pointerId, x: e.clientX, y: e.clientY });
    if (held.length === 1) {
      [startX, startY, far, many, speed, last] = [e.clientX, e.clientY, false, false, 0, e.timeStamp];
      on.grab();
    } else {
      many = true;
      on.leave();
    }
  });
  listen('pointermove', (/** @type {PointerEvent} */ e) => {
    const p = find(e);
    if (!p) {
      if (!held.length && e.pointerType !== 'touch') on.hover(e.clientX, e.clientY);
      return;
    }
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
    if (held.length === 2) {
      const other = held[0] === p ? held[1] : held[0];
      const before = Math.hypot(p.x - other.x, p.y - other.y);
      p.x = e.clientX;
      p.y = e.clientY;
      const after = Math.hypot(p.x - other.x, p.y - other.y);
      on.pinch(before > 20 && after > 20 ? after / before : 1, (p.x + other.x) / 2, (p.y + other.y) / 2, dx / 2, dy / 2);
      return;
    }
    // the finger that stays after a pinch does nothing: the island would jump
    if (many) return;
    if (!far) {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) <= TAP) return;
      far = true;
      on.leave();
    }
    const time = Math.max(1, e.timeStamp - last);
    speed += (dx / time - speed) * 0.5;
    last = e.timeStamp;
    p.x = e.clientX;
    p.y = e.clientY;
    on.drag(dx, dy);
  });
  const up = (/** @type {PointerEvent} */ e, /** @type {boolean} */ meant) => {
    const p = find(e);
    if (!p) return;
    held.splice(held.indexOf(p), 1);
    if (held.length) return;
    if (far) on.drop(e.timeStamp - last > 60 ? 0 : speed);
    else if (meant && !many) on.tap(e.clientX, e.clientY);
    else on.drop(0);
  };
  listen('pointerup', (e) => up(e, true));
  listen('pointercancel', (e) => up(e, false));
  listen('pointerleave', () => held.length || on.leave());
  listen('wheel', (/** @type {WheelEvent} */ e) => {
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 30 : 1);
    on.pinch(Math.exp(-clamp(px, -160, 160) * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX, e.clientY, 0, 0);
  });
  // iPad Safari has its own pinch, magnifier and double tap; a long press opens menus
  for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'touchstart', 'touchmove', 'contextmenu', 'dblclick'])
    listen(type, (e) => e.cancelable && e.preventDefault());
  return () => quit.abort();
};

/** How a thing arrives, in ms. */
export const BOUNCE = 460;
/** It falls, is squeezed, stands. t = 0 … 1 @returns {[number, number, number]} height, width, tallness */
export const hop = (/** @type {number} */ t) => {
  if (t < 0.38) return [0.55 * (1 - (t / 0.38) ** 2), 0.96, 1.05];
  const k = (t - 0.38) / 0.62;
  const squeeze = Math.cos(k * Math.PI * 2.5) * (1 - k) ** 2 * 0.2;
  return [0, 1 + squeeze * 0.7, 1 - squeeze];
};

/** How many hearts rise at once. */
export const HEARTS = 7;
const HEART = 1300; // ms a heart lives
/** Heart number i, t ms after the cheer: how high, how far to the side, how big (cells); null = it is over. `calm` = one heart, it stands still. */
export const heartAt = (/** @type {number} */ i, /** @type {number} */ t, /** @type {boolean} */ calm) => {
  if (calm) return i || t > HEART ? null : { up: 0.38, aside: 0, size: 0.46 };
  const u = (t - i * 110) / HEART;
  if (u > 1) return null;
  const size = u < 0 ? 0 : (0.3 + 0.16 * chance(i, 3)) * Math.min(1, u * 7) * Math.min(1, (1 - u) * 4);
  return { up: 0.12 + Math.max(0, u) * 1.05, aside: Math.sin(i * 2.4) * 0.34 + Math.sin(u * 5 + i) * 0.06, size };
};

// ---------- Light ----------

const toLinear = (/** @type {number} */ v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toScreen = (/** @type {number} */ v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const SUN = LIGHT.sun.map((v) => v / Math.hypot(...LIGHT.sun));
/** @type {IslandMood} */
const DAY = { evening: false, snow: false };
/** Day and evening as light: [sun, sky, ground], each with its power. */
const LIGHTS = [0, 1].map((evening) => {
  const { sun, sunPower, sky, ground: low, skyPower } = lightOf(evening);
  const of = (/** @type {number[]} */ c, /** @type {number} */ power) => c.map((v) => (toLinear(v) * power) / Math.PI);
  return { sun: of(sun, sunPower), sky: of(sky, skyPower), low: of(low, skyPower) };
});
const [SNOW_LIGHT, WARM_LIGHT] = [SNOW, WARM].map((hex) => rgb(hex).map(toLinear));

/**
 * The colour 0 … 255 of a side in the light, as the graphics card makes it (things/night.js has the same sums).
 * @param {ArrayLike<number>} c sRGB @param {{ nx?: number, ny?: number, nz?: number, snow?: number, lamp?: number, clear?: number }} side
 * @param {IslandMood} mood
 */
const lit = (c, { nx = 0, ny = 1, nz = 0, snow = 0, lamp = 0, clear = 0 }, { evening, snow: winter }) => {
  const { sun, sky, low } = LIGHTS[evening ? 1 : 0];
  const face = Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]);
  const up = ny * 0.5 + 0.5;
  const self = lamp > 0.505;
  const bright = self ? lamp * 2 - 1 : lamp * 2;
  const always = lamp > 0.985 ? (evening ? 0.4 : 0.95) : 0;
  const white = winter ? snow : 0;
  return [0, 1, 2].map((k) => {
    const own = toLinear(c[k]);
    let shine = own * always;
    if (evening) shine += (self ? own * (0.1 + bright * 0.95) : WARM_LIGHT[k] * bright * 1.15) + own * clear;
    const base = (own + (SNOW_LIGHT[k] - own) * white) * (evening && bright && !self ? 0.15 : 1);
    return clamp(toScreen(base * (face * sun[k] + low[k] + (sky[k] - low[k]) * up) + shine), 0, 1) * 255;
  });
};

// ---------- Pictures ----------

const [SIN_A, COS_A] = [Math.sin(CAMERA.around), Math.cos(CAMERA.around)];
/** @typedef {{ canvas: HTMLCanvasElement, x: number, y: number, cell: number }} Picture x, y = where the origin of the shape is in it */

/** @returns {HTMLCanvasElement} */
const sheet = (/** @type {number} */ w, /** @type {number} */ h) =>
  Object.assign(document.createElement('canvas'), { width: w, height: h });

/**
 * Paints a shape, `cell` px per cell, turned around y by `turn`. Our own small renderer: points → triangles → ink where parts meet.
 * @param {{ solid: Shape, glass?: Shape | null }} shape @param {number} turn @param {number} cell
 * @param {{ size?: number, tint?: readonly number[], ink?: number, up?: number, wear?: number[][] | null, mood?: IslandMood }} [options] wear = the colours of a person's clothes; up = how much the camera looks from above
 * @returns {Picture}
 */
export const paint = (
  { solid, glass = null },
  turn,
  cell,
  { size = 1, tint = [1, 1, 1], ink = 1, up = CAMERA.above, wear = null, mood = DAY } = {},
) => {
  const [SIN_UP, COS_UP] = [Math.sin(up), Math.cos(up)];
  const FINE = 2; // points per px, both ways
  const P = cell * FINE;
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  /** Points and colours of a shape on the screen: x, y, near, r, g, b. */
  const project = (/** @type {Shape} */ { position, normal, color, dye, snow, lamp }) => {
    const out = new Float32Array((position.length / 3) * 6);
    for (let i = 0, o = 0; i < position.length; i += 3, o += 6) {
      const x = (position[i] * cos + position[i + 2] * sin) * size;
      const z = (position[i + 2] * cos - position[i] * sin) * size;
      const y = position[i + 1] * size;
      const flat = x * SIN_A + z * COS_A;
      out[o] = (x * COS_A - z * SIN_A) * P;
      out[o + 1] = (flat * SIN_UP - y * COS_UP) * P;
      out[o + 2] = flat * COS_UP + y * SIN_UP;
      const at = i / 3;
      const own = color.subarray(i, i + 3);
      const c = lit(
        dye[at] ? own.map((v, k) => v * (wear ? wear[dye[at] - 1] : tint)[k]) : own,
        {
          nx: normal[i] * cos + normal[i + 2] * sin,
          ny: normal[i + 1],
          nz: normal[i + 2] * cos - normal[i] * sin,
          snow: wear ? 0 : snow[at],
          lamp: lamp[at],
          clear: wear ? 0.3 : 0,
        },
        mood,
      );
      [out[o + 3], out[o + 4], out[o + 5]] = c;
    }
    return out;
  };
  const points = project(solid);
  let [x0, y0, x1, y1] = [0, 0, 0, 0];
  for (let o = 0; o < points.length; o += 6) {
    x0 = Math.min(x0, points[o]);
    x1 = Math.max(x1, points[o]);
    y0 = Math.min(y0, points[o + 1]);
    y1 = Math.max(y1, points[o + 1]);
  }
  const [left, top] = [Math.ceil(-x0 / FINE) + 2, Math.ceil(-y0 / FINE) + 2];
  const [w, h] = [left + Math.ceil(x1 / FINE) + 2, top + Math.ceil(y1 / FINE) + 2];
  const [W, H] = [w * FINE, h * FINE];
  const near = new Float32Array(W * H).fill(-1e9);
  const part = new Uint16Array(W * H);
  const rgba = new Float32Array(W * H * 3);
  const cover = new Float32Array(W * H);

  const fill = (/** @type {Shape} */ shape, /** @type {Float32Array} */ p, alpha = 1) => {
    const { index } = shape;
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t] * 6, index[t + 1] * 6, index[t + 2] * 6];
      const [ax, ay, bx, by, cx, cy] = [p[a], p[a + 1], p[b], p[b + 1], p[c], p[c + 1]];
      const space = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (space > -1e-6) continue; // its back is to us, or it is only a line
      const [ox, oy] = [left * FINE, top * FINE];
      const fromX = Math.max(0, Math.floor(Math.min(ax, bx, cx) + ox));
      const toX = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx) + ox));
      const fromY = Math.max(0, Math.floor(Math.min(ay, by, cy) + oy));
      const toY = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy) + oy));
      // u, v, q = how near the point is to the corners a, b, c; they change evenly along a row
      const [stepU, stepV] = [(by - cy) / space, (cy - ay) / space];
      for (let y = fromY; y <= toY; y++) {
        const px = fromX + 0.5 - ox;
        const py = y + 0.5 - oy;
        let u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / space;
        let v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / space;
        for (let x = fromX; x <= toX; x++, u += stepU, v += stepV) {
          const q = 1 - u - v;
          if (u < -1e-4 || v < -1e-4 || q < -1e-4) continue;
          const i = y * W + x;
          const depth = u * p[a + 2] + v * p[b + 2] + q * p[c + 2];
          if (depth <= near[i]) continue;
          const o = i * 3;
          for (let k = 0; k < 3; k++) {
            const value = u * p[a + 3 + k] + v * p[b + 3 + k] + q * p[c + 3 + k];
            rgba[o + k] = alpha === 1 ? value : rgba[o + k] * (1 - alpha) + value * alpha;
          }
          if (alpha < 1) {
            cover[i] += (1 - cover[i]) * alpha;
            continue;
          }
          near[i] = depth;
          part[i] = shape.part[index[t]] + 1;
          cover[i] = 1;
        }
      }
    }
  };
  fill(solid, points);

  // ink: strong around the whole thing, thin where one part stands before another
  const wide = Math.max(1, Math.round((P / 150) * ink));
  const line = new Float32Array(W * H);
  if (ink)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (!part[i]) continue;
        let dark = 0;
        for (let k = 0; k < 4; k++) {
          const [u, v] = [x + (k === 0 ? wide : k === 1 ? -wide : 0), y + (k === 2 ? wide : k === 3 ? -wide : 0)];
          const j = u < 0 || v < 0 || u >= W || v >= H ? -1 : v * W + u;
          if (j < 0 || !part[j]) dark = Math.max(dark, 0.62);
          else if (part[j] !== part[i] && near[i] - near[j] > 0.035) dark = Math.max(dark, 0.42);
        }
        line[i] = dark;
      }
  for (let i = 0; i < line.length; i++)
    if (line[i]) for (let k = 0; k < 3; k++) rgba[i * 3 + k] = rgba[i * 3 + k] * (1 - line[i]) + [66, 44, 58][k] * line[i];
  if (glass) fill(glass, project(glass), 0.3);

  const canvas = sheet(w, h);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let [r, g, b, a] = [0, 0, 0, 0];
      for (let k = 0; k < FINE * FINE; k++) {
        const i = (y * FINE + (k >> 1)) * W + x * FINE + (k & 1);
        r += rgba[i * 3] * cover[i];
        g += rgba[i * 3 + 1] * cover[i];
        b += rgba[i * 3 + 2] * cover[i];
        a += cover[i];
      }
      const o = (y * w + x) * 4;
      if (!a) continue;
      image.data[o] = r / a;
      image.data[o + 1] = g / a;
      image.data[o + 2] = b / a;
      image.data[o + 3] = (a / (FINE * FINE)) * 255;
    }
  ctx.putImageData(image, 0, 0);
  return { canvas, x: left, y: top, cell };
};

/** The shadow a shape throws on flat ground: every triangle laid down along the light. */
const shadowOf = (
  /** @type {Shape} */ { position, index, fine },
  /** @type {number} */ turn,
  /** @type {number} */ cell,
  /** @type {number} */ up,
) => {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const p = new Float32Array((position.length / 3) * 2);
  let [x0, y0, x1, y1] = [0, 0, 0, 0];
  for (let i = 0, o = 0; i < position.length; i += 3, o += 2) {
    const down = position[i + 1] / SUN[1];
    const x = position[i] * cos + position[i + 2] * sin - SUN[0] * down;
    const z = position[i + 2] * cos - position[i] * sin - SUN[2] * down;
    p[o] = (x * COS_A - z * SIN_A) * cell;
    p[o + 1] = (x * SIN_A + z * COS_A) * Math.sin(up) * cell;
    x0 = Math.min(x0, p[o]);
    x1 = Math.max(x1, p[o]);
    y0 = Math.min(y0, p[o + 1]);
    y1 = Math.max(y1, p[o + 1]);
  }
  const [left, top] = [Math.ceil(-x0) + 2, Math.ceil(-y0) + 2];
  const canvas = sheet(left + Math.ceil(x1) + 2, top + Math.ceil(y1) + 2);
  const ctx = canvas.getContext('2d');
  ctx.translate(left, top);
  ctx.fillStyle = ctx.strokeStyle = '#24405c';
  ctx.lineWidth = 0.8;
  // without the smallest parts, and in portions: one path of ten thousand triangles takes a second
  ctx.beginPath();
  for (let t = 0; t < fine; t += 3) {
    if (t && t % 450 === 0) {
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
    }
    const [a, b, c] = [index[t] * 2, index[t + 1] * 2, index[t + 2] * 2];
    const back = (p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * (p[c] - p[a]) < 0;
    ctx.moveTo(p[a], p[a + 1]);
    // all the same way round, or the overlaps would become holes
    ctx.lineTo(p[back ? c : b], p[(back ? c : b) + 1]);
    ctx.lineTo(p[back ? b : c], p[(back ? b : c) + 1]);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  return { canvas, x: left, y: top, cell };
};

/** The picture of a thing for a button, `px` wide and high. `id` = which one: a house has the look it will have on the island. */
export const portrait = (/** @type {IslandThing} */ thing, /** @type {number} */ px, id = '') => {
  const { look, tint } = variant({ thing, id });
  const { whole, glass } = shapeOf(thing, look);
  const shape = { solid: whole, glass };
  const turn = { bench: 0.2, road: 0.35 }[thing] ?? 0;
  // painted small once to know its size; small things stay a little smaller than houses
  const trial = paint(shape, turn, 40, { tint, ink: 0 }).canvas;
  const cell = Math.min((px * 40) / Math.max(trial.width - 4, trial.height - 4), px / 0.86);
  const { canvas } = paint(shape, turn, cell, { tint, ink: 1.2 });
  const out = sheet(px, px);
  // its empty edge of 2 px may hang over
  out.getContext('2d').drawImage(canvas, Math.round((px - canvas.width) / 2), Math.round((px - canvas.height) / 2));
  return out;
};

// ---------- The view ----------

const SIZES = [36, 54, 80, 120, 180]; // px per cell the pictures are painted in
const FADE = 900; // ms from day to evening
const FLAKES = 130;
const SPIN = 1400; // ms per quarter in the speed test

/** @param {HTMLElement} root @param {IslandViewOptions} options @returns {IslandView} */
export const createView = (root, { model: first, onPick, onHover, onFrame, onCamera, me = null, mood: firstMood = DAY }) => {
  const canvas = Object.assign(sheet(1, 1), { className: 'isl-canvas' });
  const back = sheet(1, 1); // the sea, the land and the shadows: painted again only when the camera or the things change
  const ctx = canvas.getContext('2d', { alpha: false });
  const under = back.getContext('2d', { alpha: false });
  root.append(canvas);

  let model = first;
  /** What is drawn now; the next look is painted first, then shown all at once. */
  let mood = { ...firstMood };
  /** @type {IslandMood | null} */
  let coming = null;
  const markOf = (/** @type {IslandMood} */ { evening, snow }) => `${evening ? 'e' : ''}${snow ? 's' : ''}`;
  const MARKS = ['', 'e', 's', 'es'];
  /** A flat colour in the light of now; `stain` = mixed with the colour of a ghost. */
  const ground = (/** @type {string} */ hex, k = 1, stain = '') =>
    `rgb(${lit(rgb(hex), {}, stain ? DAY : mood)
      .map((v, i) => Math.round(stain ? v * k * 0.74 + rgb(stain)[i] * 255 * 0.26 : v * k))
      .join()})`;
  let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let [width, height, dpr] = [1, 1, 1];
  let [middleX, middleY] = [0, 0]; // the middle of the free place, CSS px
  /** Quarter turns: `angle` goes to `goal`. */
  let [angle, goal, spinning] = [0, 0, false];
  let spun = 0;
  let [zoom, zoomTo, fit] = [1, 1, 50]; // px per cell = fit * zoom
  let [panX, panZ] = [0, 0]; // the world point in the middle
  let homing = false;
  /** @type {Ghost | null} */
  let shown = null;
  let holding = false;
  let aside = 0; // a large thing in hand: the finger is near its middle, not on its first cell
  let radius = 5;
  let up = CAMERA.above;
  let [SIN_UP, COS_UP] = [Math.sin(up), Math.cos(up)];
  let groundOld = true;
  let [frameId, lastTime, stopped, resting, ready] = [0, 0, false, false, false];
  let seen = ''; // what the last picture showed: the page moves its bubbles when it changes
  /** Things that bounce: id → ms since they came. @type {Map<string, number>} */
  const bounce = new Map();
  /** Hearts: where, number, ms. @type {{ x: number, y: number, z: number, i: number, t: number }[]} */
  const love = [];

  // ---- The land as paths ----
  /** @type {{ sand: Path2D, wet: Path2D, foam: Path2D, grass: Path2D, tiles: Path2D, wild: ReturnType<typeof wild> }} */
  let paths;
  /** A square with round corners around [x, z]. */
  const box = (
    /** @type {Path2D | CanvasRenderingContext2D} */ to,
    /** @type {number} */ x,
    /** @type {number} */ z,
    /** @type {number} */ half,
    /** @type {number} */ r,
  ) => {
    if (to.roundRect) to.roundRect(x - half, z - half, half * 2, half * 2, r);
    else to.rect(x - half, z - half, half * 2, half * 2);
  };
  const pathOf = (/** @type {number[][][]} */ loops) => {
    const path = new Path2D();
    for (const loop of loops) {
      loop.forEach(([x, z], i) => {
        const [u, v] = loop[(i + 1) % loop.length];
        // through the middles, the points pull the line: no corners
        if (!i) path.moveTo((x + loop[loop.length - 1][0]) / 2, (z + loop[loop.length - 1][1]) / 2);
        path.quadraticCurveTo(x, z, (x + u) / 2, (z + v) / 2);
      });
      path.closePath();
    }
    return path;
  };
  const survey = () => {
    const [sand, grass] = [coast(model, false), coast(model, true)];
    radius = Math.max(2, ...sand.flat().map(([x, z]) => Math.hypot(x, z)));
    const outer = Math.sign(area(sand[0] ?? [])) || 1;
    const wider = (/** @type {number} */ by) => sand.map((loop) => grow(loop, by * outer));
    const tiles = new Path2D();
    for (const [x, z] of lawn(model)) box(tiles, x, z, 0.49, 0.16);
    paths = { sand: pathOf(sand), wet: pathOf(wider(0.16)), foam: pathOf(wider(0.34)), grass: pathOf(grass), tiles, wild: wild(model) };
  };

  // ---- Pictures, painted when they are needed or in a quiet moment ----
  /** @type {Map<string, Picture>} */
  const book = new Map();
  /** Pictures that wait to be painted. @type {Set<string>} */
  const wanted = new Set();
  /** @type {(() => void)[]} */
  let jobs = [];
  let quiet = 0;
  const later = window.requestIdleCallback || ((/** @type {any} */ run) => window.setTimeout(() => run({ timeRemaining: () => 6 }), 60));
  /** When a picture was used last: number of the drawing. @type {Map<string, number>} */
  const used = new Map();
  let [drawing, painted] = [0, 0]; // numbers of the last picture and of the last one with a new ground: the ground shows shadows from then
  const MEMORY = 80e6; // bytes of pictures; more are thrown away, those not seen for the longest time first
  /** Pictures of another size are thrown away once the right ones are there: a tablet has little memory. */
  const tidy = () => {
    let bytes = 0;
    for (const [key, { canvas: one }] of [...book]) {
      const cut = key.lastIndexOf('|');
      if (key.slice(cut + 1) !== `${bucket}` && book.has(`${key.slice(0, cut)}|${bucket}`)) book.delete(key);
      else bytes += one.width * one.height * 4;
    }
    if (bytes > MEMORY)
      for (const key of [...book.keys()].sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0))) {
        if (bytes <= MEMORY * 0.8 || (used.get(key) ?? 0) >= painted) break;
        const { canvas: one } = book.get(key);
        bytes -= one.width * one.height * 4;
        one.width = one.height = 1; // iPad Safari gives the memory back at once only so
        book.delete(key);
      }
    for (const key of used.keys()) if (!book.has(key)) used.delete(key);
  };
  let refreshed = 0; // when the picture was drawn again because of new pictures
  const work = (/** @type {{ timeRemaining(): number }} */ time) => {
    quiet = 0;
    if (resting) return;
    if (frameId && !idle && !spinning) {
      quiet = later(work); // something moves: no picture is worth a jerk
      return;
    }
    do jobs.shift()?.();
    while (jobs.length && time.timeRemaining() > 8);
    if (jobs.length) quiet = later(work);
    else tidy();
    if (!jobs.length || (missing && performance.now() - refreshed > 140)) {
      refreshed = performance.now();
      groundOld = true;
      idle = false;
      run();
    }
  };
  let missing = false; // the last picture showed something from another side, or not at all: every new picture is wanted at once
  let budget = 0; // ms for pictures that have to be painted inside a drawing; when they are used up, the rest comes later
  const ask = (/** @type {() => void} */ job, first = false) => {
    if (first) jobs.unshift(job);
    else jobs.push(job);
    if (!resting) quiet ||= later(work);
  };
  let bucket = 54;
  /**
   * @param {string} base @param {(cell: number, mood: IslandMood) => Picture} make @param {string[]} [others] names of the same thing from
   * other sides @param {IslandMood} [look]
   * @returns {Picture | null} the right one; or, while it is being painted, another size, another side, another light: nothing waits for it.
   * null = not painted yet at all
   */
  const picture = (base, make, others = [], look = mood) => {
    const name = `${base}~${markOf(look)}`;
    const key = `${name}|${bucket}`;
    const got = book.get(key);
    if (got) {
      used.set(key, drawing);
      return got;
    }
    const cell = bucket;
    const paintIt = () => {
      if (!book.has(key)) book.set(key, make(cell, look));
      wanted.delete(key);
    };
    const queue = (/** @type {boolean} */ first) => {
      if (wanted.has(key)) return;
      wanted.add(key);
      ask(paintIt, first);
    };
    const lenders = [name, ...others.map((one) => `${one}~${markOf(look)}`), ...MARKS.map((mark) => `${base}~${mark}`)];
    for (const [i, one] of lenders.entries())
      for (const size of [bucket, ...[...SIZES].reverse()]) {
        const other = book.get(`${one}|${size}`);
        if (!other) continue;
        used.set(`${one}|${size}`, drawing);
        if (i) missing = true;
        queue(i > 0);
        return other;
      }
    // houses come before shadows
    const isShadow = base.startsWith('shadow');
    if (budget <= (isShadow ? 20 : 0)) {
      missing = true;
      queue(!isShadow);
      return null;
    }
    const began = performance.now();
    paintIt();
    budget -= performance.now() - began;
    return book.get(key);
  };
  const quarter = () => ((Math.round(angle) % 4) + 4) % 4;
  /** @typedef {ReturnType<typeof formOf> & { turns: number }} Look turns = as it is seen now, 0 … 3 */
  /** Forms of the things that stand, by id; empty after every change. @type {Map<string, ReturnType<typeof formOf>>} */
  const forms = new Map();
  /** @returns {Look} */
  const lookOf = (/** @type {IslandPlaced} */ item) => {
    let form = forms.get(item.id);
    if (!form) {
      form = formOf(item, item.thing === 'bridge' ? armsOf(item) : 0);
      forms.set(item.id, form);
    }
    return seen4(form);
  };
  // the camera going round one way = the thing turning the other way
  const seen4 = (/** @type {ReturnType<typeof formOf>} */ form) => turnedTo(form, (form.quarters + 4 - quarter()) % 4);
  /** Not a copy: that would make the shape at once. @returns {Look} */
  const turnedTo = (/** @type {ReturnType<typeof formOf>} */ form, /** @type {number} */ turns) =>
    Object.create(form, { turns: { value: turns, enumerable: true } });
  const sides = (/** @type {(turns: number) => string} */ name, /** @type {number} */ turns) => [1, 2, 3].map((k) => name((turns + k) % 4));
  // the shape is asked for only when it is painted: making it takes time too
  const thingPicture = (/** @type {Look} */ look, /** @type {IslandMood} */ light = mood) => {
    const { key, dye, tint, turns } = look;
    const name = (/** @type {number} */ t) => `${key}-${dye}-${t}`;
    return picture(
      name(turns),
      (cell, now) => {
        const { whole, glass } = look.shape;
        return paint({ solid: whole, glass }, turns * QUARTER, cell, { tint, up, mood: now });
      },
      sides(name, turns),
      light,
    );
  };
  const shadowPicture = (/** @type {Look} */ look) => {
    const { key, turns } = look;
    const name = (/** @type {number} */ t) => `shadow ${key}-${t}`;
    return picture(name(turns), (cell) => shadowOf(look.shape.whole, turns * QUARTER, cell, up), sides(name, turns), DAY);
  };
  const shapePicture = (/** @type {string} */ name, /** @type {(c: import('./things3d.js').Clay) => void} */ make, turn = 0, ink = 1) =>
    picture(name, (cell, now) => {
      const c = clay();
      make(c);
      return paint({ solid: c.done() }, turn, cell, { ink, up, mood: now });
    });

  // ---- Places ----
  const around = () => CAMERA.around + angle * QUARTER;
  const perCell = () => fit * zoom;
  /** World → CSS px in the canvas. @returns {[number, number]} */
  const toScreenXY = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    const [s, c, p] = [Math.sin(around()), Math.cos(around()), perCell()];
    const [u, v] = [x - panX, z - panZ];
    return [middleX + (u * c - v * s) * p, middleY + ((u * s + v * c) * SIN_UP - y * COS_UP) * p];
  };
  const toGround = (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ y) => {
    const [s, c, p] = [Math.sin(around()), Math.cos(around()), perCell()];
    const u = (px - middleX) / p;
    const v = ((py - middleY) / p + y * COS_UP) / SIN_UP;
    return [u * c + v * s + panX, v * c - u * s + panZ];
  };
  const landOf = (/** @type {number} */ x, /** @type {number} */ y) =>
    x < 0 || y < 0 || x >= model.size || y >= model.size ? null : model.land[y * model.size + x];
  /** The thing on a cell, by any of its cells. */
  const standsOn = (/** @type {IslandCell} */ { x, y }) =>
    model.placed.find((item) => {
      const span = spanOf(item.thing);
      return x >= item.x && y >= item.y && x < item.x + span && y < item.y + span;
    });
  const heightOf = (/** @type {IslandCell} */ { x, y }) => LEVEL[landOf(x, y) ?? 'sea'];

  /** @returns {IslandCell | null} */
  const cellAt = (/** @type {number} */ clientX, /** @type {number} */ clientY) => {
    const box = canvas.getBoundingClientRect();
    /** @type {IslandCell | null} */
    let cell = null;
    for (const l of /** @type {const} */ (['grass', 'sand'])) {
      const [x, z] = toGround(clientX - box.left, clientY - box.top, LEVEL[l]);
      cell = { x: Math.round(x - toWorld(model.size, 0) - aside), y: Math.round(z - toWorld(model.size, 0) - aside) };
      if (landOf(cell.x, cell.y) === l) return cell;
    }
    return landOf(cell.x, cell.y) ? cell : null;
  };
  /** A tap on a tall thing means the thing, not the ground behind it; with something in hand it means the ground. */
  const pickAt = (/** @type {number} */ clientX, /** @type {number} */ clientY) => {
    if (!holding) {
      const box = canvas.getBoundingClientRect();
      const [px, py, p] = [clientX - box.left, clientY - box.top, perCell()];
      let best = null;
      let front = Number.NEGATIVE_INFINITY;
      for (const item of model.placed) {
        const [u, v] = middleOf(model.size, item);
        const [x, y] = toScreenXY(u, heightOf(item), v);
        if (!isMade(item)) continue;
        const { solid, spot: soft } = shapeOf(item.thing, variant(item).look);
        const spot = isWay(item.thing) ? 0.5 : soft;
        if (Math.abs(px - x) < Math.max(0.24, spot * 0.86) * p && py < y + 0.2 * p && py > y - solid.height * COS_UP * p - 4 && y > front) {
          front = y;
          best = item;
        }
      }
      if (best) return { x: best.x, y: best.y };
    }
    return cellAt(clientX, clientY);
  };

  // ---- Drawing ----
  const plane = (/** @type {CanvasRenderingContext2D} */ c, /** @type {number} */ y) => {
    const [s, k, p] = [Math.sin(around()), Math.cos(around()), perCell() * dpr];
    const [x, z] = toScreenXY(0, y, 0);
    c.setTransform(k * p, s * SIN_UP * p, -s * p, k * SIN_UP * p, x * dpr, z * dpr);
  };
  const put = (
    /** @type {CanvasRenderingContext2D} */ c,
    /** @type {Picture | null} */ pic,
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {number} */ z,
    size = 1,
    wide = 1,
    tall = 1,
  ) => {
    if (!pic) return;
    const k = ((perCell() * dpr) / pic.cell) * size;
    const [sx, sy] = toScreenXY(x, y, z);
    c.drawImage(
      pic.canvas,
      sx * dpr - pic.x * k * wide,
      sy * dpr - pic.y * k * tall,
      pic.canvas.width * k * wide,
      pic.canvas.height * k * tall,
    );
  };

  /**
   * Roads are flat: they are painted on the ground, all in the same steps, so that there are no seams. Those on one height are paths of the
   * ground, made once; those that climb and the ghost are put on the screen point by point.
   * @typedef {{ y: number, kerb: Path2D, top: Path2D, marks: Path2D, ink: Path2D }} Street
   * @typedef {{ plan: import('./things/road.js').RoadPlan, place: (p: number[], down?: number) => number[] }} RoadPart
   */
  const trace = (/** @type {Path2D | CanvasRenderingContext2D} */ to, /** @type {number[][]} */ points, close = true) => {
    points.forEach(([x, y], i) => {
      if (i) to.lineTo(x, y);
      else to.moveTo(x, y);
    });
    if (close) to.closePath();
  };
  /** The outline of a white stripe. */
  const stripe = (/** @type {number[][]} */ row) => [...row.filter((_, i) => i % 2 === 0), ...row.filter((_, i) => i % 2).reverse()];
  const planOf = (/** @type {Set<string>} */ taken, /** @type {IslandCell} */ cell, more = 0.01) => {
    const { arms, climbs } = joinsOf((x, y) => taken.has(`${x},${y}`), landOf, cell);
    return roadPlan(arms, climbs, more);
  };
  /** @type {Set<string> | null} */
  let ways = null;
  const roadCells = () => {
    ways ??= new Set(model.placed.filter((item) => isWay(item.thing)).map(({ x, y }) => `${x},${y}`));
    return ways;
  };
  const armsOf = (/** @type {IslandCell} */ cell) => joinsOf((x, y) => roadCells().has(`${x},${y}`), landOf, cell).arms;
  /** Every cell people walk on, by its number; null = something changed. @type {Map<number, import('./things/bridge.js').Lane> | null} */
  let lanes = null;
  const laneOf = (/** @type {number} */ x, /** @type {number} */ y) => {
    if (!lanes) {
      lanes = new Map();
      for (const item of model.placed) {
        if (!isWay(item.thing)) continue;
        const { arms, climbs } = joinsOf((u, v) => roadCells().has(`${u},${v}`), landOf, item);
        lanes.set(item.y * model.size + item.x, { climbs, bridge: item.thing === 'bridge' ? bridgeForm(arms, item.turn) : null });
      }
    }
    return lanes.get(y * model.size + x);
  };
  const partOf = (/** @type {import('./things/road.js').RoadPlan} */ plan, /** @type {IslandCell} */ cell, lift = 0) => {
    const [x, y, z] = [toWorld(model.size, cell.x), heightOf(cell) + lift, toWorld(model.size, cell.y)];
    return {
      plan,
      place: (/** @type {number[]} */ p, down = 0) => {
        const [u, v] = toScreenXY(x + p[0], y + p[1] - down, z + p[2]);
        return [u * dpr, v * dpr];
      },
    };
  };
  /** @type {{ streets: Street[], climbing: { plan: import('./things/road.js').RoadPlan, cell: IslandCell }[] } | null} */
  let roads = null; // null = something changed
  const layRoads = () => {
    /** @type {Map<number, Street>} */
    const streets = new Map();
    const climbing = [];
    const taken = roadCells();
    for (const cell of model.placed) {
      if (cell.thing !== 'road') continue;
      const plan = planOf(taken, cell);
      if (plan.climbs) {
        climbing.push({ plan, cell });
        continue;
      }
      const y = heightOf(cell);
      if (!streets.has(y)) streets.set(y, { y, kerb: new Path2D(), top: new Path2D(), marks: new Path2D(), ink: new Path2D() });
      const street = streets.get(y);
      const [u, v] = [toWorld(model.size, cell.x), toWorld(model.size, cell.y)];
      const flat = (/** @type {number[][]} */ points) => points.map(([x, , z]) => [x + u, z + v]);
      trace(street.kerb, flat(plan.kerb));
      trace(street.top, flat(plan.top));
      for (const row of plan.marks) trace(street.marks, flat(stripe(row)));
      for (const line of plan.edges) trace(street.ink, flat(line), plan.closed);
    }
    return { streets: [...streets.values()], climbing };
  };
  const drawRoads = (
    /** @type {CanvasRenderingContext2D} */ c,
    /** @type {Street[]} */ streets,
    /** @type {RoadPart[]} */ parts,
    stain = '',
  ) => {
    if (!streets.length && !parts.length) return;
    const colour = (/** @type {string} */ hex, k = 1) => ground(hex, k, stain);
    const [high, low] = [0.045, 0.028];
    const fill = (
      /** @type {string} */ hex,
      /** @type {number} */ y,
      /** @type {(street: Street) => Path2D} */ path,
      /** @type {(part: RoadPart) => number[][][]} */ outlines,
    ) => {
      c.fillStyle = hex;
      for (const street of streets) {
        plane(c, street.y + y);
        c.fill(path(street));
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.beginPath();
      for (const part of parts) for (const outline of outlines(part)) trace(c, outline);
      c.fill();
    };
    c.lineJoin = 'round';
    // its thickness; where it climbs, the bank under it
    fill(
      colour(ROAD.side, 0.78),
      0,
      (street) => street.kerb,
      ({ plan, place }) => [plan.kerb.map((p) => place(p, high))],
    );
    c.fillStyle = c.strokeStyle = colour(ROAD.side, 0.86);
    c.lineWidth = 0.6 * dpr;
    for (const { plan, place } of parts)
      if (plan.climbs)
        for (const line of plan.edges)
          for (let i = 0; i < line.length - 1; i++) {
            const [a, b] = [line[i], line[i + 1]];
            if (a[1] < 0.06 && b[1] < 0.06) continue;
            c.beginPath();
            trace(c, [place(a), place(b), place([b[0], 0, b[2]]), place([a[0], 0, a[2]])]);
            c.fill();
            c.stroke();
          }
    fill(
      colour(mood.snow ? SNOW : ROAD.kerb),
      high,
      (street) => street.kerb,
      ({ plan, place }) => [plan.kerb.map((p) => place(p))],
    );
    fill(
      colour(ROAD.top),
      low,
      (street) => street.top,
      ({ plan, place }) => [plan.top.map((p) => place(p))],
    );
    fill(
      colour(ROAD.mark),
      low,
      (street) => street.marks,
      ({ plan, place }) => plan.marks.map((row) => stripe(row).map((p) => place(p))),
    );
    // ink along the kerb, never across the road
    c.strokeStyle = mood.evening ? 'rgba(28,24,56,.42)' : 'rgba(66,44,58,.42)';
    c.lineWidth = Math.max(0.85 / perCell(), 0.016);
    for (const street of streets) {
      plane(c, street.y + high);
      c.stroke(street.ink);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.lineWidth = Math.max(0.7, perCell() / 75) * dpr;
    c.beginPath();
    for (const { plan, place } of parts)
      for (const line of plan.edges)
        trace(
          c,
          line.map((p) => place(p)),
          plan.closed,
        );
    c.stroke();
  };

  const drawGround = () => {
    const c = under;
    const p = perCell();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const { evening, snow } = mood;
    c.fillStyle = evening ? NIGHT_SEA.sea : COLORS.sea;
    c.fillRect(0, 0, back.width, back.height);
    if (evening) drawNight(c);
    c.lineJoin = 'round';
    // calm waves far from the shore
    plane(c, LEVEL.sea);
    c.lineCap = 'round';
    c.strokeStyle = evening ? 'rgba(169,196,242,.28)' : 'rgba(255,255,255,.3)';
    c.lineWidth = 0.05;
    c.beginPath();
    const reach = Math.ceil(radius + 14);
    const s = around();
    const [ux, uz] = [Math.cos(s), -Math.sin(s)]; // to the right on the screen
    for (let j = -reach; j <= reach; j += 2)
      for (let i = -reach; i <= reach; i += 2) {
        if (chance(i, j, 21) > 0.42) continue;
        const [x, z] = [i + chance(i, j, 22) * 2, j + chance(i, j, 23) * 2];
        if (Math.hypot(x, z) < radius + 1.6) continue;
        const long = 0.22 + chance(i, j, 24) * 0.3;
        const [vx, vz] = [Math.sin(s) * 0.12, Math.cos(s) * 0.12];
        c.moveTo(x - ux * long, z - uz * long);
        c.quadraticCurveTo(x - (ux * long) / 2 - vx, z - (uz * long) / 2 - vz, x, z);
        c.quadraticCurveTo(x + (ux * long) / 2 - vx, z + (uz * long) / 2 - vz, x + ux * long, z + uz * long);
      }
    c.stroke();
    // shallow water, foam
    c.strokeStyle = evening ? NIGHT_SEA.shallow : COLORS.shallow;
    for (const [wide, alpha] of [
      [3.4, 0.22],
      [2.5, 0.3],
      [1.6, 0.4],
      [0.8, 0.6],
    ]) {
      c.globalAlpha = alpha;
      c.lineWidth = wide;
      c.stroke(paths.foam);
    }
    c.globalAlpha = 0.5;
    const foam = evening ? NIGHT_SEA.foam : COLORS.foam;
    c.strokeStyle = foam;
    c.lineWidth = 0.05;
    c.setLineDash([1.7, 0.5, 0.7, 0.4]);
    c.save();
    c.scale(1.045, 1.045);
    c.stroke(paths.foam);
    c.restore();
    c.setLineDash([]);
    c.fillStyle = foam;
    for (const [x, z, size] of rocks(radius))
      for (const [more, alpha] of [
        [0.34, 0.25],
        [0.1, 0.8],
      ]) {
        c.globalAlpha = alpha;
        c.beginPath();
        c.arc(x, z, size + more, 0, TAU);
        c.fill();
      }
    c.globalAlpha = 1;
    c.fill(paths.foam);
    c.fillStyle = ground(COLORS.sandWet);
    c.fill(paths.wet);
    // the beach and the lawn have a thickness: the same outline again and again, a little higher
    const raise = (
      /** @type {Path2D} */ path,
      /** @type {number} */ from,
      /** @type {number} */ to,
      /** @type {string} */ low,
      /** @type {string} */ high,
    ) => {
      const steps = Math.max(2, Math.ceil(((to - from) * COS_UP * p * dpr) / 1.4));
      for (let i = 0; i < steps; i++) {
        plane(c, from + ((to - from) * i) / steps);
        c.fillStyle = i < steps * 0.4 ? low : high;
        c.fill(path);
      }
      plane(c, to);
    };
    raise(paths.sand, LEVEL.sea, LEVEL.sand, ground(COLORS.sandWet, 0.9), ground(COLORS.sandWet));
    c.fillStyle = ground(COLORS.sand);
    c.fill(paths.sand);
    if (snow) snowOn(c, paths.sand, 0.4);
    // wet sand at the water
    c.save();
    c.clip(paths.sand);
    c.strokeStyle = ground(COLORS.sandWet);
    for (const [wide, alpha] of [
      [0.7, 0.35],
      [0.4, 0.5],
    ]) {
      c.globalAlpha = alpha;
      c.lineWidth = wide;
      c.stroke(paths.sand);
    }
    c.restore();
    // the lawn keeps the sun off a strip of sand
    c.save();
    const lean = LEVEL.grass / SUN[1];
    // the drawn sun turns with the camera
    const [right, near] = [SUN[2] * SIN_A - SUN[0] * COS_A, -SUN[0] * SIN_A - SUN[2] * COS_A];
    c.translate((right * Math.cos(s) + near * Math.sin(s)) * lean, (near * Math.cos(s) - right * Math.sin(s)) * lean);
    c.fillStyle = 'rgba(92,72,70,.28)';
    c.fill(paths.grass);
    c.restore();
    raise(paths.grass, LEVEL.sand, LEVEL.grass, ground(COLORS.soil, 0.86), ground(COLORS.grassSide, 0.86));
    c.fillStyle = ground(COLORS.grass);
    c.fill(paths.grass);
    c.fillStyle = ground(COLORS.grassLight);
    c.fill(paths.tiles);
    if (snow) snowOn(c, paths.grass, 1);
    c.strokeStyle = 'rgba(66,84,40,.5)';
    c.lineWidth = 1.1 / p;
    c.stroke(paths.grass);

    c.setTransform(1, 0, 0, 1, 0, 0);
    const large = model.placed.filter((item) => spanOf(item.thing) > 1).map((item) => middleOf(model.size, item));
    for (const w of wildAround(
      paths.wild,
      large.map(([x, z]) => ({ x, z })),
    )) {
      const seed = w.seed % 6;
      put(
        c,
        shapePicture(`${w.kind}${seed}`, (k) => plant(k, { ...w, x: 0, y: 0, z: 0, seed }), 0, 0.5),
        w.x,
        w.y,
        w.z,
      );
    }
    roads ??= layRoads();
    drawRoads(
      c,
      roads.streets,
      roads.climbing.map(({ plan, cell }) => partOf(plan, cell)),
    );
    c.globalAlpha = 0.27;
    for (const item of model.placed) {
      if (item.thing === 'road') continue;
      const look = lookOf(item);
      const [x, z] = middleOf(model.size, item);
      put(c, shadowPicture(look), x, heightOf(item) + 0.004, z, look.size);
    }
    c.globalAlpha = 1;
    if (evening) drawPools(c);
  };

  // ---- Evening and snow ----
  /** A soft round light of a colour, added to what is there. @type {Map<string, HTMLCanvasElement>} */
  const lamps = new Map();
  const lampOf = (/** @type {number[]} */ [r, g, b]) => {
    const key = [r, g, b].map((v) => Math.round(v * 32)).join();
    let one = lamps.get(key);
    if (!one) {
      one = sheet(64, 64);
      const c = one.getContext('2d');
      const image = c.createImageData(64, 64);
      for (let i = 0; i < 64 * 64; i++) {
        const [x, y] = [((i % 64) - 31.5) / 32, (Math.floor(i / 64) - 31.5) / 32];
        const a = Math.max(0, 1 - x * x - y * y) ** 2;
        image.data.set([r * a * 255, g * a * 255, b * a * 255, 255], i * 4);
      }
      c.putImageData(image, 0, 0);
      lamps.set(key, one);
    }
    return one;
  };
  const isPainted = (/** @type {Look} */ { key, dye }) => {
    for (const mark of MARKS)
      for (const size of SIZES) for (let t = 0; t < 4; t++) if (book.has(`${key}-${dye}-${t}~${mark}|${size}`)) return true;
    return false;
  };
  /** Every light of the town in the world. */
  const eachGlow = (
    /** @type {boolean} */ flat,
    /** @type {(x: number, y: number, z: number, one: import('./things/clay.js').Glow) => void} */ run,
  ) => {
    for (const item of model.placed) {
      if (item.thing === 'road' || !isMade(item)) continue;
      const form = lookOf(item);
      const { glows } = form.shape.solid;
      if (!glows.length || !isPainted(form)) continue; // no light without its house
      const [x, z] = middleOf(model.size, item);
      const [sin, cos] = [Math.sin(form.angle), Math.cos(form.angle)];
      for (const one of glows)
        if (one.flat === flat && !one.beam) run(x + one.x * cos + one.z * sin, heightOf(item) + one.y, z + one.z * cos - one.x * sin, one);
    }
  };
  const drawPools = (/** @type {CanvasRenderingContext2D} */ c) => {
    c.globalCompositeOperation = 'lighter';
    eachGlow(true, (x, y, z, { size, color }) => {
      plane(c, y);
      c.drawImage(lampOf(color), x - size / 2, z - size / 2, size, size);
    });
    c.globalCompositeOperation = 'source-over';
    c.setTransform(1, 0, 0, 1, 0, 0);
  };
  const drawHalos = () => {
    ctx.globalCompositeOperation = 'lighter';
    eachGlow(false, (x, y, z, { size, color }) => {
      const [u, v] = toScreenXY(x, y, z);
      const k = size * perCell() * dpr;
      ctx.drawImage(lampOf(color), u * dpr - k / 2, v * dpr - k / 2, k, k);
    });
    ctx.globalCompositeOperation = 'source-over';
  };
  /** The sea at night: darker far away, stars and the path of the moon on it. */
  const drawNight = (/** @type {CanvasRenderingContext2D} */ c) => {
    const [w, h] = [back.width, back.height];
    const [x, y] = [middleX * dpr, middleY * dpr];
    const far = c.createRadialGradient(x, y, radius * perCell() * dpr, x, y, Math.hypot(w, h) * 0.75);
    far.addColorStop(0, NIGHT_SEA.sea);
    far.addColorStop(1, NIGHT_SEA.deep);
    c.fillStyle = far;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      c.globalAlpha = 0.25 + chance(i, 33) * 0.5;
      c.fillStyle = '#d5e0ff';
      const r = (0.7 + chance(i, 34) * 0.9) * dpr;
      c.beginPath();
      c.ellipse(chance(i, 31) * w, chance(i, 32) * h, r * 1.3, r * 0.8, 0, 0, TAU);
      c.fill();
    }
    const [mx, low] = [w * 0.17, h * 0.62];
    const shine = c.createRadialGradient(mx, h * 0.12, 0, mx, h * 0.12, h * 0.55);
    shine.addColorStop(0, 'rgba(255,241,207,.26)');
    shine.addColorStop(1, 'rgba(255,241,207,0)');
    c.globalAlpha = 1;
    c.fillStyle = shine;
    c.fillRect(0, 0, w, h);
    c.fillStyle = NIGHT_SEA.moon;
    for (let i = 0; i < 70; i++) {
      const t = i / 70;
      const wide = h * (0.035 + 0.1 * t);
      c.globalAlpha = 0.62 * (1 - t) ** 1.2;
      c.beginPath();
      c.ellipse(mx + (chance(i, 41) - 0.5) * wide * 1.5, t * low, wide * (0.25 + chance(i, 42) * 0.75), h * 0.0036, 0, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  };
  /** Snow in drifts, the same as in 3D: a small picture of the whole land. @type {{ land: unknown, evening: boolean, picture: HTMLCanvasElement } | null} */
  let drifts = null;
  const snowOn = (/** @type {CanvasRenderingContext2D} */ c, /** @type {Path2D} */ path, /** @type {number} */ much) => {
    const { size, land } = model;
    if (drifts?.land !== land || drifts.evening !== mood.evening) {
      const fine = 9; // points per cell
      const n = size * fine;
      const one = sheet(n, n);
      const g = one.getContext('2d');
      const image = g.createImageData(n, n);
      const [r, gr, b] = lit(rgb(SNOW), {}, mood);
      for (let i = 0; i < n * n; i++) {
        const [x, z] = [((i % n) + 0.5) / fine - size / 2, (Math.floor(i / n) + 0.5) / fine - size / 2];
        image.data.set([r, gr, b, (0.2 + 0.8 * drift(x, z)) * 255], i * 4);
      }
      g.putImageData(image, 0, 0);
      drifts = { land, evening: mood.evening, picture: one };
    }
    c.save();
    c.clip(path);
    c.globalAlpha = much;
    c.drawImage(drifts.picture, -size / 2, -size / 2, size, size);
    c.restore();
  };

  /** Flakes fall on a glass of their own: the island below is not drawn again for them. @type {HTMLCanvasElement | null} */
  let glass = null;
  let [flakeTimer, fallen] = [0, 0];
  const snowfall = () => {
    clearTimeout(flakeTimer);
    const wants = mood.snow && !calm && !stopped;
    if (!wants) {
      glass?.remove();
      glass = null;
      return;
    }
    if (!glass) {
      glass = Object.assign(sheet(1, 1), { className: 'isl-flakes' });
      glass.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      canvas.after(glass);
    }
    if (resting || document.hidden || performance.now() - touched > STREETS) return; // `wake` goes on with it
    const [w, h] = [Math.round(width), Math.round(height)];
    if (glass.width !== w || glass.height !== h) Object.assign(glass, { width: w, height: h });
    const g = glass.getContext('2d');
    g.clearRect(0, 0, w, h);
    g.fillStyle = mood.evening ? '#dbe6ff' : '#ffffff';
    fallen += 0.033;
    for (let i = 0; i < FLAKES; i++) {
      const near = 0.3 + 0.7 * chance(i, 73) ** 1.6;
      const across = chance(i, 71) + (angle * near) / 5 + Math.sin(fallen * (0.5 + chance(i, 72)) + i) * 0.012;
      const down = chance(i, 72) + fallen * (0.02 + 0.045 * near);
      g.globalAlpha = 0.35 + 0.6 * near;
      g.beginPath();
      g.arc((across - Math.floor(across)) * w, (down - Math.floor(down)) * h, 0.8 + 2 * near * near, 0, TAU);
      g.fill();
    }
    flakeTimer = window.setTimeout(snowfall, 33);
  };

  /** Paints everything that is seen in the light to come, in quiet moments; then the whole island changes at once, softly. */
  const change = (/** @type {IslandMood} */ next) => {
    if (markOf(next) === markOf(coming ?? mood)) return;
    coming = { ...next };
    const mine = coming;
    const asked = new Set();
    for (const item of model.placed) {
      if (item.thing === 'road') continue;
      const look = lookOf(item);
      const key = `${look.key}-${look.dye}-${look.turns}`;
      if (asked.has(key)) continue;
      asked.add(key);
      ask(() => {
        const right = `${key}~${markOf(mine)}|${bucket}`;
        if (coming !== mine || book.has(right)) return;
        const { whole, glass: panes } = look.shape;
        book.set(right, paint({ solid: whole, glass: panes }, look.turns * QUARTER, bucket, { tint: look.tint, up, mood: mine }));
      });
    }
    ask(() => {
      if (coming !== mine || stopped) return;
      coming = null;
      if (!calm && !resting) fade();
      mood = mine;
      groundOld = true;
      snowfall();
      wake();
      ask(prepare);
    });
  };
  /** The old picture lies over the new one and goes away. */
  const fade = () => {
    const old = Object.assign(sheet(canvas.width, canvas.height), { className: 'isl-fade' });
    old.getContext('2d').drawImage(canvas, 0, 0);
    old.style.cssText = `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transition:opacity ${FADE}ms ease-in-out`;
    canvas.after(old);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        old.style.opacity = '0';
      }),
    );
    setTimeout(() => {
      old.width = old.height = 1;
      old.remove();
    }, FADE + 100);
  };

  /** A plate on the cell under the finger or the cursor: a frame = good, a cross = no. */
  const drawPlate = () => {
    if (!shown) return;
    const { cell, ok, thing, reach = 0 } = shown;
    const span = thing ? spanOf(thing) : 1;
    const [x, z] = middleOf(model.size, { thing, ...cell });
    if (reach > 0) {
      plane(ctx, LEVEL.grass);
      ctx.beginPath();
      // a little wider: a house exactly so far away stands inside
      ctx.arc(x, z, reach + 0.42 + (span - 1) / 2, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,.2)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = 0.09;
      ctx.stroke();
    }
    plane(ctx, heightOf(cell) + 0.01);
    const hex = !thing ? '#ffffff' : ok ? COLORS.good : COLORS.bad;
    ctx.beginPath();
    box(ctx, x, z, 0.49 + (span - 1) / 2, 0.17);
    ctx.fillStyle = hex;
    ctx.globalAlpha = thing ? 0.45 : 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = hex;
    ctx.lineWidth = 0.1;
    ctx.stroke();
    if (thing && !ok) {
      ctx.lineCap = 'round';
      ctx.lineWidth = 0.1;
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(x - 0.27 * span, z - 0.27 * s * span);
        ctx.lineTo(x + 0.27 * span, z + 0.27 * s * span);
      }
      ctx.stroke();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };
  /** A picture coloured green or red. */
  const stained = (/** @type {Look} */ look, /** @type {boolean} */ ok) =>
    picture(
      `${ok ? 'good' : 'bad'} ${look.key}-${look.dye}-${look.turns}`,
      (cell) => {
        // in the evening too it is as clear as by day
        const { whole, glass: panes } = look.shape;
        const pic = paint({ solid: whole, glass: panes }, look.turns * QUARTER, cell, { tint: look.tint, up });
        const c = pic.canvas.getContext('2d');
        c.globalCompositeOperation = 'source-atop';
        c.globalAlpha = ok ? 0.3 : 0.55;
        c.fillStyle = ok ? COLORS.good : COLORS.bad;
        c.fillRect(0, 0, pic.canvas.width, pic.canvas.height);
        return pic;
      },
      [],
      DAY,
    );
  const drawHearts = () => {
    for (const { x, y, z, i, t } of love) {
      const at = heartAt(i, t, calm);
      if (!at?.size) continue;
      const [u, v] = toScreenXY(x, y + at.up, z);
      const k = at.size * perCell() * dpr;
      ctx.setTransform(k, 0, 0, k, (u + at.aside * perCell()) * dpr, v * dpr);
      ctx.beginPath();
      ctx.moveTo(0, 0.48);
      ctx.bezierCurveTo(-0.62, 0.05, -0.56, -0.44, -0.26, -0.44);
      ctx.bezierCurveTo(-0.1, -0.44, 0, -0.32, 0, -0.22);
      ctx.bezierCurveTo(0, -0.32, 0.1, -0.44, 0.26, -0.44);
      ctx.bezierCurveTo(0.56, -0.44, 0.62, 0.05, 0, 0.48);
      ctx.closePath();
      ctx.fillStyle = '#ff5d86';
      ctx.fill();
      ctx.lineWidth = 0.07;
      ctx.strokeStyle = '#8c2745';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-0.25, -0.24, 0.1, 0.07, -0.7, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.fill();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  // ---- People and fireworks ----
  /** @type {IslandWalkers | null} */
  let walkers = null;
  const figures = [-1, 0, 1].map((step) => person(step));
  const clothes = Array.from({ length: FOLK }, (_, i) => wearOf(i, me).map((hex) => [...rgb(hex)]));
  const personPicture = (/** @type {number} */ who, /** @type {number} */ way, /** @type {number} */ step) => {
    const side = ((Math.round(((way - angle * QUARTER) / TAU) * 8) % 8) + 8) % 8;
    return picture(`person ${who} ${side} ${step}`, (cell, now) =>
      paint({ solid: figures[step + 1] }, (side / 8) * TAU, cell, { wear: clothes[who], ink: 0.7, up, mood: now }),
    );
  };
  let show = -1; // ms since the fireworks began; -1 = none
  const spark = { x: 0, y: 0, z: 0, size: 0, color: 0 };
  const drawSparks = () => {
    for (let i = 0; i < SHOW; i++) {
      sparkAt(i, show, radius, calm, spark);
      if (spark.size <= 0) continue;
      const [u, v] = toScreenXY(spark.x, spark.y, spark.z);
      const k = spark.size * perCell() * dpr * 0.5;
      ctx.beginPath();
      for (let p = 0; p < 8; p++) {
        const r = p % 2 ? k * 0.32 : k;
        ctx.lineTo(u * dpr + Math.sin((p / 8) * TAU) * r, v * dpr + Math.cos((p / 8) * TAU) * r);
      }
      ctx.closePath();
      ctx.fillStyle = SPARK_COLORS[spark.color];
      ctx.fill();
    }
  };

  let calls = 0;
  const draw = () => {
    drawing++;
    missing = false;
    budget = 28;
    const px = perCell() * dpr;
    bucket = SIZES.find((size) => size >= px * 0.92) ?? SIZES[SIZES.length - 1];
    if (groundOld) {
      groundOld = false;
      painted = drawing;
      drawGround();
    }
    calls = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    drawPlate();
    const [s, c] = [Math.sin(around()), Math.cos(around())];
    /** @type {{ near: number, run: () => void }[]} */
    const list = [];
    for (const item of model.placed) {
      if (item.thing === 'road') continue;
      const [x, z] = middleOf(model.size, item);
      list.push({
        near: x * s + z * c,
        run: () => {
          const look = lookOf(item);
          const t = bounce.get(item.id);
          const [lift, wide, tall] = t === undefined ? [0, 1, 1] : hop(t / BOUNCE);
          put(ctx, thingPicture(look), x, heightOf(item) + lift, z, look.size, wide, tall);
        },
      });
    }
    rocks(radius).forEach(([x, z, size], i) => {
      list.push({
        near: x * s + z * c,
        run: () =>
          put(
            ctx,
            shapePicture(`rock${i}`, (k) => rock(k, size, i)),
            x,
            LEVEL.sea,
            z,
          ),
      });
    });
    const at = -0.73; // the boat waits here
    const [bx, bz] = [Math.sin(at) * (radius + 3.1), Math.cos(at) * (radius + 3.1)];
    list.push({
      near: bx * s + bz * c,
      run: () => put(ctx, shapePicture(`boat${quarter()}`, boat, at + Math.PI - quarter() * QUARTER), bx, LEVEL.sea, bz),
    });
    if (shown?.thing) {
      const { cell, thing, turn = 0, ok = false, id } = shown;
      const [x, z] = middleOf(model.size, { thing, ...cell });
      // over the things that stand there, not inside them
      const span = spanOf(thing);
      let base = 0;
      for (const item of model.placed) {
        const [dx, dy, wide] = [item.x - cell.x, item.y - cell.y, spanOf(item.thing)];
        if (dx > -wide && dx < span && dy > -wide && dy < span)
          base = Math.max(base, 0.1, shapeOf(item.thing, variant(item).look).solid.height);
      }
      const lift = (thing === 'road' ? 0.012 : thing === 'bridge' ? 0.04 : 0.1) + base;
      list.push({
        near: x * s + z * c + 0.01,
        run: () => {
          ctx.globalAlpha = 0.88;
          if (thing === 'road') drawRoads(ctx, [], [partOf(planOf(roadCells(), cell, 0.17), cell, lift)], ok ? COLORS.good : COLORS.bad);
          else put(ctx, stained(seen4(formOf({ thing, id, turn }, armsOf(cell))), ok), x, heightOf(cell) + lift, z);
          ctx.globalAlpha = 1;
        },
      });
    }
    if (walkers) {
      const { people } = walkers;
      for (let i = 0; i < Math.min(FOLK, people.length); i++) {
        const one = people[i];
        const [x, z] = [toWorld(model.size, one.x), toWorld(model.size, one.y)];
        const [cx, cy] = [Math.round(one.x), Math.round(one.y)];
        const lane = laneOf(cx, cy);
        const y = LEVEL[landOf(cx, cy) ?? 'sea'] + (lane ? laneHeight(lane, one.x - cx, one.y - cy) : 0);
        list.push({
          near: x * s + z * c + 0.02,
          run: () => {
            plane(ctx, y);
            ctx.beginPath();
            ctx.arc(x, z, 0.1, 0, TAU);
            ctx.fillStyle = 'rgba(36,64,92,.22)';
            ctx.fill();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            const swing = calm ? 0 : Math.sin(one.at * STRIDE);
            put(
              ctx,
              personPicture(whoIs(one.look, i), one.angle, swing > 0.4 ? 1 : swing < -0.4 ? -1 : 0),
              x,
              y + Math.abs(swing) * 0.02,
              z,
            );
          },
        });
      }
    }
    list.sort((a, b) => a.near - b.near);
    for (const { run } of list) run();
    calls = list.length + 1;
    if (mood.evening) drawHalos();
    if (love.length) drawHearts();
    if (show >= 0) drawSparks();
    const now = [angle, perCell(), panX, panZ, width, height, middleX, middleY, up, model.size].join();
    if (now !== seen && ready) onCamera?.();
    seen = now;
  };

  // ---- Time ----
  const STREETS = 60_000; // ms without a touch: people stop too
  let touched = performance.now();
  let idle = true; // nothing moves but people
  let [timer, lastWalk] = [0, 0];
  const wake = () => {
    const slept = performance.now() - touched > STREETS;
    touched = performance.now();
    idle = false;
    run();
    if (slept && glass) snowfall();
  };
  const run = () => {
    if (!frameId && !stopped && !resting && !document.hidden) frameId = requestAnimationFrame(frame);
  };
  const frame = (/** @type {number} */ now) => {
    frameId = 0;
    const ms = lastTime ? now - lastTime : 0;
    const step = Math.min(50, ms || 16);
    let busy = false;
    const strolling = !!walkers && !calm && now - touched < STREETS;
    if (strolling) walkers.step(lastWalk ? Math.min(250, now - lastWalk) : 16);
    lastWalk = strolling ? now : 0;
    if (show >= 0) {
      show += step;
      if (show > showLength(calm)) show = -1;
      busy = true;
    }
    if (spinning) {
      spun += step;
      if (spun > SPIN) {
        spun -= SPIN;
        goal += 1;
      }
      busy = groundOld = true;
    }
    if (!dragging && angle !== goal) {
      angle += (goal - angle) * (calm ? 1 : 1 - Math.exp(-step / 75));
      if (Math.abs(goal - angle) < 0.004) angle = goal;
      busy = groundOld = true;
    }
    if (zoom !== zoomTo) {
      zoom += (zoomTo - zoom) * (calm ? 1 : 1 - Math.exp(-step / 70));
      if (Math.abs(zoomTo / zoom - 1) < 0.003) zoom = zoomTo;
      busy = groundOld = true;
    }
    if (homing) {
      const k = calm ? 1 : 1 - Math.exp(-step / 75);
      panX -= panX * k;
      panZ -= panZ * k;
      if (Math.hypot(panX, panZ) < 0.01) [panX, panZ, homing] = [0, 0, false];
      busy = groundOld = true;
    }
    for (const [id, t] of bounce) {
      if (t + step >= BOUNCE) bounce.delete(id);
      else bounce.set(id, t + step);
      busy = true;
    }
    for (let k = love.length - 1; k >= 0; k--) {
      love[k].t += step;
      if (!heartAt(love[k].i, love[k].t, calm)) love.splice(k, 1);
      busy = true;
    }
    draw();
    if (ms) onFrame?.(ms);
    // the time of a frame counts only when the one before it was drawn too
    lastTime = busy ? now : 0;
    idle = !busy;
    if (busy) run();
    else if (strolling) {
      // people alone need fewer pictures a second: the battery thanks
      clearTimeout(timer);
      timer = window.setTimeout(run, 30);
    }
  };

  // ---- Camera ----
  const limits = () => [Math.min(1, 26 / fit), Math.max(1.6, 150 / fit)];
  const hold = () => {
    const reach = Math.max(0, radius - (radius * 0.55) / Math.max(1, zoom)) * clamp(zoom - 0.7, 0, 1);
    const far = Math.hypot(panX, panZ);
    if (far > reach) {
      panX *= reach / far || 0;
      panZ *= reach / far || 0;
    }
    groundOld = true;
  };
  /** Nothing while the page hides the island: it keeps its size. */
  const measure = () => {
    if (!root.clientWidth || !root.clientHeight || (resting && ready)) return;
    const css = getComputedStyle(root);
    const [l, r, t, b] = [css.paddingLeft, css.paddingRight, css.paddingTop, css.paddingBottom].map(Number.parseFloat);
    width = root.clientWidth;
    height = root.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = back.width = Math.round(width * dpr);
    canvas.height = back.height = Math.round(height * dpr);
    const [w, h] = [Math.max(80, width - l - r), Math.max(80, height - t - b)];
    middleX = l + w / 2;
    if (tilt(w, h) !== up) {
      up = tilt(w, h);
      [SIN_UP, COS_UP] = [Math.sin(up), Math.cos(up)];
      book.clear();
      wanted.clear();
      jobs = [];
    }
    // a tall thing at the far side needs some sky
    fit = Math.min(w / (radius * 2 + 0.6), h / (radius * 2 * SIN_UP + 0.9));
    middleY = t + h / 2 + fit * 0.2;
    groundOld = true;
    draw();
  };

  // ---- Fingers ----
  let dragging = false;
  let hoverKey = '';
  const point = (/** @type {IslandCell | null} */ cell) => {
    const key = cell ? `${cell.x},${cell.y}` : '';
    if (key === hoverKey) return;
    hoverKey = key;
    onHover(cell);
  };
  const letGo = gestures(canvas, {
    grab() {
      homing = false;
    },
    drag(dx, dy) {
      dragging = true;
      // the near shore goes with the finger
      angle -= dx / (radius * 0.8 * perCell()) / QUARTER;
      groundOld = true;
      wake();
    },
    drop(vx) {
      if (!dragging) return;
      dragging = false;
      goal = Math.round(angle - clamp(vx * 0.35, -0.6, 0.6));
      groundOld = true;
      wake();
    },
    pinch(k, x, y, dx, dy) {
      homing = false;
      const box = canvas.getBoundingClientRect();
      const [px, py] = [x - box.left, y - box.top];
      const before = toGround(px - dx, py - dy, 0);
      const [low, high] = limits();
      zoom = zoomTo = clamp(zoom * k, low, high);
      const after = toGround(px, py, 0);
      panX += before[0] - after[0];
      panZ += before[1] - after[1];
      hold();
      wake();
    },
    tap(x, y) {
      const cell = pickAt(x, y);
      if (cell) onPick(cell);
    },
    hover: (x, y) => point(pickAt(x, y)),
    leave: () => point(null),
  });

  const watcher = new ResizeObserver(measure);
  const onHidden = () => {
    lastTime = 0;
    if (document.hidden) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    } else {
      wake();
      snowfall();
    }
  };
  document.addEventListener('visibilitychange', onHidden);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const onMotion = () => {
    calm = motion.matches;
    snowfall();
  };
  motion.addEventListener?.('change', onMotion);

  survey();
  measure();
  watcher.observe(root);

  /** The other quarters, so that the first turn is smooth. */
  const prepare = () => {
    budget = 0; // only into the queue
    const asked = new Set();
    for (const item of model.placed) {
      if (item.thing === 'road') continue;
      const look = lookOf(item);
      for (let k = 1; k < 4; k++) {
        const other = turnedTo(look, (look.turns + k) % 4);
        const key = `${other.key}-${other.dye}-${other.turns}`;
        if (asked.has(key)) continue;
        asked.add(key);
        // the side that is seen now stands in for them, so this only puts them in the queue
        for (const paintIt of [thingPicture, shadowPicture]) paintIt(other);
      }
    }
  };
  ask(prepare); // after everything that is seen
  ready = true;
  snowfall();

  return {
    kind: '2d',
    update(next) {
      const old = model;
      model = next;
      roads = null;
      ways = null;
      lanes = null;
      forms.clear();
      if (old.size !== next.size || (old.land !== next.land && old.land.join() !== next.land.join())) {
        // the middle stays the middle: the camera goes back until the whole new island is seen
        const before = perCell();
        survey();
        measure();
        zoomTo = 1;
        zoom = calm ? 1 : before / fit;
        homing = true;
        ask(prepare);
      }
      if (!calm) {
        const before = new Map(old.placed.map((item) => [item.id, item]));
        const same = (/** @type {number} */ a, /** @type {number} */ b) => toWorld(old.size, a) === toWorld(next.size, b);
        for (const item of next.placed) {
          const was = before.get(item.id);
          if (!isWay(item.thing) && !(was && same(was.x, item.x) && same(was.y, item.y) && was.turn === item.turn)) bounce.set(item.id, 0);
        }
      }
      groundOld = true;
      wake();
    },
    /** `id` = which of these things it is: a house in hand has the look it will have on the island. */
    ghost(cell, thing, turn, ok, reach, id) {
      holding = !!thing;
      aside = thing ? (spanOf(thing) - 1) * 0.3 : 0;
      shown = cell ? { cell, thing, turn, ok, reach, id } : null;
      wake();
    },
    turn(direction) {
      goal = Math.round(goal) + direction;
      wake();
    },
    zoom(direction) {
      const [low, high] = limits();
      zoomTo = clamp(zoomTo * (direction > 0 ? 1.3 : 1 / 1.3), low, high);
      if (direction < 0 && zoomTo <= 1) homing = true;
      wake();
    },
    home() {
      zoomTo = 1;
      goal = Math.round(goal / 4) * 4;
      homing = true;
      wake();
    },
    setQuality() {},
    spin(on) {
      spinning = on;
      spun = 0;
      wake();
    },
    info: () => ({ gpu: '', dpr, calls, triangles: 0 }),
    destroy() {
      stopped = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timer);
      clearTimeout(flakeTimer);
      glass?.remove();
      if (quiet) (window.cancelIdleCallback || window.clearTimeout)(quiet);
      jobs = [];
      book.clear();
      letGo();
      watcher.disconnect();
      document.removeEventListener('visibilitychange', onHidden);
      motion.removeEventListener?.('change', onMotion);
      canvas.width = back.width = 1; // iPad Safari keeps the memory of a removed canvas for a while
      canvas.remove();
    },
    cellAt,
    screenOf(cell, above = 0) {
      const box = canvas.getBoundingClientRect();
      const [u, v] = middleOf(model.size, standsOn(cell) ?? cell);
      const [x, y] = toScreenXY(u, heightOf(cell) + above, v);
      return { x: box.left + x, y: box.top + y };
    },
    facing: () => /** @type {0 | 1 | 2 | 3} */ (quarter()),
    still: () => resting || (idle && !missing && !coming),
    rest(on) {
      if (resting === on) return;
      resting = on;
      lastTime = 0;
      cancelAnimationFrame(frameId);
      frameId = 0;
      if (on) return;
      measure(); // draws at once
      snowfall();
      if (jobs.length) quiet ||= later(work);
      wake();
    },
    cheer(cell) {
      const item = standsOn(cell);
      const high = item ? shapeOf(item.thing, variant(item).look).solid.height : 0.2;
      const [x, z] = middleOf(model.size, item ?? cell);
      const y = heightOf(cell) + high;
      for (let i = 0; i < (calm ? 1 : HEARTS); i++) love.push({ x, y, z, i, t: 0 });
      // the thing is glad too: it is squeezed and stands again
      if (item && !isWay(item.thing) && !calm) bounce.set(item.id, BOUNCE * 0.38);
      wake();
    },
    people(next) {
      walkers = next;
      wake();
    },
    mood: change,
    fireworks() {
      show = 0;
      wake();
    },
  };
};
