// Pictures of the pupil for the profile: the same drawing as in the school (home/pupil.js), nothing is copied here.
// profile.js loads this module with import(); without it the profile works, only the pictures of the pupil are missing.
import { Pixels } from '../home/pixel.js';
import { drawPortrait, drawPupil, HAIR_COLORS, playerColors, SKIN_TONES, usableKit, usableLook } from '../home/pupil.js';

/** Hair and skin colours of the swatches. */
export const hairHex = (/** @type {string} */ id) => HAIR_COLORS[id]?.[0] || '';
export const skinHex = (/** @type {string} */ id) => SKIN_TONES[id]?.[0] || '';

/**
 * A canvas of `w` × `h` scene pixels; its size on the page = --w × --s (the scale, set by the styles).
 * @param {number} w @param {number} h @param {KFKit} kit @param {SchoolLook} look
 * @param {(g: Pixels, kit: KFKit, look: SchoolLook) => void} draw
 */
const picture = (w, h, kit, look, draw) => {
  const g = new Pixels(w, h);
  const [k, l] = [usableKit(kit), usableLook(look)];
  draw(g, k, l);
  const canvas = g.toCanvas({ colors: playerColors(k, l) });
  canvas.className = 'px';
  canvas.style.setProperty('--w', String(w));
  canvas.style.setProperty('--h', String(h));
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
};

/** The whole pupil. `step`: 0 = stands and looks at us, 1–4 = walks to the right as in the school. */
export const pupil = (/** @type {KFKit} */ kit, /** @type {SchoolLook} */ look, step = 0) =>
  picture(28, 34, kit, look, (g, k, l) => drawPupil(g, 14, 33, k, l, step ? 'side' : 'front', step));

/** Head and shoulders for the choices. */
export const head = (/** @type {KFKit} */ kit, /** @type {SchoolLook} */ look) =>
  picture(24, 23, kit, look, (g, k, l) => drawPupil(g, 12, 32, k, l, 'front', 0));

/** The portrait of the school's header. */
export const portrait = (/** @type {KFKit} */ kit, /** @type {SchoolLook} */ look) =>
  picture(34, 34, kit, look, (g, k, l) => drawPortrait(g, 0, 0, k, l));
