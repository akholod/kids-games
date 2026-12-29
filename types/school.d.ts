// The home screen «Моя школа» / «Mi cole» (home/*.js, native ES modules).

type SchoolLang = 'uk' | 'es';
type SchoolShape = 'wide' | 'mid' | 'tall';
/** Arrow keys as the walker understands them. */
type SchoolKey = 'left' | 'right' | 'up' | 'down';

/** One game as the school shows it; made by home/main.js from KF.GAMES, the player's records and the mistake log. */
interface SchoolGame {
  slug: string;
  title: string;
  desc: string;
  /** Where the game opens; a plain link. */
  href: string;
  /** The review round (`…/?fallos`); null = the game has none. */
  reviewHref: string | null;
  /** Tasks to review now. */
  due: number;
  best: number;
  /** 0 = rounds of different lengths: only the best score is shown. */
  max: number;
  plays: number;
  /** false = announced only: a «soon» card without a link. */
  playable: boolean;
  /** Visible in the parents' test mode only. */
  beta: boolean;
}

/** The pupil's look: hair, hair colour, skin tone, glasses (home/pupil.js). */
interface SchoolLook {
  hair: string;
  color: string;
  skin: string;
  glasses: boolean;
}

interface SchoolPlayer {
  name: string;
  /** null = the default shirt. */
  kit: KFKit | null;
  /** null = the default look. */
  look: SchoolLook | null;
}

/** A coin or a gift on the map, not taken yet (KF.finds()). */
interface SchoolFind {
  id: string;
  kind: 'coin' | 'gift';
  /** A place of the school, or a meadow of the yard: swings, pond. */
  place: string;
  /** The game that opens the gift; '' for a coin. */
  slug: string;
  /** Its title. */
  title: string;
  /** The gift can be opened. */
  ready: boolean;
}

/** The same on a plan (home/finds.js), scene px: x, y, w, h = its picture; line, stand = where he takes it. */
interface SchoolFindSpot extends SchoolFind {
  line: string;
  stand: number;
  x0: number;
  x1: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SchoolData {
  lang: SchoolLang;
  /** Games by place id. An extra room (art, music, computer) opens when its key is there, even with an empty list. */
  places: Record<string, SchoolGame[]>;
  /** The last played game; null = nothing played yet. */
  last: SchoolGame | null;
  /** null = a guest. */
  player: SchoolPlayer | null;
  coins: number;
  finds: SchoolFind[];
  /** News waiting in the card exchanger: a red number on the album button. */
  albumNews: number;
  sound: boolean;
  season: 'none' | 'winter';
  evening: boolean;
  /** The New Year tree in the hall. */
  tree: boolean;
  /** true = something covers the school (a dialog, another tab): no painting until false. */
  paused: boolean;
}

interface SchoolHandlers {
  onAlbum(): void;
  onAwards(): void;
  onProfile(): void;
  /** A room or the map ('map') was opened, or closed (null), by the player or by openPlace(). A room chosen on the map: only its id. */
  onRoom(id: string | null): void;
  /** He takes a coin or opens a gift that is ready. True = it is his now, false = somebody (another tab) was faster. */
  onFind(id: string): boolean;
  /** The gift he opened is open on the map: now its card may be shown. */
  onGift(id: string): void;
  /** The new state the player asked for; the school shows it after update({ sound }). Without this handler there is no sound button. */
  onSound(on: boolean): void;
}

type SchoolOptions = Partial<SchoolData> &
  Partial<SchoolHandlers> & {
    /** Overrides the system setting (development page, tests). */
    reducedMotion?: boolean;
    /** Walking buttons on the screen; default: only where touch is the main way to point. */
    pad?: boolean;
    /** Where the pupil starts; default: where he stood last time in this tab, else the hall. */
    spot?: SchoolKeep;
  };

interface SchoolHandle {
  /** Only the given fields change. Focus, the open room and the pupil stay where they are. */
  update(data: Partial<SchoolData>): void;
  /** Opens a place at once, without walking; 'map' = the map. False when there is no such place. */
  openPlace(id: string): boolean;
  /** Closes the open room or the map, if there is one. */
  closePlace(): void;
  destroy(): void;
}

/** A place on the plan. All numbers are scene pixels; x, y, w, h = the room, or the tap area of something outside. */
interface SchoolSpot {
  id: string;
  kind: 'room' | 'hall' | 'yard' | 'quay';
  x: number;
  y: number;
  w: number;
  h: number;
  /** The line the pupil stands on, and between which x he is «at» the place. */
  line: string;
  x0: number;
  x1: number;
  /** Where he stops when he is sent here. */
  stand: number;
}

/** A floor: the pupil walks along it from x0 to x1. */
interface SchoolLine {
  id: string;
  y: number;
  x0: number;
  x1: number;
}

/** Stairs, steps or a path between two lines; points go from line `a` to line `b`. */
interface SchoolLink {
  a: string;
  b: string;
  kind: 'stairs' | 'steps' | 'path';
  points: [number, number][];
}

/** A game in an open room as the pupil meets it (home/room-walk.js); x = where he stands in front of it. */
interface SchoolRoomStop {
  id: string;
  x: number;
  /** ↑ selects its 🔁: only in a room of one floor and without the walking buttons (they show 🔁 as a button of its own). */
  review: boolean;
}

/** One part (page) of a room: floors with games from the lowest up, at least one; y = the ground under his feet. Scene px of the room. */
interface SchoolRoomPart {
  rows: { x0: number; x1: number; y: number; stops: SchoolRoomStop[] }[];
  /** The middle of the ladder between two floors; null = there is one floor. */
  ladder: number | null;
  hasPrevious: boolean;
  hasNext: boolean;
}

interface SchoolRoomWalker {
  part: SchoolRoomPart;
  /** His floor; on the ladder the one he climbs to. */
  row: number;
  x: number;
  y: number;
  /** He looks to the left. */
  flip: boolean;
  /** He is on his way to another floor: the x of the game he goes to and of the one he has left, the corners of the way that are left. */
  climb: { x: number; from: number; points: [number, number][] } | null;
  /** Which link of his game has the focus: Enter opens it. The action button always opens «play». */
  control: 'play' | 'review';
}

/** next, previous = he leaves this part: the caller shows the other one and calls enterPart(). */
type SchoolRoomStep = 'moved' | 'wall' | 'next' | 'previous';

/** The walking buttons of a touch screen (shared/pad.js) and the room kept free for them, CSS px. */
interface SchoolPad extends KFPadSize {
  width: number;
  height: number;
  /** From the edges of the screen. */
  margin: number;
  /** A strip at the bottom … */
  deck: number;
  /** … or at the left. */
  side: number;
}

interface SchoolPlan {
  shape: SchoolShape;
  /** CSS px per scene pixel: a whole number of device pixels. It does not depend on the number of rooms. */
  scale: number;
  /** The whole scene; it is wider than the screen. */
  width: number;
  height: number;
  /** What the screen shows of it at once. */
  view: { w: number; h: number };
  /** The edges of the view that belong to buttons. */
  margin: { left: number; top: number; bottom: number };
  /** Small screens: icons without words, two-pixel frames. */
  compact: boolean;
  /** Scene px at the top edge that belong to the buttons: no room and no clock tower there. */
  bar: number;
  /** The scene is higher than the screen: the camera goes up and down, too. */
  scrolls: boolean;
  columns: number;
  floors: number;
  building: { x: number; top: number; width: number; ground: number };
  room: { w: number; h: number };
  stairs: { x: number; w: number };
  door: { x: number; y: number; side: boolean };
  yard: { x: number; y: number; w: number; sea: number };
  /** null = no walking buttons on this screen. */
  pad: SchoolPad | null;
  places: Record<string, SchoolSpot>;
  /** Cells that wait for a room. */
  empty: { x: number; y: number; w: number; h: number }[];
  lines: SchoolLine[];
  links: SchoolLink[];
  /** Free stretches of the yard for things without a name; y = the ground. */
  meadows: { x0: number; x1: number; y: number }[];
  /** What lies on the map now, by id. */
  finds: Record<string, SchoolFindSpot>;
}

/** Where the camera is (home/camera.js), scene px. */
interface SchoolCamera {
  /** The upper left corner of the view. */
  x: number;
  y: number;
  /** Where it should be. */
  goal: [number, number];
  /** How far it is from there; goes to 0. */
  rest: [number, number];
  /** He is in the building (or he was at the last step). */
  inside: boolean;
  /** Across, down: he has been on the screen since somebody else moved the picture. */
  held: [boolean, boolean];
}

/** Where the pupil is, independent of the screen: a place and how far across it (0–1). */
interface SchoolKeep {
  place: string;
  across: number;
}

interface SchoolRun {
  points: { x: number; y: number; link: SchoolLink | null }[];
  x: number;
  y: number;
  link: SchoolLink | null;
  /** Scene pixels per second. */
  speed: number;
}

interface SchoolWalker {
  plan: SchoolPlan;
  line: string;
  x: number;
  /** Set while he is on stairs, steps or a path, `along` pixels from its first point. */
  link: SchoolLink | null;
  along: number;
  run: SchoolRun | null;
  goal: string | null;
  face: 'side' | 'front' | 'back';
  /** Looks to the left. */
  flip: boolean;
}

// ---- The residents (home/residents.js) ----

type SchoolResident = 'coach' | 'frog' | 'alien' | 'lion' | 'midas' | 'penguin' | 'cow' | 'dove';

/** What has been said in this tab: the greetings used at each place, the last hint, and whether the last line was a hint. */
interface SchoolSaid {
  used: Record<string, number[]>;
  hint: string;
  hinted: boolean;
}

interface SchoolLineSaid {
  /** null = nobody speaks: words about a gift. */
  who: SchoolResident | null;
  kind: 'chat' | 'due' | 'fresh' | 'gift';
  text: string;
  lang: SchoolLang | 'en';
  /** The place a hint leads to (may be the resident's own one); null for a greeting. */
  to: string | null;
}
