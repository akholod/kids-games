// shared/pad.js: walking buttons for touch screens. Ambient: no import / export.

type KFPadDirection = 'up' | 'down' | 'left' | 'right';
/** cross: ↑ and ↓ in the middle column, three rows. keys: like the arrow keys of a keyboard, two rows, for low places. */
type KFPadShape = 'cross' | 'keys';

interface KFPadSize {
  shape: KFPadShape;
  /** Side of one arrow, CSS px (48 or more). */
  arrow: number;
  /** Width of the outlines and of the gap between the arrows, CSS px. */
  line: number;
}

interface KFPadOptions extends Partial<KFPadSize> {
  /** Names for screen readers; `group` = the whole pad. */
  labels: Record<KFPadDirection | 'group', string>;
  /** Another direction is held now; null = nothing is held. Called once per change, never twice with the same value. */
  onChange(direction: KFPadDirection | null): void;
  /** The word on the action button («Зайти»). Without it there is no such button. */
  action?: string;
  onAction?(): void;
}

interface KFPad {
  /** The arrows: `div.kf-pad`. The page puts it where it wants. */
  readonly element: HTMLElement;
  /** The action button, hidden at first; null without `action`. It keeps its place while hidden. */
  readonly action: HTMLButtonElement | null;
  /** What is held now. */
  readonly direction: KFPadDirection | null;
  /** Another size or shape; whatever was held is let go. */
  resize(size: Partial<KFPadSize>): void;
  /** New words after a change of the language. */
  rename(labels: KFPadOptions['labels'], action?: string): void;
  /**
   * Another word on the action button, a picture before it (undefined = the old one stays, null = none) and a longer name for screen
   * readers.
   */
  setAction(word: string, picture?: Element | null, label?: string): void;
  showAction(on: boolean): void;
  /** Lets everything go at once; fingers that are still down count again only after a new press. */
  cancel(): void;
  destroy(): void;
}
