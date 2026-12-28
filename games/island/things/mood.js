// Evening and snow: the light, and where the snow lies on the lawn. The same numbers for both views. Pure.
// @ts-check

import { LIGHT, mix, rgb } from './clay.js';

/** @typedef {{ sun: number[], sunPower: number, sky: number[], ground: number[], skyPower: number }} Light colours sRGB 0 … 1 */

/** The moon stands where the sun stood: no shadow has to be painted again. @type {Light} */
const NIGHT = {
  sun: [...rgb('#c9d6ff')],
  sunPower: 1.08,
  sky: [...rgb('#8aa6f2')],
  ground: [...rgb('#6a6cae')],
  skyPower: 1.3,
};
/** @type {Light} */
const DAY = {
  sun: [...rgb(LIGHT.sunColor)],
  sunPower: LIGHT.sunPower,
  sky: [...rgb(LIGHT.sky)],
  ground: [...rgb(LIGHT.ground)],
  skyPower: LIGHT.skyPower,
};
/** evening = 0 … 1 @returns {Light} */
export const lightOf = (/** @type {number} */ evening) => {
  if (!evening) return DAY;
  if (evening === 1) return NIGHT;
  const between = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a.map((v, i) => mix(v, b[i], evening));
  return {
    sun: between(DAY.sun, NIGHT.sun),
    sunPower: mix(DAY.sunPower, NIGHT.sunPower, evening),
    sky: between(DAY.sky, NIGHT.sky),
    ground: between(DAY.ground, NIGHT.ground),
    skyPower: mix(DAY.skyPower, NIGHT.skyPower, evening),
  };
};

/** A lit window, and snow. */
export const WARM = '#ffc25c';
export const SNOW = '#eef4ff';
/** The sea in the evening. */
export const NIGHT_SEA = { shallow: '#3a7fb0', sea: '#234a92', deep: '#1a3377', foam: '#a9c4f2', moon: '#fff1cf' };

/** Where the snow stays on the lawn: 0 = green, 1 = white. The 3D island has the same sum in its shader (DRIFT). */
export const drift = (/** @type {number} */ x, /** @type {number} */ z) => {
  const n =
    Math.sin(x * 1.1 + Math.sin(z * 0.8) * 1.3) * Math.sin(z * 1.25 + Math.sin(x * 0.6 + 2) * 1.2) +
    0.35 * Math.sin(x * 3.1 + z * 2.3) * Math.sin(z * 3.7 - x * 1.2);
  const t = Math.max(0, Math.min(1, (n + 0.32) / 0.4));
  return t * t * (3 - 2 * t);
};
export const DRIFT = `float drift(vec2 p) {
  float n = sin(p.x * 1.1 + sin(p.y * 0.8) * 1.3) * sin(p.y * 1.25 + sin(p.x * 0.6 + 2.0) * 1.2)
    + 0.35 * sin(p.x * 3.1 + p.y * 2.3) * sin(p.y * 3.7 - p.x * 1.2);
  return smoothstep(-0.32, 0.08, n);
}`;
