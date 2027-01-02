// The discoveries of the workshop: what a child finds out by trying. Every one pays once for ever, so nothing can be farmed. Pure.
// Saved as KF.gameData('workshop') = { found: { 'torch.build': 1, … } }: marks, never counters (the sync adds numbers up).
// @ts-check

/** @typedef {import('./torch.js').Circuit} Circuit */
/** @typedef {import('./torch.js').Torch} Torch */
/** @typedef {'current' | 'apart' | 'build' | 'wide' | 'loose' | 'flipped' | 'short' | 'water'} FindId */

/** In the order of the journal, with the coins they pay. @type {Readonly<Record<FindId, number>>} */
export const FINDS = { current: 2, apart: 2, build: 5, wide: 2, loose: 2, flipped: 2, short: 2, water: 2 };
export const FIND_IDS = /** @type {FindId[]} */ (Object.keys(FINDS));
const KEY = (/** @type {FindId} */ id) => `torch.${id}`;

/** @param {any} data what KF.gameData gives */
export const isFound = (data, /** @type {FindId} */ id) => !!data?.found?.[KEY(id)];
export const foundCount = (/** @type {any} */ data) => FIND_IDS.filter((id) => isFound(data, id)).length;
/**
 * The save with these discoveries in it; other things in it stay. A mark that is there is never written again: after a merge it may be 2,
 * and 1 over 2 would be one less for the next merge.
 * @param {any} data @param {FindId[]} ids
 */
export const withFound = (data, ids) => ({
  ...data,
  found: { ...data?.found, ...Object.fromEntries(ids.filter((id) => !isFound(data, id)).map((id) => [KEY(id), 1])) },
});

/** Causes that are a discovery when the child has found them; a missing part is none. @type {readonly string[]} */
const CAUSES = ['loose', 'flipped', 'short'];

/**
 * Remembers why the pressed torch was dark. The cause counts when it was shown, or when the child has mended it without help and it shines.
 */
export const createDetective = () => {
  /** @type {Set<FindId>} */
  const open = new Set();
  return {
    /** The torch is switched on and dark. @param {Circuit} c */
    dark(c) {
      for (const { why } of c.breaks) if (CAUSES.includes(why)) open.add(/** @type {FindId} */ (why));
    },
    /** This cause was shown. @param {string} why @returns {FindId[]} */
    shown: (why) => (open.delete(/** @type {FindId} */ (why)) ? [/** @type {FindId} */ (why)] : []),
    /** It shines again: all of them are mended. @returns {FindId[]} */
    solved() {
      const all = [...open];
      open.clear();
      return all;
    },
  };
};
