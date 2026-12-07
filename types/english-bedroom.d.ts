// Types of games/english-bedroom («Bedroom»: English, Oxford Open Up 3, Unit 2 — an exam unit with two speaking tasks):
// rooms.js (globalThis.EBRooms), speak.js (window.EBSpeak), content.js, art.js and types.js globals.

/** A thing in a bedroom: `an` = «an alarm clock», `plural` = «lights» (no article). */
interface EBThing {
  en: string;
  plural: boolean;
  an: boolean;
}

/** «thing prep ref» (between: «thing between ref and ref2»). Keys are THINGS / PREPS keys. */
interface EBRel {
  thing: string;
  prep: string;
  ref: string;
  ref2?: string;
}

interface EBRoom {
  id: 'A' | 'B' | 'C' | 'D';
  things: string[];
  rel: EBRel[];
}

/** A question as understood (or built). `ok: false` = right idea, wrong grammar: `fix` is the correct question. */
interface EBQuestion {
  kind: 'has' | 'rel' | 'guess';
  /** has / rel: the asked thing. */
  thing?: string;
  /** has / rel: the verb said (Is / Are). */
  form?: 'is' | 'are';
  /** has: «Have you got a …?» (answered «Yes, I have.»). */
  have?: boolean;
  /** rel */
  prep?: string;
  ref?: string;
  ref2?: string;
  /** rel asked as «Are there lights above the bed?» (answered «Yes, there are.», not «Yes, they are.»). */
  there?: boolean;
  /** guess: 'A'–'D'. */
  room?: string;
  ok: boolean;
  fix?: string;
}

type EBShortForm = 'there is' | 'there are' | 'it is' | 'they are' | 'i have';

interface EBScriptTurn {
  who: 'A' | 'B';
  /** The English line to say. */
  line: string;
  /** Key words checked by matchLine, as they appear in `line` (lowercase): «sorry», «breaking», «guitar», … */
  keys: string[];
  /** The child's turn. */
  mine: boolean;
  thing: string;
  helper: string;
}

interface EBPlanStep {
  q: EBQuestion;
  /** The question to say / show. */
  text: string;
  /** The expected spoken answer, e.g. «Yes, there is.». */
  expected: string;
  /** Same as `expected`. */
  answer: string;
}

interface EBRoomsApi {
  THINGS: Record<string, EBThing>;
  PREPS: Record<string, { en: string }>;
  /** Things random rooms are made of. */
  POOL_THINGS: string[];
  /** The 8 words of the teacher's list (the «Have you got …?» things). */
  HAVE_THINGS: string[];
  /** Every relation random rooms and the computer's questions may use (finite). */
  REL_POOL: EBRel[];
  /** The 4 rooms of the teacher's speaking sheet (deep-frozen at runtime). */
  EXAM_ROOMS: EBRoom[];
  SORRY_THINGS: string[];
  HELPERS: string[];
  /** Every English sentence the game may say (a fresh array of unique strings) → audio clips. */
  readonly PHRASES: string[];
  /** «a bed», «an alarm clock», «lights». */
  thingText(key: string): string;
  /** «the guitar next to the bunk beds». */
  relText(rel: EBRel): string;
  /** Canonical English text of a question: «Is there a bed?», «Are the lights above the bed?», «I know! It is Room C!». */
  questionText(q: EBQuestion): string;
  guessLine(id: string): string;
  /** Identity of a relation (between: order-free). */
  relKey(rel: EBRel): string;
  /** An answer starts with «Yes». */
  isYes(answer: string): boolean;
  /** 4 random rooms (relations drawable together); `accept` (e.g. a picture check) must pass for every room; throws when none can be built. */
  makeRooms(rnd: () => number, accept?: (room: EBRoom) => boolean): EBRoom[];
  /** Most yes/no questions needed to find any of the rooms (Infinity = two rooms cannot be told apart). */
  minQuestions(rooms: EBRoom[]): number;
  /** Pairs of rooms with the same things, told apart only by a relation. */
  relOnlyPairs(rooms: EBRoom[]): [string, string][];
  /** Lenient parser of child / speech-recognition text; null = not understood. */
  parseQuestion(text: string): EBQuestion | null;
  /** Best reading among recognition alternatives (right > «Casi» > none, ties keep the order). */
  bestQuestion(texts: string[]): (EBQuestion & { heard: string }) | null;
  /** The spoken answer of a room to a question. */
  answer(room: EBRoom, q: EBQuestion): string;
  /** Rooms still possible after the asked questions with the answers heard (`answer` text or `yes`). */
  left(rooms: EBRoom[], asked: { q: EBQuestion; answer?: string; yes?: boolean }[]): EBRoom[];
  /** The computer's 3–4 questions that identify `room` among `rooms`. Throws when impossible. */
  askPlan(room: EBRoom, rooms: EBRoom[], rnd: () => number): EBPlanStep[];
  /** «Yes, there is.» / «no there isnt» / «yeah» …; `form` null when only yes/no was said; null = not understood. */
  parseShort(text: string): { yes: boolean; form: EBShortForm | null } | null;
  bestShort(texts: string[]): { yes: boolean; form: EBShortForm | null; heard: string } | null;
  /** ok = yes/no right and no wrong form; exact = a form was said as well; yes = what was heard (null = nothing). */
  checkShort(expected: string, texts: string[]): { ok: boolean; yes: boolean | null; exact: boolean; heard: string };
  /** The role-play (4 turns); `role` = the child's part. */
  sorryScript(rnd: () => number, role: 'A' | 'B'): EBScriptTurn[];
  /** Key words of the expected line (a turn, or just its line) missing from the text. */
  matchLine(expected: string | { line: string; keys: string[] }, text: string): { ok: boolean; missing: string[] };
  bestLine(
    expected: string | { line: string; keys: string[] },
    texts: string[],
  ): { ok: boolean; missing: string[]; text: string };
}

declare var EBRooms: EBRoomsApi;

/** Options of one recognition (speak.js). */
interface EBListenOptions {
  lang?: string;
  /** maxAlternatives. */
  alts?: number;
  /** Safety stop. */
  timeoutMs?: number;
  /** Phrase biasing, where the browser supports it. */
  phrases?: string[];
  /** Live text while the child speaks. */
  onInterim?: (text: string) => void;
  /** The recogniser started listening. */
  onStart?: () => void;
}
/** Alternatives heard, or why nothing: `no-speech` (soft), `aborted`, or a hard error that blocks the mic. */
type EBListenResult = { texts: string[] } | { error: string };

/** Speech input (speak.js). */
interface EBSpeakApi {
  supported(): boolean;
  listen(opts?: EBListenOptions): Promise<EBListenResult>;
  stop(): void;
  abort(): void;
  listening(): boolean;
  /** Why the mic is off for this page (null = not blocked). */
  blocked(): string | null;
}
declare var EBSpeak: EBSpeakApi;

/** «Guess the room» (speaking part 1). `ask`: the child asks, the computer answers; `answer`: the computer asks. */
interface EBGuessRoomTask extends ExamTaskBase {
  type: 'guessRoom';
  role: 'ask' | 'answer';
  /** exam = the teacher's 4 rooms; random = EBRooms.makeRooms. */
  set: 'exam' | 'random';
}

/** «I'm sorry for breaking…» role-play (speaking part 2); thing and helper are random. `role` = the child's part. */
interface EBSorryTask extends ExamTaskBase {
  type: 'sorry';
  role: 'A' | 'B';
}

/** Same type under the short names the unit's files use. */
type EBGuessTask = EBGuessRoomTask;
type EBRoomsAPI = EBRoomsApi;

declare var EB_CONTENT: ExamUnit;
declare var EB_TYPES: ExamRenderers;
declare var EBArt: ExamArt;

interface Window {
  EB_CONTENT: ExamUnit;
  EB_TYPES: ExamRenderers;
  EBArt: ExamArt;
  EBSpeak: EBSpeakApi;
}
