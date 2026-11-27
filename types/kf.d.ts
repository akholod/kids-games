// Ambient types for the cross-file globals (classic scripts, no modules). Source of truth: shared/kf.js.
// Keep this file free of top-level import/export: it must stay a global declaration file.

type KFLang = 'uk' | 'es';

// ---- i18n ----

type KFDictValue = string | ((vars: Record<string, any>) => string);
type KFDict = Record<string, KFDictValue>;

/** T('key', { n }) — missing keys fall back to uk, then to the key itself. */
interface KFT {
  (key: string, vars?: Record<string, any>): string;
  has(key: string): boolean;
  /** Fills [data-i18n] text and [data-i18n-placeholder|-aria-label|-title] attributes. */
  apply(root?: ParentNode): void;
}

// ---- state ----

/** Counters of one task in one day: right at once / right with retries or help / wrong. */
interface KFMistakeCounts {
  r: number;
  s: number;
  w: number;
  /** Seconds since that UTC midnight (0–86399) of the last clean right answer (r). */
  lr?: number;
  /** The same for the last not clean answer (w or s). */
  lw?: number;
}

/** One example of a wrong answer: the question, the right answer and an optional short code. */
interface KFMistakeExample {
  q: string;
  a: string;
  code?: string;
}

interface KFMistakeLog {
  days: Record<string, Record<string, KFMistakeCounts>>;
  ex: Record<string, KFMistakeExample>;
}

interface KFStats {
  correct: number;
  wrong: number;
  games: number;
  perfect: number;
  streak: number;
  bestStreak: number;
  packs: number;
  dayStreak: number;
  /** YYYY-MM-DD of the last played day. */
  lastDay: string;
}

interface KFGameRecord {
  plays: number;
  best: number;
  max: number;
  lastPlayed: number;
}

interface KFState {
  v: number;
  coins: number;
  /** card id -> count */
  cards: Record<string, number>;
  /** creature id -> count */
  creatures: Record<string, number>;
  /** achievement id -> timestamp */
  achievements: Record<string, number>;
  /** slug -> result summary */
  games: Record<string, KFGameRecord>;
  /** slug -> game-specific saved data (see KF.gameData) */
  gameData: Record<string, any>;
  /** day -> slug -> coin units a game gave that day before the cap (only today is kept) */
  earned: Record<string, Record<string, number>>;
  /** slug -> mistake log of the last 30 UTC days (see KF.mistake); `ex` = JSON of a KFMistakeExample per key */
  mistakes: Record<string, { days: Record<string, Record<string, KFMistakeCounts>>; ex: Record<string, string> }>;
  /** ids of the window.KF_NEWS entries this player has seen (KF.seeNews) */
  newsSeen: string[];
  stats: KFStats;
}

/** Entry of window.KF_NEWS (shared/news.js). */
interface KFNewsEntry {
  id: string;
  /** release day YYYY-MM-DD */
  date: string;
  sites: KFLang[];
  icon: string;
  /** slug of the game the item opens */
  game?: string;
  /** catalog hash the item opens, e.g. '#creatures' */
  link?: string;
  uk: { title: string; text: string };
  es?: { title: string; text: string };
}

/** A news item as returned by KF.news(): texts in the site language. */
interface KFNewsItem {
  id: string;
  date: string;
  icon: string;
  title: string;
  text: string;
  /** the listed game it opens (title in the site language), or null */
  game: KFGame | null;
  /** the game URL (games/<slug>/) or the catalog hash, or null */
  href: string | null;
}

// ---- registry ----

type KFCategoryId = 'math' | 'english' | 'fun' | 'sociales' | 'ukrainian' | 'lengua';
type KFGameStatus = 'ready' | 'beta' | 'soon';

interface KFGame {
  slug: string;
  /** Ukrainian title (the Spanish one is in `es`; siteGames() resolves both). */
  title: string;
  emoji: string;
  category: KFCategoryId;
  desc: string;
  status: KFGameStatus;
  sites: KFLang[];
  es: { title: string; desc: string };
  /** An exam unit (KFExam) with a review round: the catalog card shows the «🔁 N» badge that opens `games/<slug>/?fallos`. */
  reviewRound?: boolean;
}

interface KFCategory {
  title: string;
  emoji: string;
}

type KFCardCat = 'common' | 'futsal' | 'rare' | 'legend';

/** Entry of window.KF_CARDS (shared/cards.js). */
interface KFCard {
  id: string;
  name: string;
  cat: KFCardCat;
  /** Ukrainian player. */
  ua?: boolean;
}

/** A card as returned by openPack()/giveCard(). */
interface KFCardGot extends KFCard {
  isNew: boolean;
}

type KFCreatureCat = 'common' | 'rare' | 'legend';

/** Entry of window.KF_CREATURES (shared/creatures.js). */
interface KFCreature {
  id: string;
  n: number;
  cat: KFCreatureCat;
  /** element, e.g. 'earth' */
  el: string;
  uk: string;
  es: string;
}

/** A creature as returned by openPack('creatures'). */
interface KFCreatureGot extends KFCreature {
  isNew: boolean;
}

/** Collection name = the key of the owned counts in the state. */
type KFCollection = 'cards' | 'creatures';

interface KFCardCatInfo {
  label: string;
  /** chance (%) that a pack card is from this category */
  weight: number;
  /** coins for selling one duplicate */
  sell: number;
}

interface KFAchievement {
  id: string;
  icon: string;
  title: string;
  desc: string;
  check: (s: KFState) => boolean;
}

// ---- auth ----

interface KFUser {
  id: number;
  name: string;
  avatar?: string;
  [k: string]: any;
}

type KFAuthStatus = 'guest' | 'pending' | 'synced' | 'offline' | 'expired';

/** Test mode (`?parent`): `KF.auth` is a per-tab sandbox (sessionStorage `kf-test-auth`, never the network) with a demo player
 * (PIN 1234) and the server's validation/error codes, so `'test_mode'` is no longer returned (kept for compatibility). */
interface KFAuthResult {
  ok: boolean;
  user?: KFUser;
  hasGuestProgress?: boolean;
  error?: string;
  attemptsLeft?: number;
  retryAfter?: number;
}

interface KFAuth {
  readonly user: KFUser | null;
  readonly status: KFAuthStatus;
  users(): Promise<{ ok: boolean; users?: KFUser[]; error?: string }>;
  login(userId: number, pin: string): Promise<KFAuthResult>;
  register(name: string, pin: string, avatar?: string): Promise<KFAuthResult>;
  /** Saves a new shirt (`KFKit.format(kit)`, or an old picture avatar). Online only; no PIN needed. */
  setAvatar(avatar: string): Promise<KFAuthResult>;
  /** Renames the player; `pin` = the current PIN (wrong PINs count towards the login lockout). */
  rename(name: string, pin: string): Promise<KFAuthResult>;
  /** Changes the PIN; `pin` = the current one. Other devices stay logged in. */
  changePin(pin: string, newPin: string): Promise<KFAuthResult>;
  hasGuestProgress(): boolean;
  adoptGuest(): boolean;
  logout(opts?: { force?: boolean }): Promise<{ ok: boolean; lost?: boolean }>;
}

// ---- events ----

interface KFEvents {
  change: KFState;
  /** coins delta (can be negative) */
  coins: number;
  achievement: KFAchievement;
  card: KFCardGot;
  pack: KFCardGot[] | KFCreatureGot[];
  /** slug of the game that reached its daily cap */
  'earn-cap': string;
  auth: { user: KFUser | null; status: KFAuthStatus };
}

// ---- KF ----

interface KFAPI {
  lang: KFLang;
  i18n(dicts: { uk: KFDict } & Partial<Record<KFLang, KFDict>>): KFT;
  GAMES: KFGame[];
  CATEGORIES: Record<KFCategoryId, KFCategory>;
  CARDS: KFCard[];
  CARD_CATS: Record<KFCardCat, KFCardCatInfo>;
  CREATURES: KFCreature[];
  CREATURE_CATS: Record<KFCreatureCat, KFCardCatInfo>;
  ACHIEVEMENTS: KFAchievement[];
  PACK_PRICE: number;
  PACK_SIZE: number;
  TEST_MODE: boolean;
  AVATARS: string[];
  auth: KFAuth;
  /** Three-way state merge (exposed for unit tests). */
  _merge3(base: any, local: any, server: any): KFState;

  /** The live state object (mutated in place). */
  get(): KFState;
  isPlayable(game: Pick<KFGame, 'status'>): boolean;
  isListed(game: Pick<KFGame, 'status'>): boolean;
  /** Listed games of the current site, title/desc in the site language. */
  siteGames(): KFGame[];
  /** Days a news entry stays visible after its date. */
  NEWS_DAYS: number;
  /** Unseen news of this site from the last NEWS_DAYS days, newest first, at most 4 ([] while the feature is beta, outside test mode). */
  news(): KFNewsItem[];
  /** Marks news entries as seen by this player (synced like the rest of the progress). */
  seeNews(ids: string[]): void;
  on<K extends keyof KFEvents>(type: K, fn: (payload: KFEvents[K]) => void): () => void;

  /** Correct answer = +1 coin; coin: 0.5 pays every 2nd, false/0 nothing. */
  answer(slug: string, correct: boolean, opts?: { coin?: number | boolean }): void;
  /** End of round. `bonus` is the perfect-round reward (default 5); the returned `bonus` is what was really paid. */
  finishGame(slug: string, opts?: { score?: number; max?: number; bonus?: number }): { perfect: boolean; bonus: number; coins: number };
  /** Coins by a game's own rule (counted in the daily budget). Returns coins paid. */
  earn(slug: string, n: number): number;
  addCoins(n: number): void;
  /** Returns false (and changes nothing) if not enough coins. */
  spendCoins(n: number): boolean;
  /** Returns null for an unknown id. Emits 'card'. */
  giveCard(id: string): KFCardGot | null;
  cardImg(id: string, thumb?: boolean): string;
  /** images/creatures/<KF.lang>/[thumb/]<id>[-b].webp */
  creatureImg(id: string, opts?: { back?: boolean; thumb?: boolean }): string;
  /** Name in the site language. */
  creatureName(c: Pick<KFCreature, 'uk' | 'es'>): string;

  /** Game-specific persistent data (plain JSON). Read returns {} when nothing is saved. */
  gameData<T = any>(slug: string): T;
  gameData<T = any>(slug: string, value: T): T;

  /** Logs one resolved task: 'r' right at once, 's' right with retries/help, 'w' wrong. `example` is kept only for 'w'.
   *  Invalid slug/key (non-empty, ≤ 64 chars) or outcome is ignored. */
  mistake(slug: string, key: string, outcome: 'r' | 's' | 'w', example?: KFMistakeExample): void;
  /** A display copy of a game's mistake log (counters are non-negative integers; unknown slug = empty). */
  mistakes(slug: string): KFMistakeLog;

  canBuyPack(): boolean;
  /** PACK_SIZE cards (default) or creatures, or null if not enough coins / empty or unknown collection. Emits one 'pack' event. */
  openPack(col?: 'cards'): KFCardGot[] | null;
  openPack(col: 'creatures'): KFCreatureGot[] | null;
  openPack(col?: KFCollection): KFCardGot[] | KFCreatureGot[] | null;
  /** Extra copies in a collection (default football cards). */
  duplicates(col?: KFCollection): number;
  /** Sells ONE extra copy; returns coins gained (0 if no duplicate). */
  sellDuplicate(id: string, col?: KFCollection): number;
  sellAllDuplicates(col?: KFCollection): number;
  exportCode(): string;
  importCode(code: string): boolean;
  reset(): void;
}

// ---- kf-ui.js ----

interface KFUIAPI {
  toast(message: string, kind?: string): void;
  confetti(): void;
  updateCoins(): void;
  updateSync(): void;
  SYNC: Record<string, { short: string; long: string }>;
}

// ---- math-exam engine (games/math-exam/ENGINE-API.md) ----

type MathExamPlaceKey = 'UM' | 'C' | 'D' | 'U';
type MathExamTopic = 'valor' | 'columna' | 'redondeo' | 'problemas';
type MathExamKind = 'choice' | 'number' | 'packs' | 'decompose' | 'column' | 'round' | 'problema' | 'fix';

interface MathExamError {
  code: string;
  es: string;
  /** uk only */
  ua?: string;
}

interface MathExamCheck {
  correct: boolean;
  error?: MathExamError;
}

interface MathExamTask {
  id: string;
  topic: MathExamTopic;
  level: number;
  kind: MathExamKind;
  lang: KFLang;
  es: string;
  /** uk only */
  ua?: string;
  hint?: string;
  answer: any;
  choices?: { label: string; value: any }[];
  /** kind-specific payload, see ENGINE-API.md */
  data: any;
  [k: string]: any;
}

interface MathExamSkill {
  key: string;
  topic: MathExamTopic;
  level: number;
}

interface MathExamAPI {
  /** `topic.level.v1` → its skill; null for anything but a known topic, an existing level and v1 (never clamped). */
  parseSkillKey(key: string): MathExamSkill | null;
  /** Review round: valid skills deduped; `count` = all of them, `skills` = the first 8, spread over topics (no RNG). */
  reviewPlan(keys: readonly string[]): { count: number; skills: MathExamSkill[] };
  fmt(n: number): string;
  PLACES: { key: string; es: string; ua: string; value: number }[];
  TOPICS: { key: string; es: string; ua: string }[];
  LEVELS: Record<MathExamTopic, { level: number; es: string; ua: string }[]>;
  digits(n: number): Record<MathExamPlaceKey, number>;
  roundTo(n: number, place: 'D' | 'C' | 'UM'): number;
  makeTask(topic: MathExamTopic, level?: number, rng?: () => number, lang?: KFLang): MathExamTask;
  checkAnswer(task: MathExamTask, value: any): MathExamCheck;
  checkColumnStep(task: MathExamTask, stepIndex: number, digit: any, carryOrBorrow?: any): MathExamCheck;
  checkOp(task: MathExamTask, op: string): MathExamCheck;
  makeExam(opts?: {
    count?: number;
    weights?: Partial<Record<MathExamTopic, number>>;
    rng?: () => number;
    maxLevels?: Partial<Record<MathExamTopic, number>>;
    lang?: KFLang;
  }): MathExamTask[];
  weakWeights(stats?: Record<string, { right: number; total: number }>): Record<string, number>;
  solveColumn(op: '+' | '-', a: number, b: number): any;
  numberToWords(n: number): string;
}

// ---- globals ----

declare var KF: KFAPI;
declare var KFUI: KFUIAPI;
declare var KF_SITE: { lang: KFLang };
declare var KF_CARDS: KFCard[];
declare var KF_CREATURES: KFCreature[];
declare var KF_NEWS: KFNewsEntry[];
declare var MathExam: MathExamAPI;
// Loosely typed for now (typed by the lanes that migrate those games).
declare var SP_CONTENT: SPContent;
declare var SP_TYPES: ExamRenderers;
declare var SPArt: ExamArt;
declare var SP_MAPS: any;
declare var QUIZ_QUESTIONS: any;

interface Window {
  KF: KFAPI;
  KFUI: KFUIAPI;
  KF_SITE: { lang: KFLang };
  KF_CARDS: KFCard[];
  KF_CREATURES: KFCreature[];
  MathExam: MathExamAPI;
  SP_CONTENT: SPContent;
  SP_TYPES: ExamRenderers;
  SPArt: ExamArt;
  SP_MAPS: any;
  QUIZ_QUESTIONS: any;
  // test hooks
  __sp: any;
  __mathExam: any;
  __quiz: any;
  __goalkeeper: any;
  __album: any;
}
