// A real 2×AA torch as rules only: what holds what, what comes off and goes in first, where the circuit is broken. No DOM, no Three.js.
// @ts-check

/** @typedef {'ring' | 'glass' | 'oring' | 'reflector' | 'insulator' | 'led' | 'heatsink' | 'driver' | 'body' | 'battery1' | 'battery2' | 'spring' | 'switch' | 'boot' | 'cap'} PartId */
/** @typedef {'battery1' | 'battery2'} CellId */
/** @typedef {{ parts: Record<PartId, boolean>, flipped: Record<CellId, boolean>, loosened: boolean, on: boolean }} Torch
 * parts = joined to what holds it (HOST), flipped = plus looks to the back, loosened = the cap is screwed on, but not to the end, on = the switch is pressed */
/** @typedef {'missing' | 'loose' | 'flipped' | 'short' | 'apart'} Why */
/** @typedef {{ lit: boolean, strength: number, wide: boolean, closed: boolean, breaks: { id: PartId, why: Why }[] }} Circuit
 * strength 0 … 1; wide = no reflector; closed = current would flow with the switch pressed; breaks = in the order of the current */

/** From the nose to the tail. @type {readonly PartId[]} */
export const PARTS = [
  'ring',
  'glass',
  'oring',
  'reflector',
  'insulator',
  'led',
  'heatsink',
  'driver',
  'body',
  'battery1',
  'battery2',
  'spring',
  'switch',
  'boot',
  'cap',
];
/** What holds a part. The LED and the driver sit on the heat sink: one block. The spring, the switch and the boot sit in the cap. @type {Record<PartId, PartId | null>} */
export const HOST = {
  ring: 'body',
  glass: 'body',
  oring: 'body',
  reflector: 'body',
  insulator: 'body',
  led: 'heatsink',
  heatsink: 'body',
  driver: 'heatsink',
  body: null,
  battery1: 'body',
  battery2: 'body',
  spring: 'cap',
  switch: 'cap',
  boot: 'cap',
  cap: 'body',
};
/** What lies on what, the inner part first. Every stack is taken from its last one. @type {readonly PartId[][]} */
export const STACKS = [
  ['heatsink', 'insulator', 'reflector', 'oring', 'glass', 'ring'],
  ['battery1', 'battery2', 'cap'],
  ['boot', 'switch', 'spring'],
  ['driver'],
  ['led'],
];
/** Without them the torch can still be closed, so a child may leave them out and see what happens. @type {ReadonlySet<PartId>} */
export const CAN_SKIP = new Set(/** @type {PartId[]} */ (['insulator', 'reflector', 'oring', 'glass', 'boot', 'spring']));
/** What must be ready before a part goes in. @type {Partial<Record<PartId, PartId[]>>} */
const NEEDS = { heatsink: ['driver', 'led'], cap: ['switch'] };
/** The way of the current outside the batteries, from plus to minus. @type {readonly PartId[]} */
export const PATH = ['battery1', 'driver', 'led', 'heatsink', 'body', 'cap', 'switch', 'spring', 'battery2'];
/** The order of the hints when it is put together. @type {readonly PartId[]} */
export const BUILD = [
  'driver',
  'led',
  'heatsink',
  'insulator',
  'reflector',
  'oring',
  'glass',
  'ring',
  'battery1',
  'battery2',
  'boot',
  'switch',
  'spring',
  'cap',
];

const stackOf = (/** @type {PartId} */ id) => STACKS.find((s) => s.includes(id)) ?? [];
/** @param {string} id @returns {id is CellId} */
export const isBattery = (id) => id === 'battery1' || id === 'battery2';

/** @returns {Torch} */
export const newTorch = () => ({
  parts: /** @type {Record<PartId, boolean>} */ (Object.fromEntries(PARTS.map((id) => [id, true]))),
  flipped: { battery1: false, battery2: false },
  loosened: false,
  on: false,
});

/** Is it in the torch (not on the table, alone or in the block or in the cap)? @param {Torch} t @param {PartId} id @returns {boolean} */
export const inTorch = (t, id) => {
  const host = HOST[id];
  return host === null || (t.parts[id] && inTorch(t, host));
};
export const isWhole = (/** @type {Torch} */ t) => PARTS.every((id) => t.parts[id]) && !t.loosened;
/** Parts that lie on the table by themselves. */
export const loose = (/** @type {Torch} */ t) => PARTS.filter((id) => !t.parts[id]);
/** Everything is in pieces. */
export const isApart = (/** @type {Torch} */ t) => PARTS.every((id) => id === 'body' || !t.parts[id]);

/** What really moves when `id` is pulled: inside the torch the LED takes its whole block with it and the switch the whole cap. @param {Torch} t @param {PartId} id @returns {PartId} */
export const mover = (t, id) => {
  const host = HOST[id];
  return host && host !== 'body' && t.parts[id] && inTorch(t, host) ? host : id;
};
/** What must come off before `id` can: the outermost part over it. null = nothing lies over it (see also mover). @param {Torch} t @param {PartId} id @returns {PartId | null} */
export const blocksOff = (t, id) => {
  const stack = stackOf(id);
  return (
    stack
      .slice(stack.indexOf(id) + 1)
      .reverse()
      .find((other) => t.parts[other]) ?? null
  );
};
/** @param {Torch} t @param {PartId} id @returns {boolean} false = not possible now */
export const takeOff = (t, id) => {
  if (id === 'body' || !t.parts[id] || mover(t, id) !== id || blocksOff(t, id)) return false;
  t.parts[id] = false;
  if (id === 'cap') t.loosened = false;
  return true;
};

/** Why `id` cannot go in now. first = this one goes in before it, off = this one is in the way. null = it can.
 * @param {Torch} t @param {PartId} id @returns {{ why: 'first' | 'off', id: PartId } | null} */
export const blocksOn = (t, id) => {
  const stack = stackOf(id);
  const at = stack.indexOf(id);
  // inside the closed cap or block nothing can be reached: that comes out first
  const host = HOST[id];
  const over = host && host !== 'body' && inTorch(t, host) ? (blocksOff(t, host) ?? host) : blocksOff(t, id);
  if (over) return { why: 'off', id: over };
  const needed = NEEDS[id]?.find((other) => !t.parts[other]);
  if (needed) return { why: 'first', id: needed };
  const under = stack.slice(0, at).find((other) => !t.parts[other] && !CAN_SKIP.has(other));
  return under ? { why: 'first', id: under } : null;
};
/** The part that was left out just under `id`, if any. @param {Torch} t @param {PartId} id @returns {PartId | null} */
export const skipped = (t, id) => {
  const stack = stackOf(id);
  const under = stack
    .slice(0, stack.indexOf(id))
    .reverse()
    .find((other) => !t.parts[other]);
  if (under || id !== 'cap') return under ?? null;
  /** @type {PartId[]} */
  const inside = ['spring', 'boot'];
  return inside.find((other) => !t.parts[other]) ?? null;
};
/** Two batteries on the table are the same thing: any of them goes in first. `swapped` = the two changed names.
 * @param {Torch} t @param {PartId} id @returns {{ ok: boolean, id: PartId, swapped: boolean }} */
export const putIn = (t, id) => {
  if (t.parts[id]) return { ok: false, id, swapped: false };
  const swapped = id === 'battery2' && !t.parts.battery1;
  if (swapped) {
    t.flipped = { battery1: t.flipped.battery2, battery2: t.flipped.battery1 };
    id = 'battery1';
  }
  if (blocksOn(t, id)) return { ok: false, id, swapped };
  t.parts[id] = true;
  return { ok: true, id, swapped };
};
/** The part for the next hint: the first one that is missing, null = nothing is. @param {Torch} t @returns {PartId | null} */
export const nextIn = (t) => BUILD.find((id) => !t.parts[id]) ?? null;

/** A battery can be turned only while it lies on the table. @param {Torch} t @param {PartId} id */
export const flip = (t, id) => {
  if (!isBattery(id) || t.parts[id]) return false;
  t.flipped[id] = !t.flipped[id];
  return true;
};
/** The cap a little back, or tight again. @param {Torch} t */
export const twist = (t) => {
  if (!t.parts.cap) return false;
  t.loosened = !t.loosened;
  return true;
};
/** Can a finger reach the switch? The rubber boot is not needed for that. */
export const canPress = (/** @type {Torch} */ t) => inTorch(t, 'switch');

/** Does it shine? `apart` = the parts are pulled away from each other. @param {Torch} t @param {{ apart?: boolean }} [how] @returns {Circuit} */
export const circuit = (t, { apart = false } = {}) => {
  /** @type {Circuit['breaks']} */
  const breaks = [];
  // the metal reflector lies on the contacts of the LED: the current takes the short way
  if (inTorch(t, 'reflector') && inTorch(t, 'led') && !inTorch(t, 'insulator')) breaks.push({ id: 'insulator', why: 'short' });
  for (const id of PATH) {
    if (!inTorch(t, id)) breaks.push({ id, why: 'missing' });
    else if (isBattery(id) && t.flipped[id]) breaks.push({ id, why: 'flipped' });
    else if (id === 'cap' && t.loosened) breaks.push({ id, why: 'loose' });
  }
  if (apart && !breaks.length) breaks.push({ id: 'cap', why: 'apart' });
  const closed = !breaks.length;
  const lit = closed && t.on;
  const wide = !inTorch(t, 'reflector');
  return { lit, strength: lit ? (wide ? 0.3 : 1) : 0, wide, closed, breaks };
};
