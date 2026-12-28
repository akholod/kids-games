/* Types of the island (games/island/*, plans .pi/plan-island-1.md and, for the views and the speed test, .pi/plan-island-proto.md).
   Ambient: no import/export. */

// The kinds are stored for ever: a name never changes its meaning. What each one is: kinds.js.
type IslandThing =
  // stage 1
  | 'house'
  | 'school'
  | 'shop'
  | 'watertower'
  | 'park'
  | 'solar'
  | 'library'
  | 'cafe'
  | 'horreo'
  | 'church'
  | 'road'
  // from a village (level 1)
  | 'terrace'
  | 'doctor'
  | 'bank'
  | 'bridge'
  | 'farm'
  | 'windmill'
  | 'townhall'
  | 'firestation'
  | 'post'
  | 'cinema'
  | 'mill'
  | 'ark'
  // from a town (level 2)
  | 'flats'
  | 'pool'
  | 'market'
  | 'vet'
  | 'greenhouse'
  | 'station'
  | 'theatre'
  | 'hotel'
  | 'stage'
  // from a city (level 3)
  | 'stadium'
  | 'clocktower'
  | 'observatory'
  | 'lighthouse'
  | 'newspaper'
  | 'airport'
  // decor
  | 'tree'
  | 'bench'
  | 'lantern'
  | 'flag'
  | 'flowers'
  | 'fountain'
  | 'statue'
  | 'pitch'
  | 'xmastree';

type IslandGroup = 'building' | 'road' | 'decor';

/** What a family wants near its house. health, mail, safety from a village on; pets, travel from a town on. */
type IslandNeed = 'road' | 'water' | 'light' | 'food' | 'fun' | 'books' | 'school' | 'health' | 'mail' | 'safety' | 'pets' | 'travel';

/** 0 hamlet, 1 village (8 buildings), 2 town (20), 3 city (40). */
type IslandLevel = 0 | 1 | 2 | 3;

interface IslandKind {
  group: IslandGroup;
  subject: MixSubject | null; // the subject whose rounds give it
  gives: IslandNeed | null;
  level: IslandLevel; // the town level from which it is offered
  one?: true; // one per island
  span?: 2; // takes 2 × 2 cells; its x, y is the cell with the smallest x and y
  ground?: 'sand'; // only on sand; else buildings only on grass, roads and decor on both
  home?: true; // a family lives in it
  price?: number; // coins: decor of the shop
  season?: 'xmas'; // 6 December – 7 January only (kinds.js inSeason)
}

/** KF.gameData('island'). Strings and marks only: the sync merge of kf.js adds numbers up and takes strings whole. */
interface IslandSave {
  v: 1;
  things: Record<string, string>; // id → 'kind' (in the bag) or 'kind:x:y:turn'; x, y from the middle of the island
  offers: Record<string, string>; // round id → 'shop,park,house': the choice is not made yet
  thanked: Record<string, 1>; // '<house id>:<need>': hearts were shown
  levels: Record<string, 1>; // '1' … '3': the new level was celebrated
  days: Record<string, Record<string, 1>>; // UTC day → rounds that gave a building; today only
}

/** store.js islandOf(): the ids of the bag by kind, sorted; every kind has its (maybe empty) list. */
type IslandBag = Record<IslandThing, string[]>;

/** The current wish of one house. */
interface IslandWish {
  house: IslandPlaced;
  need: IslandNeed;
  subject: MixSubject | null; // the subject to play for it; null = any (road, school)
}

interface IslandMet {
  house: IslandPlaced;
  need: IslandNeed;
}

/** town.js rewardOf(): three buildings to choose one from, or a small decoration, or nothing but the coins (the city or the bag is full). */
type IslandReward =
  | { offer: IslandThing[]; gift?: undefined; nothing?: undefined }
  | { gift: IslandThing; offer?: undefined; nothing?: undefined }
  | { nothing: true; offer?: undefined; gift?: undefined };

/** town.js progress(): for the town chip. `owned` buildings; `from` = where this level began, `to` = the next one (null in a city). */
interface IslandProgress {
  level: IslandLevel;
  owned: number;
  from: number;
  to: number | null;
}

interface IslandCell {
  x: number; // integers, 0 … size-1
  y: number;
}

interface IslandPlaced extends IslandCell {
  id: string;
  thing: IslandThing;
  turn: 0 | 1 | 2 | 3;
}

interface IslandModel {
  size: number;
  next: number; // the number of the next id; only grows, so no id is ever used twice
  land: ('sea' | 'sand' | 'grass')[]; // row by row, y * size + x
  placed: IslandPlaced[];
}

/** One of walkers.js. The object lives on and is changed in place by step(). */
interface IslandPerson {
  x: number; // in cells, fractions too: a whole number is the middle of a cell (as IslandCell)
  y: number;
  /** radians round the up axis, as `turn * π/2` of a thing: 0 looks to +y, π/2 to +x */
  angle: number;
  look: number; // 0 = the player; 1 … LOOKS (walkers.js, 6) = clothes of the others
  /** cells walked so far: the phase of the bob; it does not change while the person stands */
  at: number;
}

/** walkers.js createWalkers(). */
interface IslandWalkers {
  /** `ms` since the last call; nothing is allocated */
  step(ms: number): void;
  /** always the same array; index 0 = the player */
  readonly people: IslandPerson[];
  /** after any change of the island or of the number of people (max 24); `near`: where the new ones appear */
  update(model: IslandModel, count: number, near?: IslandCell | null): void;
}

/** How the player looks among the people: hex colours. */
interface IslandMe {
  shirt: [string, string];
  hair: string;
  skin: string;
}

/** How the island looks now; the rules and the dates are ambience() of home/places.js. */
interface IslandMood {
  evening: boolean; // blue light, lit windows
  snow: boolean; // white roofs, falling flakes (reduced motion: none fall)
}

type IslandQuality = 0 | 1 | 2 | 3; // 3 = best

interface IslandViewOptions {
  model: IslandModel;
  onPick(cell: IslandCell): void;
  onHover(cell: IslandCell | null): void;
  onFail(reason: string): void;
  onFrame?(ms: number): void;
  onCamera?(): void; // after every drawn frame in which the picture moved (camera, size)
  onBundle?(): void; // 3d: Three.js has arrived (load time)
  me?: IslandMe; // the person with look 0
  mood?: IslandMood; // at the start; left out: a day without snow
}

interface IslandView {
  readonly kind: '3d' | '2d';
  update(model: IslandModel): void;
  /** the ghost of the thing in hand on a cell; ok = it may stand there; null = none; reach > 0 = a soft circle of that many cells */
  ghost(cell: IslandCell | null, thing?: IslandThing, turn?: 0 | 1 | 2 | 3, ok?: boolean, reach?: number, id?: string): void;
  turn(direction: 1 | -1): void;
  zoom(direction: 1 | -1): void;
  home(): void;
  setQuality(q: IslandQuality): void; // 2d: does nothing
  spin(on: boolean): void; // the camera goes round by itself (speed test)
  info(): { gpu: string; dpr: number; calls: number; triangles: number };
  /** the ground under a point of the screen (clientX / clientY); null = outside the grid */
  cellAt(x: number, y: number): IslandCell | null;
  /** the middle of a cell on the screen (clientX / clientY), `up` cells above the ground */
  screenOf(cell: IslandCell, up?: number): { x: number; y: number };
  /** quarter turns of the camera: «up» on the screen is y-1, x-1, y+1, x+1 */
  facing(): 0 | 1 | 2 | 3;
  /** nothing moves by itself (for tests) */
  still(): boolean;
  /** stops drawing while a round is played; back at once with false */
  rest(on: boolean): void;
  /** hearts rise over the thing on a cell (reduced motion: a short still heart); 2 × 2: over its middle */
  cheer(cell: IslandCell): void;
  /** draws walkers.people in every frame and calls walkers.step itself (reduced motion: they stand); null = nobody.
   * A new view (2d ↔ 3d) has nobody until this is called again. */
  people(walkers: IslandWalkers | null): void;
  /** Evening or day, snow or none: changes softly, within about a second (reduced motion: at once). A new view (2d ↔ 3d) begins with
   * the mood of its options until this is called again. */
  mood(mood: IslandMood): void;
  /** a short show over the island, about 4 s (reduced motion: a short still sparkle) */
  fireworks(): void;
  destroy(): void;
}

/** quality.js: createGovernor(). */
interface IslandGovernor {
  readonly quality: IslandQuality;
  /** one drawn frame that took `ms`; the new quality when it changes, else null */
  frame(ms: number): IslandQuality | null;
  readonly gaveUp: boolean; // even level 0 is too slow: switch to the drawn island
  readonly fps: number; // rate of the last full window of 1 s; 0 before the first one
}

/** bench.js: summary(). */
interface IslandBench {
  fps: number; // one decimal
  low: number; // rate of the slowest 5 % of the frames, one decimal
  seconds: number; // one decimal
}

/** One run of the speed test: the numbers and the quality level at its end. */
interface IslandRun extends IslandBench {
  quality?: IslandQuality; // left out for the drawn island, which has no levels
}

/** bench.js: report(). */
interface IslandReport {
  device: string; // e.g. navigator.userAgent
  screen: { width: number; height: number; dpr: number };
  gpu: string;
  view: '3d' | '2d';
  reason?: string; // why the drawn island, when it was not asked for
  load: { bundle: number | null; frame: number | null }; // ms from navigation start; null = never happened
  example: IslandRun | null; // null = not measured
  full: IslandRun | null;
}
