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
  /** Star Wars card id -> count (kept whatever the availability flag says) */
  starwars: Record<string, number>;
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
  /** utcDay -> what lay on the map of the school that day and what was taken (KF.finds); the last 30 days */
  finds: Record<string, KFDayFinds>;
  /** ids of the window.KF_NEWS entries this player has seen (KF.seeNews) */
  newsSeen: string[];
  /** Club shirts bought or taken free (KFKit.CLUBS ids). Server-authoritative; prize shirts are not stored. */
  clubShirts: string[];
  /** The one club shirt taken free. Server-authoritative, set once. */
  freeClub: string | null;
  /** The pupil's look `l:<hair>:<colour>:<skin>:<0|1>` (KFKit.parseLook); null = the default. */
  look: string | null;
  stats: KFStats;
}

// ---- Coins and gifts on the map of the school (.pi/plan-finds.md) ----

interface KFDayFinds {
  /** 'c@<place> g@<place>@<slug>'; the position in it = the slot */
  set: string;
  /** number of a coin in `set` -> 'c'; 'g' (the gift) -> '<collection>:<card id>' */
  got: Record<string, string>;
  /** The game of the gift, once a round of it is over */
  ready?: string;
}

interface KFFind {
  /** '<utcDay>/<slot>' */
  id: string;
  kind: 'coin' | 'gift';
  /** A place of the school (KFPlace) or a meadow of the yard: swings, pond */
  place: string;
  /** The game that opens the gift; '' for a coin */
  slug: string;
  /** The gift can be opened */
  ready: boolean;
}

type KFFindTaken =
  | { id: string; kind: 'coin'; coins: number }
  | { id: string; kind: 'gift'; collection: KFCollection; card: KFCardGot | KFCreatureGot | KFStarWarsGot };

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

/** A room or a corner of the school where a game lives (home/places.js). */
type KFPlace = 'lab' | 'globe' | 'library' | 'english' | 'math' | 'horreo' | 'ark' | 'stadium' | 'pier';

interface KFGame {
  slug: string;
  /** Ukrainian title (the Spanish one is in `es`; siteGames() resolves both). */
  title: string;
  emoji: string;
  category: KFCategoryId;
  /** Its room on the home screen «Моя школа». */
  place: KFPlace;
  desc: string;
  status: KFGameStatus;
  sites: KFLang[];
  es: { title: string; desc: string };
  /** An exam unit (KFExam) with a review round: the catalog card shows the «🔁 N» badge that opens `games/<slug>/?fallos`. */
  reviewRound?: boolean;
  /** Its rounds have different lengths: the best score has no «out of» and no stars in the school. */
  mixedRounds?: boolean;
  /** A best score means nothing here (the island: the town is the record), so none is shown. */
  noRecord?: boolean;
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

type KFStarWarsCat = 'common' | 'rare' | 'legend';
type KFStarWarsFaction = 'jedi' | 'sith' | 'rebels' | 'empire' | 'republic' | 'separatists' | 'hunters' | 'droids';

/** Entry of window.KF_STARWARS (shared/starwars.js). */
interface KFStarWars {
  id: string;
  n: number;
  cat: KFStarWarsCat;
  fac: KFStarWarsFaction;
  uk: string;
  es: string;
}

/** A Star Wars card as returned by openPack('starwars'). */
interface KFStarWarsGot extends KFStarWars {
  isNew: boolean;
}

/** Collection name = the key of the owned counts in the state. */
type KFCollection = 'cards' | 'creatures' | 'starwars';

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

// ---- card exchanger (BACKEND.md «Card exchanger») ----

type KFTradeCollection = 'cards' | 'creatures' | 'starwars';
/** The manifest's `cat`: football cards `common | futsal | rare | legend`, creatures and Star Wars `common | rare | legend`. */
type KFTradeRarity = 'common' | 'futsal' | 'rare' | 'legend';

/** One deposited copy: the offer (`offerStatus`) and its token (`tokenStatus`). Times are ms since epoch. */
interface KFTradeEntry {
  id: number;
  /** Where the token is now (1 = general). */
  exchangerId: number;
  /** Where the card was deposited. */
  originId: number;
  collection: KFTradeCollection;
  /** The deposited card. */
  cardId: string;
  rarity: KFTradeRarity;
  depositedAt: number;
  /** depositedAt + 72 h: the system fallback in the general exchanger. */
  fallbackAt: number;
  offerStatus: 'available' | 'taken' | 'returned';
  tokenStatus: 'waiting' | 'redeemed' | 'cancelled';
  receivedCard: string | null;
  receivedSource: 'player' | 'system' | null;
  doneAt: number | null;
}

interface KFTradeFriend {
  id: number;
  name: string;
  avatar: string;
}

interface KFTradeExchanger {
  id: number;
  kind: 'friend' | 'general';
  status: 'pending' | 'active' | 'closing' | 'closed' | 'declined' | 'expired';
  rev: number;
  friend: KFTradeFriend | null;
  inviterId: number | null;
  invitedByMe: boolean;
  createdAt: number;
  /** Invitation expiry. */
  expiresAt: number | null;
  closingAt: number | null;
  /** closingAt + 72 h. */
  closesAt: number | null;
  closedAt: number | null;
  closedBy: number | null;
}

type KFTradeNotificationKind =
  | 'invite'
  | 'invite_accepted'
  | 'invite_declined'
  | 'invite_expired'
  | 'closing'
  | 'closed'
  | 'award'
  | 'offer_taken'
  | 'refund';

/** `payload` per kind: see BACKEND.md «Notification kinds». */
interface KFTradeNotification {
  id: number;
  kind: KFTradeNotificationKind;
  ref: string;
  payload: any;
  createdAt: number;
}

interface KFTradeLimits {
  openTokens: number;
  depositsPerDay: number;
  exchangers: number;
  invitesPerDay: number;
  inviteExpiryDays: number;
  requestsPerMinute: number;
  closingHours: number;
  fallbackHours: number;
}

/** `GET /api/trade` (also carried by every answer and by the 'trade' event). */
interface KFTradeView {
  eligible: boolean;
  generalId: number;
  limits: KFTradeLimits;
  usage: { openTokens: number; depositsToday: number; exchangers: number; invitesToday: number } | null;
  /** Current server progress.rev; when newer than the local base the client has already pulled (or is pulling). */
  progressRev: number;
  entries: KFTradeEntry[];
  exchangers: KFTradeExchanger[];
  notifications: KFTradeNotification[];
}

interface KFTradePlayer extends KFTradeFriend {
  /** An open exchanger with me, if any. */
  exchanger: { id: number; status: KFTradeExchanger['status'] } | null;
}

/** A friend's available offer; `owned` = I already own that card (cannot be chosen). */
interface KFTradeOffer {
  id: number;
  collection: KFTradeCollection;
  cardId: string;
  rarity: KFTradeRarity;
  depositedAt: number;
  owned: boolean;
}

interface KFTradeOutcome {
  kind: 'invite' | 'respond' | 'deposit' | 'redeem' | 'close' | 'ack';
  exchangerId?: number;
  status?: KFTradeExchanger['status'];
  /** invite: crossed invitations were merged into an accepted exchanger. */
  crossed?: boolean;
  /** deposit/redeem: the token's id. */
  entryId?: number;
  collection?: KFTradeCollection;
  /** deposit: the deposited card; redeem: the received card. */
  cardId?: string;
  rarity?: KFTradeRarity;
  tokenId?: number;
  offerId?: number;
  source?: 'player' | 'system';
  closingAt?: number;
  closesAt?: number;
  acked?: number;
}

/** Answer of a mutation (`ok: true`). The inventory is already reconciled into `KF.get()` when `progress` is present. */
interface KFTradeMutation {
  outcome: KFTradeOutcome;
  exchanger?: KFTradeExchanger;
  entry?: KFTradeEntry;
  progress?: { rev: number; state: KFState };
  trade: KFTradeView;
  replayed?: boolean;
}

/**
 * Client errors (no server answer): `'auth'` (guest / session lost), `'offline'` (no network or the answer was not seen:
 * the action is kept and retried with the same operationId), `'unsafe'` (no Web Locks: `KF.syncSafe` is false).
 * `'conflict'` = progress changed meanwhile (already reconciled; retry once). Server codes: `not_eligible`, `no_duplicate`,
 * `no_missing`, `limit`, `closed`, `offer_unavailable`, `token_done`, `idempotency_mismatch`, `not_found`, `bad_request`, …
 */
interface KFTradeFail {
  ok: false;
  error: string;
  retryAfter?: number;
  /** error `limit`: which limit. */
  limit?: 'tokens' | 'deposits' | 'exchangers' | 'invites' | 'invite_same' | 'pair' | 'rate';
  /** error `not_eligible` on an invitation: the invited friend is not eligible. */
  who?: 'friend';
  /** limit `pair`: the existing exchanger. */
  exchangerId?: number;
}

type KFTradeResult<T> = ({ ok: true } & T) | KFTradeFail;

interface KFTradeAPI {
  /** `GET /api/trade`. Resolves a not-yet-answered earlier action first; pulls progress when the server awarded cards meanwhile. */
  load(): Promise<KFTradeResult<KFTradeView>>;
  /** Eligible active players (friend picker). */
  players(): Promise<KFTradeResult<{ players: KFTradePlayer[] }>>;
  /** One exchanger with my entries in it and the friend's available offers. */
  get(id: number): Promise<KFTradeResult<{ exchanger: KFTradeExchanger; entries: KFTradeEntry[]; offers: KFTradeOffer[]; progressRev: number; serverTime: number }>>;
  invite(friendId: number): Promise<KFTradeResult<KFTradeMutation>>;
  respond(id: number, accept: boolean): Promise<KFTradeResult<KFTradeMutation>>;
  /** Put ONE duplicate (count >= 2) into exchanger `id` (1 = general). */
  deposit(id: number, cardId: string, collection?: KFTradeCollection): Promise<KFTradeResult<KFTradeMutation>>;
  /** Friend exchangers: spend token `tokenId` on the friend's offer `offerId`. */
  redeem(id: number, tokenId: number, offerId: number): Promise<KFTradeResult<KFTradeMutation>>;
  /** Active → closing (72 h); a pending invitation is cancelled / declined. */
  close(id: number): Promise<KFTradeResult<KFTradeMutation>>;
  /** Marks notifications as read (≤ 100 ids). */
  ack(ids: number[]): Promise<KFTradeResult<KFTradeMutation>>;
  /** `?parent` only: moves the sandbox clock forward and runs the lazy passes (emits 'trade' when something changed). */
  _sandboxAdvance?(hours: number): void;
  /** `?parent` only: forgets the sandbox exchanger data (re-seeded on the next call). */
  _sandboxReset?(): void;
}

// ---- club shirts (BACKEND.md «Club shirts») ----

interface KFClubStatus {
  owned: boolean;
  /** A logged-in player may take this shirt free (std or rare, not owned, the free choice not used). */
  canFree: boolean;
  /** Coins; 0 for prizes. */
  price: number;
  /** Achievement id of a prize shirt. */
  need: string | null;
  /** Progress towards a prize (both 0 for shirts on sale). */
  current: number;
  target: number;
}

/** `error`: `guest`, `auth`, `offline`, `unsafe` (no Web Locks), `conflict`, `bad_request`, `locked` (a prize), `free_used`,
 * `price_changed`, `insufficient_coins`. `coins` = the wallet afterwards; `charged` = 0 for a free or an owned shirt. */
type KFClubResult =
  | { ok: true; id: string; charged: number; alreadyOwned: boolean; coins: number }
  | { ok: false; error: string };

// ---- events ----

interface KFEvents {
  change: KFState;
  /** After `KF.answer`: everything is counted and saved already. */
  answer: { slug: string; correct: boolean };
  /** Wallet change (can be negative). Not fired for the credit of a round purse: see 'settle'. */
  coins: number;
  achievement: KFAchievement;
  card: KFCardGot;
  pack: KFCardGot[] | KFCreatureGot[] | KFStarWarsGot[];
  /** Something was taken on the map of the school (no 'coins' / 'card' event for it) */
  find: KFFindTaken;
  /** A finished round has opened the gift that waits in the school */
  'gift-ready': { slug: string };
  /** slug of the game that reached its daily cap */
  'earn-cap': string;
  auth: { user: KFUser | null; status: KFAuthStatus };
  /** The fresh trade view after an answer / a load that changed the trade state (inventory changes also fire 'change'). */
  trade: KFTradeView;
  /** The round purse changed: the open round, or null when it was closed / abandoned / discarded. */
  purse: KFRoundSnapshot | null;
  /** A round was settled by `finishGame` (credited or discarded). */
  settle: KFRoundReceipt;
}

// ---- Round purse ----

/** Read-only view of the open round: its coins are waiting in the purse, the wallet is not changed yet. */
interface KFRoundSnapshot {
  id: number;
  slug: string;
  /** Coins that would be credited now (after the daily budget; for `budgetAtFinish` rounds a preview). */
  coins: number;
  status: 'open';
}

/** Result of `finishGame`. A repeated finish of an already settled round returns the same receipt. */
interface KFRoundReceipt {
  perfect: boolean;
  /** The perfect-round bonus really paid (after the daily budget), included in `credited`. */
  bonus: number;
  /** The wallet after the finish. */
  coins: number;
  /** Coins moved from the purse (+ bonus) into the wallet; 0 for `credit: false` or an empty round. */
  credited: number;
  /** The wallet before the finish (`coins - credited`, unless something else changed it). */
  walletBefore: number;
  /** The settled round; null when the finish had no round and no coins (nothing to show). */
  roundId: number | null;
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
  /** The manifest, or [] while the collection is unavailable (beta = test mode only, or no shared/starwars.js on the page). */
  STARWARS: KFStarWars[];
  STARWARS_CATS: Record<KFStarWarsCat, KFCardCatInfo>;
  ACHIEVEMENTS: KFAchievement[];
  PACK_PRICE: number;
  PACK_SIZE: number;
  TEST_MODE: boolean;
  /** The home screen is «Моя школа» (home/) instead of the list of games. */
  HOME_ON: boolean;
  /** false without Web Locks (`navigator.locks`): tabs are not coordinated, trade actions must stay disabled. */
  syncSafe: boolean;
  AVATARS: string[];
  auth: KFAuth;
  /** Card exchanger. */
  trade: KFTradeAPI;
  /** null = no such shirt (or a page without shared/kit.js). */
  clubStatus(id: string): KFClubStatus | null;
  /** Buys a club shirt or takes it free. Online only (except `?parent`); safe to repeat. Equipping is `auth.setAvatar`. */
  acquireClub(id: string, opts: { mode: 'free' | 'buy'; expectedPrice: number }): Promise<KFClubResult>;
  /** The stored look of the pupil (`l:…`), null = the default. */
  readonly look: string | null;
  /** false = not logged in or not a valid look. Works offline. */
  setLook(look: string): boolean;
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

  /** Correct answer = +1 coin; coin: 0.5 pays every 2nd, false/0 nothing. Coins go into the round purse (the wallet is not changed). */
  answer(slug: string, correct: boolean, opts?: { coin?: number | boolean }): void;
  /** Starts a fresh round (discards any unfinished purse). `budgetAtFinish`: the round's raw coin units are budgeted at the paying finish instead of per answer. */
  roundStart(slug: string, opts?: { budgetAtFinish?: boolean }): KFRoundSnapshot;
  /** The open round, or null. */
  round(): KFRoundSnapshot | null;
  /** Discards the open round's purse (coins lost, nothing refunded or rolled back). Safe when no round is open. */
  roundAbandon(): void;
  /**
   * End of round. `bonus` is the perfect-round reward (default 5, budgeted into the purse). The purse of `slug` is credited to
   * the wallet once (`credit: false` discards it, no bonus). Idempotent per round: a repeated finish returns the same receipt.
   */
  finishGame(slug: string, opts?: { score?: number; max?: number; bonus?: number; credit?: boolean }): KFRoundReceipt;
  /** Coins by a game's own rule (daily budget), into the round purse. Returns the coins added to the purse. */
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
  /** images/starwars/<KF.lang>/[thumb/]<id>[-b].webp */
  starwarsImg(id: string, opts?: { back?: boolean; thumb?: boolean }): string;
  /** Name in the site language (Ukrainian fallback). */
  starwarsName(c: Pick<KFStarWars, 'uk' | 'es'>): string;

  /** Game-specific persistent data (plain JSON). Read returns {} when nothing is saved. */
  gameData<T = any>(slug: string): T;
  gameData<T = any>(slug: string, value: T): T;

  /** What lies on the map of the school now: today's coins and gift, and gifts of the last days that are ready. */
  finds(): KFFind[];
  /** Takes one; null = taken already, not ready, unknown. */
  takeFind(id: string): KFFindTaken | null;

  /** Logs one resolved task: 'r' right at once, 's' right with retries/help, 'w' wrong. `example` is kept only for 'w'.
   *  Invalid slug/key (non-empty, ≤ 64 chars) or outcome is ignored. */
  mistake(slug: string, key: string, outcome: 'r' | 's' | 'w', example?: KFMistakeExample): void;
  /** A display copy of a game's mistake log (counters are non-negative integers; unknown slug = empty). */
  mistakes(slug: string): KFMistakeLog;

  canBuyPack(): boolean;
  /** PACK_SIZE cards (default), creatures or Star Wars cards, or null if not enough coins / empty or unknown collection. Emits one 'pack' event. */
  openPack(col?: 'cards'): KFCardGot[] | null;
  openPack(col: 'creatures'): KFCreatureGot[] | null;
  openPack(col: 'starwars'): KFStarWarsGot[] | null;
  openPack(col?: KFCollection): KFCardGot[] | KFCreatureGot[] | KFStarWarsGot[] | null;
  /** Extra copies in a collection (default football cards). */
  duplicates(col?: KFCollection): number;
  /** Sells ONE extra copy; returns coins gained (0 if no duplicate). */
  sellDuplicate(id: string, col?: KFCollection): number;
  sellAllDuplicates(col?: KFCollection): number;
  exportCode(): string;
  /** Guests and the `?parent` sandbox only. Refused (returns false, nothing changes) for a real logged-in account. */
  importCode(code: string): boolean;
  /** Guests and the `?parent` sandbox only. Returns false (nothing changes) for a real logged-in account. */
  reset(): boolean;
  /** false while a real account is logged in: `importCode()` / `reset()` are refused (the catalog explains why). */
  parentToolsAllowed(): boolean;
}

// ---- kf-ui.js ----

interface KFUIAPI {
  toast(message: string, kind?: string): void;
  confetti(): void;
  updateCoins(): void;
  updateSync(): void;
  /** Purse chip («+N за матч») in every header coin pill; hidden at 0. */
  updatePurse(snapshot?: KFRoundSnapshot | null): void;
  /**
   * Settlement row on a finish screen + animation into the header coin pill. Call it in the same task as KF.finishGame.
   * Placed into `opts.into`, else `[data-kf-settle]` inside `finishRoot`, else before the first button block.
   * `opts.win` overrides when the win sound plays. Nothing (and an old row removed) for `credited: 0`; the same receipt again returns the existing row.
   */
  roundResult(finishRoot: Element, receipt: KFRoundReceipt, opts?: { into?: Element | null; win?: boolean }): HTMLElement | null;
  /** Gentle «the match coins will be lost» warning before leaving an unfinished round with a non-empty purse; resolves true to leave (immediately when there is nothing to lose). */
  confirmLeave(): Promise<boolean>;
  /**
   * The header's way back (`a.kf-back`, KG-24). A screen inside a page takes it over: `run` instead of leaving, `label` as its words.
   * null = back to the school again.
   */
  setBack(next: { label: string; run: () => void } | null): void;
  /** The words on the header's title sign for a screen inside the page (emoji dropped); null = the page's own `<h1>` again. */
  setTitle(text: string | null): void;
  /** A text as element children with 🪙 ⭐ 🏆 🏅 🔁 📒 drawn as the school's icons (`kf-ico`); textContent stays the same. */
  icons(text: string): (string | Node)[];
  SYNC: Record<string, { short: string; long: string }>;
}

// ---- card-fx.js (catalog only) ----

/** `document` event 'kf-card-fx', detail = { type, rarity?, col? }: the moments for sounds. */
type KFCardFxMoment = 'tear-start' | 'tear-done' | 'reveal' | 'legend-burst';

interface KFCardFxTear {
  /** 0…1, how much of the edge is torn. */
  readonly progress: number;
  /** Tears the rest by itself; returns how long it takes, ms (0 with reduced motion). The hand gesture ends here. */
  run(): number;
  /** Fully torn now. */
  end(): void;
  destroy(): void;
}

interface KFCardFxAPI {
  /** Children of a tiltable card: a sliding shadow + the tilt layer around `inner` (the flip keeps its own rotateY). */
  layers(inner: HTMLElement): HTMLElement[];
  /** Adds the light of the rarity to a card face (common: nothing; legend: rainbow foil); `back` = only at the edges, the text stays clean. */
  foil(face: HTMLElement, rarity: string, opts?: { back?: boolean }): HTMLElement;
  /** Tilt after the mouse / finger; a drag never becomes a click. Returns destroy(). No-op with reduced motion. */
  tilt(card: HTMLElement, opts?: { rarity?: string; hit?: HTMLElement; calm?: () => boolean; intro?: boolean }): () => void;
  /** Tearable pack art; reduced motion: no gesture, run() = 0. */
  tear(hit: HTMLElement, pack: HTMLElement, on?: { onStart?: () => void; onTorn?: () => void }): KFCardFxTear;
  /** Sparks + a ring from the middle of `host`; removes itself. Returns stop(). */
  burst(host: HTMLElement, opts?: { rarity?: string }): () => void;
  emit(type: KFCardFxMoment, detail?: { rarity?: string; col?: string }): void;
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
declare var KFCardFx: KFCardFxAPI;
declare var KF_SITE: { lang: KFLang; version?: string };
declare var KF_CARDS: KFCard[];
declare var KF_CREATURES: KFCreature[];
declare var KF_STARWARS: KFStarWars[];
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
  KFCardFx: KFCardFxAPI;
  KF_SITE: { lang: KFLang; version?: string };
  KF_CARDS: KFCard[];
  KF_CREATURES: KFCreature[];
  KF_STARWARS: KFStarWars[];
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

/** What the catalog page (catalog.js) offers to the school (home/main.js). Exists only when `KF.HOME_ON`. */
interface KFCatalogAPI {
  /** The player button: a guest signs in, an expired session enters the PIN, a player gets «my profile / another player». */
  player(): void;
  /** Invitations and received cards waiting in the exchanger. */
  tradeCount: number;
  /** Called when `tradeCount` changes. */
  onTrade: (() => void) | null;
  /** Builds the card albums now (they wait for their first view, so that the school appears first). */
  buildAlbums(): void;
  /** Shows the card of a gift from the map in the big card window (`dialog[data-gift]`). */
  showGift(gift: { collection: KFCollection; card: KFCardGot | KFCreatureGot | KFStarWarsGot }): void;
  /** Back from the album or the awards to the school; null while the school does not run. */
  toSchool: (() => void) | null;
}
declare var KFCatalog: KFCatalogAPI | undefined;
