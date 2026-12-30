// Types of shared/exam (window.KFExam) and of exam units (games/<slug>/content.js). Ambient: no import/export.

// ---- tasks ----

interface ExamTaskBase {
  type: string;
  q: string;
  /** Illustration key for ExamMountOptions.art.art(key). */
  art?: string;
  /** One short sentence shown after the answer. */
  fact?: string;
  /** Id of the learning item the task trains (e.g. a word): one draw avoids tasks with the same key while others exist. */
  key?: string;
  /** Optional stable id of the task for the mistake log (`/^[a-z0-9][a-z0-9-]{0,23}$/`, unique in its station); without it KFExam.taskId hashes the task. */
  id?: string;
  /** A short text the engine shows between the question and the work area, for every task type (built-in or the unit's own):
   *  `\n` starts a new paragraph, `[x]` highlights x (a word, or a single `.` to point at a full stop). Brackets balanced,
   *  not nested; no Cyrillic (written in ExamUnit.contentLang). Keep it to a sentence or two: it takes room from the work area. */
  passage?: string;
  /** A sentence the engine says aloud (listening task), for every task type except those whose renderer has its own player
   *  (it is a different field from the unit-specific `say` of dictado / lengua `tone`, which the engine ignores). Said with
   *  KFG.say(text, contentLang) (a clip from shared/audio.js when it has one, else a device voice; include audio.js before
   *  kf-game.js) ~300 ms after the task appears; the «🔊 Escuchar» button and the key R say it again. Shown as «…» once the task is
   *  answered. Without any sound for it the sentence is shown at once with a note, so the task stays playable by reading.
   *  A non-empty text without Cyrillic. Works together with `art` (look, listen, answer) and with picture choices. */
  listen?: string;
}

/** One correct option; the UI shuffles unless `fixed`. With `pics` the options are art keys (ExamArt.art(key)) and the buttons are
 *  pictures (`.choice.pic[data-key]`, same keys 1–n); `labels[i]` is the spoken / aria name of option i (and the text of the right
 *  answer after a mistake; without labels the green picture shows it). When the art is missing or any key has no drawing the task
 *  falls back to text buttons with `labels[i] || key`. */
interface ExamChoiceTask extends ExamTaskBase {
  type: 'choice';
  options: string[];
  answer: number;
  fixed?: boolean;
  /** `options` are art keys: draw them as picture buttons. */
  pics?: boolean;
  /** One name per option (non-empty, no Cyrillic): aria-label of a picture, the text of the fallback button. */
  labels?: string[];
}

interface ExamTfTask extends ExamTaskBase {
  type: 'tf';
  truth: boolean;
  /** The correct sentence, shown after a false statement. */
  fix?: string;
}

interface ExamSortTask extends ExamTaskBase {
  type: 'sort';
  bins: { id: string; label: string; icon: string }[];
  items: { text: string; icon?: string; bin: string }[];
}

/** `items` in the right order (the UI shuffles). */
interface ExamOrderTask extends ExamTaskBase {
  type: 'order';
  items: string[];
}

interface ExamPairsTask extends ExamTaskBase {
  type: 'pairs';
  pairs: [string, string][];
}

/** Put the name chips on the hotspots of a drawn scene; the scene comes from ExamArt.scene(scene). Ids and texts unique, ≥ 2 labels. */
interface ExamLabelTask extends ExamTaskBase {
  type: 'label';
  scene: string;
  labels: { id: string; text: string }[];
}

/** Write one word into a sentence with letter tiles. `text` has exactly one `___`; `answer` is one lowercase Spanish word
 *  (/^[a-záéíóúüñ]{2,11}$/); `extra` = trap letters (1–4; default: a vowel and a consonant picked by the renderer). */
interface ExamFillTask extends ExamTaskBase {
  type: 'fill';
  text: string;
  answer: string;
  extra?: string;
}

/** Tap the asked words of a sentence (e.g. «Toca los nombres»). `text` is one or two sentences; every `[word]` is a right
 *  word (one word per bracket, ≥ 1), the other words are traps; punctuation is never tappable. One retry after a wrong
 *  first check (right picks lock, wrong ones go back), the second wrong check shows the answer and resolves false. */
interface ExamPickTask extends ExamTaskBase {
  type: 'pick';
  text: string;
}

/** A task of a type only the unit knows (its renderer comes from ExamMountOptions.types). */
interface ExamUnitTask extends ExamTaskBase {
  [key: string]: any;
}

type ExamTask =
  | ExamChoiceTask
  | ExamTfTask
  | ExamSortTask
  | ExamOrderTask
  | ExamPairsTask
  | ExamLabelTask
  | ExamFillTask
  | ExamPickTask
  | ExamUnitTask;

/** A task of a running session: tagged with its station. */
type ExamSessionTask = ExamTask & { station: string };

// ---- unit ----

interface ExamStation {
  id: string;
  /** Tasks per round of this station (default: ExamUnit.round, else 8). */
  round?: number;
  title: string;
  icon: string;
  /** Short explanation shown in the station dialog and on the tile. */
  intro: string;
  /** Glossary [Spanish term, Ukrainian translation]. Shown only on the Ukrainian site (KF.lang === 'uk'): in the intro dialog and
   *  behind a «📖 Словничок» button during a station round (not in the exam). Not in the DOM at all on the Spanish site. */
  vocab?: [string, string][];
  /** The station's reading (e.g. a legend): a screen after the intro dialog's «Empezar» (before the first task of a station
   *  round; «Otra vez» skips it) — or, with ExamUnit.readFirst false, no screen but a «📜 Leer el texto» button in the intro
   *  dialog that opens it in the text dialog — and a «📜 Texto» button in the play head whenever the current task belongs to
   *  this station (rounds and the exam). «🔊 Escuchar» reads the paragraphs one by one with KFG.say(p, contentLang) when a clip or voice exists
   *  (include shared/audio.js before kf-game.js). In the unit's contentLang (no Cyrillic). */
  text?: ExamText;
  /** The questions make no sense without the reading: the mixer (shared/mixer) skips them. The exam engine ignores it. */
  aboutText?: boolean;
  tasks: ExamTask[];
}

interface ExamText {
  title: string;
  paragraphs: string[];
  /** Word notes shown beside the text: [word, meaning]. */
  notes?: [string, string][];
}

interface ExamConfig {
  /** Exam title (hub card, play label); default: strings.examTitle. */
  title?: string;
  /** Default 🏆. */
  icon?: string;
  /** How many tasks to draw from each station (sum = exam length). */
  perStation: Record<string, number>;
  /** Red card after this many mistakes (default 3). */
  redAfter?: number;
  /** Opt-in (default false). In the final exam each correct answer puts its coin into the round purse (KF.roundStart with
   *  `budgetAtFinish`); the purse is credited only if the exam was finished without a red card (plus the usual first-perfect bonus).
   *  The redAfter-th mistake sends the player off: after its feedback «Siguiente» opens #finish[data-sendoff="1"] (the purse is
   *  discarded with KF.finishGame(..., { credit: false }), the exam record is not improved; a VAR before «Siguiente» keeps the purse).
   *  Yellow feedback says how many cards are left before the red. Practice stations are unchanged. */
  sendOff?: boolean;
  /** Only with sendOff: cost in coins of the «VAR» (default 0 = none). On the red card, once per exam, #var-btn «📺 VAR: anular la
   *  roja (N 🪙)» (key A) spends N coins with KF.spendCoins and cancels the red (mistakes back to redAfter − 1, the exam goes on);
   *  the next red card is a send-off. Disabled with the note #var-note «Necesitas N 🪙» when the player has fewer coins. */
  var?: number;
}

/** Per task type: at most N of it in one round (types not listed: no limit). */
type ExamCaps = Record<string, number>;

interface ExamSampling {
  /** Station round caps (default: sort, order, pairs = 1). */
  caps?: ExamCaps;
  /** Exam caps per station draw (default: sort, order, pairs = 1). */
  examCaps?: ExamCaps;
  /** Task types taken first when a station round is sampled (default none). */
  always?: string[];
}

/** Texts: strings with {var} placeholders or functions (vars) => string. See DEFAULT_STRINGS in shared/exam/exam.js. */
type ExamStrings = Record<string, string | ((vars: Record<string, any>) => string)>;

/** Non-string text data (kept out of T, which turns non-strings into the key). */
interface ExamLists {
  /** Cheers after a right answer (one is picked at random). */
  praise: string[];
  /** Five exam grades, worst to best. */
  grades: string[];
}

interface ExamUnit {
  /** = folder name = KF.GAMES slug = KF.gameData key. */
  slug: string;
  /** UI language of the whole unit, sets <html lang> (default 'es'). */
  lang?: string;
  /** Language of the task texts and station readings when it differs from the UI (an English exam in the Spanish UI): the `lang`
   *  attribute of the prompt, passage, readings and the renderers' content, and the voice of the readings and of `listen`.
   *  Default: `lang || 'es'`. */
  contentLang?: string;
  title: string;
  /** The school subject of the unit (content; no page shows it). */
  subject?: string;
  /** Hub eyebrow, e.g. «Unidad 1 · Examen de Sociales». */
  unitLabel?: string;
  /** Hub intro paragraph. */
  intro?: string;
  stations: ExamStation[];
  exam: ExamConfig;
  /** Tasks per station round (default 8). */
  round?: number;
  /** A station with a `text` shows it as a screen before its round (default true). false = no screen: «Empezar» goes straight to
   *  the questions and the intro dialog gets a «📜 Leer el texto» button (#intro-read) that opens the reading in the text dialog
   *  (🔊 Escuchar; closing it gives the focus back to the button, the intro stays open). The play head «📜 Texto» stays either way. */
  readFirst?: boolean;
  /** Opt-in: coin option of KF.answer in station rounds (0 < x <= 1, e.g. 0.5 = every 2nd right answer; default 1). */
  practiceCoin?: number;
  /** Opt-in: three strikes in station rounds + the mistake log (KF.mistake). A station round ends at the `strikes`-th wrong answer
   *  (integer 2..5): cards in the play head, feedback with the exam's yellow/yellowLeft/red/redOff texts, then #finish[data-sendoff="1"]
   *  (no coins, no perfect bonus; best/stars/plays unchanged; «Repasar el tema» when the station has a text or a uk glossary).
   *  Coins wait in the round purse (KF.roundStart with `budgetAtFinish`; every answer calls KF.answer with the practiceCoin rate):
   *  a round finished without the last strike credits the purse once, the last strike discards it (credit: false). The exam is unchanged (sendOff / VAR as configured). Strings: introStrikes, stationOffText. */
  practice?: { strikes: number };
  /** Station id → tile colour. */
  hues?: Record<string, string>;
  sampling?: ExamSampling;
  /** Overrides of the engine texts (partial). */
  strings?: ExamStrings;
  lists?: Partial<ExamLists>;
  /** Name of the window test hook in ?parent mode (default '__exam'). */
  testHook?: string;
}

// ---- renderers ----

/** A drawing to label (ExamArt.scene): `box` = its size in viewBox units, `spots` = hotspots (x/y = slot centre, w = slot width, same units). */
interface ExamScene {
  el: Element;
  box: [number, number];
  spots: { id: string; x: number; y: number; w: number }[];
  /** Extra CSS class on the scene box (unit CSS can size it). */
  cls?: string;
}

/** What a drawn-scene unit exposes to the engine. Only art(key), hero() and scene(name) are used by the engine itself. */
interface ExamArt {
  art(key: string): Element | null;
  hero?(): Element | null;
  /** Scenes for `label` tasks; null = unknown scene (the task falls back to a plain choice). */
  scene?(name: string): ExamScene | null;
  [key: string]: any;
}

interface ExamResolveInfo {
  /** The right answer, shown after a mistake. */
  answer?: string;
  /** Extra line in the feedback. */
  note?: string | null;
  /** Right, but not at the first try: «Bien hecho» instead of a cheer. */
  soft?: boolean;
}

interface ExamDragOptions {
  onStart?: () => void;
  /** CSS selector of the drop targets. */
  targets: string;
  onDrop: (target: HTMLElement) => void;
}

interface ExamChoiceOption {
  text: string;
  ok: boolean;
}

interface ExamRendererCtx {
  h: KFGAPI['h'];
  T: KFT;
  shuffle: KFGAPI['shuffle'];
  pick: KFGAPI['pick'];
  shake: KFGAPI['shake'];
  reduced: KFGAPI['reduced'];
  /** 'ABCDEFGH' — letter keys. */
  LETTERS: string;
  art: ExamArt | undefined;
  /** The unit (extra unit-level data, like grids, lives on it). */
  content: ExamUnit;
  /** Language of the task content (unit.contentLang, else unit.lang, else 'es'): put it in `lang` of the containers with task texts. */
  lang: string;
  /** Report the answer; once per task (the engine ignores repeats). */
  resolve(correct: boolean, info?: ExamResolveInfo): void;
  /** True once the task is resolved (or no round runs). */
  answered(): boolean;
  /** Sets the keyboard handler of the task: onKey(e) → handled. */
  setKeys(onKey: (e: KeyboardEvent) => unknown): void;
  /** <p class="inline-hint" role="status">. */
  hint(): HTMLParagraphElement;
  /** <p class="kbd-hint">. */
  kbdHint(text: string): HTMLParagraphElement;
  /** Task art (if any) next to / above the given blocks; returns the kids to append. */
  withArt(task: ExamTask, ...kids: KFGKid[]): (Node | string)[];
  /** Mouse/pen drag as an extra to tap-tap. */
  draggable(el: HTMLElement, opts: ExamDragOptions): void;
  /** Plays the task as a plain multiple choice with these options (when the unit's art or data is missing). */
  fallback(task: ExamTask, work: HTMLElement, options: ExamChoiceOption[]): void;
}

/** Draws the task into `work`, sets its keys with ctx.setKeys and reports with ctx.resolve. */
/** `preset` is only for the choice renderer (ctx.fallback): ready-made options, shown in the given order. */
type ExamRenderer<T = ExamTask> = ((task: T, work: HTMLElement, ctx: ExamRendererCtx, preset?: ExamChoiceOption[]) => void) & {
  /** Optional short plain-text summary of a task of this type for the mistakes page (KFExam.describe merges it over the generic one).
   *  Only what the renderer alone knows: `a` = the right answer, `ctx` = context (`''` = none), `q` rarely. `T` = the engine's texts
   *  (may be missing: then Spanish defaults). Pure, no DOM; KFExam.describe cuts every field to 160 characters and strips `[x]` marks. */
  describe?: (task: T, T?: KFT) => Partial<ExamDescription>;
};

type ExamRenderers = Record<string, ExamRenderer<any>>;

// ---- builder: a word built from tiles (or keys) into slots, shared by the spelling-like task types ----

interface ExamBuilderOptions {
  /** The right units, slot by slot (letters, syllables, …). */
  target: string[];
  /** A pool of tiles, each usable once (a letter / syllable set with traps). Omit for reusable keys: the caller draws its own
   *  keys (e.g. an on-screen keyboard) and calls `put(unit)`; `tilesEl` is then an empty container for them. */
  tiles?: string[];
  /** Are two units the same for the check (and for typing a tile)? Default: ===. */
  same?: (a: string, b: string) => boolean;
  /** Text of a unit in a slot. Default: the unit itself. */
  show?: (unit: string) => string;
  /** The right answer for ctx.resolve after the last miss. Default: the units joined. */
  answer?: string;
  /** Key → unit to put (typed letter), or index of a tile of the pool, or null = not ours. Enter, Backspace and Delete are the builder's own. */
  keyUnit?: (e: KeyboardEvent) => string | number | null;
  /** Shake the slots when a tile is tapped / picked by its index while all slots are full (typing always shakes). */
  shakeFull?: boolean;
  /** CSS classes of the parts (erase and check get `btn btn-light` / `btn btn-dark` in front). */
  classes: { slot: string; tile: string; slots: string; tiles: string; erase: string; check: string };
  /** Attribute that holds the unit on a tile. Default: data-unit. */
  tileAttr?: string;
  /** Content of a tile (`t` = its index in the pool). Default: the unit as text. */
  tileContent?: (unit: string, t: number) => KFGKid;
  /** `lang` of the slots / tiles containers. */
  slotsLang?: string;
  tilesLang?: string;
  /** Keys of the task's strings: fill (check before all slots are full), green (a retry with some right), again (a retry with none), erase (button). */
  strings: { fill: string; green: string; again: string; erase: string };
  /** The task is done (ok = right, also after a retry); slots and tiles are already drawn. */
  onDone?: (ok: boolean) => void;
}

interface ExamBuilder {
  slotsEl: HTMLDivElement;
  /** The tiles; empty in the reusable-keys mode (put your own keys here). */
  tilesEl: HTMLDivElement;
  slotEls: HTMLButtonElement[];
  tileEls: HTMLButtonElement[];
  eraseBtn: HTMLButtonElement;
  checkBtn: HTMLButtonElement;
  /** Lay it out after slotsEl. */
  hint: HTMLParagraphElement;
  /** Puts a unit in the next free slot (pool mode: takes the first free tile equal to it); shakes when it can't. */
  put(unit: string): void;
  /** Puts the tile of the pool with this index in the next free slot. */
  putTile(t: number): void;
  /** Back one unit: the last that is not locked. */
  erase(): void;
  /** Checks (not before all slots are full); one more try after the first miss. */
  check(): void;
  /** The units now in the slots (null = empty). */
  values(): (string | null)[];
  /** Sets the task's keys: Enter = check, Backspace / Delete = erase, then `extra`, then keyUnit. */
  setKeys(extra?: (e: KeyboardEvent) => unknown): void;
}

type ExamBuilderFactory = (ctx: ExamRendererCtx, opts: ExamBuilderOptions) => ExamBuilder;

// ---- session, records ----

interface ExamSession {
  /** 'review' = the round from the mistakes screen (KFExam.reviewPlan): tasks of several stations, no strikes, no records. */
  mode: 'station' | 'exam' | 'review';
  /** Station id (mode 'station' only). */
  station?: string;
  tasks: ExamSessionTask[];
  index: number;
  score: number;
  results: boolean[];
  /** Mistakes made in the exam, or strikes of a practice station round (ExamUnit.practice). */
  cards: number;
  byStation: Record<string, { right: number; total: number }>;
  task?: ExamSessionTask;
  answered?: boolean;
  /** ExamConfig.sendOff: the red card was shown, the next «Siguiente» ends the exam with the send-off screen. */
  sentOff?: boolean;
  /** Review round: its finish screen was built (once). */
  finished?: boolean;
  /** ExamConfig.var: the VAR was used in this exam. */
  varUsed?: boolean;
}

/** KF.gameData(slug): sync merges numbers by adding deltas, so the engine clamps them on load. */
interface ExamRecords {
  v: 1;
  /** Station id → record. */
  st: Record<string, { best: number; max: number; stars: number; plays: number }>;
  exam: { n: number; grade: string; nota: string } | null;
  /** Station id → answers over all rounds. */
  topics: Record<string, { right: number; total: number }>;
}

// ---- API ----

interface ExamMountOptions {
  /** Drawings (art(key), hero()). Present but falsy = it failed to load: the load error is shown. */
  art?: ExamArt;
  /** Renderers of the unit's own task types (and overrides of the generic ones). */
  types?: ExamRenderers;
  /** Default: #exam-root. */
  root?: HTMLElement;
  /** How likely a task is drawn into a round / the exam (≥ 0, 0 = only as a last resort). Default: all equal. */
  weight?: (task: ExamTask) => number;
  /** Called once per resolved task, right after the engine's own KF.answer. Errors in it are caught and warned. */
  onAnswer?: (task: ExamSessionTask, correct: boolean) => void;
}

/** A task as short plain text (KFExam.describe): no markup, `[x]` marks removed, each field at most 160 characters («…» when cut). */
interface ExamDescription {
  /** The question. */
  q: string;
  /** Text the question refers to: passage, listen sentence or the task's own text. */
  ctx?: string;
  /** The right answer; missing when no short one exists (label, paint, …). */
  a?: string;
}

interface ExamOneOptions {
  /** The task's unit: its texts, language and extra data. */
  unit: ExamUnit;
  /** The unit's drawings (art.js). */
  art?: ExamArt;
  task: ExamTask;
  /** The answer, once. `info` = what the unit's own feedback would show (right answer, note, soft). */
  resolve: (correct: boolean, info: ExamResolveInfo) => void;
}

/** A task shown by KFExam.renderOne. */
interface ExamOne {
  /** Its box (`.exam-one`), appended to the root. */
  el: HTMLElement;
  /** The unit's texts, for the page's feedback. */
  T: KFT;
  /** Language of the task's texts. */
  lang: string;
  /** Takes the task away with its keys, drag and observers; a late answer is ignored. */
  destroy(): void;
}

interface KFExamAPI {
  /** Renders the hub, the rounds, the exam and the dialogs of the unit into the root and wires the keyboard. */
  mount(unit: ExamUnit | undefined, opts?: ExamMountOptions): void;
  /** One task of a generic type outside its unit's page (mixer, island): question, passage and work area with the unit's drawings, texts and
   *  language; no feedback, coins or log. null = it cannot be shown there (own type, `listen`, missing scene). destroy() before the next. */
  renderOne(root: HTMLElement, options: ExamOneOptions): ExamOne | null;
  /** Checks a unit for what tsc can't: answers in range, sort bins, pairs, order items, exam stations, unique ids, renderers. */
  validate(unit: ExamUnit, types?: ExamRenderers): string[];
  /** Id of a task in the mistake log: `<stationId>/<task.id>` or `<stationId>/<hash of the authored task>` (base36 FNV-1a).
   *  Pure; ignores the engine-added `station` key and key order. */
  taskId(task: ExamTask, stationId: string): string;
  /** A task as short plain text for the mistakes page. q = task.q; ctx = passage / listen / text; a = the right answer by type
   *  (choice: label or option; tf: T('true'|'false'); fill: answer; pick: the [asked] words «, »; order: items « → »; sort: «bin: items; …»;
   *  pairs: «a – b; …»; label: none), then the own type's `renderers[type].describe(task, T)` merged over it (an own renderer of a generic
   *  type name skips the generic part). `T` = the mount's engine texts for tf; without it the Spanish defaults. Pure, never throws. */
  describe(task: ExamTask, renderers?: ExamRenderers, T?: KFT): ExamDescription;
  /** The tasks of a review round from the mistake log `KF.mistakes(slug)` (pure; needs KFMistakes). Pool = KFMistakes.reviewRows (unfixed + due
   *  tasks), resolved against the unit's current tasks (unknown keys dropped) and `eligible` (default: a generic label task needs a scene
   *  name and labels; mount also checks the drawn scene). count = the whole pool; tasks = its top 8 interleaved by station (the next task
   *  of the largest remaining station group other than the previous one; a tie goes to the group whose next task ranks higher). */
  reviewPlan(unit: ExamUnit, log: KFMistakeLog | undefined, today: string, eligible?: (task: ExamSessionTask) => boolean): { count: number; tasks: ExamSessionTask[] };
  /** The generic renderers (choice, tf, sort, order, pairs, label, fill, pick), set by shared/exam/types.js. */
  types: ExamRenderers;
  /** The word builder (tiles / keys → slots, check, one retry), set by shared/exam/types.js. */
  builder?: ExamBuilderFactory;
}

declare var KFExam: KFExamAPI;

interface Window {
  KFExam: KFExamAPI;
}
