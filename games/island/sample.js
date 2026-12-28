// Ready towns for a parent (?parent&town=1 | 2 | 3 | 4): one building before village, town and city, and a city that waits for its stadium.
// Pure: a save made by the same functions as the game's own.
// @ts-check

import { KINDS } from './kinds.js';
import { goodCell, turnFor } from './places.js';
import { islandOf, offer, putThing, readSave } from './store.js';
import { homes, unlockedAt } from './town.js';

/** Buildings, the streets (cells from the middle), the three cards that wait. @type {{ owned: number, half: number, rows: number[], cards: IslandThing[] }[]} */
const TOWNS = [
  { owned: 7, half: 4, rows: [0], cards: ['shop', 'park', 'library'] },
  { owned: 19, half: 6, rows: [-3, 0, 3], cards: ['cinema', 'post', 'windmill'] },
  { owned: 39, half: 8, rows: [-6, -3, 0, 3, 6], cards: ['hotel', 'market', 'theatre'] },
  { owned: 45, half: 9, rows: [-7, -4, -1, 2, 5], cards: ['stadium', 'airport', 'clocktower'] },
];

/** @param {number} nth 1 … 4 @returns {IslandSave | null} */
export const sampleTown = (nth) => {
  const town = TOWNS[nth - 1];
  if (!town) return null;
  const level = nth - 1;
  const kinds = Array.from({ length: level + 1 }, (_, i) => unlockedAt(i))
    .flat()
    .filter((kind) => !town.cards.includes(kind) && kind !== 'bridge');
  /** @type {Record<string, string>} */
  const things = { 'start-house': 'house' };
  // every third building is a home; one-only kinds come once
  for (let i = 1, k = 0; i < town.owned; i++) {
    let kind = i % 3 === 0 ? /** @type {IslandThing} */ ('house') : kinds[k++ % kinds.length];
    while (KINDS[kind].one && k > kinds.length) kind = kinds[k++ % kinds.length];
    things[`x-${String(i).padStart(2, '0')}`] = kind;
  }
  for (const y of town.rows) for (let x = -town.half; x <= town.half; x++) things[`w-${x}-${y}`] = `road:${x}:${y}:0`;
  for (let y = town.rows[0]; y <= town.rows[town.rows.length - 1]; y++) things[`w-0-${y}`] = `road:0:${y}:0`;
  for (const id of [1, 2, 3, 4]) things[`start-road-${id}`] = 'road';
  let save = readSave({ things, levels: Object.fromEntries(Array.from({ length: level }, (_, i) => [i + 1, 1])) });
  const buildings = Object.keys(things).filter((id) => !things[id].startsWith('road'));
  // the big ones first, while there is room
  buildings.sort((a, b) => (KINDS[things[b]].span ?? 1) - (KINDS[things[a]].span ?? 1));
  for (const id of buildings) {
    const { model } = islandOf(save);
    const kind = /** @type {IslandThing} */ (things[id]);
    const cell = goodCell(model, kind, { families: homes(model) });
    if (cell) save = putThing(save, id, cell, turnFor(model, kind, cell));
  }
  return offer(save, `sample${nth}`, town.cards);
};
