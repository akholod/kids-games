// Player shirt avatars (shared/kit.js → globalThis.KFKit).

type KFKitColor =
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'teal'
  | 'sky'
  | 'blue'
  | 'navy'
  | 'purple'
  | 'pink'
  | 'white'
  | 'black';

type KFKitPattern = 'plain' | 'stripes' | 'hoops' | 'halves' | 'sash';
type KFKitSpecialId = 'checker' | 'fire' | 'retro' | 'keeper' | 'lightning' | 'abc' | 'math' | 'world' | 'galaxy' | 'champion';

interface KFKitSpecial {
  id: KFKitSpecialId;
  /** Achievement id that unlocks it. */
  need: string;
}

/** A shirt in the colours of a football club (backlog KG-14). */
interface KFKitClub {
  id: string;
  league: 'laliga' | 'segunda' | 'premier';
  /** Shown names of the club. */
  uk: string;
  es: string;
  /** std, rare = bought (one is free); prize = comes with the achievement `need`. */
  tier: 'std' | 'rare' | 'prize';
  /** Coins; 0 for prizes. */
  price: number;
  need: string | null;
  c1: KFKitColor;
  c2: KFKitColor;
}

interface KFKit {
  pattern: KFKitPattern | KFKitSpecialId | 'club';
  /** With the pattern 'club': the id in KFKit.CLUBS. */
  club?: string;
  c1: KFKitColor;
  c2: KFKitColor;
  /** A number '1'–'99' or a picture from MARKS. */
  mark: string;
}

/** The data/parsing part (also used by the Worker). */
interface KFKitData {
  COLORS: Record<KFKitColor, string>;
  LEGACY: KFKitColor[];
  PATTERNS: KFKitPattern[];
  SPECIALS: KFKitSpecial[];
  CLUBS: readonly KFKitClub[];
  LOOK: { hair: string[]; color: string[]; skin: string[] };
  MARKS: string[];
  club(id: unknown): KFKitClub | null;
  validLook(look: unknown): boolean;
  /** null = no look or a broken one: the default. */
  parseLook(look: unknown): SchoolLook | null;
  formatLook(look: SchoolLook): string;
  valid(avatar: unknown): boolean;
  parse(avatar: unknown, user?: { id?: number | string; name?: string }): KFKit;
  format(kit: KFKit): string;
  need(pattern: string): string | null;
  unlocked(pattern: string, achievements?: Record<string, unknown>): boolean;
  legacyColor(user?: { id?: number | string; name?: string }): KFKitColor;
}

interface KFKitSvgOpts {
  /** width = height in px; omitted = sized by CSS (`.kf-kit`). */
  size?: number;
  /** Animated special art (flames flicker, stars twinkle…): only the profile's big shirts; CSS in kf.css, off with reduced motion. */
  animate?: boolean;
  /** Accessible name (role=img + <title>); omitted = aria-hidden. */
  title?: string;
  className?: string;
}

/** Drawing context of one shirt (shared/kit.js renderer). */
interface KFKitCtx {
  /** Unique id prefix for this <svg>'s defs. */
  id: string;
  defs: SVGElement;
  /** The player's colours as hex. */
  c1: string;
  c2: string;
  /** Clipped to the shirt: base colour first, the art goes on top. */
  art: SVGElement;
  /** Above collar and shading, not clipped (e.g. a lace-up collar). */
  top: SVGElement;
  /** Set by draw() to override the art's static trim / ink / edge (e.g. a gradient url or a colour picked from c1). */
  trim?: string;
  ink?: string;
  edge?: string;
}

/** One special shirt's look (`KFKit.ART[id]`). */
interface KFKitArt {
  /** Which of the player's colours it shows. */
  uses: { c1: boolean; c2: boolean };
  /** 'long' = long padded sleeves. Default 'short'. */
  shape?: 'short' | 'long';
  /** Colour behind the mark (picks its ink); default c1. */
  bg?: string;
  /** Collar + cuffs; default c2 (or a contrast of c1). */
  trim?: string;
  /** Mark colour override. */
  ink?: string;
  /** Mark outline override. */
  edge?: string;
  /** false = the art draws its own collar. */
  collar?: boolean;
  /** Club shirts: the collar's parts; then draw() makes the cuffs too. */
  neck?(): SVGElement[];
  /** Stripes or hoops under the mark: it gets a thicker outline. */
  busy?: boolean;
  draw(ctx: KFKitCtx): void;
}

/** a = the shirt, b = the second colour, t = the trim. */
type KFKitClubColor = 'a' | 'b' | 't';

/** How a club shirt looks (`KFKit.CLUB_ART[id]`). Widths are units of the 100 × 100 drawing; the body is 50 wide. */
interface KFKitClubArt {
  /** Exact shades. home/pupil.js has a copy (CLUB_COLORS). */
  colors: { a: string; b: string; t?: string };
  /** Vertical stripes from left to right, one letter each. */
  stripes?: string;
  /** Their proportions; default: all equal. */
  widths?: number[];
  /** Horizontal bands from the chest down. */
  hoops?: string;
  /** Default: the colour of the shirt. */
  sleeves?: KFKitClubColor | 'stripes';
  /** Panels under the arms: colour, width. */
  sides?: [KFKitClubColor, number];
  /** Shape, colour, thin line around it. */
  collar: ['crew' | 'v' | 'polo', KFKitClubColor, KFKitClubColor?];
  /** Strips from the edge of the sleeve inwards: colour, from, width. */
  cuffs: [KFKitClubColor, number, number][];
  /** The number: its colour and outline. */
  ink: string;
  edge: string;
}

interface KFKitAPI extends KFKitData {
  /** The shirt as an <svg> (DOM needed; pages only). */
  svg(kit: KFKit, opts?: KFKitSvgOpts): SVGSVGElement;
  /** Which of the player's colours a pattern shows. */
  uses(pattern: string): { c1: boolean; c2: boolean };
  /** Special shirts' drawings by id (ids without one render as a plain shirt with a gold star). */
  ART: Record<string, KFKitArt>;
  /** The drawings of CLUBS by id. */
  CLUB_ART: Record<string, KFKitClubArt>;
  [k: string]: any;
}

declare var KFKit: KFKitAPI;
