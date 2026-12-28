// The numbers of the speed test from frame times, and the text the owner sends to the developer. Pure. Types: types/island.d.ts

const SLOWEST = 0.05;

const sum = (/** @type {number[]} */ values) => values.reduce((a, b) => a + b, 0);
const oneDecimal = (/** @type {number} */ value) => Math.round(value * 10) / 10;

/** @param {number[]} frames ms of each drawn frame @returns {IslandBench} */
export const summary = (frames) => {
  const time = sum(frames);
  if (!(time > 0)) return { fps: 0, low: 0, seconds: 0 };
  // The average hides stutter: `low` is the rate while the slowest frames were on the screen.
  const worst = [...frames].sort((a, b) => b - a).slice(0, Math.max(1, Math.floor(frames.length * SLOWEST)));
  return {
    fps: oneDecimal((frames.length * 1000) / time),
    low: oneDecimal((worst.length * 1000) / sum(worst)),
    seconds: oneDecimal(time / 1000),
  };
};

const seconds = (/** @type {number | null} */ ms) => (ms === null ? '—' : `${oneDecimal(ms / 1000)} s`);

const run = (/** @type {string} */ name, /** @type {IslandRun | null} */ result) => {
  if (!result) return `${name}: not measured`;
  const quality = result.quality === undefined ? '' : `, quality ${result.quality}`;
  return `${name}: ${result.fps} fps, low ${result.low}${quality} (${result.seconds} s)`;
};

/** Short plain text, English: it is read by the developer, not by the player. @param {IslandReport} parts */
export const report = ({ device, screen, gpu, view, reason, load, example, full }) =>
  [
    `Island test: ${view}${reason ? ` (${reason})` : ''}`,
    `Device: ${device}`,
    `Screen: ${screen.width}×${screen.height}, dpr ${oneDecimal(screen.dpr)}`,
    `GPU: ${gpu || '—'}`,
    `Load: bundle ${seconds(load.bundle)}, first frame ${seconds(load.frame)}`,
    run('Example island', example),
    run('Full island', full),
  ].join('\n');
