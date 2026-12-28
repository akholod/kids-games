// The people of the town: one small round figure with a big head, and what everybody wears. Pure.
// @ts-check

import { clay } from './clay.js';

/** @typedef {import('./clay.js').P3} P3 */

/** Parts whose colour belongs to the one person (`dye` of the shape). */
export const [SHIRT, TRIM, SKIN, HAIR, LEGS] = [1, 2, 3, 4, 5];
/** Colours of one person, in the order of the parts. */
export const PARTS = 5;
/** So many different people; number 0 is the player. */
export const FOLK = 24;
/** Steps: this times the cells walked is the angle of the swing. */
export const STRIDE = 17;
/** Which of the FOLK it is. There are few looks among the walkers, so their place in the row makes them different. */
export const whoIs = (/** @type {number} */ look, /** @type {number} */ i) => (look ? 1 + ((look - 1 + i * 6) % (FOLK - 1)) : 0);

/**
 * Feet at y = 0, looking along +z. `step` = legs and arms apart, -1 … 1 (the drawn island); in 3D the card moves them: `sway` = how far a
 * corner goes along z at a full step.
 */
export const person = (step = 0) => {
  const c = clay();
  const white = '#ffffff';
  const swing = (/** @type {number} */ side, /** @type {number} */ top, /** @type {number} */ low, /** @type {number} */ far) =>
    /** @type {(y: number) => number} */ ((y) => side * far * Math.max(0, Math.min(1, (top - y) / (top - low))));
  for (const side of [-1, 1]) {
    // a leg with a shoe
    const leg = swing(side, 0.12, 0, 0.055);
    c.windy(leg, () => {
      c.at({ x: side * 0.032, z: leg(0.03) * step }, () => {
        c.at({ y: 0.02 }, () => c.dyed(() => c.slab(0.042, 0.1, 0.046, white), LEGS));
        c.at({ z: 0.008 }, () => c.slab(0.048, 0.024, 0.07, '#4b4358'));
      });
    });
    // an arm: the other way round
    const arm = swing(-side, 0.2, 0.1, 0.05);
    c.windy(arm, () => {
      c.at({ x: side * 0.074, z: arm(0.12) * step, rz: side * 0.16 }, () => {
        c.at({ y: 0.128 }, () => c.dyed(() => c.slab(0.034, 0.075, 0.038, white), SHIRT));
        c.at({ y: 0.1 }, () => c.dyed(() => c.slab(0.03, 0.03, 0.034, white), SKIN));
      });
    });
  }
  c.at({ y: 0.095 }, () => {
    c.dyed(
      () =>
        c.lathe(
          [
            [0.052, 0],
            [0.062, 0.025],
            [0.058, 0.055],
          ],
          8,
          white,
        ),
      SHIRT,
    );
    // the second colour of the shirt: a band
    c.dyed(
      () =>
        c.lathe(
          [
            [0.0585, 0.055],
            [0.0545, 0.08],
          ],
          8,
          white,
        ),
      TRIM,
    );
    c.dyed(
      () =>
        c.lathe(
          [
            [0.054, 0.08],
            [0.036, 0.112],
          ],
          8,
          white,
        ),
      SHIRT,
    );
  });
  c.at({ y: 0.272 }, () => {
    c.dyed(() => c.blob(0.082, 1, white), SKIN);
    // hair: a cap over the head, lower behind
    c.at({ y: 0.012, z: -0.014, rx: -0.34 }, () =>
      c.dyed(
        () =>
          c.lathe(
            [
              [0.086, 0],
              [0.081, 0.036],
              [0.054, 0.068],
              [0, 0.082],
            ],
            9,
            white,
            { soft: true },
          ),
        HAIR,
      ),
    );
    for (const side of [-1, 1])
      c.at({ x: side * 0.03, y: 0.0, z: 0.077 }, () =>
        c.line(
          [
            [0, -0.006],
            [0, 0.006],
          ],
          0.017,
          '#3b3346',
        ),
      );
  });
  return c.done();
};

const SHIRTS = ['#e8574c', '#ffd23f', '#3b83d6', '#ff8a3d', '#8a5fd0', '#2fa99a', '#ffffff', '#ff7fa5', '#6cc04a', '#34507a'];
const SKINS = ['#f7cfa8', '#eab48a', '#c98a5e', '#8d5a3c', '#fadcc0'];
const HAIRS = ['#5b3a24', '#2f2a33', '#d9a441', '#a4552f', '#8f8a94', '#7a4b2f'];
const TROUSERS = ['#3f5a86', '#5b4a63', '#8a6a52', '#2f6b5e', '#a24d5c'];

/** Hex colours of a person: shirt, second colour of the shirt, skin, hair, legs. The player wears their own. */
export const wearOf = (
  /** @type {number} */ look,
  /** @type {{ shirt: [string, string], hair: string, skin: string } | null} */ me = null,
) => {
  const n = look % FOLK;
  if (!n && me) return [me.shirt[0], me.shirt[1], me.skin, me.hair, '#3f5a86'];
  const shirt = SHIRTS[(n * 3) % SHIRTS.length];
  return [
    shirt,
    n % 3 ? shirt : SHIRTS[(n * 3 + 4) % SHIRTS.length],
    SKINS[(n * 2 + Math.floor(n / 5)) % SKINS.length],
    HAIRS[(n * 5 + Math.floor(n / 6)) % HAIRS.length],
    TROUSERS[(n + Math.floor(n / 5)) % TROUSERS.length],
  ];
};
