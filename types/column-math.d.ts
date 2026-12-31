// Types of games/column-math/engine.js (globalThis.ColumnEngine) and content.js (globalThis.CM_PROBLEMS).
// Ambient: no import/export.

declare function require(id: string): any;

interface ColumnTask {
  /** Absent in hand-made tasks = 'col'. */
  kind?: 'col';
  op: '+' | '-' | '×';
  a: number;
  b: number;
  answer: number;
}

type M10Form = 'product' | 'factor' | 'words' | 'units';

/** Mental ×10 / 100 / 1000. b = the multiplier (10, 100, 1000); for `factor` b = answer = the hidden factor. */
interface M10Task {
  kind: 'm10';
  form: M10Form;
  a: number;
  b: number;
  /** product / words / units: a × b; factor: b (10, 100 or 1000). */
  answer: number;
  /** Zeros of b (1, 2, 3): «añade N ceros». */
  zeros: number;
  /** product: written «b × a»; factor: written «__ × a = p». */
  rev?: boolean;
  /** factor: the product shown (a × b). */
  p?: number;
  /** factor: [10, 100, 1000]. */
  choices?: number[];
  /** words («doce veces cien») and units («7 centenas»). */
  text?: { es: string; uk: string };
}

/** One operation of a word problem. For `-`: a > b. For `×`: b is the one-digit factor (2–9). */
interface ProblemStep {
  op: '+' | '-' | '×';
  a: number;
  b: number;
  result: number;
}

interface ProblemTask {
  kind: 'prob';
  /** Template id (total, left, change, more, fewer, diff, groups, price, double, triple, times, combos, laps, buy-change, boxes-left, double-total, groups-plus, more-total). */
  tpl: string;
  /** `<tpl>#<wording index>`: pass the previous round's ids to `roundFor` as `recent`. */
  variant: string;
  /** add = one-step + / −, mul = one-step ×, two = two steps. */
  cat: 'add' | 'mul' | 'two';
  text: { es: string; uk: string };
  /** The numbers of the Spanish text in order of appearance (the chips). Step 2 may also use step 1's result. */
  nums: number[];
  steps: ProblemStep[];
  /** Result of the last step. */
  answer: number;
  /** The answer sentence with `{n}`. */
  say: { es: string; uk: string };
}

type AnyTask = ColumnTask | M10Task | ProblemTask;

/** content.js */
interface CMWording {
  es: string;
  uk: string;
  say: { es: string; uk: string };
  /** [lo, hi] of the main quantity of this wording (the engine has a default per template). */
  range?: number[];
}

interface CMTemplate {
  id: string;
  cat: 'add' | 'mul' | 'two';
  wordings: CMWording[];
}

interface ColumnEngineApi {
  /** Tasks in a column round (12). */
  ROUND_SIZE: number;
  /** Tasks per operation in a column round: × 6, + 3, − 3. */
  MIX: { '×': number; '+': number; '-': number };
  /** Round sizes per mode: col 12, m10 12, prob 6, exam 10. */
  SIZES: Record<string, number>;
  MODES: string[];
  /** Distinct wordings (story + context) of all problem templates (needs content.js). */
  readonly PROBLEM_VARIANTS: number;
  /** Problem template types (needs content.js). */
  readonly PROBLEM_TEMPLATES: number;
  /** 12 column tasks: 6 ×, 3 +, 3 −, shuffled; no op three times in a row, no repeated (op, a, b). = roundFor('col'). */
  round(rnd?: () => number): ColumnTask[];
  /** The round of a mode. prob / exam need content.js (CM_PROBLEMS). */
  roundFor(mode: 'col' | 'm10' | 'prob' | 'exam', rnd?: () => number, recent?: string[]): AnyTask[];
  /** Answer cells shown: digits of the longest operand + 1 (for ×: digits of a + 1). */
  cells(task: ColumnTask): number;
  /** `digits[i]` = the digit in column i (0 = units) or null; `wrong` = indexes that differ from the answer. */
  check(task: ColumnTask, digits: (number | null)[]): { ok: boolean; wrong: number[] };
  /** For +/×: the carry INTO column i. For −: 1 when column i borrowed from column i+1. Length = cells(task). */
  carries(task: ColumnTask): number[];
  /** Mistake-log key: col add, sub, sub-zero, mul-<b>; m10 m10-<form>; prob prob-<tpl> (column) or, with part 'op', prob-<tpl>-op. */
  key(task: AnyTask, part?: 'op' | 'col'): string;
  /** KF.answer coin of a first-try right answer: col 1 (×0 / ×1: 0.5); m10 0.5; prob 2, or 1 with part 'op' / 'col'. */
  coin(task: AnyTask, part?: 'op' | 'col'): number;
  /** m10: is the typed / chosen value the answer. */
  checkM10(task: M10Task, value: number): boolean;
  /** The chosen sign and numbers [x] [op] [y] against a step: + and × accept either order, − needs x = a, y = b. */
  checkStep(step: ProblemStep, pick: { op: string; x: number; y: number }): { ok: boolean; opOk: boolean; numsOk: boolean; step?: ProblemStep };
  /** The column to compute a step: × a × b (b one digit), + the bigger on top, − a on top. */
  stepColumn(step: ProblemStep): ColumnTask;
}

declare var ColumnEngine: ColumnEngineApi;
