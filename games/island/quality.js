// Quality of the 3D island from frame times. Pure: no DOM, no clock — the time is the sum of the frames.
// It must never go up and down for ever: a level left because it was too slow stays closed, and every "lowering did not help"
// leaves a lower target than the one before. Types: types/island.d.ts

const WINDOW = 1000; // ms of frame time
const LONG_FRAME = 250; // one or two: a hidden tab or loading; more in a row: a really slow device
const SLOW = 40; // fps
const GOOD = 55;
const HOPELESS = 20; // no screen or power saving is this slow

/** @param {{ start?: IslandQuality; max?: IslandQuality }} [options] @returns {IslandGovernor} */
export const createGovernor = ({ start = 2, max = 3 } = {}) => {
  let quality = /** @type {IslandQuality} */ (Math.min(start, max));
  let ceiling = max; // the best level that was not left as too slow
  let target = 0; // fps of the screen's own limit; 0 = none found
  let fps = 0;
  let gaveUp = false;
  let time = 0;
  let frames = 0;
  let long = 0; // frames over LONG_FRAME in a row
  let skip = false;
  let slow = 0;
  let good = 0;
  let hopeless = 0;
  /** Levels down being checked against the rate before the first one.
   * @type {{ before: number; from: IslandQuality; ceiling: IslandQuality; rates: number[] } | null} */
  let trial = null;
  let previous = 0; // rate of the window before

  const change = (/** @type {number} */ to) => {
    quality = /** @type {IslandQuality} */ (to);
    skip = true;
    slow = good = hopeless = 0;
    return quality;
  };

  const down = () => {
    ceiling = /** @type {IslandQuality} */ (quality - 1);
    return change(ceiling);
  };

  /** One full window. @returns {IslandQuality | null} */
  const judge = (/** @type {number} */ rate) => {
    hopeless = quality === 0 && rate < HOPELESS ? hopeless + 1 : 0;
    if (hopeless >= 3) gaveUp = true;

    if (trial) {
      trial.rates.push(rate);
      if (trial.rates.length < 2) return null;
      const { before, from, ceiling: old, rates } = trial;
      const after = (rates[0] + rates[1]) / 2;
      const helped = after >= before * 1.15;
      // Two neighbour levels may cost the same: one more step before judging.
      if (!helped && quality === from - 1 && quality > 0) {
        trial.rates = [];
        return down();
      }
      trial = null;
      if (helped || after < HOPELESS) return null;
      // Drawing less did not help: the screen is the limit.
      target = after;
      ceiling = old;
      return change(from);
    }

    slow = rate < (target ? target * 0.8 : SLOW) ? slow + 1 : 0;
    good = rate >= (target ? target * 0.95 : GOOD) ? good + 1 : 0;
    if (slow >= 2 && quality > 0) {
      trial = { before: (previous + rate) / 2, from: quality, ceiling, rates: [] };
      return down();
    }
    if (good >= 10 && quality < ceiling) return change(quality + 1);
    return null;
  };

  return {
    get quality() {
      return quality;
    },
    get gaveUp() {
      return gaveUp;
    },
    get fps() {
      return fps;
    },
    frame(ms) {
      long = ms > LONG_FRAME ? long + 1 : 0;
      if (long === 1 || long === 2) {
        time = frames = 0;
        return null;
      }
      time += ms;
      frames += 1;
      if (time < WINDOW) return null;
      fps = (frames * 1000) / time;
      time = frames = 0;
      if (skip || gaveUp) {
        skip = false;
        return null;
      }
      const changed = judge(fps);
      previous = fps;
      return changed;
    },
  };
};
