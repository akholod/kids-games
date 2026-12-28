// Fireworks: where every spark is at every moment, the same for both views. Pure, and nothing is made anew per spark.
// @ts-check

import { chance } from './clay.js';

const SHELLS = 9;
const SPARKS = 34; // of one shell
const [EVERY, RISE, BURST] = [270, 620, 1150]; // ms
const STILL = 1500; // ms of the picture for those who want no motion
const STARS = 16;

/** Sparks that may be seen at once. */
export const SHOW = SHELLS * SPARKS;
/** ms */
export const showLength = (/** @type {boolean} */ calm) => (calm ? STILL : (SHELLS - 1) * EVERY + RISE + BURST);
export const SPARK_COLORS = ['#ffd23f', '#ff5d86', '#5fd3ff', '#ffffff', '#a78bff', '#7be36a', '#ff8a3d'];

/**
 * @param {number} i number of the spark, 0 … SHOW - 1 @param {number} t ms since the start @param {number} radius of the island
 * @param {boolean} calm one still picture @param {{ x: number, y: number, z: number, size: number, color: number }} out size 0 = not seen
 */
export const sparkAt = (i, t, radius, calm, out) => {
  out.size = 0;
  if (calm) {
    if (i >= STARS || t > STILL) return;
    const a = i * 2.4;
    const r = radius * 0.75 * Math.sqrt((i + 0.5) / STARS);
    out.x = Math.sin(a) * r;
    out.z = Math.cos(a) * r;
    out.y = 1.9 + chance(i, 5) * 1.3;
    out.size = (0.55 + chance(i, 6) * 0.4) * Math.max(1, radius / 8);
    out.color = i % SPARK_COLORS.length;
    return;
  }
  const shell = Math.floor(i / SPARKS);
  const k = i % SPARKS;
  const time = t - shell * EVERY;
  if (time < 0 || time > RISE + BURST) return;
  const wide = Math.max(1, radius / 8);
  const [a, r] = [shell * 2.4 + 0.6, radius * (0.15 + 0.5 * chance(shell, 1))];
  const top = (2.3 + chance(shell, 2) * 1.4) * wide;
  out.x = Math.sin(a) * r;
  out.z = Math.cos(a) * r;
  if (time < RISE) {
    // going up: a head and a short tail
    if (k > 4) return;
    const u = Math.max(0, time / RISE - k * 0.045);
    out.y = top * (1 - (1 - u) * (1 - u));
    out.size = (0.3 - k * 0.045) * wide;
    out.color = 0;
    return;
  }
  const u = (time - RISE) / BURST;
  // evenly over a ball
  const up = 1 - (2 * (k + 0.5)) / SPARKS;
  const side = Math.sqrt(1 - up * up);
  const far = (1.75 + 0.6 * chance(shell, 3)) * wide * (1 - (1 - u) ** 3);
  out.x += Math.cos(k * 2.39996) * side * far;
  out.z += Math.sin(k * 2.39996) * side * far;
  out.y = top + up * far - 0.9 * wide * u * u;
  // small while they are still close together
  out.size = 0.42 * wide * Math.min(1, 0.25 + u * 3.5, (1 - u) * 1.9) * (0.8 + 0.4 * Math.sin(k * 3 + time * 0.03));
  out.color = k % 4 ? shell % SPARK_COLORS.length : (shell + 2) % SPARK_COLORS.length;
};
