// The people in the streets: how many, how the player's own figure looks. How they walk is walkers.js (pure), how they are drawn is the views'.
// @ts-check

import { DEFAULT_LOOK, playerColors } from '../../home/pupil.js';
import { createWalkers, populationOf } from './walkers.js';

/** The colours of the player's figure: the shirt and the look of the profile. A guest gets a blue one. */
export const playerLook = () => {
  const { user } = KF.auth;
  const kit = KFKit.parse(user?.avatar ?? 'k:plain:blue:white:1', user ?? undefined);
  const { c1, c2, ha, fa } = playerColors(kit, KFKit.parseLook(KF.look) ?? DEFAULT_LOOK);
  return { shirt: /** @type {[string, string]} */ ([c1, c2]), hair: ha, skin: fa };
};

/** @param {IslandModel} model */
export const createPeople = (model) => {
  const walkers = createWalkers({ model, count: 0, seed: 1 });
  return {
    walkers,
    /**
     * After every change of the island: every need that is met brings one more person.
     * @param {IslandModel} next @param {number} level @param {IslandCell} [home] where the new ones come out
     */
    update(next, level, home) {
      walkers.update(next, populationOf(next, level), home);
    },
    show(/** @type {IslandView} */ view) {
      view.people?.(walkers);
    },
  };
};
