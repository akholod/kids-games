// How much this device can draw, and when it is too much. Pure: only frame times go in (and the store of the page for the last level).
// A level has a set of materials: `high` = lacquer, brushed metal, film light. Inside a set a step costs nothing but a new size of the picture;
// the other set is learned by the card only while nothing moves (view.js). It never goes up and down for ever.
// @ts-check

/** ratio = points per CSS pixel at most, steps of the beam in the air, size of the shadow picture. */
export const LEVELS = [
  { high: false, ratio: 0.75, steps: 5, shadow: 1024 },
  { high: false, ratio: 1, steps: 6, shadow: 1024 },
  { high: false, ratio: 1.25, steps: 8, shadow: 1024 },
  { high: false, ratio: 1.6, steps: 11, shadow: 1024 },
  { high: true, ratio: 1, steps: 10, shadow: 2048 },
  { high: true, ratio: 1.4, steps: 12, shadow: 2048 },
  { high: true, ratio: 2, steps: 14, shadow: 2048 },
];
export const TOP = LEVELS.length - 1;
/** The best level of the plain set. */
export const PLAIN = 3;
const SLOW = 46; // fps
const CRAWL = 26; // so slow that one step would not be enough

/** The next level down that looks different on a screen with `dpr` points per pixel; the same level when there is none. @param {number} level @param {number} dpr */
export const lower = (level, dpr) => {
  const looks = (/** @type {number} */ l) => `${LEVELS[l].high}-${Math.min(dpr, LEVELS[l].ratio)}`;
  let next = level - 1;
  while (next >= 0 && looks(next) === looks(level)) next--;
  return next < 0 ? level : next;
};

/** Watches the frames. */
export const createPace = () => {
  let [time, frames, fps, slow, before, calm] = [0, 0, 0, 0, 0, false];
  return {
    get fps() {
      return fps;
    },
    /** One frame of `ms`. 0 = fine, 1 = too slow, 2 = far too slow, -1 = too slow, and the last step did not help: is it us at all? @param {number} ms */
    frame(ms) {
      if (ms > 250) {
        time = frames = 0; // a hidden tab or loading
        return 0;
      }
      time += ms;
      frames += 1;
      if (time < 700) return 0;
      fps = (frames * 1000) / time;
      time = frames = 0;
      if (calm) return 0;
      slow = fps < SLOW ? slow + 1 : 0;
      if (slow < 2) return 0;
      slow = 0;
      if (before && fps < before * 1.1) return -1;
      before = fps;
      return fps < CRAWL ? 2 : 1;
    },
    /** Another set of materials: what was measured before says nothing about it. */
    forget() {
      time = frames = slow = before = 0;
    },
    /** It is the screen or another program, not us: no more steps. */
    rest() {
      calm = true;
    },
  };
};

// ---- What a device has settled on ----
const KEY = 'kf-workshop-level';
const DAYS = 14; // then it may try the better one again
const today = () => Math.floor(Date.now() / 864e5);

/** @returns {number | null} */
export const savedLevel = () => {
  try {
    const { v, level, day } = JSON.parse(localStorage.getItem(KEY) || 'null') ?? {};
    const age = today() - day;
    return v === 1 && Number.isInteger(level) && level >= 0 && level <= TOP && age >= 0 && age < DAYS ? level : null;
  } catch {
    return null;
  }
};
/** @param {number} level */
export const saveLevel = (level) => {
  try {
    if (savedLevel() !== level) localStorage.setItem(KEY, JSON.stringify({ v: 1, level, day: today() }));
  } catch {
    // no storage: it is measured again next time
  }
};
