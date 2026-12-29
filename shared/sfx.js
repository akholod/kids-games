// Sound effects (window.KFSfx): ok, wrong, coins, cards, steps… No audio files: every sound is a few oscillators and filtered
// noise (Web Audio), so there is nothing to download and nothing to license. All notes are from C major: they fit together.
//
//   KFSfx.play('coins', { count: 5 })   KFSfx.toggle()   KFSfx.duck() -> release   (all of it: types/sfx.d.ts)
//
// Rules: a sound plays now or never. Dropped: muted, before the first gesture, hidden tab, the same sound within 40 ms,
// a ninth sound at once. Speech is more important (KFG.say clips and the device voice): while it is on, only answers and
// rewards (LOUD_ENOUGH) are heard, at a fifth of the volume; an effect that is already sounding fades to the same level.
// Works on any page, with or without kf-game.js, before or after it. The context starts at the first gesture and sleeps
// after 10 s of silence. iPhone / iPad: we never touch navigator.audioSession, so effects follow the silent switch, except on
// pages with recorded speech, where kf-game.js chooses 'playback' for the whole page; there the mute button is the way.
(() => {
  const KEY = 'kf-sfx-muted';
  const GAP = 40; // ms between two plays of the same sound
  const VOICES = 8;
  const SLEEP = 10_000;
  const LATE = 250; // a sound that waited longer than this for the context to wake up is not played any more, ms
  const UNDER_SPEECH = 0.2;
  const LOUD_ENOUGH = new Set(['ok', 'wrong', 'coin', 'coins', 'win', 'unlock']);

  // ---- Instruments. A desk = where one sound is drawn: context, its own output, start time, end time. ----
  /** @typedef {{ c: BaseAudioContext, out: AudioNode, t: number, end: number, last: AudioScheduledSourceNode | null }} Desk */

  /** Started source `s`: silent at `to`. @param {Desk} d @param {AudioScheduledSourceNode} s @param {number} to */
  const until = (d, s, to) => {
    s.stop(to);
    if (to > d.end) [d.end, d.last] = [to, s];
  };
  /** Gain that rises from 0 in `a` s and dies away by `len` s, back at 0: no clicks.
   * @param {Desk} d @param {number} t @param {number} vol @param {number} a @param {number} len @param {number} [hold] s at full volume first */
  const envelope = (d, t, vol, a, len, hold = 0) => {
    const g = d.c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    if (hold) g.gain.setValueAtTime(vol, t + hold);
    g.gain.exponentialRampToValueAtTime(vol / 400, t + len);
    g.gain.linearRampToValueAtTime(0, t + len + 0.01);
    g.connect(d.out);
    return g;
  };
  /** @param {number} midi */
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  /** One tone at `at` s after the start; `to` = glide to this frequency.
   * @param {Desk} d @param {number} at @param {number} f Hz @param {number} len @param {number} vol
   * @param {{ type?: OscillatorType, a?: number, to?: number }} [o] */
  const tone = (d, at, f, len, vol, { type = 'sine', a = 0.004, to } = {}) => {
    const t = d.t + at,
      o = d.c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    o.connect(envelope(d, t, vol, a, len));
    o.start(t);
    until(d, o, t + len + 0.02);
  };
  /** A wooden bar (marimba): the note + a short overtone two octaves up. @param {Desk} d @param {number} at @param {number} midi @param {number} len @param {number} vol */
  const bar = (d, at, midi, len, vol) => {
    tone(d, at, hz(midi), len, vol);
    tone(d, at, hz(midi) * 4, len * 0.2, vol * 0.18);
  };
  /** A small bell: slower to die, with a soft twelfth. @param {Desk} d @param {number} at @param {number} midi @param {number} len @param {number} vol */
  const bell = (d, at, midi, len, vol) => {
    tone(d, at, hz(midi), len, vol);
    tone(d, at, hz(midi) * 2, len * 0.6, vol * 0.22);
    tone(d, at, hz(midi) * 3, len * 0.35, vol * 0.12);
  };

  /** White noise, one second, made once per sample rate. Own generator: Math.random belongs to the games (and to the tests' seed). */
  /** @type {Map<number, Float32Array<ArrayBuffer>>} */
  const noises = new Map();
  /** @param {BaseAudioContext} c */
  const noiseOf = (c) => {
    let data = noises.get(c.sampleRate);
    if (!data) {
      data = new Float32Array(c.sampleRate);
      let s = 22222;
      for (let i = 0; i < data.length; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        data[i] = s / 2 ** 31;
      }
      noises.set(c.sampleRate, data);
    }
    const b = c.createBuffer(1, data.length, c.sampleRate);
    b.copyToChannel(data, 0);
    return b;
  };
  /** @type {WeakMap<BaseAudioContext, AudioBuffer>} */
  const noiseBuffers = new WeakMap();
  /** Air, paper, snow: noise through a band filter that moves f -> to; `grain` = crackle, seconds per crumb.
   * @param {Desk} d @param {number} at @param {number} len @param {number} vol @param {number} f @param {number} to
   * @param {{ q?: number, a?: number, grain?: number, hold?: number, from?: number }} [o] from = where in the noise to start, s */
  const noise = (d, at, len, vol, f, to, { q = 0.8, a = 0.01, grain = 0, hold = 0, from = 0 } = {}) => {
    const t = d.t + at;
    let buffer = noiseBuffers.get(d.c);
    if (!buffer) noiseBuffers.set(d.c, (buffer = noiseOf(d.c)));
    const s = d.c.createBufferSource(),
      band = d.c.createBiquadFilter();
    s.buffer = buffer;
    s.loop = true;
    band.type = 'bandpass';
    band.Q.value = q;
    band.frequency.setValueAtTime(f, t);
    band.frequency.exponentialRampToValueAtTime(to, t + len);
    s.connect(band);
    /** @type {AudioNode} */
    let tail = band;
    if (grain) {
      const g = d.c.createGain();
      g.gain.setValueAtTime(0.5, t);
      for (let i = 1; i * grain < len; i++) g.gain.linearRampToValueAtTime(0.1 + 0.9 * Math.abs(Math.sin(i * 12.9898)) ** 2, t + i * grain);
      tail = tail.connect(g);
    }
    tail.connect(envelope(d, t, vol, a, len, hold));
    s.start(t, from);
    until(d, s, t + len + 0.02);
  };

  // ---- Sounds (C major; 60 = C4, 72 = C5, 84 = C6) ----
  const RARITY = ['common', 'futsal', 'rare', 'legend'];
  /** @param {KFSfxOptions} o */
  const rank = (o) => Math.max(0, RARITY.indexOf(o.rarity || ''));
  let foot = 0;

  /** @type {Record<KFSfxName, (d: Desk, o: KFSfxOptions) => void>} */
  const SOUNDS = {
    ok(d) {
      bar(d, 0, 79, 0.2, 0.18);
      bar(d, 0.08, 84, 0.34, 0.2);
    },
    // two soft low notes, a step down: «try again», not a buzzer
    wrong(d) {
      tone(d, 0, hz(64), 0.2, 0.21, { type: 'triangle', a: 0.012 });
      tone(d, 0.13, hz(60), 0.32, 0.21, { type: 'triangle', a: 0.012 });
    },
    coin(d) {
      bar(d, 0, 88, 0.09, 0.11);
      bell(d, 0.055, 91, 0.28, 0.14);
    },
    coins(d, { count = 3 }) {
      const n = Math.min(10, Math.max(2, Math.floor(count) || 2)),
        gap = Math.min(0.075, 0.5 / (n - 1));
      const scale = [79, 81, 84, 86, 88, 91, 93, 96, 98, 100];
      for (let i = 0; i < n; i++) bell(d, i * gap, scale[i], i === n - 1 ? 0.26 : 0.12, 0.125 - n * 0.003);
    },
    win(d) {
      for (const [i, m] of [72, 76, 79].entries()) bar(d, i * 0.11, m, 0.26, 0.15);
      for (const m of [84, 79, 76]) bell(d, 0.36, m, 0.95, 0.1);
      tone(d, 0.36, hz(60), 0.7, 0.1, { type: 'triangle', a: 0.01 });
    },
    tearStart(d) {
      noise(d, 0, 0.11, 0.7, 1800, 3600, { grain: 0.012, a: 0.004 });
    },
    tear(d) {
      noise(d, 0, 0.5, 0.2, 1500, 5200, { grain: 0.017, a: 0.03, hold: 0.33, from: 0.3 });
      noise(d, 0.02, 0.44, 0.09, 500, 900, { grain: 0.03, a: 0.03, hold: 0.25 });
    },
    // light comes out of the pack: a breath of air and more notes for a better card
    hint(d, o) {
      const r = rank(o),
        len = 0.5 + r * 0.13;
      noise(d, 0, len, 0.05, 1200, 5000, { a: len * 0.5, q: 1.5 });
      for (const [i, m] of [72, 79, 84, 88, 91].slice(0, 2 + r).entries()) tone(d, i * 0.07, hz(m), len, 0.075, { a: 0.09 });
    },
    reveal(d, o) {
      const r = rank(o);
      if (r === 0) {
        bar(d, 0, 72, 0.22, 0.15);
        bar(d, 0.05, 79, 0.26, 0.11);
      } else if (r === 1) for (const [i, m] of [74, 79, 83].entries()) bar(d, i * 0.06, m, 0.36, 0.13);
      else if (r === 2) {
        for (const [i, m] of [76, 79, 83, 88].entries()) bell(d, i * 0.065, m, 0.6, 0.095);
      } else {
        for (const m of [60, 67, 72, 76]) tone(d, 0, hz(m), 0.95, 0.085, { type: 'triangle', a: 0.02 });
        for (const [i, m] of [79, 84, 88].entries()) bell(d, i * 0.07, m, 0.7, 0.085);
      }
    },
    legendBurst(d) {
      tone(d, 0, 130, 0.5, 0.3, { to: 49, a: 0.008 });
      noise(d, 0, 0.7, 0.13, 900, 6000, { a: 0.02, q: 0.6 });
      for (const [i, m] of [72, 76, 79, 84, 88, 91].entries()) bell(d, 0.06 + i * 0.065, m, 0.8, 0.075);
      for (const m of [60, 67, 76, 84]) tone(d, 0.45, hz(m), 1.4, 0.06, { type: 'triangle', a: 0.03 });
      for (const [i, m] of [96, 91, 100, 96, 103].entries()) bell(d, 0.72 + i * 0.13, m, 0.45, 0.03);
    },
    flip(d) {
      noise(d, 0, 0.17, 0.32, 700, 2600, { a: 0.05, q: 1.1 });
      bar(d, 0.12, 84, 0.06, 0.06);
    },
    // left and right foot
    step(d, { ground }) {
      foot ^= 1;
      if (ground === 'snow') noise(d, 0, 0.1, 0.42, foot ? 1500 : 1250, foot ? 2300 : 1900, { grain: 0.011, a: 0.012, from: foot * 0.4 });
      else {
        tone(d, 0, foot ? 175 : 155, 0.07, 0.11, { to: 95 });
        noise(d, 0, 0.045, 0.16, 900, 600, { from: foot * 0.4, a: 0.004 });
      }
    },
    door(d) {
      noise(d, 0, 0.03, 0.09, 2200, 1500, { a: 0.003, q: 2 });
      tone(d, 0.05, 196, 0.16, 0.14, { to: 131, a: 0.006 });
      noise(d, 0.05, 0.14, 0.07, 500, 300, { a: 0.01 });
      bar(d, 0.13, 67, 0.2, 0.06);
    },
    page(d) {
      noise(d, 0, 0.2, 0.16, 900, 3000, { a: 0.07, q: 1.1 });
      bar(d, 0.06, 79, 0.14, 0.08);
    },
    tap(d) {
      bar(d, 0, 76, 0.08, 0.11);
    },
    unlock(d) {
      for (const [i, m] of [79, 84, 88].entries()) bell(d, i * 0.09, m, 0.4, 0.1);
      for (const m of [91, 84]) bell(d, 0.29, m, 0.9, 0.09);
    },
    // a resident of the school opens his mouth: two soft syllables, the second one a little higher, like «hey there»
    talk(d) {
      tone(d, 0, 330, 0.075, 0.13, { type: 'triangle', to: 392, a: 0.01 });
      tone(d, 0.09, 415, 0.11, 0.12, { type: 'triangle', to: 494, a: 0.01 });
    },
    // ---- The island (games/island): a house lands on the grass, wood on earth, and two sparks fly up
    build(d) {
      tone(d, 0, 165, 0.17, 0.26, { to: 72, a: 0.004 });
      noise(d, 0, 0.07, 0.24, 700, 320, { a: 0.003, from: 0.2 });
      bar(d, 0.012, 55, 0.13, 0.1);
      bell(d, 0.13, 84, 0.22, 0.06);
      bell(d, 0.2, 91, 0.32, 0.055);
    },
    // a paving stone; the next ones climb a little, then stay up there
    road(d, { count = 1 }) {
      const n = Math.min(6, Math.max(1, Math.floor(count) || 1)) - 1;
      bar(d, 0, [67, 69, 72, 74, 76, 79][n], 0.12, 0.11);
      noise(d, 0, 0.035, 0.12, 1000, 700, { a: 0.003, from: n * 0.1 });
    },
    // a family says thank you: a warm third that opens upwards
    thanks(d) {
      for (const m of [60, 64]) tone(d, 0, hz(m), 0.62, 0.06, { type: 'triangle', a: 0.05 });
      tone(d, 0, hz(72), 0.3, 0.1, { a: 0.02 });
      bell(d, 0.15, 76, 0.4, 0.085);
      bell(d, 0.3, 84, 0.6, 0.08);
    },
    // three rockets: a thin whistle up, a soft pop, a handful of sparks that rain down
    fireworks(d) {
      for (const [i, [at, top]] of [
        [0, 91],
        [0.72, 88],
        [1.5, 96],
      ].entries()) {
        tone(d, at, hz(top - 19), 0.42, 0.028, { to: hz(top), a: 0.16 });
        noise(d, at, 0.4, 0.03, 1400, 3400, { a: 0.2, q: 2.5, from: i * 0.2 });
        const pop = at + 0.44;
        tone(d, pop, 120, 0.24, 0.17, { to: 52, a: 0.005 });
        noise(d, pop, 0.42, 0.15, 1500, 380, { a: 0.004, q: 0.6, from: 0.1 + i * 0.2 });
        noise(d, pop + 0.1, 0.62, 0.05, 5200, 3000, { grain: 0.031, a: 0.06, from: 0.4 });
        for (const [k, m] of [96, 91, 88, 84].entries()) bell(d, pop + 0.06 + k * 0.085, m - (i === 1 ? 5 : 0), 0.36, 0.034);
      }
    },
    // picked up, turned round: the smallest sound of all
    turn(d) {
      bar(d, 0, 84, 0.04, 0.075);
      noise(d, 0, 0.018, 0.09, 2400, 1800, { a: 0.002, q: 1.5 });
    },
  };
  const names = /** @type {KFSfxName[]} */ (Object.keys(SOUNDS));

  // ---- Output: volume (speech, mute) -> soft limiter -> speakers ----
  // The limiter is a curve: straight up to 0.5, then it bends and never passes 0.7 (-3 dBFS), however many sounds meet.
  const LINE = 0.5,
    ROOF = 0.7;
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const v = i / 1024 - 1,
      over = Math.abs(v) - LINE;
    curve[i] = over <= 0 ? v : Math.sign(v) * (LINE + (ROOF - LINE) * Math.tanh(over / (ROOF - LINE)));
  }
  /** @param {BaseAudioContext} c */
  const output = (c) => {
    const volume = c.createGain(),
      limit = c.createWaveShaper();
    limit.curve = curve;
    volume.connect(limit).connect(c.destination);
    return volume;
  };
  /** Draws a sound at `t`. @param {BaseAudioContext} c @param {AudioNode} to @param {KFSfxName} name @param {KFSfxOptions} opts @param {number} t @param {number} vol */
  const draw = (c, to, name, opts, t, vol) => {
    const out = c.createGain();
    out.gain.value = vol * (Number.isFinite(opts.vol) ? Math.max(0, Number(opts.vol)) : 1);
    out.connect(to);
    /** @type {Desk} */
    const d = { c, out, t, end: t, last: null };
    SOUNDS[name](d, opts);
    if (d.last) d.last.onended = () => out.disconnect();
    return d.end;
  };

  // ---- Mute, remembered on this device ----
  const read = () => {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch {
      return false; // storage blocked: the choice lives as long as the page
    }
  };
  let muted = read();
  /** @type {Set<(muted: boolean) => void>} */
  const listeners = new Set();
  /** @param {boolean} on */
  const apply = (on) => {
    if (on === muted) return;
    muted = on;
    if (muted) quiet();
    for (const fn of [...listeners]) {
      try {
        fn(muted);
      } catch (e) {
        console.warn('KFSfx: listener', e);
      }
    }
  };
  /** @param {boolean} on */
  const setMuted = (on) => {
    try {
      localStorage.setItem(KEY, on ? '1' : '0');
    } catch {
      // see read()
    }
    apply(!!on);
    // the press that brings the sound back came before the context was allowed: open it now, still inside that press
    if (!muted && navigator.userActivation?.isActive !== false) open();
  };
  addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) apply(read());
  });

  // ---- The live context ----
  /** @type {AudioContext | null} */
  let ctx = null;
  /** @type {GainNode | null} */
  let volume = null;
  let broken = false;
  let holds = 0;
  let sleep = 0;
  let watching = 0;
  /** @type {number[]} when the sounding effects end, context time */
  let ends = [];
  /** @type {Partial<Record<KFSfxName, number>>} */
  const lastAt = {};

  const speech = () => {
    const kfg = /** @type {any} */ (window).KFG;
    return typeof kfg?.speaking === 'function' ? !!kfg.speaking() : !!window.speechSynthesis?.speaking;
  };
  /** @param {number} level */
  const setVolume = (level) => {
    if (!ctx || !volume) return;
    volume.gain.cancelScheduledValues(ctx.currentTime);
    volume.gain.setTargetAtTime(level, ctx.currentTime, 0.015);
  };
  const sounding = () => {
    ends = ends.filter((t) => ctx && t > ctx.currentTime);
    return ends.length;
  };
  // Only while something sounds: speech that starts now fades the effect at once.
  const watch = () => {
    watching = 0;
    if (!sounding()) return;
    if (holds) setVolume(0);
    else if (speech()) setVolume(UNDER_SPEECH);
    watching = window.setTimeout(watch, 60);
  };
  const toSleep = () => {
    clearTimeout(sleep);
    ends = [];
    if (ctx?.state === 'running') ctx.suspend().catch(() => {});
  };
  const quiet = () => {
    setVolume(0);
    clearTimeout(sleep);
    sleep = window.setTimeout(toSleep, 120);
  };
  const stayAwake = () => {
    clearTimeout(sleep);
    sleep = window.setTimeout(toSleep, SLEEP);
  };

  // First gesture: make the context; later ones wake it up before the click. A finger's pointerdown is not a gesture for the
  // browser (touchend is): it would only write a warning to the console.
  /** @param {Event} e */
  const wake = (e) => {
    if (e.type !== 'pointerdown' || /** @type {PointerEvent} */ (e).pointerType === 'mouse') open();
  };
  const open = () => {
    if (muted || broken || document.hidden || ctx?.state === 'running') return;
    try {
      if (!ctx) {
        const Ctor = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
        if (!Ctor) {
          broken = true;
          return;
        }
        ctx = new Ctor();
        volume = output(ctx);
      }
      ctx.resume().catch(() => {});
      stayAwake();
    } catch {
      broken = true; // no sound card, too many contexts…: silent
    }
  };
  for (const type of ['pointerdown', 'keydown', 'touchend', 'click'])
    document.addEventListener(type, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) toSleep();
  });

  /** @param {KFSfxName} name @param {KFSfxOptions} opts */
  const start = (name, opts) => {
    if (!ctx || !volume || muted || holds || sounding() >= VOICES) return false;
    const under = speech();
    if (under && !LOUD_ENOUGH.has(name)) return false;
    if (!ends.length) {
      // nothing sounds: the level can change at once
      volume.gain.cancelScheduledValues(ctx.currentTime);
      volume.gain.setValueAtTime(under ? UNDER_SPEECH : 1, ctx.currentTime);
    } else setVolume(under ? UNDER_SPEECH : 1);
    ends.push(draw(ctx, volume, name, opts, ctx.currentTime + 0.005, 1));
    if (!watching) watching = window.setTimeout(watch, 60);
    stayAwake();
    return true;
  };

  /** @type {KFSfxAPI['play']} */
  const play = (name, opts = {}) => {
    try {
      if (muted || holds || !ctx || document.hidden || !Object.hasOwn(SOUNDS, name)) return false;
      const now = performance.now();
      if (now - (lastAt[name] ?? -GAP) < GAP) return false;
      lastAt[name] = now;
      if (ctx.state === 'running') return start(name, opts || {});
      // asleep (or still starting after the first gesture): wake up, and play only if that was quick
      ctx.resume().then(
        () => {
          try {
            if (performance.now() - now < LATE && !document.hidden) start(name, opts || {});
          } catch {
            // never the page's problem
          }
        },
        () => {},
      );
      return true;
    } catch {
      return false;
    }
  };

  /** @type {KFSfxAPI['duck']} */
  const duck = () => {
    holds++;
    setVolume(0);
    let on = true;
    return () => {
      if (on) holds--;
      on = false;
    };
  };

  /** @type {KFSfxAPI['render']} */
  const render = (name, opts = {}, seconds = 2.5) => {
    const Ctor = window.OfflineAudioContext || /** @type {any} */ (window).webkitOfflineAudioContext;
    if (!Ctor) return null;
    const c = new Ctor(1, Math.ceil(48000 * seconds), 48000);
    draw(c, output(c), name, opts, 0.005, 1);
    return c.startRendering();
  };

  window.KFSfx = {
    names,
    play,
    get muted() {
      return muted;
    },
    setMuted,
    toggle() {
      setMuted(!muted);
      return muted;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    duck,
    render,
  };
})();
