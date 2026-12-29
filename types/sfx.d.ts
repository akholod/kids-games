// shared/sfx.js (window.KFSfx): short synthesised effects. Ambient: no import / export.

type KFSfxName =
  | 'ok'
  | 'wrong'
  | 'coin'
  | 'coins'
  | 'win'
  | 'tearStart'
  | 'tear'
  | 'hint'
  | 'reveal'
  | 'legendBurst'
  | 'flip'
  | 'step'
  | 'door'
  | 'page'
  | 'tap'
  | 'unlock'
  // home: a resident of the school says something
  | 'talk'
  // games/island
  | 'build'
  | 'road'
  | 'thanks'
  | 'fireworks'
  | 'turn';

interface KFSfxOptions {
  /** hint, reveal: 'common' (default) | 'futsal' | 'rare' | 'legend'. */
  rarity?: string;
  /** coins: how many (2 to 10 are heard, never longer than 0.8 s). road: which one in a row (1 …), the first six climb. */
  count?: number;
  /** step: what is under the shoes. */
  ground?: 'floor' | 'snow';
  /** Extra gain, 1 = as designed (the listening page; not for games). */
  vol?: number;
}

interface KFSfxAPI {
  readonly names: readonly KFSfxName[];
  /**
   * Plays a sound now or not at all (muted, no gesture yet, hidden tab, the same sound less than 40 ms ago, 8 sounds at once,
   * speech is on: see shared/sfx.js). Never throws, never queues. true = it was accepted.
   */
  play(name: KFSfxName, opts?: KFSfxOptions): boolean;
  /** Per device (localStorage 'kf-sfx-muted'), the same in all tabs. */
  readonly muted: boolean;
  setMuted(on: boolean): void;
  /** Returns the new `muted`. */
  toggle(): boolean;
  /** `fn(muted)` after every change, also from another tab. Returns off(). */
  onChange(fn: (muted: boolean) => void): () => void;
  /** Silence for as long as the game needs it (microphone, a game's own tones). Returns release(); several holds add up. */
  duck(): () => void;
  /** The sound as samples, through the same output stage (checks, the listening page). null without OfflineAudioContext.
   *  `seconds`: 2.5 by default; `fireworks` needs 3. */
  render(name: KFSfxName, opts?: KFSfxOptions, seconds?: number): Promise<AudioBuffer> | null;
}

declare var KFSfx: KFSfxAPI;

interface Window {
  KFSfx: KFSfxAPI;
}
