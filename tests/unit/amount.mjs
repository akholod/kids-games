// How much a simulation or a sweep repeats: a sample in everyday runs, all of it with KF_FULL=1 (deploy.sh).
// Only for tests whose rule must hold in every single case; odds and «each of them comes in time» need their full numbers.
export const FULL = !!process.env.KF_FULL;

/** A number of repetitions. */
export const runs = (full, quick) => (FULL ? full : quick);

/** `count` items of a list, evenly spread, the first and the last one among them. */
export const sample = (list, count) => {
  if (FULL || list.length <= count) return list;
  return Array.from({ length: count }, (_, i) => list[Math.round((i * (list.length - 1)) / (count - 1))]);
};
