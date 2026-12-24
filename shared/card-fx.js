// Card effects of the catalog (window.KFCardFx): the big card tilts after the mouse or finger, light and foil by rarity,
// the pack that tears along its top edge, the particle burst of a special card. Only drawing and gestures: no KF state, no coins.
// CSS lives in index.html («Card effects»): the look and the rest state of every layer.
//   card:  transform / opacity are written on the few moving layers themselves (PARTS), so a frame restyles only them;
//          --fx-x, --fx-y (-1…1, pointer from the centre) and --fx-h (0…1, how «lit» the card is) on the card are a read-out
//          for tests: no style uses them, and @property … inherits: false keeps them from restyling the card
//   pack:  --tear (0…1), --dir (1 = torn left → right, -1 = right → left): the styles compute the parts from them
// prefers-reduced-motion: tilt(), tear() and burst() do nothing; foil() stays as a still tint.
(() => {
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** @param {string} cls @param {...Node} kids */
  const span = (cls, ...kids) => {
    const el = document.createElement('span');
    el.className = cls;
    el.append(...kids);
    return el;
  };
  /** @param {number} v @param {number} lo @param {number} hi */
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  /** Pointer travel that turns a tap into a drag, px. @param {PointerEvent} e */
  const slop = (e) => (e.pointerType === 'mouse' ? 8 : 12);
  const noop = () => {};

  /** Moments a later sound layer can listen to: document.addEventListener('kf-card-fx', (e) => e.detail.type).
   * @param {KFCardFxMoment} type @param {{ rarity?: string, col?: string }} [detail] */
  function emit(type, detail = {}) {
    document.dispatchEvent(new CustomEvent('kf-card-fx', { detail: { type, ...detail } }));
  }

  // The click a browser sends after a drag must not flip / open anything. Keyboard clicks (detail 0) always pass.
  // Removes itself with that click, shortly after the release, or at the next press.
  /** @param {HTMLElement} hit */
  function swallowClick(hit) {
    const ac = new AbortController();
    const opts = { capture: true, signal: ac.signal };
    document.addEventListener(
      'click',
      (e) => {
        if (!e.detail) return;
        ac.abort();
        if (!hit.contains(/** @type {Node} */ (e.target))) return;
        e.preventDefault();
        e.stopPropagation();
      },
      opts,
    );
    document.addEventListener('pointerdown', () => ac.abort(), opts);
    for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => setTimeout(() => ac.abort(), 300), opts);
  }

  // ---- Card: layers, foil, tilt ----

  /** What goes inside a tiltable card instead of `inner`: a shadow that slides the other way + the layer that tilts.
   * The flip keeps its own rotateY on `inner`. @param {HTMLElement} inner @returns {HTMLElement[]} */
  const layers = (inner) => [span('fx-shadow'), span('fx-tilt', inner)];

  /** Light on a card face by rarity: common none, futsal / rare a soft glare, legend a rainbow foil + glare.
   * @param {HTMLElement} face @param {string} rarity @param {{ back?: boolean }} [opts] back = text side: light only at the edges */
  function foil(face, rarity, { back = false } = {}) {
    if (rarity === 'common') return face;
    face.classList.add('has-foil');
    const box = span(`fx-foil${back ? ' is-back' : ''}`);
    box.dataset.foil = rarity === 'legend' ? 'holo' : 'glare';
    if (rarity === 'legend') box.append(span('fx-holo', span('fx-rainbow'), span('fx-lines'), span('fx-spot')));
    box.append(span('fx-glare'));
    face.append(box);
    return face;
  }

  /** @param {HTMLElement | null} el */
  function scrollerOf(el) {
    for (let n = el?.parentElement; n; n = n.parentElement) if (/auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
    return document.documentElement;
  }

  /** The finger on `hit` belongs to us in every direction, unless the window itself has something to scroll: then up / down
   * scrolls. Pinch always works. @param {HTMLElement} hit @returns {() => void} release */
  function ownTouch(hit) {
    const scroller = scrollerOf(hit);
    const set = () => {
      hit.style.touchAction = scroller.scrollHeight > scroller.clientHeight + 1 ? 'pan-y pinch-zoom' : 'pinch-zoom';
    };
    const ro = new ResizeObserver(set);
    for (const el of [scroller, ...scroller.children]) ro.observe(el);
    return () => {
      ro.disconnect();
      hit.style.touchAction = '';
    };
  }

  // What moves on a tilting card: selector inside it -> its style at x, y (-1…1) and light h (0…1).
  /** @param {number} px share of the layer's own size, % @returns {(x: number, y: number) => string} */
  const slide = (px) => (x, y) => `translate3d(${(x * px).toFixed(2)}%,${(y * px).toFixed(2)}%,0)`;
  /** @type {[string, ((x: number, y: number, h: number) => string) | null, ((h: number) => number) | null][]} */
  const PARTS = [
    [
      '.fx-tilt',
      (x, y, h) => `rotateX(${(y * -13).toFixed(2)}deg) rotateY(${(x * 17).toFixed(2)}deg) scale(${(1 + h * 0.02).toFixed(4)})`,
      null,
    ],
    ['.fx-shadow', (x, y) => `translate3d(${(x * -16).toFixed(1)}px,${(y * -12).toFixed(1)}px,0)`, null],
    ['.fx-foil[data-foil=glare]:not(.is-back) .fx-glare', slide(22.7), (h) => h * 0.6],
    ['.fx-foil[data-foil=holo]:not(.is-back) .fx-glare', slide(22.7), (h) => h * 0.3],
    ['.fx-foil.is-back .fx-glare', slide(22.7), (h) => h * 0.16],
    ['.fx-foil:not(.is-back) .fx-holo', null, (h) => 0.17 + h * 0.28],
    ['.fx-rainbow', slide(28), null],
    ['.fx-lines', slide(-6), null],
  ];

  /**
   * Tilts `card` (it holds the layers() pair) after the pointer and lets it spring back.
   * @param {HTMLElement} card gets the read-out variables and, while it moves, the class `fx-live`
   * @param {{ rarity?: string, hit?: HTMLElement, calm?: () => boolean, intro?: boolean }} [opts]
   *   hit = element that receives the pointer (default: the card); calm = smaller angle (reading the back);
   *   intro = one greeting swing, so a tablet shows the light without a touch (never for common cards)
   * @returns {() => void} destroy: removes every listener and stops the animation; safe to call twice
   */
  function tilt(card, { rarity = 'common', hit = card, calm = () => false, intro = true } = {}) {
    if (reduced()) return noop;
    const ac = new AbortController();
    const { signal } = ac;
    // [value, speed, target] of the three springs
    const x = [0, 0, 0],
      y = [0, 0, 0],
      lit = [0, 0, 0];
    let raf = 0,
      last = 0,
      held = false, // the pointer leads the card
      /** @type {{ x: number, y: number, drag: boolean } | null} */
      down = null,
      /** @type {{ x: number, y: number } | null} */
      point = null; // the last pointer position, read once per frame

    /** @param {number[]} s @param {number} dt */
    const spring = (s, dt) => {
      const [k, c] = held ? [260, 28] : [130, 11]; // follow closely, come back with a little wobble
      s[1] += ((s[2] - s[0]) * k - s[1] * c) * dt;
      s[0] += s[1] * dt;
      return Math.abs(s[2] - s[0]) < 0.002 && Math.abs(s[1]) < 0.01;
    };
    const parts = PARTS.flatMap(([sel, move, light]) =>
      [.../** @type {NodeListOf<HTMLElement>} */ (card.querySelectorAll(sel))].map((el) => ({ style: el.style, move, light })),
    );
    let live = false,
      n = 0; // frames of this movement
    /** @param {boolean} [settled] */
    const write = (settled) => {
      const h = clamp(lit[0], 0, 1);
      if (!live) card.classList.add('fx-live');
      live = true;
      for (const { style, move, light } of parts) {
        if (move) style.transform = move(x[0], y[0], h);
        if (light) style.opacity = light(h).toFixed(3);
      }
      if (n++ % 6 && !settled) return; // about ten times a second is enough for a read-out
      card.style.setProperty('--fx-x', x[0].toFixed(3));
      card.style.setProperty('--fx-y', y[0].toFixed(3));
      card.style.setProperty('--fx-h', h.toFixed(3));
    };
    // Flat again: the layers go back to their CSS rest state and give their compositor memory back.
    const calmDown = () => {
      live = false;
      n = 0;
      card.classList.remove('fx-live');
      for (const { style } of parts) style.transform = style.opacity = '';
    };
    /** @param {number} now */
    const frame = (now) => {
      raf = 0;
      if (point) {
        const r = hit.getBoundingClientRect(),
          m = calm() ? 0.6 : 1;
        x[2] = clamp(((point.x - r.left) / r.width) * 2 - 1, -1, 1) * m;
        y[2] = clamp(((point.y - r.top) / r.height) * 2 - 1, -1, 1) * m;
        point = null;
      }
      let left = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      let still = true;
      for (; left > 0; left -= 1 / 120) {
        const dt = Math.min(left, 1 / 120);
        still = [x, y, lit].map((s) => spring(s, dt)).every(Boolean);
      }
      if (still) for (const s of [x, y, lit]) [s[0], s[1]] = [s[2], 0];
      write(still);
      if (!still) return kick();
      last = 0;
      if (!held) calmDown();
    };
    const kick = () => {
      if (!raf && !signal.aborted) raf = requestAnimationFrame(frame);
    };
    const rest = () => {
      held = false;
      down = point = null;
      x[2] = y[2] = lit[2] = 0;
      kick();
    };
    /** @param {PointerEvent} e */
    const follow = (e) => {
      held = true;
      lit[2] = 1;
      point = { x: e.clientX, y: e.clientY };
      kick();
    };
    /** @type {(type: string, fn: (e: PointerEvent) => void) => void} */
    const on = (type, fn) => hit.addEventListener(type, /** @type {EventListener} */ (fn), { signal });
    on('pointerdown', (e) => {
      if (!e.isPrimary) return;
      down = { x: e.clientX, y: e.clientY, drag: false };
      follow(e);
    });
    on('pointermove', (e) => {
      if (!e.isPrimary || (e.pointerType === 'touch' && !down)) return;
      if (down && !down.drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) > slop(e)) {
        down.drag = true;
        swallowClick(hit);
      }
      follow(e);
    });
    on('pointerup', (e) => {
      down = null;
      if (e.pointerType === 'touch') rest();
    });
    on('pointercancel', rest);
    on('pointerleave', rest);

    const freeTouch = ownTouch(hit);

    if (intro && rarity !== 'common') {
      [x[0], y[0], lit[0]] = [-0.85, -0.45, 1];
      write();
      kick();
    }
    return () => {
      if (signal.aborted) return;
      ac.abort();
      freeTouch();
      cancelAnimationFrame(raf);
      calmDown();
      for (const v of ['--fx-x', '--fx-y', '--fx-h']) card.style.removeProperty(v);
    };
  }

  // ---- Pack: tearing ----

  const TEAR_MS = 520; // a whole edge torn by a tap or a key

  /**
   * Makes the pack art tearable: a drag along it opens the top edge bit by bit; what is torn stays torn.
   * @param {HTMLElement} hit the button around the pack
   * @param {HTMLElement} pack its `.pack` art (`.pack-top` + `.pack-body`)
   * @param {{ onStart?: () => void, onTorn?: () => void }} [on] onStart: the first bit is torn;
   *   onTorn: far enough by hand, the caller finishes it (run)
   * @returns {KFCardFxTear}
   */
  function tear(hit, pack, { onStart = noop, onTorn = noop } = {}) {
    const ac = new AbortController();
    let freeTouch = noop;
    let p = 0,
      raf = 0,
      started = false,
      /** @type {{ id: number, x: number, from: number, way: number, drag: boolean } | null} */
      hold = null;
    const write = () => {
      raf = 0;
      pack.style.setProperty('--tear', p.toFixed(3));
    };
    const start = () => {
      if (started) return;
      started = true;
      pack.classList.add('tearing');
      onStart();
    };
    const stop = () => {
      ac.abort();
      freeTouch();
      freeTouch = noop;
      cancelAnimationFrame(raf);
      raf = 0;
      hold = null;
    };
    const api = {
      get progress() {
        return p;
      },
      run() {
        start();
        stop();
        const from = p,
          ms = Math.round(TEAR_MS * (1 - from));
        if (reduced() || !ms) return 0;
        let t0 = 0;
        /** @param {number} now */
        const step = (now) => {
          t0 ||= now;
          const k = clamp((now - t0) / ms, 0, 1);
          p = from + (1 - from) * k * k * (3 - 2 * k);
          write();
          if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return ms;
      },
      end() {
        stop();
        p = 1;
        write();
      },
      destroy: stop,
    };
    if (reduced()) return api;
    freeTouch = ownTouch(hit); // the whole button, also the room around the art

    // the edge in three parts: what still holds, the torn flap, the light behind the front
    const top = /** @type {HTMLElement} */ (pack.querySelector('.pack-top'));
    const body = /** @type {HTMLElement} */ (pack.querySelector('.pack-body'));
    const flap = span('pack-flap', span('pack-win', span('pack-slide', /** @type {Node} */ (top.cloneNode(true)), span('pack-teeth'))));
    const rest = span('pack-win pack-rest');
    top.replaceWith(rest);
    rest.append(span('pack-slide', top));
    pack.prepend(span('pack-light', span('pack-beams'), span('pack-core')));
    body.after(span('pack-win pack-lip', span('pack-slide', span('pack-teeth'))), flap, span('pack-cue'));

    /** @type {(type: string, fn: (e: PointerEvent) => void) => void} */
    const on = (type, fn) => hit.addEventListener(type, /** @type {EventListener} */ (fn), { signal: ac.signal });
    on('pointerdown', (e) => {
      if (e.isPrimary && e.button === 0) hold = { id: e.pointerId, x: e.clientX, from: p, way: 0, drag: false };
    });
    on('pointermove', (e) => {
      if (!hold || e.pointerId !== hold.id) return;
      const dx = e.clientX - hold.x;
      if (!hold.drag) {
        if (Math.abs(dx) < slop(e)) return;
        const r = pack.getBoundingClientRect();
        if (!started) pack.style.setProperty('--dir', dx > 0 ? '1' : '-1');
        hold.drag = true;
        // the edge is open when the pointer gets to the far side; from the middle it takes at least 45% of the width
        hold.way = Math.max(r.width * 0.45, (dx > 0 ? r.right - hold.x : hold.x - r.left) * 0.94);
        hit.setPointerCapture(e.pointerId);
        swallowClick(hit);
        start();
      }
      p = Math.max(p, clamp(hold.from + (Math.abs(dx) / hold.way) * (1 - hold.from), 0, 1));
      raf ||= requestAnimationFrame(write);
      if (p === 1) onTorn();
    });
    /** @param {PointerEvent} e */
    const release = (e) => {
      if (!hold || e.pointerId !== hold.id) return;
      const { drag } = hold;
      hold = null;
      if (drag && p >= 0.5) onTorn();
    };
    on('pointerup', release);
    on('pointercancel', release);
    return api;
  }

  // ---- Burst ----

  const RAINBOW = ['#ff5d73', '#ffb43d', '#fff27a', '#6dffa8', '#62d6ff', '#c08bff', '#ffffff'];

  /** Sparks from the middle of `host` + a light ring; cleans up after itself.
   * @param {HTMLElement} host @param {{ rarity?: string }} [opts] @returns {() => void} stop */
  function burst(host, { rarity = 'rare' } = {}) {
    if (reduced()) return noop;
    const legend = rarity === 'legend',
      n = legend ? 34 : 14;
    const box = span('fx-burst', span('fx-ring'));
    box.dataset.rarity = rarity;
    box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < n; i++) {
      const s = span(i % 3 ? 'fx-spark' : 'fx-spark is-star');
      s.style.setProperty('--a', `${((i + Math.random() * 0.8) / n) * 360}deg`);
      s.style.setProperty('--d', `${(legend ? 230 : 170) + Math.random() * (legend ? 260 : 110)}px`);
      s.style.setProperty('--s', `${(0.6 + Math.random() * (legend ? 1.1 : 0.6)).toFixed(2)}`);
      s.style.animationDelay = `${Math.round(Math.random() * (legend ? 160 : 60))}ms`;
      if (legend) s.style.setProperty('--c', RAINBOW[i % RAINBOW.length]);
      box.append(s);
    }
    host.append(box);
    const timer = setTimeout(() => box.remove(), 1800);
    return () => {
      clearTimeout(timer);
      box.remove();
    };
  }

  window.KFCardFx = { layers, foil, tilt, tear, burst, emit };
})();
