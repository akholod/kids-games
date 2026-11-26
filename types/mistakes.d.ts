// Types of shared/mistakes.js (window.KFMistakes): pure helpers over KF.mistakes(slug) for the mistakes page.

/** KF.mistakes(slug): counters per UTC day and task key. */
type MistakeLog = KFMistakeLog;

/** The window: `days` days ending at `today` (UTC ISO day `YYYY-MM-DD`, included), e.g. { today, days: 7 }. */
interface MistakeWindow {
  today: string;
  days: number;
}

/** One task (or math skill) over a window. w = wrong, s = right with retries/help, r = right at once, n = w + s + r. */
interface MistakeRow {
  key: string;
  w: number;
  s: number;
  r: number;
  n: number;
  /** Only days with a count, newest first. */
  days: { day: string; w: number; s: number; r: number; lr?: number; lw?: number }[];
}

/** What the screen shows for one key (KFMistakesRenderOptions.describe). */
interface MistakeInfo {
  /** The station / topic: chip with its icon, title and colour. */
  topic?: { icon?: string; title: string; hue?: string };
  q: string;
  ctx?: string;
  a?: string;
}

/** Spaced review of one task: level 0 unfixed, 1 fixed, 2–3 returns, 4 learned; `due` = a return is due (today >= dueDay). */
interface MistakeReviewState {
  level: 0 | 1 | 2 | 3 | 4;
  status: 'unfixed' | 'fixed' | 'due' | 'learned';
  /** UTC ISO day of the next return (levels 1–3 only). */
  dueDay?: string;
}

interface KFMistakesRenderOptions {
  slug: string;
  /** UTC ISO day, as kf.js counts days: new Date().toISOString().slice(0, 10). */
  today: string;
  log: MistakeLog;
  /** A key as text; null = the task is gone from the content (the row is hidden). */
  describe(key: string): MistakeInfo | null;
  onBack(): void;
  /** Language of q / ctx / a when it differs from the page (e.g. 'es' tasks on the Ukrainian site). */
  lang?: string;
  /** Focus the selected view tab after drawing (default true). */
  focus?: boolean;
  /** School units: marks fixed / due tasks and shows the «🔁 Review» button (count = tasks the round would have; hidden at 0). */
  review?: { count: number; onStart(): void };
}

interface KFMistakesAPI {
  /** Draws the «📋 My mistakes» screen into root (styles: shared/mistakes.css). Esc is the game's: it calls onBack itself. */
  render(root: HTMLElement, opts: KFMistakesRenderOptions): void;
  /** Text of the hub button that opens the screen, in the site language. */
  label(): string;
  /** True when the page URL asks for the screen (?fallos). */
  deepLink(): boolean;
  /** Keys with at least one mistake in the window, counters summed; order: w desc, then w/n desc, then key asc. */
  rows(log: MistakeLog | undefined, win: MistakeWindow): MistakeRow[];
  /** Fixed = the last outcome of the task (newest day with a count) is a clean right answer; see KF.mistake stamps lr / lw. */
  isFixed(row: Pick<MistakeRow, 'days'>): boolean;
  /** Spaced review state (return after 1 / 3 / 7 days), derived from a full 30-day row of `rows(log, { today, days: 30 })`. */
  reviewState(row: MistakeRow, today: string): MistakeReviewState;
  /** The 30-day rows to review: unfixed first (the rows ranking), then due, oldest dueDay first (ties keep the ranking). */
  reviewRows(log: MistakeLog | undefined, today: string): MistakeRow[];
  /** The same rows per day, newest day first, only days with some mistake. */
  byDay(log: MistakeLog | undefined, win: MistakeWindow): { day: string; rows: MistakeRow[] }[];
}

declare var KFMistakes: KFMistakesAPI;

interface Window {
  KFMistakes: KFMistakesAPI;
}
