// Drawings for «Bedroom» (English, Unit 2): bedroom things as picture cards (`art`), preposition pictures composed from the things,
// whole rooms for the «guess the room» speaking game (`room`), two label scenes and the hub hero — Oscar's bedroom that fills up.
// Our own flat cartoon drawings (never copies of the book), built with createElementNS (no markup strings).
//
// window.EBArt = {
//   art(key) → SVG Element | null   — 240 × 180 card (class art-svg eb-card). Keys:
//     <thing>                          bed rug alarm-clock guitar photos speaker cushions lights hammock futon bunk-beds chair desk
//                                      window door cupboard tablet book alien kitchen floor kid-one kids-two (+ cushion, photo)
//     at:<thing>:<prep>:<ref>          prep = above | behind | in-front-of | next-to
//     at:<thing>:between:<ref>:<ref2>
//     my:<thing> | our:<thing>         one kid / two kids showing the thing («This is my…» / «These are our…»)
//     room:A … room:D                  a room of EBRooms.EXAM_ROOMS (when rooms.js is loaded)
//   scene(name) → ExamScene | null  — label scenes 'bedroom' (spots: door cupboard speaker window hammock guitar tablet alarm-clock
//                                      book bed rug) and 'japan' (spots: door cupboard window futon floor). Any subset of the spots
//                                      can be labelled: a leader line shows only for a spot whose slot is on screen (CSS :has inside
//                                      the SVG). 'bedroom:bed,rug' = only these spots.
//   hero() → Element                — Oscar's bedroom: the n-th thing moves in once n stations are passed (2+ stars); all 8 → the
//                                      alien waves at the window. Missing things are pale (g.eb-sk, an SVG filter; .eb-on = in place).
//   room(spec, opts) → SVG Element  — a whole bedroom from { id, things[], rel[{ thing, prep, ref, ref2? }] } with the tag «Room X»
//                                      (300 × 200, class eb-room); opts { crossed?: true = greyed + a red cross, small?: true = a
//                                      bigger tag and no wall details, for ~150 px wide thumbnails }.
//   thing(key) → SVG Element | null — a 100 × 100 round sticker of a thing (class eb-sticker).
//   has(key) → boolean (pure data, no DOM), keys() → the plain thing keys.
// }
// @ts-check
'use strict';

window.EBArt = /** @type {ExamArt} */ (
  (() => {
    const NS = 'http://www.w3.org/2000/svg';
    let uidN = 0;
    const uid = () => `eb${++uidN}`;

    // ---------------- Tiny SVG builder ----------------
    /** @typedef {Record<string, string | number | null | undefined | false>} Attrs */
    /** @returns {SVGElement} */
    const el = (/** @type {string} */ tag, /** @type {Attrs} */ a = {}, /** @type {any[]} */ ...kids) => {
      const e = /** @type {SVGElement} */ (document.createElementNS(NS, tag));
      for (const [k, v] of Object.entries(a)) if (v !== null && v !== undefined && v !== false) e.setAttribute(k, String(v));
      for (const k of kids.flat(Infinity)) if (k || k === 0) e.append(typeof k === 'number' ? String(k) : k);
      return e;
    };
    const g = (/** @type {Attrs} */ a, /** @type {any[]} */ ...kids) => el('g', a, ...kids);
    const path = (/** @type {string} */ d, /** @type {string} */ fill, /** @type {Attrs} */ a = {}) => el('path', { d, fill, ...a });
    const circ = (cx, cy, r, /** @type {string} */ fill, /** @type {Attrs} */ a = {}) => el('circle', { cx, cy, r, fill, ...a });
    const ell = (cx, cy, rx, ry, /** @type {string} */ fill, /** @type {Attrs} */ a = {}) => el('ellipse', { cx, cy, rx, ry, fill, ...a });
    const rect = (x, y, width, height, rx, /** @type {string} */ fill, /** @type {Attrs} */ a = {}) =>
      el('rect', { x, y, width, height, rx, fill, ...a });
    const line = (/** @type {string} */ d, /** @type {string} */ stroke, w, /** @type {Attrs} */ a = {}) =>
      el('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...a });
    const txt = (x, y, /** @type {string} */ s, /** @type {Attrs} */ a = {}) => el('text', { x, y, ...a }, s);
    const at = (x, y, s, /** @type {any} */ kids, flip = false) =>
      g({ transform: `translate(${+x.toFixed(2)} ${+y.toFixed(2)}) scale(${+(flip ? -s : s).toFixed(3)} ${+s.toFixed(3)})` }, kids);
    const grad = (/** @type {string} */ id, /** @type {string} */ a, /** @type {string} */ b) =>
      el(
        'linearGradient',
        { id, x1: 0, y1: 0, x2: 0, y2: 1 },
        el('stop', { offset: 0, 'stop-color': a }),
        el('stop', { offset: 1, 'stop-color': b }),
      );
    const svgEl = (/** @type {string} */ viewBox, /** @type {string} */ cls, /** @type {any[]} */ ...kids) =>
      el('svg', { viewBox, class: cls, 'aria-hidden': 'true', focusable: 'false' }, ...kids);
    const FONT = 'ui-rounded,system-ui,sans-serif';

    // ---------------- Style: flat colours with a warm dark outline ----------------
    const INK = '#2e2622';
    const OUT = { stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
    const THIN = { stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
    const NO = { stroke: 'none' };
    const limb = (/** @type {string} */ d, /** @type {string} */ c, w) => g({}, line(d, INK, w + 5), line(d, c, w));

    const WOOD = '#d0925a';
    const WOODD = '#a86a36';
    const WOODL = '#e8b77f';
    const RED = '#e8473b';
    const PINK = '#ff7fa8';
    const YEL = '#ffd23f';
    const TEAL = '#35bfae';
    const BLUE = '#4f8fe0';
    const PURP = '#9b7be0';
    const OR = '#f59a3a';
    const GREEN = '#7fd35a';
    const SKY = '#bfe6fb';

    // ---------------- People and the alien ----------------
    /** @typedef {{ skin: string, hair: string, shirt: string, legs: string, girl?: boolean, point?: boolean, wave?: boolean, sleepy?: boolean }} Kid */
    /** A kid, front view, feet at the origin, ~110 tall. */
    const kid = (/** @type {Kid} */ k) => {
      const S = k.skin;
      const armR = k.point ? 'M14 -72 Q28 -76 38 -84' : k.wave ? 'M14 -72 Q28 -80 24 -100' : 'M14 -72 Q22 -60 22 -48';
      const handR = k.point ? [40, -85] : k.wave ? [24, -102] : [22, -46];
      return g(
        OUT,
        k.girl && path('M-16 -96 Q-26 -70 -16 -62 L16 -62 Q26 -70 16 -96Z', k.hair),
        limb('M-7 -38 L-8 -6', S, 7),
        limb('M7 -38 L8 -6', S, 7),
        ell(-10, -3, 8, 4.5, '#3a3a44'),
        ell(10, -3, 8, 4.5, '#3a3a44'),
        k.girl
          ? path('M-16 -50 L-21 -30 L21 -30 L16 -50Z', k.legs)
          : path('M-16 -50 L-18 -32 L-2 -32 L0 -40 L2 -32 L18 -32 L16 -50Z', k.legs),
        limb('M-14 -72 Q-22 -60 -22 -48', S, 6),
        limb(armR, S, 6),
        path('M-16 -48 Q-18 -74 -6 -78 L6 -78 Q18 -74 16 -48Z', k.shirt),
        path('M-15 -75 Q-22 -71 -22 -64 L-14 -62Z M15 -75 Q22 -71 22 -64 L14 -62Z', k.shirt),
        circ(-22, -46, 4.5, S),
        circ(handR[0], handR[1], 4.5, S),
        circ(-15, -92, 4, S),
        circ(15, -92, 4, S),
        circ(0, -93, 16, S),
        k.girl
          ? [
              path('M-17 -94 Q-20 -114 0 -113 Q20 -114 17 -94 Q12 -103 3 -103 Q-6 -107 -17 -94Z', k.hair),
              circ(-19, -100, 6, k.hair),
              circ(19, -100, 6, k.hair),
            ]
          : path('M-17 -94 Q-19 -115 0 -113 Q19 -115 17 -94 Q11 -105 2 -102 Q-7 -107 -17 -94Z', k.hair),
        k.sleepy
          ? line('M-10 -93 Q-6 -90 -2 -93 M2 -93 Q6 -90 10 -93', INK, 2.2)
          : [circ(-6, -94, 2.4, INK, NO), circ(6, -94, 2.4, INK, NO), circ(-5.2, -95, 0.8, '#fff', NO), circ(6.8, -95, 0.8, '#fff', NO)],
        line('M-6 -86 Q0 -81 6 -86', INK, 2.2),
        ell(-10, -86, 3, 2, '#f5a3a0', { ...NO, opacity: 0.8 }),
        ell(10, -86, 3, 2, '#f5a3a0', { ...NO, opacity: 0.8 }),
      );
    };
    const OSCAR = { skin: '#f1c6a0', hair: '#5a3a22', shirt: '#3aa0e0', legs: '#2f4a6a' };
    const SIS = { skin: '#e2ad84', hair: '#2a1c14', shirt: '#ffb020', legs: '#e8473b', girl: true };

    /** Our friendly alien: a green bean with antennae, two big eyes and a waving hand; feet at the origin, ~74 tall. */
    const alien = (wave = true) =>
      g(
        OUT,
        line('M-8 -58 Q-14 -68 -16 -74 M8 -58 Q14 -68 16 -74', INK, 2.5),
        circ(-16, -74, 4, YEL),
        circ(16, -74, 4, YEL),
        limb('M-8 -14 L-9 -3', GREEN, 5),
        limb('M8 -14 L9 -3', GREEN, 5),
        ell(-11, -2, 7, 3.5, '#5fae3a'),
        ell(11, -2, 7, 3.5, '#5fae3a'),
        limb('M-16 -30 Q-26 -24 -26 -16', GREEN, 5),
        limb(wave ? 'M16 -30 Q28 -36 28 -48' : 'M16 -30 Q26 -24 26 -16', GREEN, 5),
        path('M0 -64 C22 -64 24 -40 20 -22 C18 -10 10 -8 0 -8 C-10 -8 -18 -10 -20 -22 C-24 -40 -22 -64 0 -64Z', GREEN),
        g(NO, circ(-12, -18, 2.6, PURP), circ(11, -15, 2.2, PURP), circ(14, -26, 1.6, PURP)),
        ell(-8, -46, 7, 8, '#fff'),
        ell(8, -46, 7, 8, '#fff'),
        circ(-7, -45, 3.8, INK, NO),
        circ(9, -45, 3.8, INK, NO),
        circ(-6, -47, 1.3, '#fff', NO),
        circ(10, -47, 1.3, '#fff', NO),
        path('M-7 -33 Q0 -26 7 -33Z', '#7a2632', THIN),
        circ(wave ? 28 : 26, wave ? -50 : -14, 4, GREEN),
      );

    // ---------------- Things ----------------
    // Each thing: origin = the middle of its bottom edge (y up is negative), w × h = its box. mount: floor = stands on the floor,
    // wall = hangs on the wall `elev` above the floor line, flat = lies on the floor in front, small = a small thing (stands on the
    // floor, a bedside table or a shelf). hook = hangs from a peg when it is «above» something.
    /** @typedef {{ bed?: string | false, width?: number }} ThingOpts */
    /** @typedef {{ w: number, h: number, mount: 'floor' | 'wall' | 'flat' | 'small', elev?: number, hook?: boolean, draw: (o: ThingOpts) => SVGElement }} Thing */

    const cushionShape = (cx, cy, r, /** @type {string} */ c, rot = 0) =>
      g(
        { transform: `rotate(${rot} ${cx} ${cy})` },
        path(
          `M${cx - r} ${cy - r}Q${cx} ${cy - r * 0.72} ${cx + r} ${cy - r}Q${cx + r * 0.72} ${cy} ${cx + r} ${cy + r}Q${cx} ${cy + r * 0.72} ${cx - r} ${cy + r}Q${cx - r * 0.72} ${cy} ${cx - r} ${cy - r}Z`,
          c,
        ),
        circ(cx, cy, r * 0.16, '#fff', { ...NO, opacity: 0.85 }),
      );
    /** Cushions sitting up on a bed at the head end, drawn over the blanket so they read even in a small room picture
     *  (x0 = left end of the mattress, y0 = mattress top, r = cushion half-size). A bed without cushions has only a white pillow. */
    const bedCushions = (x0, y0, r = 13) =>
      [PINK, YEL, TEAL, OR].map((c, i) => cushionShape(x0 + r + 2 + i * r * 1.5, y0 - r * 0.82, r, c, [-10, 6, -5, 9][i]));

    const frame = (x, y, w, h, rot, /** @type {string} */ c, /** @type {any} */ pic) =>
      g(
        { transform: `rotate(${rot} ${x + w / 2} ${y + h / 2})` },
        rect(x, y, w, h, 2, c, THIN),
        rect(x + 3.5, y + 3.5, w - 7, h - 7, 1, '#dff3ff', { stroke: INK, 'stroke-width': 1.2 }),
        pic(x + 3.5, y + 3.5, w - 7, h - 7),
      );
    const picHill = (x, y, w, h) => [
      path(`M${x} ${y + h}L${x} ${y + h * 0.62}Q${x + w * 0.4} ${y + h * 0.32} ${x + w} ${y + h * 0.66}L${x + w} ${y + h}Z`, '#6cc04a', NO),
      circ(x + w * 0.74, y + h * 0.28, Math.min(w, h) * 0.15, YEL, NO),
    ];
    const picBall = (x, y, w, h) => [
      rect(x, y + h * 0.7, w, h * 0.3, 0, '#6cc04a', NO),
      circ(x + w / 2, y + h * 0.48, Math.min(w, h) * 0.26, '#fff', { stroke: INK, 'stroke-width': 1.2 }),
      circ(x + w / 2, y + h * 0.48, Math.min(w, h) * 0.09, INK, NO),
    ];
    const picFace = (x, y, w, h) => [
      circ(x + w / 2, y + h * 0.5, Math.min(w, h) * 0.3, '#f1c6a0', NO),
      path(`M${x + w * 0.28} ${y + h * 0.42}Q${x + w / 2} ${y + h * 0.08} ${x + w * 0.72} ${y + h * 0.42}Z`, '#5a3a22', NO),
      circ(x + w * 0.42, y + h * 0.52, 1, INK, NO),
      circ(x + w * 0.58, y + h * 0.52, 1, INK, NO),
    ];

    /** Fairy lights: a sagging wire with bulbs, `width` wide, bottom ≈ 0, top = −28. */
    const fairy = (width = 90) => {
      const x0 = -width / 2;
      const x2 = width / 2;
      const yEnd = -26;
      const yC = -2;
      const n = Math.max(4, Math.round(width / 14));
      const cols = [YEL, PINK, TEAL, OR, PURP];
      const bulbs = [];
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * 0 + t * t * x2;
        const y = (1 - t) * (1 - t) * yEnd + 2 * (1 - t) * t * yC + t * t * yEnd;
        const c = cols[i % cols.length];
        bulbs.push(
          circ(x, y + 6, 8, c, { ...NO, opacity: 0.3 }),
          rect(x - 2, y - 1, 4, 4, 1, '#6a6f7a', NO),
          ell(x, y + 6, 3.4, 4.8, c, { stroke: INK, 'stroke-width': 1.6 }),
        );
      }
      return g({}, line(`M${x0} ${yEnd}Q0 ${yC} ${x2} ${yEnd}`, INK, 2), circ(x0, yEnd, 2.4, INK), circ(x2, yEnd, 2.4, INK), bulbs);
    };

    /** @type {Record<string, Thing>} */
    const THINGS = {
      bed: {
        w: 132,
        h: 68,
        mount: 'floor',
        draw: (o) =>
          g(
            OUT,
            rect(-66, -68, 16, 68, 7, WOOD),
            rect(-52, -12, 6, 12, 2, WOODD),
            rect(46, -12, 6, 12, 2, WOODD),
            rect(-56, -24, 114, 12, 4, WOOD),
            rect(-54, -38, 110, 16, 6, '#fff'),
            o.bed !== 'cushions' && ell(-38, -42, 14, 7, '#fff'),
            path('M-22 -44 Q18 -48 58 -42 L58 -24 Q18 -20 -22 -22Z', BLUE),
            line('M-22 -38 Q18 -42 58 -36', '#8ab8f2', 3, NO),
            g(NO, circ(4, -30, 2.4, '#fff'), circ(24, -32, 2.4, '#fff'), circ(42, -29, 2.4, '#fff'), circ(-8, -32, 2, '#fff')),
            o.bed === 'cushions' && bedCushions(-54, -36),
            rect(52, -46, 14, 46, 6, WOOD),
          ),
      },
      'bunk-beds': {
        w: 108,
        h: 136,
        mount: 'floor',
        draw: (o) =>
          g(
            OUT,
            rect(-54, -136, 9, 136, 3, WOOD),
            // lower bed
            rect(-46, -34, 92, 12, 5, '#fff'),
            o.bed !== 'cushions' && ell(-34, -36, 11, 6, '#fff'),
            path('M-20 -38 Q12 -41 44 -37 L44 -22 Q12 -20 -20 -22Z', BLUE),
            o.bed === 'cushions' && bedCushions(-46, -32, 11),
            rect(-46, -24, 92, 8, 2, WOOD),
            // upper bed
            rect(-46, -100, 92, 12, 5, '#fff'),
            ell(-34, -102, 11, 6, '#fff'),
            path('M-20 -104 Q12 -107 44 -103 L44 -88 Q12 -86 -20 -88Z', '#5cbf4a'),
            rect(-46, -90, 92, 8, 2, WOOD),
            rect(-46, -122, 64, 6, 2, WOOD),
            line('M-30 -116 V-104 M-14 -116 V-104 M2 -116 V-104', WOODD, 3),
            rect(45, -136, 9, 136, 3, WOOD),
            // ladder
            g({}, line('M24 -104 V-2 M38 -104 V-2', INK, 7), line('M24 -104 V-2 M38 -104 V-2', WOODL, 3.5, NO)),
            line('M24 -84 H38 M24 -64 H38 M24 -44 H38 M24 -24 H38', INK, 3),
          ),
      },
      futon: {
        w: 126,
        h: 26,
        mount: 'floor',
        draw: () =>
          g(
            OUT,
            rect(-62, -20, 124, 20, 9, '#f5efe4'),
            ell(-44, -22, 15, 7, '#fff'),
            path('M-26 -26 Q18 -29 60 -24 Q63 -12 58 -4 Q18 -2 -26 -4Z', '#e8604c'),
            g(NO, circ(-6, -16, 3, '#fff'), circ(14, -12, 3, '#fff'), circ(34, -17, 3, '#fff'), circ(50, -10, 2.6, '#fff')),
            line('M-26 -16 Q18 -19 60 -14', '#c94a38', 2, NO),
          ),
      },
      hammock: {
        w: 126,
        h: 84,
        mount: 'floor',
        draw: () =>
          g(
            OUT,
            limb('M-50 -4 Q-62 -44 -56 -80', WOODD, 5),
            limb('M50 -4 Q62 -44 56 -80', WOODD, 5),
            rect(-62, -8, 124, 8, 4, WOOD),
            line('M-56 -80 L-46 -54 M-56 -80 L-40 -50 M56 -80 L46 -54 M56 -80 L40 -50', INK, 1.6),
            path('M-48 -54 Q0 -30 48 -54 Q0 -2 -48 -54Z', TEAL),
            line('M-42 -50 Q0 -18 42 -50', YEL, 3.5, NO),
            line('M-38 -46 Q0 -10 38 -46', '#fff', 2.5, NO),
            ell(-30, -44, 9, 5, '#fff', { transform: 'rotate(28 -30 -44)' }),
          ),
      },
      rug: {
        w: 116,
        h: 26,
        mount: 'flat',
        draw: () =>
          g(
            {},
            line('M-50 -6 l-6 3 M-44 -2 l-4 4 M50 -6 l6 3 M44 -2 l4 4 M-56 -16 l-6 -1 M56 -16 l6 -1', INK, 1.6),
            ell(0, -13, 56, 13, '#e8473b', OUT),
            ell(0, -13, 42, 9.5, YEL, NO),
            ell(0, -13, 28, 6.4, TEAL, NO),
            ell(0, -13, 14, 3.2, '#fff', NO),
          ),
      },
      'alarm-clock': {
        w: 40,
        h: 44,
        mount: 'small',
        draw: () =>
          g(
            OUT,
            line('M-10 -6 L-15 0 M10 -6 L15 0', INK, 3),
            circ(-12, -36, 7, YEL),
            circ(12, -36, 7, YEL),
            line('M0 -44 V-37', INK, 3),
            circ(0, -21, 16, RED),
            circ(0, -21, 11.5, '#fff', THIN),
            line('M0 -21 V-29 M0 -21 L6 -18', INK, 2.2),
            g(NO, circ(0, -30.5, 1, INK), circ(9.5, -21, 1, INK), circ(0, -11.5, 1, INK), circ(-9.5, -21, 1, INK)),
          ),
      },
      guitar: {
        w: 38,
        h: 104,
        mount: 'floor',
        hook: true,
        draw: () =>
          g(
            OUT,
            path(
              'M0 -56 C-13 -56 -16 -47 -13 -39 C-11 -34 -19 -32 -19 -18 C-19 -6 -11 0 0 0 C11 0 19 -6 19 -18 C19 -32 11 -34 13 -39 C16 -47 13 -56 0 -56Z',
              OR,
            ),
            rect(-3.5, -94, 7, 58, 2, '#8a5a32'),
            rect(-7, -104, 14, 14, 4, '#5a3a22'),
            g(THIN, circ(-9, -100, 2, '#ddd'), circ(9, -100, 2, '#ddd'), circ(-9, -94, 2, '#ddd'), circ(9, -94, 2, '#ddd')),
            circ(0, -30, 6, '#5a3a22'),
            rect(-8, -15, 16, 4, 1.5, '#5a3a22', THIN),
            line('M-1.6 -92 V-13 M1.6 -92 V-13', '#fff', 0.9, NO),
          ),
      },
      speaker: {
        w: 34,
        h: 50,
        mount: 'small',
        draw: () =>
          g(
            OUT,
            rect(-17, -50, 34, 50, 7, '#3d4250'),
            circ(0, -17, 10, '#6a7082', THIN),
            circ(0, -17, 4.2, '#24272f', NO),
            circ(0, -38, 6.4, '#6a7082', THIN),
            circ(0, -38, 2.6, '#24272f', NO),
            circ(11, -45, 1.8, '#5cf08a', NO),
            line('M22 -40 q5 6 0 12 M27 -44 q8 10 0 20', BLUE, 2, NO),
          ),
      },
      cushions: {
        w: 66,
        h: 36,
        mount: 'small',
        draw: () => g(OUT, cushionShape(-17, -14, 13, PINK, -10), cushionShape(18, -14, 13, TEAL, 8), cushionShape(0, -20, 14, YEL, 0)),
      },
      cushion: { w: 34, h: 32, mount: 'small', draw: () => g(OUT, cushionShape(0, -16, 15, PINK, -6)) },
      lights: { w: 92, h: 30, mount: 'wall', elev: 104, draw: (o) => fairy(o.width || 92) },
      photos: {
        w: 76,
        h: 44,
        mount: 'wall',
        elev: 70,
        draw: () =>
          g(
            {},
            line('M-28 -42 L-20 -48 L-12 -42', INK, 1.4),
            frame(-36, -42, 22, 26, -6, WOODL, picHill),
            frame(-10, -44, 22, 30, 3, '#fff', picFace),
            frame(16, -38, 22, 22, -3, PINK, picBall),
          ),
      },
      photo: { w: 36, h: 44, mount: 'wall', elev: 70, draw: () => g({}, frame(-17, -42, 34, 40, -3, WOODL, picHill)) },
      chair: {
        w: 48,
        h: 84,
        mount: 'floor',
        draw: () =>
          g(
            OUT,
            rect(-18, -50, 5, 14, 1, WOOD),
            rect(13, -50, 5, 14, 1, WOOD),
            rect(-19, -84, 38, 36, 9, RED),
            circ(0, -66, 6, '#ffb3a8', NO),
            rect(-19, -38, 5, 38, 2, WOOD),
            rect(14, -38, 5, 38, 2, WOOD),
            path('M-24 -46 H24 L22 -36 H-22Z', YEL),
          ),
      },
      desk: {
        w: 102,
        h: 60,
        mount: 'floor',
        draw: () =>
          g(
            OUT,
            rect(-46, -54, 7, 54, 2, WOODD),
            rect(12, -54, 36, 54, 3, WOODL),
            line('M12 -36 H48 M12 -18 H48', INK, 2),
            circ(30, -45, 2.4, INK, NO),
            circ(30, -27, 2.4, INK, NO),
            circ(30, -9, 2.4, INK, NO),
            rect(-51, -61, 102, 9, 3, WOOD),
          ),
      },
      window: {
        w: 84,
        h: 76,
        mount: 'wall',
        elev: 44,
        draw: () =>
          g(
            OUT,
            rect(-30, -70, 60, 62, 4, '#fff'),
            rect(-25, -65, 50, 52, 2, SKY, THIN),
            g(
              NO,
              circ(-8, -52, 6, '#fff'),
              circ(-1, -55, 7, '#fff'),
              circ(6, -52, 5.5, '#fff'),
              circ(14, -26, 4, '#fff', { opacity: 0.7 }),
            ),
            line('M0 -65 V-13 M-25 -39 H25', INK, 3),
            line('M0 -65 V-13 M-25 -39 H25', '#fff', 1.4, NO),
            rect(-36, -10, 72, 8, 3, '#fff'),
            line('M-42 -74 H42', WOODD, 4),
            path('M-42 -74 H-28 Q-22 -46 -30 -14 H-40 Q-36 -46 -42 -74Z', PINK),
            path('M42 -74 H28 Q22 -46 30 -14 H40 Q36 -46 42 -74Z', PINK),
          ),
      },
      door: {
        w: 58,
        h: 126,
        mount: 'floor',
        draw: () =>
          g(
            OUT,
            rect(-29, -126, 58, 126, 4, '#f2e6d2'),
            rect(-23, -120, 46, 120, 3, '#d99b5c'),
            rect(-16, -110, 32, 40, 3, '#e8b27a', THIN),
            rect(-16, -62, 32, 50, 3, '#e8b27a', THIN),
            circ(15, -60, 3.6, YEL),
          ),
      },
      cupboard: {
        w: 78,
        h: 124,
        mount: 'floor',
        draw: () =>
          g(
            OUT,
            rect(-31, -10, 8, 10, 2, WOODD),
            rect(23, -10, 8, 10, 2, WOODD),
            rect(-35, -116, 70, 108, 4, '#7fb3e0'),
            rect(-30, -110, 27, 96, 3, '#9cc7ec', THIN),
            rect(3, -110, 27, 96, 3, '#9cc7ec', THIN),
            circ(-7, -62, 3, YEL),
            circ(7, -62, 3, YEL),
            rect(-39, -124, 78, 9, 3, '#5f95c8'),
          ),
      },
      tablet: {
        w: 38,
        h: 50,
        mount: 'small',
        draw: () =>
          g(
            OUT,
            path('M-10 -6 H10 L14 0 H-14Z', '#8a8f9c'),
            rect(-17, -50, 34, 46, 6, '#2e2f38'),
            rect(-13, -46, 26, 34, 2, '#7fd0ff', NO),
            g(
              NO,
              rect(-10, -43, 7, 7, 2, YEL),
              rect(-1, -43, 7, 7, 2, PINK),
              rect(-10, -33, 7, 7, 2, GREEN),
              rect(-1, -33, 7, 7, 2, OR),
              rect(-10, -23, 7, 7, 2, PURP),
              rect(-1, -23, 7, 7, 2, '#fff'),
            ),
            circ(0, -8, 1.7, '#8a8f9c', NO),
          ),
      },
      book: {
        w: 50,
        h: 28,
        mount: 'small',
        draw: () =>
          g(
            OUT,
            path('M-25 -20 Q-12 -25 0 -18 Q12 -25 25 -20 L25 0 Q12 -5 0 2 Q-12 -5 -25 0Z', '#3f7fd0'),
            path('M-22 -23 Q-10 -27 0 -20 L0 -1 Q-10 -7 -22 -4Z', '#fff'),
            path('M22 -23 Q10 -27 0 -20 L0 -1 Q10 -7 22 -4Z', '#fffaf0'),
            line(
              'M-18 -18 Q-10 -21 -4 -16 M-18 -13 Q-10 -16 -4 -11 M-18 -8 Q-10 -11 -4 -6 M4 -16 Q10 -21 18 -18 M4 -11 Q10 -16 18 -13',
              '#9aa7b8',
              1.4,
              NO,
            ),
          ),
      },
      alien: { w: 62, h: 80, mount: 'floor', draw: () => alien(true) },
      kitchen: {
        w: 120,
        h: 104,
        mount: 'floor',
        draw: () =>
          g(
            OUT,
            rect(-12, -104, 70, 32, 4, '#9ad0c2'),
            line('M23 -104 V-72', INK, 2),
            circ(17, -80, 2, INK, NO),
            circ(29, -80, 2, INK, NO),
            g({}, limb('M38 -52 V-64 Q38 -70 46 -70', '#9aa3ad', 3)),
            rect(-56, -46, 112, 46, 4, '#9ad0c2'),
            rect(-50, -40, 40, 34, 3, '#3d4250'),
            rect(-45, -34, 30, 16, 2, '#ffb86b', THIN),
            rect(-4, -40, 26, 34, 2, '#b6e0d6', THIN),
            rect(26, -40, 26, 34, 2, '#b6e0d6', THIN),
            circ(16, -24, 2, INK, NO),
            circ(31, -24, 2, INK, NO),
            rect(-60, -54, 120, 9, 3, '#eee8dc'),
            path('M-48 -70 H-16 L-18 -54 H-46Z', RED),
            rect(-50, -74, 36, 5, 2, '#c43a30'),
            line('M-38 -80 q-4 -6 0 -12 M-28 -80 q4 -6 0 -12', '#9aa3ad', 2, NO),
          ),
      },
      floor: {
        w: 150,
        h: 22,
        mount: 'flat',
        draw: () =>
          g(
            {},
            path('M-75 0 L-60 -22 H60 L75 0Z', WOODL, OUT),
            line('M-45 0 L-36 -22 M-15 0 L-12 -22 M15 0 L12 -22 M45 0 L36 -22 M-68 -11 H68', WOODD, 1.6),
          ),
      },
      'kid-one': { w: 52, h: 114, mount: 'floor', draw: () => kid(OSCAR) },
      'kids-two': { w: 100, h: 114, mount: 'floor', draw: () => g({}, at(-24, 0, 1, kid(SIS)), at(24, 0, 1, kid(OSCAR))) },
    };
    // Kids showing their thing (my:/our:) point at it.
    const KID_POINT = {
      'kid-one': () => kid({ ...OSCAR, point: true }),
      'kids-two': () => g({}, at(-24, 0, 1, kid(SIS)), at(24, 0, 1, kid({ ...OSCAR, point: true }))),
    };
    const PREPS = ['above', 'behind', 'in-front-of', 'next-to', 'between'];
    const BEDS = ['bed', 'bunk-beds']; // beds that can hold the cushions (a futon's cushions lie on the floor)

    // ---------------- Composer: things placed by prepositions ----------------
    /** @typedef {{ key: string, x: number, y: number, w: number, h: number, z: number, o: ThingOpts, sup?: 'table' | 'shelf' | 'hook', draw?: () => SVGElement }} Part */
    const baseY = (/** @type {Thing} */ T) => (T.mount === 'wall' ? -(T.elev || 60) : T.mount === 'flat' ? 24 : 0);
    const mk = (/** @type {string} */ key, x, y, z, /** @type {ThingOpts} */ o = {}) => {
      const T = THINGS[key];
      const w = key === 'lights' && o.width ? o.width : T.w;
      return /** @type {Part} */ ({ key, x, y, w, h: T.h, z, o });
    };
    const boxOf = (/** @type {Part} */ p) => {
      const sw = p.sup === 'table' ? Math.max(p.w + 8, 40) : p.sup === 'shelf' ? p.w + 18 : p.w;
      return {
        l: p.x - sw / 2,
        r: p.x + sw / 2,
        t: p.y - p.h - (p.sup === 'hook' ? 6 : 0),
        b: p.sup === 'table' ? 0 : p.sup === 'shelf' ? p.y + 7 : p.y,
      };
    };
    const NEAR = 34; // «next to»: at most this far apart (units of the things)
    /** Place `key` relative to the placed part `ref` (side = +1 right / −1 left for next-to). */
    const attach = (
      /** @type {Part[]} */ parts,
      /** @type {string} */ key,
      /** @type {string} */ prep,
      /** @type {Part} */ ref,
      side = 1,
      /** @type {'' | 'peek' | 'edge' | 'align'} */ mode = '',
    ) => {
      const peek = mode === 'peek';
      const T = THINGS[key];
      const R = THINGS[ref.key];
      const rb = boxOf(ref);
      let p;
      if (prep === 'above') {
        if (T.mount === 'wall') {
          const o = key === 'lights' ? { width: Math.max(70, Math.min(ref.w + 10, 150)) } : {};
          p = mk(key, ref.x, rb.t - 12, ref.z + 1, o);
        } else if (R.mount === 'flat' && T.mount === 'floor') {
          p = mk(key, ref.x, 0, ref.z + 1);
        } else {
          p = mk(key, ref.x, rb.t - (T.hook ? 8 : 14), ref.z + 1);
          p.sup = T.hook ? 'hook' : 'shelf';
        }
      } else if (prep === 'behind') {
        const big = T.h > ref.h * 1.15; // taller than the reference: stands behind its middle, the top shows
        // peek: also «next to» the reference — only about a quarter of the narrower one is covered
        const dx = peek
          ? ref.w / 2 + T.w / 2 - 0.27 * Math.min(T.w, ref.w)
          : T.mount === 'wall'
            ? ref.w * 0.08
            : big
              ? ref.w * 0.14
              : ref.w / 2 - T.w * 0.04;
        const y = T.mount === 'wall' ? rb.t + T.h * 0.45 : R.mount === 'wall' ? ref.y : ref.y - 10;
        p = mk(key, ref.x + dx, y, ref.z - 1);
        if (ref.sup === 'table' || ref.sup === 'shelf') p.sup = ref.sup;
      } else if (prep === 'in-front-of') {
        const y =
          R.mount === 'wall'
            ? T.mount === 'wall'
              ? ref.y + 8
              : T.mount === 'flat'
                ? 24
                : 0
            : T.mount === 'flat'
              ? Math.max(ref.y + 16, 24)
              : ref.y + 18;
        // peek: also «next to» it — overlaps only a third of the narrower one
        // edge: the thing has other neighbours — it stands flush with the right end of the reference, leaving that side free;
        // align: the (wall) reference has neighbours — a wider thing in front lines up with its right end
        const dx = peek
          ? ref.w / 2 + T.w / 2 - 0.32 * Math.min(T.w, ref.w)
          : mode === 'edge' && T.w < ref.w
            ? ref.w / 2 - T.w / 2
            : mode === 'align' && T.w > ref.w
              ? (ref.w - T.w) / 2
              : T.w < ref.w * 0.8
                ? 0
                : ref.w * 0.14;
        p = mk(key, ref.x + dx, y, ref.z + 1);
        // a low thing (a futon) in front of a window: the window comes down so the futon covers its sill
        if (R.mount === 'wall' && T.mount !== 'wall' && T.mount !== 'flat' && y - T.h > ref.y - 12) ref.y = y - T.h + 14;
        if (R.mount === 'small' && (ref.sup === 'table' || ref.sup === 'shelf')) {
          p.y = ref.y + 4;
          p.sup = ref.sup;
        }
      } else {
        // next-to: side by side; a small thing next to a bed stands on a bedside table, next to a supported thing on the same support
        const gap = 10;
        let y = T.mount === 'wall' ? (R.mount === 'wall' ? ref.y : -(T.elev || 60)) : R.mount === 'wall' ? 0 : ref.y;
        if (T.mount === 'flat') y = 24;
        p = mk(key, 0, y, ref.z);
        if (T.mount === 'small' && ref.key === 'bed') {
          p.y = -32;
          p.sup = 'table';
        } else if (T.mount === 'small' && (ref.sup === 'table' || ref.sup === 'shelf')) {
          p.y = ref.y;
          p.sup = ref.sup;
        }
        const pb = boxOf(p);
        const half = (pb.r - pb.l) / 2;
        const at = (/** @type {number} */ sd) => (sd > 0 ? rb.r + gap + half : rb.l - gap - half);
        const hitAt = (/** @type {number} */ x, margin = 4) => {
          const l = x - half - margin;
          const r = x + half + margin;
          return parts.find((q) => {
            if (q === ref) return false;
            const qb = boxOf(q);
            return qb.l < r && qb.r > l && Math.min(qb.b, pb.b) > Math.max(qb.t, pb.t);
          });
        };
        // the asked side, else the other side when only that one is free, else push past whatever stands there
        if (hitAt(at(side), NEAR) && !hitAt(at(-side), NEAR)) side = -side;
        p.x = at(side);
        for (let n = 0; n < 6; n++) {
          const hit = hitAt(p.x);
          if (!hit) break;
          const hb = boxOf(hit);
          p.x = side > 0 ? hb.r + gap + half : hb.l - gap - half;
        }
      }
      parts.push(p);
      return p;
    };
    /** @typedef {{ thing: string, prep: string, ref: string, ref2?: string }} Rel */
    /** Lay out one group: the root at x 0, then every relation whose reference is placed. */
    const compose = (/** @type {string} */ root, /** @type {Rel[]} */ rels, /** @type {Record<string, ThingOpts>} */ opts = {}) => {
      /** @type {Part[]} */
      const parts = [];
      /** @type {Map<string, Part>} */
      const placed = new Map();
      /** @type {Record<string, number>} */
      const sides = {};
      const put = (/** @type {Part} */ p) => placed.set(p.key, p);
      put(
        (() => {
          const p = mk(root, 0, baseY(THINGS[root]), 0, opts[root]);
          parts.push(p);
          return p;
        })(),
      );
      const nextSide = (/** @type {string} */ k) => {
        sides[k] = (sides[k] || 0) + 1;
        return sides[k] % 2 ? 1 : -1;
      };
      // «behind» / «in front of» first: when the same pair is also «next to», that placement already peeks out beside the reference.
      let todo = rels
        .filter((r) => THINGS[r.thing] && THINGS[r.ref] && (r.prep !== 'between' || THINGS[r.ref2]))
        .sort((x, y) => Number(y.prep === 'behind' || y.prep === 'in-front-of') - Number(x.prep === 'behind' || x.prep === 'in-front-of'));
      for (let guard = 0; todo.length && guard < 40; guard++) {
        const r = todo.find((x) => placed.has(x.ref) || (x.prep === 'between' && placed.has(x.ref2))) || todo[0];
        todo = todo.filter((x) => x !== r);
        const tp = placed.get(r.thing);
        if (tp) {
          // The thing already stands somewhere: bring its missing reference(s) to it.
          if (r.prep === 'between') {
            if (!placed.has(r.ref)) put(attach(parts, r.ref, 'next-to', tp, -1));
            if (!placed.has(r.ref2)) put(attach(parts, r.ref2, 'next-to', tp, 1));
          } else if (!placed.has(r.ref)) {
            const inv = { 'next-to': 'next-to', 'in-front-of': 'behind', behind: 'in-front-of' }[r.prep];
            if (inv) put(attach(parts, r.ref, inv, tp, inv === 'next-to' ? nextSide(r.thing) : 1));
            else {
              const p = mk(r.ref, tp.x, baseY(THINGS[r.ref]), tp.z - 1);
              parts.push(p);
              put(p);
            }
          }
          continue;
        }
        if (r.prep === 'between') {
          let a = placed.get(r.ref);
          const b = placed.get(r.ref2);
          if (a && b) {
            const p = mk(r.thing, (a.x + b.x) / 2, baseY(THINGS[r.thing]), Math.max(a.z, b.z) + 1);
            parts.push(p);
            put(p);
            continue;
          }
          if (!a && !b) {
            a = attach(parts, r.ref, 'next-to', parts[parts.length - 1], 1);
            put(a);
          }
          if (a) {
            const t = attach(parts, r.thing, 'next-to', a, 1);
            if (THINGS[r.thing].mount !== 'wall' && THINGS[r.thing].mount !== 'flat') {
              t.y = baseY(THINGS[r.thing]);
              t.sup = undefined;
            }
            put(t);
            put(attach(parts, r.ref2, 'next-to', t, 1));
          } else {
            const t = attach(parts, r.thing, 'next-to', b, -1);
            put(t);
            put(attach(parts, r.ref, 'next-to', t, -1));
          }
          continue;
        }
        let ref = placed.get(r.ref);
        if (!ref) {
          ref = attach(parts, r.ref, 'next-to', parts[parts.length - 1], 1);
          put(ref);
        }
        const side = (/** @type {Rel} */ x) => x.prep === 'next-to' || x.prep === 'between';
        const other = r.thing;
        // does `k` have a «next to» / «between» relation that does not involve the other end of this relation?
        const others = (/** @type {string} */ k) =>
          rels.some(
            (x) =>
              x !== r && side(x) && [x.thing, x.ref, x.ref2].includes(k) && ![x.thing, x.ref, x.ref2].includes(k === other ? r.ref : other),
          );
        /** @type {'' | 'peek' | 'edge' | 'align'} */
        let mode = '';
        if (r.prep === 'behind' || r.prep === 'in-front-of') {
          if (
            rels.some((x) => x.prep === 'next-to' && ((x.thing === r.thing && x.ref === r.ref) || (x.thing === r.ref && x.ref === r.thing)))
          )
            mode = 'peek';
          else if (r.prep === 'in-front-of' && others(r.thing)) mode = 'edge';
          else if (r.prep === 'in-front-of' && THINGS[r.ref].mount === 'wall' && others(r.ref)) mode = 'align';
        }
        put(attach(parts, r.thing, r.prep, ref, r.prep === 'next-to' ? nextSide(r.ref) : 1, mode));
      }
      for (const p of parts) if (opts[p.key]) p.o = { ...opts[p.key], ...p.o };
      return parts;
    };
    const bbox = (/** @type {Part[]} */ parts) => {
      let l = Infinity;
      let r = -Infinity;
      let t = Infinity;
      let b = -Infinity;
      for (const p of parts) {
        const q = boxOf(p);
        l = Math.min(l, q.l);
        r = Math.max(r, q.r);
        t = Math.min(t, q.t);
        b = Math.max(b, q.b);
      }
      return { l, r, t, b };
    };

    // Supports drawn under a part.
    /** A bedside table, top at y, legs down to the floor line fl. */
    const table = (x, y, w, fl = 0) =>
      g(
        OUT,
        rect(x - w / 2 + 4, y + 6, 6, fl - y - 6, 2, WOODD),
        rect(x + w / 2 - 10, y + 6, 6, fl - y - 6, 2, WOODD),
        rect(x - w / 2 + 2, y + 6, w - 4, Math.max(8, (fl - y) * 0.4), 2, WOOD),
        rect(x - w / 2, y, w, 7, 3, WOODL),
      );
    const shelf = (x, y, w) =>
      g(
        OUT,
        path(`M${x - w / 2 + 6} ${y + 6} l6 10 v-10Z M${x + w / 2 - 6} ${y + 6} l-6 10 v-10Z`, WOODD),
        rect(x - w / 2, y, w, 7, 2, WOOD),
      );
    const peg = (x, y) => g(OUT, circ(x, y, 3.4, WOODD), line(`M${x} ${y} L${x} ${y + 6}`, INK, 2));
    const drawParts = (/** @type {Part[]} */ parts) =>
      [...parts]
        .map((p, i) => ({ p, i }))
        .sort((a, b) => a.p.z - b.p.z || a.i - b.i)
        .map(({ p }) => {
          const T = THINGS[p.key];
          const sw = boxOf(p).r - boxOf(p).l;
          return g(
            { 'data-thing': p.key },
            p.sup === 'table' && table(p.x, p.y, sw),
            p.sup === 'shelf' && shelf(p.x, p.y, sw),
            at(p.x, p.y, 1, p.draw ? p.draw() : T.draw(p.o || {})),
            p.sup === 'hook' && peg(p.x, p.y - p.h - 3),
          );
        });

    // ---------------- Backgrounds ----------------
    const W = 240;
    const H = 180;
    /** Wall + floor of a room, floor line at y = fy (may be below the picture). */
    const roomBack = (/** @type {string} */ u, w, h, fy, wall = ['#fff3dc', '#fde6c4'], detail = true) => {
      const kids = [el('defs', {}, grad(`${u}w`, wall[0], wall[1])), rect(0, 0, w, h, 0, `url(#${u}w)`)];
      if (detail && fy > 20) {
        const dots = [];
        for (let y = 18; y < Math.min(fy - 8, h); y += 26)
          for (let x = ((y / 26) % 2) * 13 + 10; x < w; x += 26) dots.push(circ(x, y, 1.6, '#000', { opacity: 0.06 }));
        kids.push(g({}, dots));
      }
      if (fy < h) {
        const planks = [];
        for (let y = fy + 12; y < h; y += 14) planks.push(`M0 ${y}H${w}`);
        for (let x = -20; x < w + 40; x += 46) planks.push(`M${x} ${fy}L${x - 20 + ((x / 46) % 2) * 6} ${h}`);
        kids.push(
          rect(0, fy, w, h - fy, 0, '#d9a066'),
          line(planks.join(''), '#c38a52', 1.6, { opacity: 0.8 }),
          rect(0, fy - 5, w, 6, 0, '#fff', { opacity: 0.85 }),
          line(`M0 ${fy}H${w}`, '#b07a46', 1.4),
        );
      }
      return kids;
    };
    /** Fit parts into a w × h picture (floor line under the lowest part, centred), on a room background. */
    const stage = (/** @type {Part[]} */ parts, maxS = 2.2) => {
      const u = uid();
      const bb = bbox(parts);
      const padX = 14;
      const padT = 14;
      const padB = 10;
      const floorB = 20; // a strip of floor in front of the things
      const wallOnly = bb.b < -4;
      const front = bb.b > 4; // something lies on the floor in front (a rug)
      const room = wallOnly || front ? 0 : floorB;
      const s = Math.min(maxS, (W - 2 * padX) / (bb.r - bb.l), (H - padT - padB - room) / ((wallOnly ? bb.b : Math.max(bb.b, 0)) - bb.t));
      const ox = W / 2 - ((bb.l + bb.r) / 2) * s;
      const oy = wallOnly ? H / 2 - ((bb.t + bb.b) / 2) * s : H - padB - (front ? bb.b * s : room);
      return svgEl(
        `0 0 ${W} ${H}`,
        'art-svg eb-card',
        roomBack(u, W, H, Math.min(H + 2, oy + 2)),
        g({ transform: `translate(${+ox.toFixed(2)} ${+oy.toFixed(2)}) scale(${+s.toFixed(3)})` }, drawParts(parts)),
      );
    };

    // ---------------- art(key) ----------------
    /** @returns {{ kind: 'thing', key: string } | { kind: 'at', thing: string, prep: string, ref: string, ref2?: string } | { kind: 'own', who: string, thing: string } | { kind: 'room', id: string } | { kind: 'floor' } | null} */
    const parse = (/** @type {string} */ key) => {
      if (typeof key !== 'string') return null;
      if (key === 'floor') return { kind: 'floor' };
      if (THINGS[key]) return { kind: 'thing', key };
      const p = key.split(':');
      if (p[0] === 'at') {
        const [, thing, prep, ref, ref2] = p;
        if (!THINGS[thing] || !THINGS[ref] || !PREPS.includes(prep) || thing === ref) return null;
        if (prep === 'between')
          return THINGS[ref2] && ref2 !== ref && ref2 !== thing && p.length === 5 ? { kind: 'at', thing, prep, ref, ref2 } : null;
        return p.length === 4 ? { kind: 'at', thing, prep, ref } : null;
      }
      if ((p[0] === 'my' || p[0] === 'our') && p.length === 2 && THINGS[p[1]] && !p[1].startsWith('kid'))
        return { kind: 'own', who: p[0] === 'my' ? 'kid-one' : 'kids-two', thing: p[1] };
      if (p[0] === 'room' && p.length === 2 && /^[ABCD]$/.test(p[1])) return { kind: 'room', id: p[1] };
      return null;
    };
    const floorCard = () => {
      const u = uid();
      const fy = 76;
      return svgEl(
        `0 0 ${W} ${H}`,
        'art-svg eb-card',
        roomBack(u, W, H, fy),
        path(`M0 ${fy}H${W}V${H}H0Z`, '#ffd23f', { opacity: 0.28 }),
        g(
          OUT,
          path('M120 18 V52', 'none', { stroke: INK, 'stroke-width': 13 }),
          path('M120 18 V52', 'none', { stroke: YEL, 'stroke-width': 7 }),
          path('M104 50 L120 68 L136 50Z', YEL),
        ),
        g(
          {},
          [40, 92, 150, 200].map((x, i) =>
            path(`M${x} ${118 + (i % 2) * 22} l4 -8 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4Z`, '#fff', { opacity: 0.9 }),
          ),
        ),
      );
    };
    const art = (/** @type {string} */ key) => {
      const p = parse(key);
      if (!p) return null;
      if (p.kind === 'floor') return floorCard();
      if (p.kind === 'thing') {
        const T = THINGS[p.key];
        return stage([mk(p.key, 0, T.mount === 'flat' ? 40 : baseY(T), 0)], p.key === 'lights' ? 2 : 2.6);
      }
      if (p.kind === 'own') {
        const parts = compose(p.thing, [{ thing: p.who, prep: 'next-to', ref: p.thing }]);
        const kidPart = parts.find((x) => x.key === p.who);
        // the kid stands on the left of the thing and points at it
        const tp = parts[0];
        const tb = boxOf(tp);
        kidPart.x = tb.l - 8 - kidPart.w / 2;
        kidPart.y = 0;
        kidPart.draw = KID_POINT[p.who];
        return stage(parts, 1.6);
      }
      if (p.kind === 'room') {
        const R = /** @type {any} */ (globalThis).EBRooms?.EXAM_ROOMS;
        const spec = Array.isArray(R) ? R.find((r) => r.id === p.id) : R?.[p.id];
        return spec ? room(spec) : null;
      }
      const rels = [{ thing: p.thing, prep: p.prep, ref: p.ref, ref2: p.ref2 }];
      return stage(compose(p.ref, rels), 1.8);
    };

    // ---------------- room(spec) — a whole bedroom for «guess the room» ----------------
    // The speaking game answers yes / no from the spec, so the drawing must show every relation of spec.rel and no other
    // relation of EBRooms.REL_POOL. `shows(G, rel)` reads a relation off the laid-out boxes (the same way a child would);
    // planRoom tries row orders and wall / rug spots until the drawing shows exactly the spec (else the closest one).
    const RW = 300;
    const RH = 200;
    const FLOOR = 156;
    const WALLS = { A: ['#f1e6fb', '#e6d6f6'], B: ['#e1f0fb', '#cfe5f6'], C: ['#e8f6df', '#d6edca'], D: ['#fff0dc', '#fde2bf'] };
    /** @typedef {{ l: number, r: number, t: number, b: number, cx: number, w: number, p: Part }} Geo */
    const geoOf = (/** @type {Part} */ p) => {
      const b = boxOf(p);
      return /** @type {Geo} */ ({ ...b, cx: (b.l + b.r) / 2, w: b.r - b.l, p });
    };
    const hov = (/** @type {Geo} */ a, /** @type {Geo} */ b) => Math.min(a.r, b.r) - Math.max(a.l, b.l);
    const vov = (/** @type {Geo} */ a, /** @type {Geo} */ b) => Math.min(a.b, b.b) - Math.max(a.t, b.t);
    const mountOf = (/** @type {Geo} */ a) => THINGS[a.p.key].mount;
    /** Does the drawing (key → box) show the relation? */
    // strict = what the picture must show (clearly); loose = what it must not even seem to show.
    const shows = (/** @type {Map<string, Geo>} */ G, /** @type {Rel} */ r, loose = false) => {
      const t = G.get(r.thing);
      const a = G.get(r.ref);
      const a2 = r.ref2 ? G.get(r.ref2) : null;
      if (!t || !a || (r.prep === 'between' && !a2)) return false;
      const others = [...G.values()].filter((o) => o !== t && o !== a && o !== a2);
      const flatT = mountOf(t) === 'flat';
      // another thing stands between t and x (at t's height; for a rug: any floor thing)
      const blocked = (/** @type {Geo} */ x) =>
        others.some(
          (o) =>
            o.cx > Math.min(t.cx, x.cx) &&
            o.cx < Math.max(t.cx, x.cx) &&
            mountOf(o) !== 'wall' &&
            hov(o, t) < 0.5 * o.w &&
            hov(o, x) < 0.5 * o.w &&
            (flatT || mountOf(x) === 'flat' ? true : vov(o, t) > 0),
        );
      const beside = (/** @type {Geo} */ x, near = loose ? NEAR + 10 : NEAR) => {
        const m = Math.min(t.w, x.w);
        const ov = hov(t, x);
        if (ov > 0.35 * m || -ov > near) return false;
        if (flatT || mountOf(x) === 'flat') return (flatT ? t.p.y : x.p.y) < 34 && !blocked(x);
        return vov(t, x) > 0 && !blocked(x);
      };
      const m = Math.min(t.w, a.w);
      switch (r.prep) {
        case 'next-to':
          return beside(a);
        case 'above':
          return !flatT && t.b <= a.t + 6 && hov(t, a) >= (loose ? 0.12 : 0.35) * m;
        case 'in-front-of':
          return (
            mountOf(t) !== 'wall' &&
            hov(t, a) >= (loose ? 0.12 : 0.3) * m &&
            (flatT ? t.p.y >= a.p.y : t.p.y > a.p.y + 2) &&
            (flatT || vov(t, a) > 0) &&
            t.p.z >= a.p.z
          );
        case 'behind':
          return mountOf(t) !== 'wall' && hov(t, a) >= (loose ? 0.12 : 0.2) * m && vov(t, a) > 0 && (t.p.y < a.p.y - 2 || t.p.z < a.p.z);
        case 'between':
          return t.cx > Math.min(a.cx, a2.cx) && t.cx < Math.max(a.cx, a2.cx) && beside(a, NEAR + 12) && beside(a2, NEAR + 12);
        default:
          return false;
      }
    };
    /** The spec says yes to this relation («next to» both ways, «between» in any order; «between» also means «next to» both). */
    const specSays = (/** @type {Rel[]} */ rels, /** @type {Rel} */ q) =>
      rels.some((r) => {
        if (r.prep === q.prep && r.thing === q.thing) {
          if (q.prep === 'between') return [r.ref, r.ref2].sort().join() === [q.ref, q.ref2].sort().join();
          if (r.ref === q.ref) return true;
        }
        if (q.prep !== 'next-to') return false;
        if (r.prep === 'next-to' && r.thing === q.ref && r.ref === q.thing) return true;
        if (r.prep === 'between') {
          if (r.thing === q.thing && (r.ref === q.ref || r.ref2 === q.ref)) return true;
          if (r.thing === q.ref && (r.ref === q.thing || r.ref2 === q.thing)) return true;
        }
        return false;
      });
    /** Relations of the pool the parts show but the spec does not have, and spec relations the parts do not show. */
    const audit = (/** @type {Part[]} */ parts, /** @type {Rel[]} */ rels, /** @type {Rel[]} */ pool) => {
      /** @type {Map<string, Geo>} */
      const G = new Map();
      for (const p of parts) if (THINGS[p.key]) G.set(p.key, geoOf(p));
      return {
        extra: pool.filter((q) => shows(G, q, true) && !specSays(rels, q)),
        missing: rels.filter((r) => !shows(G, r)),
      };
    };
    /** Row orders to try: the spec's order first, then the others (lexicographic, capped). */
    function* orders(/** @type {number} */ n, cap = 400) {
      const a = [...Array(n).keys()];
      for (let k = 0; k < cap; k++) {
        yield a.slice();
        let i = n - 2;
        while (i >= 0 && a[i] >= a[i + 1]) i--;
        if (i < 0) return;
        let j = n - 1;
        while (a[j] <= a[i]) j--;
        [a[i], a[j]] = [a[j], a[i]];
        a.splice(i + 1, n - i - 1, ...a.slice(i + 1).reverse());
      }
    }

    /** @type {Map<string, any>} */
    const planMemo = new Map();
    /** Lay out a room (pure, no DOM, memoised): { s, parts, extra, missing }. @param {{ id?: string, things?: string[], rel?: Rel[] }} spec */
    const planRoom = (spec, /** @type {{ small?: boolean }} */ opts = {}) => {
      const key = JSON.stringify([spec?.things, spec?.rel, !!opts.small, !!(/** @type {any} */ (globalThis).EBRooms)]);
      if (!planMemo.has(key)) {
        if (planMemo.size > 64) planMemo.clear();
        planMemo.set(key, planRoomNow(spec, opts));
      }
      return planMemo.get(key);
    };
    const planRoomNow = (
      /** @type {{ id?: string, things?: string[], rel?: Rel[] }} */ spec,
      /** @type {{ small?: boolean }} */ opts = {},
    ) => {
      const rels = (spec?.rel || []).filter(
        (r) => r && THINGS[r.thing] && THINGS[r.ref] && PREPS.includes(r.prep) && (r.prep !== 'between' || THINGS[r.ref2]),
      );
      const things = [];
      for (const k of [...(spec?.things || []), ...rels.flatMap((r) => [r.ref, r.thing, r.ref2])])
        if (k && THINGS[k] && !things.includes(k)) things.push(k);
      const POOL = /** @type {any} */ (globalThis).EBRooms?.REL_POOL || [];
      const pool = /** @type {Rel[]} */ (POOL).filter(
        (r) => things.includes(r.thing) && things.includes(r.ref) && (!r.ref2 || things.includes(r.ref2)),
      );
      const inRel = new Set(rels.flatMap((r) => [r.thing, r.ref, r.ref2].filter(Boolean)));
      const bedKey = BEDS.find((k) => things.includes(k));
      const cushOnBed = things.includes('cushions') && !inRel.has('cushions') && !!bedKey;
      /** @type {Record<string, ThingOpts>} */
      const thingOpts = cushOnBed ? { [bedKey]: { bed: 'cushions' } } : {};
      // Groups = connected parts of the relations.
      /** @type {Map<string, string>} */
      const up = new Map();
      const find = (/** @type {string} */ k) => {
        while (up.get(k) && up.get(k) !== k) k = up.get(k);
        return k;
      };
      for (const k of things) up.set(k, k);
      for (const r of rels) for (const o of [r.ref, r.ref2]) if (o) up.set(find(r.thing), find(o));
      /** @typedef {{ parts: Part[], b: { l: number, r: number, t: number, b: number } }} Group */
      /** @type {Group[]} */
      const groups = [];
      /** Wall things without a floor thing in their group: they hang on the free wall, not in the row. @type {Group[]} */
      const wallUnits = [];
      const LIFT = 22; // a window on its own hangs a bit higher, over the furniture line
      const done = new Set();
      let rug = false;
      for (const k of things) {
        if (done.has(k)) continue;
        if (k === 'cushions' && cushOnBed) continue;
        const gRels = rels.filter((r) => find(r.thing) === find(k));
        if (!gRels.length) {
          done.add(k);
          const T = THINGS[k];
          if (T.mount === 'wall') {
            const y = k === 'lights' ? -((T.elev || 100) + 8) : baseY(T) - LIFT;
            wallUnits.push({ parts: [mk(k, 0, y, -5, k === 'lights' ? { width: 110 } : {})], b: null });
          } else if (k === 'rug') rug = true;
          else if (T.mount === 'flat') groups.push({ parts: [mk(k, 0, 0, 0)], b: null });
          else groups.push({ parts: [mk(k, 0, baseY(T), 0, thingOpts[k])], b: null });
          continue;
        }
        const members = things.filter((x) => find(x) === find(k));
        for (const m of members) done.add(m);
        // root: a reference that is never the located thing, biggest first
        const refs = members.filter((m) => !gRels.some((r) => r.thing === m));
        const root = (refs.length ? refs : members).sort((a, b) => THINGS[b].w * THINGS[b].h - THINGS[a].w * THINGS[a].h)[0];
        const parts = compose(root, gRels, thingOpts);
        if (parts.every((p) => THINGS[p.key].mount === 'wall')) {
          for (const p of parts) {
            p.y -= LIFT;
            p.z -= 5;
          }
          wallUnits.push({ parts, b: null });
        } else groups.push({ parts, b: null });
      }
      const groupsAll = [...groups, ...wallUnits];
      for (const gr of groupsAll) gr.b = bbox(gr.parts);
      wallUnits.sort((a, b) => (b.b.r - b.b.l) * (b.b.b - b.b.t) - (a.b.r - a.b.l) * (a.b.b - a.b.t));

      const GAP = 20;
      const tagW = (opts.small ? 128 : 94) + 6;
      const tagH = opts.small ? 48 : 36;
      const tallest = Math.max(60, ...groups.map((gr) => -gr.b.t), ...wallUnits.map((gr) => -gr.b.t));
      const widest = Math.max(0, ...wallUnits.map((gr) => gr.b.r - gr.b.l));
      const bad = (/** @type {Part[]} */ parts) => {
        const a = audit(parts, rels, pool);
        return a.extra.length + a.missing.length;
      };
      /** One try: the row in this order (wall units in `inRow` get their own place in it), then the free wall units and the rug. */
      // Two neighbours in the row that would read as a pool relation the spec lacks («next to», «between») stand further apart.
      /** @type {Map<string, number>} */
      const gapMemo = new Map();
      const gapOf = (/** @type {Group} */ A, /** @type {Group} */ B) => {
        const key = `${groupsAll.indexOf(A)}|${groupsAll.indexOf(B)}`;
        if (gapMemo.has(key)) return gapMemo.get(key);
        const dx = A.b.r + GAP - B.b.l;
        const parts = [...A.parts, ...B.parts.map((p) => ({ ...p, x: p.x + dx }))];
        const inA = new Set(A.parts.map((p) => p.key));
        const cross = audit(parts, rels, pool).extra.some((q) => [q.ref, q.ref2].some((k) => k && inA.has(k) !== inA.has(q.thing)));
        const gap = cross ? NEAR + 16 : GAP;
        gapMemo.set(key, gap);
        return gap;
      };
      const attempt = (/** @type {Group[]} */ row) => {
        const gaps = row.slice(1).map((gr, i) => gapOf(row[i], gr));
        const rowW = row.reduce((t, gr) => t + gr.b.r - gr.b.l, 0) + gaps.reduce((t, x) => t + x, 0);
        const s = Math.min(0.95, (RW - 20) / Math.max(rowW, widest, 1), (FLOOR - tagH) / tallest, (RH - FLOOR - 6) / 40);
        const UW = RW / s;
        let cx = (UW - rowW) / 2;
        /** @type {Part[]} */
        const parts = [];
        row.forEach((gr, i) => {
          const dx = cx - gr.b.l;
          for (const p of gr.parts) parts.push({ ...p, x: p.x + dx });
          cx += gr.b.r - gr.b.l + (gaps[i] || 0);
        });
        const tagR = tagW / s;
        const tagB = (tagH - FLOOR) / s;
        for (const un of wallUnits.filter((x) => !row.includes(x))) {
          const w = un.b.r - un.b.l;
          let best = null;
          let bestCost = Infinity;
          for (let x = w / 2 + 6; x <= UW - w / 2 - 6; x += 6) {
            const l = x - w / 2;
            const r = x + w / 2;
            let cost = Math.abs(x - UW / 2) * 0.02;
            if (l < tagR && un.b.t < tagB) cost += (tagR - l) * 30;
            for (const q of parts) {
              const qb = boxOf(q);
              const ov = Math.max(0, Math.min(r, qb.r + 8) - Math.max(l, qb.l - 8));
              if (!ov) continue;
              const wall = THINGS[q.key].mount === 'wall';
              const reach = wall ? 0 : Math.max(0, un.b.b + 4 - qb.t); // how far the thing reaches up into this wall unit
              cost += ov * (wall ? 60 : 0.6 + reach * 0.4);
            }
            if (cost >= bestCost) continue;
            const dx = x - (un.b.l + un.b.r) / 2;
            const moved = un.parts.map((p) => ({ ...p, x: p.x + dx }));
            cost += bad([...parts, ...moved]) * 1000;
            if (cost < bestCost) {
              bestCost = cost;
              best = moved;
            }
          }
          parts.push(...(best || un.parts));
        }
        // A rug without a relation lies in the front, clear of the furniture line, where it shows no relation.
        if (rug) {
          let best = null;
          let bestCost = Infinity;
          for (let x = 66; x <= UW - 66; x += 6) {
            const p = mk('rug', x, 40, -4);
            const cost = bad([...parts, p]) * 1000 + Math.abs(x - UW / 2) * 0.05;
            if (cost < bestCost) {
              bestCost = cost;
              best = p;
            }
          }
          parts.push(best || mk('rug', UW / 2, 40, -4));
        }
        const a = audit(parts, rels, pool);
        // wall things crossing each other or the room tag also count as faults
        const walls = parts.filter((p) => THINGS[p.key].mount === 'wall').map(geoOf);
        let clash = 0;
        walls.forEach((w, i) => {
          if (w.l < tagR && w.t < tagB) clash++;
          for (const v of walls.slice(i + 1)) if (hov(w, v) > 0 && vov(w, v) > 0) clash++;
        });
        return { s, parts, extra: a.extra, missing: a.missing, score: a.extra.length + a.missing.length + clash };
      };
      /** @type {ReturnType<typeof attempt>} */
      let best = null;
      // first no wall unit in the row, then each one alone, then all of them
      const reserves = [[], ...(wallUnits.length > 1 ? wallUnits.map((un) => [un]) : []), ...(wallUnits.length ? [wallUnits] : [])];
      for (const reserve of reserves) {
        const items = [...groups];
        for (const un of reserve) items.splice(Math.ceil(items.length / 2), 0, un);
        for (const ord of orders(items.length, items.length > 6 ? 240 : 720)) {
          const res = attempt(ord.map((i) => items[i]));
          // keep the first (= the spec's order, the bigger scale without reserved wall slots) among equals
          if (!best || res.score < best.score) best = res;
          if (best.score === 0) break;
        }
        if (best.score === 0) break;
      }
      return best;
    };

    /** @param {{ id?: string, things?: string[], rel?: Rel[] }} spec @param {{ crossed?: boolean, small?: boolean }} [opts] */
    const room = (spec, opts = {}) => {
      const u = uid();
      const id = String(spec?.id || '');
      const plan = planRoom(spec, opts);
      const tag = opts.small ? { w: 120, h: 40, f: 28 } : { w: 86, h: 28, f: 19 };
      const crossed = !!opts.crossed;
      const svg = svgEl(
        `0 0 ${RW} ${RH}`,
        `eb-room${crossed ? ' is-crossed' : ''}`,
        roomBack(u, RW, RH, FLOOR, WALLS[id] || WALLS.D, !opts.small),
        g({ transform: `translate(0 ${FLOOR}) scale(${+plan.s.toFixed(3)})` }, drawParts(plan.parts)),
        crossed && [
          rect(0, 0, RW, RH, 0, '#fff', { opacity: 0.6 }),
          line(`M40 30 L${RW - 40} ${RH - 24} M${RW - 40} 30 L40 ${RH - 24}`, '#fff', 22),
          line(`M40 30 L${RW - 40} ${RH - 24} M${RW - 40} 30 L40 ${RH - 24}`, '#d9473b', 13),
        ],
        id &&
          g(
            { class: 'eb-room-tag' },
            rect(7, 7, tag.w, tag.h, tag.h / 2, crossed ? '#8a817c' : INK, { stroke: '#fff', 'stroke-width': 2.5 }),
            txt(7 + tag.w / 2, 7 + tag.h * 0.72, `Room ${id}`, {
              'text-anchor': 'middle',
              'font-size': tag.f,
              'font-weight': 900,
              fill: '#fff',
              'font-family': FONT,
            }),
          ),
      );
      svg.dataset.room = id;
      if (plan.extra.length + plan.missing.length) svg.dataset.mismatch = String(plan.extra.length + plan.missing.length);
      return svg;
    };
    /** What room(spec) draws, checked against the relation pool (pure, no DOM): pool relations it shows that the spec lacks,
     *  spec relations it does not show. Both empty = the picture agrees with every yes / no answer. */
    const roomCheck = (
      /** @type {{ id?: string, things?: string[], rel?: Rel[] }} */ spec,
      /** @type {{ small?: boolean }} */ opts = {},
    ) => {
      const p = planRoom(spec, opts);
      const name = (/** @type {Rel} */ r) => `${r.thing} ${r.prep} ${r.ref}${r.ref2 ? ` + ${r.ref2}` : ''}`;
      return { extra: p.extra.map(name), missing: p.missing.map(name) };
    };

    // ---------------- thing(key) — a round sticker ----------------
    const STICKER_BG = [PINK, YEL, TEAL, '#9fd0f5', '#c9b3f2', '#ffb37a'];
    const thing = (/** @type {string} */ key) => {
      if (!THINGS[key]) return null;
      const T = THINGS[key];
      const i = Object.keys(THINGS).indexOf(key);
      const s = Math.min(1.6, 56 / T.w, 54 / T.h);
      return svgEl(
        '0 0 100 100',
        'eb-sticker',
        circ(50, 50, 46, '#fff', { stroke: INK, 'stroke-width': 3 }),
        circ(50, 50, 40, STICKER_BG[i % STICKER_BG.length], { opacity: 0.45 }),
        at(50, 50 + (T.h * s) / 2, s, T.draw({})),
      );
    };

    // ---------------- Label scenes (600 × 400) ----------------
    const leader = (x1, y1, x2, y2) =>
      g(
        {},
        line(`M${x1} ${y1}L${x2} ${y2}`, '#fff', 6, { opacity: 0.85 }),
        line(`M${x1} ${y1}L${x2} ${y2}`, INK, 2.6, { 'stroke-dasharray': '1 6' }),
        circ(x2, y2, 6.5, '#d9473b', { stroke: '#fff', 'stroke-width': 2.5 }),
      );
    /** @typedef {{ id: string, x: number, y: number, w: number, at: number[] }} Spot */
    // A label task uses only some of the spots: every leader line is hidden until the engine puts a slot with its id into the scene
    // box (div.scene.eb-scene > .slot[data-spot]); without :has() support the lines simply stay hidden.
    const sceneOf = (/** @type {any[]} */ inner, /** @type {Spot[]} */ spots, /** @type {string[] | null} */ only) => {
      const list = only ? spots.filter((s) => only.includes(s.id)) : spots;
      const css =
        '.eb-scene .eb-lead{display:none}' +
        `${list.map((s) => `.eb-scene:has(>.slot[data-spot="${s.id}"]) .eb-lead[data-spot="${s.id}"]`).join(',')}{display:inline}`;
      return {
        el: svgEl(
          '0 0 600 400',
          'scene-svg',
          el('style', {}, css),
          inner,
          list.map((s) => g({ 'data-spot': s.id, class: 'eb-lead' }, leader(s.x, s.y + (s.y < 200 ? 21 : -21), s.at[0], s.at[1]))),
        ),
        box: /** @type {[number, number]} */ ([600, 400]),
        spots: list.map(({ id, x, y, w }) => ({ id, x, y, w })),
        cls: 'eb-scene',
      };
    };
    const put = (/** @type {string} */ key, x, y, s, /** @type {ThingOpts} */ o = {}) => at(x, y, s, THINGS[key].draw(o));

    /** @type {Record<string, (only: string[] | null) => ExamScene>} */
    const SCENES = {
      // Oscar's bedroom, like the story: the guitar between the door and the cupboard, the alarm clock and the speaker on a table,
      // the bed in front of the window (a book on it), the hammock above the rug, the tablet behind Oscar.
      // Name slots: wall things in a row at the top, floor things in a row at the bottom (never overlapping, any subset).
      bedroom: (only) => {
        const u = uid();
        const fy = 268;
        const inner = [
          roomBack(u, 600, 400, fy, ['#e6f3fb', '#d3e8f5']),
          put('door', 40, fy, 1.15),
          put('cupboard', 168, fy, 1.15),
          put('guitar', 100, fy + 6, 1.1),
          put('window', 388, 205, 1.2),
          table(262, fy - 44, 76, fy),
          put('alarm-clock', 244, fy - 44, 0.95),
          put('speaker', 283, fy - 44, 0.9),
          put('rug', 536, fy + 24, 1),
          put('hammock', 536, fy, 0.95),
          put('bed', 384, fy + 14, 1.15, { bed: 'cushions' }),
          put('book', 414, fy - 30, 0.9),
          put('tablet', 222, fy + 66, 0.85),
          at(196, fy + 76, 0.9, kid({ ...OSCAR, wave: true })),
        ];
        return sceneOf(
          inner,
          [
            { id: 'door', x: 56, y: 34, w: 104, at: [40, 196] },
            { id: 'cupboard', x: 168, y: 34, w: 104, at: [168, 186] },
            { id: 'speaker', x: 282, y: 34, w: 104, at: [283, 196] },
            { id: 'window', x: 392, y: 34, w: 104, at: [392, 148] },
            { id: 'hammock', x: 540, y: 34, w: 104, at: [536, 226] },
            { id: 'guitar', x: 52, y: 372, w: 96, at: [100, 238] },
            { id: 'tablet', x: 150, y: 372, w: 96, at: [232, 310] },
            { id: 'alarm-clock', x: 248, y: 372, w: 96, at: [244, 206] },
            { id: 'book', x: 346, y: 372, w: 96, at: [412, 230] },
            { id: 'bed', x: 444, y: 372, w: 96, at: [446, 262] },
            { id: 'rug', x: 542, y: 372, w: 96, at: [568, 284] },
          ],
          only,
        );
      },
      // A room in Japan: two sisters sleep on futons on the floor; in the morning the futons go into the cupboard.
      japan: (only) => {
        const u = uid();
        const fy = 240;
        const tatami = [];
        for (let x = 0; x < 600; x += 120) tatami.push(rect(x, fy, 120, 160, 0, '#d8dc9a', { stroke: '#8a8a4a', 'stroke-width': 3 }));
        const inner = [
          roomBack(u, 600, 400, 400, ['#fbf3e2', '#f3e6c8']),
          g({}, tatami, line('M0 320 H600', '#8a8a4a', 3), line('M0 240 H600', '#6b5a3a', 4)),
          g(OUT, rect(30, 70, 150, 170, 4, '#a8784a'), rect(38, 78, 66, 156, 2, '#f7f1e3'), rect(106, 78, 66, 156, 2, '#f7f1e3')),
          line('M38 130 H104 M38 182 H104 M106 130 H172 M106 182 H172 M71 78 V234 M139 78 V234', '#c9b48a', 2),
          // the cupboard: sliding doors, one open with folded quilts
          g(
            OUT,
            rect(214, 70, 160, 170, 4, '#a8784a'),
            rect(222, 78, 72, 156, 2, '#5a3a22'),
            rect(296, 78, 70, 156, 2, '#f1e2c2'),
            line('M222 156 H294', '#a8784a', 6),
          ),
          g(
            OUT,
            rect(230, 126, 56, 24, 8, '#e8604c'),
            rect(232, 106, 52, 20, 8, '#f5efe4'),
            rect(230, 196, 56, 32, 8, '#4f8fe0'),
            rect(232, 172, 52, 24, 8, '#f5efe4'),
          ),
          circ(306, 156, 4, INK),
          // round window with a branch
          g(OUT, circ(484, 140, 62, '#fff'), circ(484, 140, 54, SKY)),
          line('M440 100 Q480 120 520 112 M480 118 Q490 104 500 100', '#5a3a22', 4),
          g(
            NO,
            [
              [452, 108],
              [470, 116],
              [500, 104],
              [512, 116],
              [488, 124],
            ].map(([x, y]) => circ(x, y, 6, '#ffb7cf')),
          ),
          line('M430 140 H538 M484 86 V194', '#a8784a', 3),
          // two futons with the sisters asleep
          at(150, 330, 1.75, THINGS.futon.draw({})),
          at(410, 352, 1.75, THINGS.futon.draw({})),
          at(
            83,
            296,
            0.62,
            g(
              {},
              circ(0, 0, 16, '#e2ad84', OUT),
              path('M-17 -2 Q-18 -22 0 -21 Q18 -22 17 -2 Q8 -12 0 -11 Q-8 -12 -17 -2Z', '#2a1c14', OUT),
              line('M-8 1 q3 3 6 0 M3 1 q3 3 6 0', INK, 2),
            ),
          ),
          at(
            343,
            318,
            0.62,
            g(
              {},
              circ(0, 0, 16, '#e2ad84', OUT),
              path('M-17 -2 Q-18 -22 0 -21 Q18 -22 17 -2 Q8 -12 0 -11 Q-8 -12 -17 -2Z', '#2a1c14', OUT),
              line('M-8 1 q3 3 6 0 M3 1 q3 3 6 0', INK, 2),
            ),
          ),
          txt(116, 286, 'z', { 'font-size': 18, 'font-weight': 900, fill: '#6a7fb0', 'font-family': FONT }),
          txt(126, 272, 'z', { 'font-size': 24, 'font-weight': 900, fill: '#6a7fb0', 'font-family': FONT }),
        ];
        return sceneOf(
          inner,
          [
            { id: 'door', x: 105, y: 34, w: 130, at: [105, 110] },
            { id: 'cupboard', x: 300, y: 34, w: 130, at: [330, 96] },
            { id: 'window', x: 495, y: 34, w: 130, at: [484, 82] },
            { id: 'futon', x: 160, y: 372, w: 130, at: [190, 316] },
            { id: 'floor', x: 480, y: 372, w: 130, at: [566, 300] },
          ],
          only,
        );
      },
    };
    const scene = (/** @type {string} */ name) => {
      if (typeof name !== 'string') return null;
      const [base, ids] = name.split(':');
      if (!SCENES[base]) return null;
      return SCENES[base](ids ? ids.split(',').map((x) => x.trim()) : null);
    };

    // ---------------- Hub hero: Oscar's bedroom fills up ----------------
    // Count based like the religion ark: the n-th thing moves in once n stations are passed (2+ stars); the others wait pale.
    const HERO_ORDER = ['bed', 'rug', 'alarm-clock', 'guitar', 'photos', 'speaker', 'cushions', 'lights'];
    const passedCount = () => {
      const unit = window.EB_CONTENT;
      const st = (unit && typeof KF !== 'undefined' && KF.gameData(unit.slug)?.st) || {};
      return (unit?.stations || []).filter((s) => (Number(st[s.id]?.stars) || 0) >= 2).length;
    };
    const hero = () => {
      const u = uid();
      const n = passedCount();
      const all = n >= HERO_ORDER.length;
      const fy = 206;
      /** @type {Record<string, () => any>} */
      const ITEMS = {
        bed: () => put('bed', 136, fy + 30, 1.02),
        cushions: () =>
          at(
            136,
            fy + 30,
            1.02,
            bedCushions(-54, -36).map((c) => g(OUT, c)),
          ),
        rug: () => put('rug', 200, 284, 1.25),
        'alarm-clock': () => [table(42, fy - 8, 40, fy + 26), put('alarm-clock', 42, fy - 8, 0.85)],
        guitar: () => g({ transform: `rotate(7 232 ${fy + 22})` }, put('guitar', 232, fy + 22, 0.9)),
        photos: () => put('photos', 112, 128, 1.05),
        speaker: () => [shelf(316, 186, 46), put('speaker', 316, 186, 0.85)],
        lights: () => put('lights', 180, 62, 1.1, { width: 290 }),
      };
      const items = HERO_ORDER.map((k, i) =>
        g(
          n > i
            ? { class: 'eb-on', 'data-thing': k, style: `--d:${(i * 0.37).toFixed(2)}s` }
            : { class: 'eb-sk', 'data-thing': k, filter: `url(#${u}pale)`, opacity: 0.5 },
          ITEMS[k](),
        ),
      );
      const inner = [
        el(
          'defs',
          {},
          el('clipPath', { id: `${u}fr` }, rect(8, 8, 344, 284, 30, '#000')),
          el(
            'filter',
            { id: `${u}pale`, 'color-interpolation-filters': 'sRGB' },
            el('feColorMatrix', { type: 'matrix', values: '0.2 0.2 0.2 0 0.52  0.2 0.2 0.2 0 0.5  0.2 0.2 0.2 0 0.44  0 0 0 1 0' }),
          ),
        ),
        g(
          { 'clip-path': `url(#${u}fr)` },
          roomBack(u, 360, 300, fy, ['#e6f3fb', '#d3e8f5']),
          put('window', 300, 140, 0.95),
          all && at(300, 112, 0.62, alien(true)),
          put('door', 24, fy + 2, 0.95),
          items.slice(0, 1),
          items.slice(6, 7),
          items.slice(1, 6),
          items.slice(7),
          at(282, fy + 44, 0.62, kid({ ...OSCAR, wave: all })),
        ),
        rect(8, 8, 344, 284, 30, 'none', { stroke: '#3a6a9a', 'stroke-width': 6 }),
        g(
          {},
          rect(130, 16, 100, 34, 10, all ? YEL : '#1d2f4a', { stroke: all ? INK : '#3a6a9a', 'stroke-width': 3 }),
          txt(180, 40, all ? 'WOW!' : `${n} / ${HERO_ORDER.length}`, {
            'text-anchor': 'middle',
            'font-size': all ? 22 : 19,
            'font-weight': 900,
            fill: all ? INK : '#9fe0ff',
            'font-family': FONT,
            style: 'font-variant-numeric:tabular-nums',
          }),
        ),
      ];
      const svg = svgEl('0 0 360 300', `hero-svg eb-hero${all ? ' is-all' : ''}`, inner);
      svg.dataset.passed = String(n);
      return svg;
    };

    return {
      art,
      scene,
      hero,
      room,
      roomCheck,
      thing,
      has: (/** @type {string} */ key) => {
        const p = parse(key);
        return !!p && (p.kind !== 'room' || !!(/** @type {any} */ (globalThis).EBRooms));
      },
      keys: () => Object.keys(THINGS),
    };
  })()
);
