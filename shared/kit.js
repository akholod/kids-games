// Player shirt avatars ("kits"): the stored format, the choices and parsing.
// Shared by the pages (classic script → globalThis.KFKit) and the Worker (imports this file to validate avatars),
// so nothing here may touch the DOM at load time.
//
// Stored in users.avatar as `k:<pattern>:<color1>:<color2>:<mark>`, e.g. `k:stripes:red:white:10`, `k:plain:blue:blue:⚽`.
// mark = a number 1–99 or a picture from MARKS. Old avatars (a bare picture from the first 12 MARKS) stay valid:
// a plain shirt in the colour the catalog always gave that player (LEGACY by user id).
// A shirt in the colours of a real club (CLUBS): `k:club:<id>::<mark>`, e.g. `k:club:oviedo::7`; its colours are fixed.
// The look of the pupil (hair, skin, glasses; saved in the progress as `look`): `l:<hair>:<color>:<skin>:<0|1>`.
(() => {
  /** @type {Record<KFKitColor, string>} */
  const COLORS = {
    red: '#e2463f',
    orange: '#f07a2a',
    yellow: '#f2b632',
    green: '#18a06a',
    teal: '#1c9fb0',
    sky: '#5cc3f0',
    blue: '#2f7de1',
    navy: '#1f3a7a',
    purple: '#8a5ad8',
    pink: '#e85b9a',
    white: '#f7f6f0',
    black: '#24262c',
  };
  /** Colours of old avatars, picked by user id (the catalog's former KITS order). @type {KFKitColor[]} */
  const LEGACY = ['red', 'blue', 'yellow', 'purple', 'green', 'orange', 'pink', 'teal'];
  /** Always available. @type {KFKitPattern[]} */
  const PATTERNS = ['plain', 'stripes', 'hoops', 'halves', 'sash'];
  /** Special shirts, unlocked by an achievement (checked on the client only). @type {KFKitSpecial[]} */
  const SPECIALS = [
    { id: 'checker', need: 'perfect' },
    { id: 'fire', need: 'streak-5' },
    { id: 'retro', need: 'days-3' },
    { id: 'keeper', need: 'futsal' },
    { id: 'lightning', need: 'streak-15' },
    { id: 'abc', need: 'words-30' },
    { id: 'math', need: 'math-exam' },
    { id: 'world', need: 'planet-notable' },
    { id: 'galaxy', need: 'legend' },
    { id: 'champion', need: 'goals-200' },
  ];
  /**
   * Shirts in the colours of football clubs (backlog KG-14): `std` and `rare` are bought (one is free), `prize` ones come with the
   * achievement `need`. No crests, sponsors or makers' logos. An id stays forever: somebody has the shirt.
   * c1, c2 = the nearest of COLORS, for whoever draws two colours only.
   * @type {KFKitClub[]}
   */
  const CLUBS = [
    {
      id: 'madrid-white',
      league: 'laliga',
      uk: 'Реал Мадрид',
      es: 'Real Madrid',
      tier: 'rare',
      price: 60,
      need: null,
      c1: 'white',
      c2: 'yellow',
    },
    { id: 'barcelona', league: 'laliga', uk: 'Барселона', es: 'Barcelona', tier: 'rare', price: 60, need: null, c1: 'blue', c2: 'red' },
    {
      id: 'madrid-stripes',
      league: 'laliga',
      uk: 'Атлетіко Мадрид',
      es: 'Atlético de Madrid',
      tier: 'prize',
      price: 0,
      need: 'days-3',
      c1: 'red',
      c2: 'white',
    },
    {
      id: 'bilbao',
      league: 'laliga',
      uk: 'Атлетік Більбао',
      es: 'Athletic Club',
      tier: 'std',
      price: 30,
      need: null,
      c1: 'red',
      c2: 'white',
    },
    {
      id: 'sevilla-green',
      league: 'laliga',
      uk: 'Бетіс',
      es: 'Betis',
      tier: 'std',
      price: 30,
      need: null,
      c1: 'green',
      c2: 'white',
    },
    {
      id: 'san-sebastian',
      league: 'laliga',
      uk: 'Реал Сосьєдад',
      es: 'Real Sociedad',
      tier: 'std',
      price: 30,
      need: null,
      c1: 'blue',
      c2: 'white',
    },
    {
      id: 'villarreal',
      league: 'laliga',
      uk: 'Вільярреал',
      es: 'Villarreal',
      tier: 'prize',
      price: 0,
      need: 'goals-50',
      c1: 'yellow',
      c2: 'navy',
    },
    {
      id: 'sevilla-white',
      league: 'laliga',
      uk: 'Севілья',
      es: 'Sevilla',
      tier: 'std',
      price: 30,
      need: null,
      c1: 'white',
      c2: 'red',
    },
    { id: 'vigo', league: 'laliga', uk: 'Сельта', es: 'Celta', tier: 'std', price: 30, need: null, c1: 'sky', c2: 'white' },
    { id: 'oviedo', league: 'segunda', uk: 'Реал Ов’єдо', es: 'Real Oviedo', tier: 'std', price: 30, need: null, c1: 'blue', c2: 'white' },
    {
      id: 'gijon',
      league: 'segunda',
      uk: 'Спортінг Хіхон',
      es: 'Sporting de Gijón',
      tier: 'std',
      price: 30,
      need: null,
      c1: 'red',
      c2: 'white',
    },
    { id: 'mallorca', league: 'segunda', uk: 'Мальорка', es: 'Mallorca', tier: 'rare', price: 60, need: null, c1: 'red', c2: 'black' },
    { id: 'granada', league: 'segunda', uk: 'Гранада', es: 'Granada', tier: 'std', price: 30, need: null, c1: 'red', c2: 'white' },
    { id: 'castellon', league: 'segunda', uk: 'Кастельйон', es: 'Castellón', tier: 'std', price: 30, need: null, c1: 'black', c2: 'white' },
    { id: 'cadiz', league: 'segunda', uk: 'Кадіс', es: 'Cádiz', tier: 'std', price: 30, need: null, c1: 'yellow', c2: 'blue' },
    {
      id: 'valladolid',
      league: 'segunda',
      uk: 'Вальядолід',
      es: 'Valladolid',
      tier: 'std',
      price: 30,
      need: null,
      c1: 'purple',
      c2: 'white',
    },
    { id: 'eibar', league: 'segunda', uk: 'Ейбар', es: 'Eibar', tier: 'std', price: 30, need: null, c1: 'red', c2: 'navy' },
    {
      id: 'london-red',
      league: 'premier',
      uk: 'Арсенал',
      es: 'Arsenal',
      tier: 'prize',
      price: 0,
      need: 'games-10',
      c1: 'red',
      c2: 'white',
    },
    {
      id: 'liverpool-red',
      league: 'premier',
      uk: 'Ліверпуль',
      es: 'Liverpool',
      tier: 'prize',
      price: 0,
      need: 'streak-15',
      c1: 'red',
      c2: 'yellow',
    },
    {
      id: 'london-blue',
      league: 'premier',
      uk: 'Челсі',
      es: 'Chelsea',
      tier: 'rare',
      price: 60,
      need: null,
      c1: 'blue',
      c2: 'white',
    },
    {
      id: 'manchester-sky',
      league: 'premier',
      uk: 'Манчестер Сіті',
      es: 'Manchester City',
      tier: 'prize',
      price: 0,
      need: 'goals-200',
      c1: 'sky',
      c2: 'navy',
    },
    {
      id: 'manchester-red',
      league: 'premier',
      uk: 'Манчестер Юнайтед',
      es: 'Manchester United',
      tier: 'rare',
      price: 60,
      need: null,
      c1: 'red',
      c2: 'black',
    },
    {
      id: 'london-white',
      league: 'premier',
      uk: 'Тоттенгем',
      es: 'Tottenham',
      tier: 'rare',
      price: 60,
      need: null,
      c1: 'white',
      c2: 'navy',
    },
    {
      id: 'newcastle',
      league: 'premier',
      uk: 'Ньюкасл',
      es: 'Newcastle',
      tier: 'prize',
      price: 0,
      need: 'album-50',
      c1: 'black',
      c2: 'white',
    },
    { id: 'birmingham', league: 'premier', uk: 'Астон Вілла', es: 'Aston Villa', tier: 'std', price: 30, need: null, c1: 'red', c2: 'sky' },
    {
      id: 'liverpool-blue',
      league: 'premier',
      uk: 'Евертон',
      es: 'Everton',
      tier: 'std',
      price: 30,
      need: null,
      c1: 'blue',
      c2: 'white',
    },
  ];
  /** The choices of the pupil's look, drawn by home/pupil.js (the same ids there). */
  const LOOK = {
    hair: ['short', 'spiky', 'curly', 'buzz', 'bob', 'long', 'tail', 'braids'],
    color: ['black', 'brown', 'chestnut', 'blond', 'ginger', 'fair', 'blue', 'pink'],
    skin: ['s1', 's2', 's3', 's4', 's5', 's6'],
  };
  /** Pictures for the chest; the first 12 are the old avatars. */
  const MARKS = ['⚽', '🧤', '🥅', '🏆', '⭐', '🔥', '🦁', '🐯', '🦊', '🐼', '🚀', '⚡', '🦅', '🐺', '🦈', '🐉', '👑', '💎'];

  const isColor = (/** @type {string} */ c) => Object.hasOwn(COLORS, c);
  const isPattern = (/** @type {string} */ p) => PATTERNS.some((x) => x === p) || SPECIALS.some((s) => s.id === p);
  const isMark = (/** @type {string} */ m) => MARKS.includes(m) || /^[1-9][0-9]?$/.test(m);

  /** The club shirt with this id. */
  const club = (/** @type {unknown} */ id) => CLUBS.find((c) => c.id === id) ?? null;

  /** Is `avatar` a storable avatar (the new format or an old picture)? The Worker's only check. */
  const valid = (/** @type {unknown} */ avatar) => {
    if (typeof avatar !== 'string' || avatar.length > 40) return false;
    if (MARKS.slice(0, 12).includes(avatar)) return true;
    const p = avatar.split(':');
    if (p[1] === 'club') return p.length === 5 && p[0] === 'k' && !!club(p[2]) && !p[3] && isMark(p[4]);
    return p.length === 5 && p[0] === 'k' && isPattern(p[1]) && isColor(p[2]) && isColor(p[3]) && isMark(p[4]);
  };

  /** The colour an old avatar (or a broken one) gets: by user id, else by name. */
  const legacyColor = (/** @type {{ id?: number | string; name?: string } | undefined} */ user) => {
    const id = Math.abs(Number.parseInt(String(user?.id ?? ''), 10));
    const n = id || [...String(user?.name ?? '')].reduce((a, c) => a + (c.codePointAt(0) || 0), 0);
    return LEGACY[n % LEGACY.length];
  };

  /** Any stored avatar → a kit to draw. Never throws; unknown values give a plain shirt with a ball. */
  const parse = (/** @type {unknown} */ avatar, /** @type {{ id?: number | string; name?: string }} */ user) => {
    const a = typeof avatar === 'string' ? avatar.trim() : '';
    if (valid(a) && a.startsWith('k:')) {
      const [, pattern, c1, c2, mark] = a.split(':');
      const shirt = pattern === 'club' && club(c1);
      if (shirt) return /** @type {KFKit} */ ({ pattern, club: shirt.id, c1: shirt.c1, c2: shirt.c2, mark });
      return /** @type {KFKit} */ ({ pattern, c1, c2, mark });
    }
    const c = legacyColor(user);
    return /** @type {KFKit} */ ({ pattern: 'plain', c1: c, c2: c, mark: MARKS.includes(a) ? a : MARKS[0] });
  };

  /** A kit → the stored string (validated: throws on a bad kit, so a bug never reaches the server). */
  const format = (/** @type {KFKit} */ kit) => {
    const s = kit.pattern === 'club' ? `k:club:${kit.club}::${kit.mark}` : `k:${kit.pattern}:${kit.c1}:${kit.c2}:${kit.mark}`;
    if (!valid(s)) throw new Error(`bad kit ${s}`);
    return s;
  };

  /** The achievement that unlocks a special pattern (null = always available). */
  const need = (/** @type {string} */ pattern) => SPECIALS.find((s) => s.id === pattern)?.need ?? null;

  /** Is the pattern available with these achievements (`KF.get().achievements`)? */
  const unlocked = (/** @type {string} */ pattern, /** @type {Record<string, unknown> | undefined} */ achievements) => {
    const n = need(pattern);
    return !n || !!achievements?.[n];
  };

  /** A stored look → its parts; null = none or broken (the default look). */
  const parseLook = (/** @type {unknown} */ look) => {
    const p = typeof look === 'string' ? look.split(':') : [];
    const [l, hair, color, skin, glasses] = p;
    if (p.length !== 5 || l !== 'l' || !LOOK.hair.includes(hair) || !LOOK.color.includes(color) || !LOOK.skin.includes(skin)) return null;
    return glasses === '0' || glasses === '1' ? { hair, color, skin, glasses: glasses === '1' } : null;
  };
  const validLook = (/** @type {unknown} */ look) => !!parseLook(look);
  /** A look → the stored string (throws on a bad one). */
  const formatLook = (/** @type {SchoolLook} */ look) => {
    const s = `l:${look.hair}:${look.color}:${look.skin}:${look.glasses ? 1 : 0}`;
    if (!validLook(s)) throw new Error(`bad look ${s}`);
    return s;
  };

  /** @type {KFKitData} */
  const api = {
    COLORS,
    LEGACY,
    PATTERNS,
    SPECIALS,
    CLUBS,
    LOOK,
    MARKS,
    club,
    validLook,
    parseLook,
    formatLook,
    valid,
    parse,
    format,
    need,
    unlocked,
    legacyColor,
  };

  // ---- Renderer: KFKit.svg(kit) → an <svg> shirt (pages only; touches `document` only when called) ----
  // viewBox 0 0 100 100. Layers: base colour → pattern / special art (clipped to the shirt) → shading → collar, cuffs → outline → mark.
  const NS = 'http://www.w3.org/2000/svg';
  let seq = 0;

  /** @param {string} hex */
  const rgb = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  /** Relative luminance 0–1. @param {string} hex */
  const lum = (hex) => {
    const [r, g, b] = rgb(hex).map((v) => {
      const c = v / 255;
      return c <= 0.04 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  /** Mix with black (k < 0) or white (k > 0). @param {string} hex @param {number} k */
  const shade = (hex, k) =>
    `#${rgb(hex)
      .map((v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')}`;
  /** Collar/cuff colour of a one-colour shirt: white on dark and mid colours, dark on light ones. @param {string} hex */
  const contrast = (hex) => (lum(hex) > 0.45 ? '#1f2a33' : '#ffffff');

  /**
   * An SVG element with attributes and children.
   * @param {string} tag @param {Record<string, string | number>} [attrs] @param {(Node | string)[]} kids
   * @returns {SVGElement}
   */
  const s = (tag, attrs = {}, ...kids) => {
    const el = /** @type {SVGElement} */ (document.createElementNS(NS, tag));
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    el.append(...kids);
    return el;
  };
  /** <linearGradient> from [offset, colour, opacity?] stops. @param {KFKitCtx} ctx @param {string} name @param {[number, string, number?][]} stops @param {Record<string, string | number>} [dir] */
  const grad = (ctx, name, stops, dir = { x1: 0, y1: 0, x2: 0, y2: 1 }) => {
    const id = `${ctx.id}-${name}`;
    ctx.defs.append(
      s('linearGradient', { id, ...dir }, ...stops.map(([o, c, a = 1]) => s('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }))),
    );
    return `url(#${id})`;
  };
  /** A 5-point star path. @param {number} cx @param {number} cy @param {number} r */
  const star = (cx, cy, r) =>
    `M${Array.from({ length: 10 }, (_, i) => {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const d = i % 2 ? r * 0.45 : r;
      return `${(cx + d * Math.cos(a)).toFixed(2)} ${(cy + d * Math.sin(a)).toFixed(2)}`;
    }).join('L')}Z`;
  /** Marks a part that moves on animated shirts (kk-* keyframes in kf.css), with an optional delay in s. @param {SVGElement} el @param {string} name @param {number} [delay] */
  const live = (el, name, delay = 0) => {
    if (name) el.classList.add(name);
    if (delay) el.style.setProperty('--d', `${delay}s`);
    return el;
  };

  // Shapes: short sleeves (field players) and long padded sleeves (goalkeeper).
  const SHAPES = {
    short: {
      body: 'M38 8Q50 20 62 8L77 12Q88 17 96 30L85 46L75 39L75 90Q50 95 25 90L25 39L15 46L4 30Q12 17 23 12Z',
      sleeves: ['M23 12Q12 17 4 30L15 46L25 39Q28 25 23 12Z', 'M77 12Q88 17 96 30L85 46L75 39Q72 25 77 12Z'],
      cuffs: ['M4 30L15 46L18.4 43.1L7.4 27.1Z', 'M96 30L85 46L81.6 43.1L92.6 27.1Z'],
    },
    long: {
      body: 'M38 8Q50 20 62 8L77 12Q90 18 94 40L97 68L85 70L80 45L75 40L75 90Q50 95 25 90L25 40L20 45L15 70L3 68L6 40Q10 18 23 12Z',
      sleeves: ['M23 12Q10 18 6 40L3 68L15 70L20 45L25 40Q28 25 23 12Z', 'M77 12Q90 18 94 40L97 68L85 70L80 45L75 40Q72 25 77 12Z'],
      cuffs: ['M3 68L15 70L15.7 64.5L3.4 62.5Z', 'M97 68L85 70L84.3 64.5L96.6 62.5Z'],
    },
  };
  const NECK = 'M38 8Q50 20 62 8';

  /** The 5 basic patterns: c2 drawn over the c1 base. @type {Record<KFKitPattern, (ctx: KFKitCtx) => void>} */
  const BASIC = {
    plain: () => {},
    stripes: (ctx) => {
      for (const x of [25, 35, 47, 59, 71])
        ctx.art.append(s('rect', { x, y: 0, width: x === 25 || x === 71 ? 4 : 6, height: 100, fill: ctx.c2 }));
    },
    hoops: (ctx) => {
      for (const y of [24, 40, 56, 72]) ctx.art.append(s('rect', { x: 0, y, width: 100, height: 8, fill: ctx.c2 }));
    },
    halves: (ctx) => ctx.art.append(s('rect', { x: 50, y: 0, width: 50, height: 100, fill: ctx.c2 })),
    sash: (ctx) => ctx.art.append(s('rect', { x: -20, y: 43, width: 140, height: 14, fill: ctx.c2, transform: 'rotate(48 50 50)' })),
  };

  /**
   * Special shirts, one entry per KFKit.SPECIALS id (new specials = a new entry; ids without one get a plain shirt with a gold star).
   * uses: which of the player's colours the art takes (the editor hides the others); bg: the colour behind the mark (for its ink).
   * Parts with a kk-* class move on the profile's big shirts only (svg(kit, { animate: true }); CSS in kf.css).
   * @type {Record<string, KFKitArt>}
   */
  const ART = {
    checker: {
      uses: { c1: true, c2: true },
      draw(ctx) {
        const q = 50 / 7;
        const id = `${ctx.id}-chk`;
        ctx.defs.append(
          s(
            'pattern',
            { id, patternUnits: 'userSpaceOnUse', width: 2 * q, height: 2 * q, x: 50 - q / 2, y: 4 },
            s('rect', { width: q, height: q, fill: ctx.c2 }),
            s('rect', { x: q, y: q, width: q, height: q, fill: ctx.c2 }),
          ),
        );
        ctx.art.append(s('rect', { width: 100, height: 100, fill: `url(#${id})` }));
      },
    },
    fire: {
      uses: { c1: false, c2: false },
      bg: '#2a1719',
      trim: '#ff8a1f',
      draw(ctx) {
        ctx.art.append(
          s('rect', {
            width: 100,
            height: 100,
            fill: grad(ctx, 'fb', [
              [0, '#24161a'],
              [0.55, '#3d1418'],
              [1, '#6b1010'],
            ]),
          }),
          live(
            s('path', {
              fill: grad(ctx, 'fo', [
                [0, '#e8261a'],
                [0.45, '#ff6a1a'],
                [1, '#ffb21f'],
              ]),
              d: 'M18 100L18 78C26 74 24 64 30 57C31 66 35 69 37 72C37 62 42 54 41 43C49 52 52 61 49 70C54 65 57 58 55 48C64 57 66 67 61 75C66 71 69 66 69 58C75 66 77 72 74 79C77 77 80 75 82 71L82 100Z',
            }),
            'kk-flicker',
          ),
          live(
            s('path', {
              fill: grad(ctx, 'fi', [
                [0, '#ffb21f'],
                [1, '#fff1a0'],
              ]),
              d: 'M24 100L25 86C29 82 29 77 32 72C34 78 37 80 38 84C40 76 44 70 44 63C49 70 50 77 48 83C52 79 55 75 55 68C60 75 61 81 58 86C62 84 64 81 65 77C69 83 70 88 70 92L72 100Z',
            }),
            'kk-flicker',
            0.35,
          ),
          // sparks around the mark
          ...[
            [33, 44, 1.5, 0],
            [67, 41, 1.3, 0.7],
            [30, 64, 1.1, 1.3],
            [70, 63, 1.4, 0.4],
            [50, 37, 1, 1.7],
          ].map(([cx, cy, r, d]) => live(s('circle', { cx, cy, r, fill: '#ffcf4a' }), 'kk-rise', d)),
        );
      },
    },
    retro: {
      uses: { c1: true, c2: true },
      collar: false,
      draw(ctx) {
        const weave = `${ctx.id}-wv`;
        ctx.defs.append(
          s(
            'pattern',
            { id: weave, patternUnits: 'userSpaceOnUse', width: 1.6, height: 1.6 },
            s('rect', { width: 0.8, height: 1.6, fill: '#fff' }),
          ),
        );
        // three stripes down each sleeve
        const stripes = [
          [24, 17, 7, 34.5],
          [25, 22, 9.2, 37.7],
          [25.5, 27, 11.4, 40.9],
        ];
        for (const [x1, y1, x2, y2] of stripes)
          for (const m of [false, true])
            ctx.art.append(
              s('path', {
                d: `M${m ? 100 - x1 : x1} ${y1}L${m ? 100 - x2 : x2} ${y2}`,
                stroke: ctx.c2,
                'stroke-width': 1.7,
                'stroke-linecap': 'round',
              }),
            );
        // faded cloth: a warm wash and a fine weave
        ctx.art.append(
          s('rect', { width: 100, height: 100, fill: '#f1e2bf', opacity: 0.2 }),
          s('rect', { width: 100, height: 100, fill: `url(#${weave})`, opacity: 0.07 }),
        );
        // lace-up collar: the V opening, two collar wings, the laces
        const lace = '#f3ead2';
        ctx.top.append(
          s('path', { d: 'M40 8L50 22L60 8Q50 11 40 8Z', fill: shade(ctx.c1, -0.45) }),
          s('path', { d: 'M50 21V35', stroke: shade(ctx.c1, -0.5), 'stroke-width': 1 }),
          s('path', {
            d: 'M47.6 24L52.4 27.6M52.4 24L47.6 27.6M47.6 29L52.4 32.6M52.4 29L47.6 32.6',
            stroke: lace,
            'stroke-width': 1.1,
            'stroke-linecap': 'round',
          }),
          ...['M37 7L50 22L41 26L29 13Z', 'M63 7L50 22L59 26L71 13Z'].map((d) =>
            s('path', { d, fill: ctx.c2, stroke: shade(ctx.c2, -0.35), 'stroke-width': 0.7, 'stroke-linejoin': 'round' }),
          ),
        );
      },
    },
    keeper: {
      uses: { c1: true, c2: false },
      shape: 'long',
      draw(ctx) {
        // neon trim that stands out from the shirt colour
        const neon = [COLORS.green, COLORS.teal, COLORS.yellow, COLORS.white].includes(ctx.c1) ? '#ff3fa4' : '#c6ff1a';
        ctx.trim = neon;
        // «the wall»: bricks over the chest
        let d = '';
        for (let y = 16, row = 0; y <= 88; y += 6, row++) {
          d += `M25 ${y}H75`;
          for (let x = 25 + (row % 2 ? 6.25 : 0); x < 75; x += 12.5) d += `M${x} ${y}V${y + 6}`;
        }
        ctx.art.append(
          s('path', { d, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.16, 'stroke-width': 0.8, transform: 'translate(0.6 0.6)' }),
          s('path', { d, fill: 'none', stroke: shade(ctx.c1, -0.4), 'stroke-opacity': 0.55, 'stroke-width': 0.9 }),
          // padded elbows with neon stitching
          ...[
            [11.5, 6],
            [88.5, -6],
          ].map(([cx, rot]) =>
            s(
              'g',
              { transform: `rotate(${rot} ${cx} 50)` },
              s('rect', { x: cx - 6.5, y: 42, width: 13, height: 16, rx: 4.5, fill: shade(ctx.c1, -0.38) }),
              s('path', {
                d: `M${cx - 5} 47.5H${cx + 5}M${cx - 5} 52.5H${cx + 5}`,
                stroke: neon,
                'stroke-width': 0.9,
                'stroke-dasharray': '1.4 1',
              }),
            ),
          ),
          s('path', { d: 'M25 12V90M75 12V90', stroke: neon, 'stroke-width': 1.4 }),
        );
      },
    },
    lightning: {
      uses: { c1: false, c2: false },
      bg: '#232b40',
      trim: '#ffd400',
      draw(ctx) {
        const bolt = '61 8 33 55 48 55 37 98 71 43 55 43 69 8';
        ctx.art.append(
          s('rect', {
            width: 100,
            height: 100,
            fill: grad(ctx, 'lb', [
              [0, '#141a29'],
              [0.5, '#27304a'],
              [1, '#3a4560'],
            ]),
          }),
          // storm clouds
          ...[
            [30, 18, 16, 7],
            [64, 14, 18, 7],
            [22, 30, 10, 5],
            [80, 28, 12, 5],
          ].map(([cx, cy, rx, ry]) => s('ellipse', { cx, cy, rx, ry, fill: '#0d1220', opacity: 0.55 })),
          live(
            s('polygon', { points: bolt, fill: '#fff36b', opacity: 0.3, transform: 'translate(50 52) scale(1.2) translate(-50 -52)' }),
            'kk-flash',
          ),
          live(
            s('polygon', {
              points: bolt,
              fill: grad(ctx, 'lf', [
                [0, '#fff7a8'],
                [1, '#ffc400'],
              ]),
              stroke: '#ff9f00',
              'stroke-width': 1,
            }),
            'kk-flash',
            0.05,
          ),
          ...[
            [29, 46, 0.9],
            [74, 62, 0],
            [27, 74, 1.6],
          ].map(([x, y, dl]) =>
            live(s('path', { d: `M${x} ${y - 4}L${x + 1.4} ${y}L${x} ${y + 4}L${x - 1.4} ${y}Z`, fill: '#fff36b' }), 'kk-twinkle', dl),
          ),
        );
      },
    },
    abc: {
      uses: { c1: false, c2: false },
      bg: '#1f3a7a',
      trim: '#ffffff',
      draw(ctx) {
        ctx.art.append(s('rect', { width: 100, height: 100, fill: '#1f3a7a' }));
        const letters = [
          ['A', 32, 26, 11, -15, '#ffd54a'],
          ['B', 66, 25, 10, 12, '#ffffff'],
          ['C', 30, 82, 11, 10, '#5cc3f0'],
          ['D', 70, 83, 10, -12, '#ff7a6e'],
          ['e', 30, 52, 9, -8, '#ffffff'],
          ['K', 71, 50, 10, 14, '#ffd54a'],
          ['z', 42, 37, 7, -20, '#ff7a6e'],
          ['q', 60, 37, 7, 16, '#5cc3f0'],
          ['G', 50, 88, 8, 0, '#ffffff'],
          ['X', 88, 37, 7, 28, '#ffd54a'],
        ];
        letters.forEach(([ch, x, y, size, rot, fill], i) =>
          ctx.art.append(
            live(
              s(
                'g',
                {},
                s(
                  'text',
                  {
                    x,
                    y,
                    fill,
                    'font-size': size,
                    'font-weight': 900,
                    'font-family': "'Arial Rounded MT Bold',system-ui,sans-serif",
                    'text-anchor': 'middle',
                    'dominant-baseline': 'central',
                    transform: `rotate(${rot} ${x} ${y})`,
                  },
                  String(ch),
                ),
              ),
              'kk-float',
              (i % 4) * 0.5,
            ),
          ),
        );
        // a little Union Jack on the sleeve
        ctx.art.append(
          s(
            'g',
            { transform: 'translate(13.5 33) rotate(-36) translate(-6.5 -3.9)' },
            s('rect', { width: 13, height: 7.8, fill: '#012169' }),
            s('path', { d: 'M0 0L13 7.8M13 0L0 7.8', stroke: '#fff', 'stroke-width': 1.6 }),
            s('path', { d: 'M0 0L13 7.8M13 0L0 7.8', stroke: '#c8102e', 'stroke-width': 0.6 }),
            s('path', { d: 'M6.5 0V7.8M0 3.9H13', stroke: '#fff', 'stroke-width': 2.4 }),
            s('path', { d: 'M6.5 0V7.8M0 3.9H13', stroke: '#c8102e', 'stroke-width': 1.3 }),
            s('rect', { width: 13, height: 7.8, fill: 'none', stroke: '#000', 'stroke-opacity': 0.25, 'stroke-width': 0.4 }),
          ),
        );
      },
    },
    math: {
      uses: { c1: false, c2: false },
      bg: '#fbfbf4',
      trim: '#2f5fb3',
      ink: '#1d2b6b',
      draw(ctx) {
        let grid = '';
        for (let v = 2; v < 100; v += 5) grid += `M${v} 0V100M0 ${v}H100`;
        ctx.art.append(
          s('rect', { width: 100, height: 100, fill: '#fbfbf4' }),
          s('path', { d: grid, stroke: '#8fb8e3', 'stroke-width': 0.45, opacity: 0.8 }),
          s('path', { d: 'M31 0V100', stroke: '#e98a8a', 'stroke-width': 0.8 }),
        );
        const blue = '#2f5fb3';
        const red = '#d8433b';
        const signs = [
          ['3×4=12', 50, 31, 7.5, 0, blue],
          ['7', 36, 47, 9, -10, blue],
          ['+', 68, 46, 11, 0, red],
          ['=', 34, 72, 10, 0, red],
          ['5', 67, 73, 9, 8, blue],
          ['×', 40, 85, 9, 0, red],
          ['8', 60, 86, 8, -6, blue],
          ['1', 12, 35, 7, -30, blue],
          ['+', 88, 35, 8, 0, red],
        ];
        signs.forEach(([t, x, y, size, rot, fill], i) =>
          ctx.art.append(
            live(
              s(
                'g',
                {},
                s(
                  'text',
                  {
                    x,
                    y,
                    fill,
                    'font-size': size,
                    'font-weight': 700,
                    'font-family': "'Comic Sans MS','Chalkboard SE','Comic Neue',system-ui,sans-serif",
                    'text-anchor': 'middle',
                    'dominant-baseline': 'central',
                    transform: `rotate(${rot} ${x} ${y})`,
                  },
                  String(t),
                ),
              ),
              i ? 'kk-twinkle' : '',
              (i % 3) * 0.6,
            ),
          ),
        );
      },
    },
    world: {
      uses: { c1: false, c2: false },
      bg: '#1866c0',
      trim: '#f2c14e',
      draw(ctx) {
        const land = { fill: '#6cc56a', stroke: '#2f7d34', 'stroke-width': 0.6, 'stroke-linejoin': 'round' };
        ctx.art.append(
          s('rect', {
            width: 100,
            height: 100,
            fill: grad(ctx, 'wo', [
              [0, '#2a8ae0'],
              [1, '#0f4f9c'],
            ]),
          }),
          // meridians and parallels
          s(
            'g',
            { fill: 'none', stroke: '#fff', 'stroke-opacity': 0.25, 'stroke-width': 0.7 },
            ...[9, 18, 27].map((rx) => s('ellipse', { cx: 50, cy: 52, rx, ry: 46 })),
            s('path', { d: 'M50 6V98M4 30Q50 36 96 30M4 52H96M4 74Q50 68 96 74' }),
          ),
          ...[
            'M27 20C31 17 37 18 39 22C40 25 37 27 35 30C33 33 31 32 29 35C27 32 26 28 26 25C26 23 26 21 27 20Z',
            'M37 44C40 43 42 46 41 51C40 56 38 60 37 66C36 69 35 70 34 67C34 62 33 57 33 52C33 48 34 45 37 44Z',
            'M50 21C53 19 57 20 57 23C57 25 54 26 52 26C50 26 49 23 50 21Z',
            'M51 30C55 29 60 31 61 36C62 42 59 47 57 53C56 57 54 60 52 58C51 54 50 50 48 47C46 44 46 40 47 36C48 33 49 31 51 30Z',
            'M60 18C65 15 72 16 76 20L76 31C72 33 68 31 66 30C63 29 60 24 60 18Z',
            'M64 64C67 63 70 64 70 67C70 70 67 71 65 70C63 69 62 66 64 64Z',
          ].map((d) => s('path', { ...land, d })),
          s('path', { d: 'M20 89Q50 84 80 89L80 100L20 100Z', fill: '#eef5fb' }),
          // compass on the sleeve
          s('circle', { cx: 87, cy: 33, r: 5.4, fill: '#fdf6e3', stroke: '#8a6200', 'stroke-width': 0.7 }),
          s('path', { d: 'M87 28.4V29.6M87 36.4V37.6M82.4 33H83.6M90.4 33H91.6', stroke: '#8a6200', 'stroke-width': 0.6 }),
          live(
            s(
              'g',
              {},
              s('path', { d: 'M87 28.6L88.5 33H85.5Z', fill: '#d8433b' }),
              s('path', { d: 'M87 37.4L88.5 33H85.5Z', fill: '#1f3a7a' }),
            ),
            'kk-sway',
          ),
        );
      },
    },
    galaxy: {
      uses: { c1: false, c2: false },
      bg: '#141a52',
      trim: '#ffd54a',
      draw(ctx) {
        const nebula = (/** @type {string} */ name, /** @type {string} */ color) => {
          const id = `${ctx.id}-${name}`;
          ctx.defs.append(
            s(
              'radialGradient',
              { id },
              s('stop', { offset: 0, 'stop-color': color, 'stop-opacity': 0.6 }),
              s('stop', { offset: 1, 'stop-color': color, 'stop-opacity': 0 }),
            ),
          );
          return `url(#${id})`;
        };
        ctx.art.append(
          s('rect', {
            width: 100,
            height: 100,
            fill: grad(ctx, 'gb', [
              [0, '#0b1446'],
              [0.6, '#1d1660'],
              [1, '#3a1470'],
            ]),
          }),
          s('ellipse', { cx: 36, cy: 66, rx: 30, ry: 20, fill: nebula('n1', '#ff5fb7'), transform: 'rotate(-25 36 66)' }),
          s('ellipse', { cx: 62, cy: 42, rx: 24, ry: 14, fill: nebula('n2', '#3fd0ff'), transform: 'rotate(20 62 42)' }),
          ...[
            [33, 23, 3.2, '#fff6c8'],
            [58, 30, 2, '#fff6c8'],
            [44, 37, 1.5, '#fff6c8'],
            [69, 52, 2.6, '#ffd54a'],
            [30, 47, 2, '#fff6c8'],
            [57, 77, 3, '#ffd54a'],
            [36, 81, 1.8, '#fff6c8'],
            [69, 83, 2, '#fff6c8'],
            [12, 32, 1.7, '#fff6c8'],
            [88, 36, 1.7, '#fff6c8'],
          ].map(([cx, cy, r, fill], i) => live(s('path', { d: star(+cx, +cy, +r), fill }), 'kk-twinkle', (i % 5) * 0.45)),
          ...[
            [40, 16],
            [62, 41],
            [27, 64],
            [73, 68],
            [50, 71],
            [20, 38],
            [80, 28],
          ].map(([cx, cy]) => s('circle', { cx, cy, r: 0.7, fill: '#fff', opacity: 0.8 })),
          // ringed planet
          live(
            s(
              'g',
              { transform: 'rotate(-18 66 20)' },
              s('ellipse', { cx: 66, cy: 20, rx: 10, ry: 3, fill: 'none', stroke: '#ffe2a8', 'stroke-width': 1.3 }),
              s('circle', {
                cx: 66,
                cy: 20,
                r: 5.5,
                fill: grad(ctx, 'pl', [
                  [0, '#ffd59a'],
                  [1, '#e07a4a'],
                ]),
              }),
              s('path', { d: 'M56 20A10 3 0 0 0 76 20', fill: 'none', stroke: '#ffe2a8', 'stroke-width': 1.3 }),
            ),
            'kk-float',
          ),
        );
      },
    },
    champion: {
      uses: { c1: false, c2: false },
      bg: '#fbfaf5',
      edge: '#5a4100',
      draw(ctx) {
        const gold = grad(
          ctx,
          'gd',
          [
            [0, '#a8740a'],
            [0.3, '#f7d774'],
            [0.45, '#fff4c2'],
            [0.6, '#e2b23a'],
            [1, '#b8860b'],
          ],
          { x1: 0, y1: 0, x2: 100, y2: 100, gradientUnits: 'userSpaceOnUse' },
        );
        const chevron = grad(
          ctx,
          'gc',
          [
            [0, '#c8961e'],
            [0.5, '#f5d660'],
            [1, '#b8860b'],
          ],
          { x1: 25, y1: 0, x2: 75, y2: 0, gradientUnits: 'userSpaceOnUse' },
        );
        ctx.trim = gold;
        ctx.ink = gold;
        ctx.art.append(
          s('rect', { width: 100, height: 100, fill: '#fbfaf5' }),
          s('path', { d: 'M25 18L50 34L75 18V25L50 41L25 25Z', fill: chevron }),
          s('path', { d: 'M25 18L50 34L75 18M25 25L50 41L75 25', fill: 'none', stroke: '#8a6200', 'stroke-width': 0.5 }),
          ...[
            [41, 23.5],
            [50, 26.5],
            [59, 23.5],
          ].map(([cx, cy]) => s('path', { d: star(cx, cy, 3.2), fill: chevron, stroke: '#8a6200', 'stroke-width': 0.5 })),
          live(s('polygon', { points: '40,0 52,0 22,100 10,100', fill: '#fff', opacity: 0.45 }), 'kk-shimmer'),
        );
      },
    },
  };
  /**
   * Club shirts: the traditional home look, by the ids of CLUBS. No crests, names, sponsors or makers' marks.
   * colors: a = the shirt, b = the second colour, t = the trim; every other field names one of these letters. home/pupil.js draws the
   * same shirts in pixels and keeps a copy of `colors` (it is an ES module; a test compares the two).
   * @type {Record<string, KFKitClubArt>}
   */
  const CLUB_ART = {
    'madrid-white': {
      colors: { a: '#ffffff', b: '#c9a24b' },
      collar: ['crew', 'b'],
      cuffs: [['b', 0, 2.4]],
      ink: '#23233c',
      edge: '#ffffff',
    },
    barcelona: {
      colors: { a: '#004d98', b: '#a50044', t: '#edbb00' },
      stripes: 'abababa',
      collar: ['crew', 'a', 't'],
      cuffs: [['t', 0, 2]],
      ink: '#ffd23f',
      edge: '#00274f',
    },
    'madrid-stripes': {
      colors: { a: '#d0202e', b: '#ffffff', t: '#1d2c63' },
      stripes: 'ababababa',
      sleeves: 'stripes',
      collar: ['v', 't'],
      cuffs: [['t', 0, 4]],
      ink: '#1d2c63',
      edge: '#ffffff',
    },
    bilbao: {
      colors: { a: '#e2231a', b: '#ffffff', t: '#15161a' },
      stripes: 'abababa',
      sleeves: 'stripes',
      collar: ['crew', 't'],
      cuffs: [['t', 0, 4]],
      ink: '#15161a',
      edge: '#ffffff',
    },
    'sevilla-green': {
      colors: { a: '#00954c', b: '#ffffff' },
      stripes: 'abababababa',
      sleeves: 'a',
      collar: ['v', 'b'],
      cuffs: [['b', 0, 3]],
      ink: '#063f24',
      edge: '#ffffff',
    },
    'san-sebastian': {
      colors: { a: '#0a56a8', b: '#ffffff' },
      stripes: 'bababab',
      sleeves: 'b',
      collar: ['crew', 'a'],
      cuffs: [['a', 0, 4]],
      ink: '#072c5c',
      edge: '#ffffff',
    },
    villarreal: {
      colors: { a: '#ffe11a', b: '#17305f' },
      collar: ['crew', 'a', 'b'],
      cuffs: [['b', 1.2, 1.3]],
      ink: '#17305f',
      edge: '#fff6b0',
    },
    'sevilla-white': {
      colors: { a: '#ffffff', b: '#d0121f' },
      sides: ['b', 2.6],
      collar: ['v', 'b'],
      cuffs: [['b', 0, 4]],
      ink: '#c10f1c',
      edge: '#ffffff',
    },
    vigo: {
      colors: { a: '#8fc9ef', b: '#ffffff', t: '#d5202c' },
      collar: ['v', 'b', 't'],
      cuffs: [
        ['b', 0, 3],
        ['t', 3, 1.4],
      ],
      ink: '#c41a26',
      edge: '#ffffff',
    },
    oviedo: {
      colors: { a: '#1a4fc0', b: '#ffffff' },
      collar: ['v', 'b'],
      cuffs: [['b', 0, 3.4]],
      ink: '#ffffff',
      edge: '#0c2a6c',
    },
    gijon: {
      colors: { a: '#dc1f2b', b: '#ffffff', t: '#1f4aa8' },
      stripes: 'ababa',
      sleeves: 'a',
      collar: ['v', 't'],
      cuffs: [['t', 0, 4]],
      ink: '#1f4aa8',
      edge: '#ffffff',
    },
    mallorca: {
      colors: { a: '#d8141c', b: '#17171b', t: '#e8b93c' },
      sleeves: 'b',
      sides: ['b', 4],
      collar: ['v', 'b'],
      cuffs: [['a', 0, 2.4]],
      ink: '#ffffff',
      edge: '#17171b',
    },
    granada: {
      colors: { a: '#d3202b', b: '#ffffff', t: '#1d46a0' },
      hoops: 'ababababa',
      sleeves: 'a',
      collar: ['crew', 't'],
      cuffs: [['t', 0, 4]],
      ink: '#1d46a0',
      edge: '#ffffff',
    },
    castellon: {
      colors: { a: '#17171b', b: '#ffffff' },
      stripes: 'abababa',
      widths: [5, 6, 6, 16, 6, 6, 5],
      sleeves: 'b',
      collar: ['v', 'a'],
      cuffs: [['a', 0, 4]],
      ink: '#17171b',
      edge: '#ffffff',
    },
    cadiz: {
      colors: { a: '#ffd90f', b: '#0a4fb0' },
      sides: ['b', 4.5],
      collar: ['polo', 'b'],
      cuffs: [['b', 0, 6]],
      ink: '#0a3f91',
      edge: '#fff3b0',
    },
    valladolid: {
      colors: { a: '#6b2a8f', b: '#ffffff' },
      stripes: 'ababa',
      sleeves: 'a',
      collar: ['crew', 'b'],
      cuffs: [['b', 0, 3]],
      ink: '#ffffff',
      edge: '#431560',
    },
    eibar: {
      colors: { a: '#8e1537', b: '#16285c', t: '#ffffff' },
      stripes: 'ababababa',
      sleeves: 'a',
      collar: ['crew', 'b'],
      cuffs: [['b', 0, 4]],
      ink: '#ffffff',
      edge: '#101a3c',
    },
    'london-red': {
      colors: { a: '#e30613', b: '#ffffff' },
      sleeves: 'b',
      collar: ['crew', 'a', 'b'],
      cuffs: [['a', 0, 3]],
      ink: '#ffffff',
      edge: '#8c0010',
    },
    'liverpool-red': {
      colors: { a: '#c00d22', b: '#ffffff', t: '#e3b23c' },
      collar: ['v', 'a', 'b'],
      cuffs: [
        ['b', 0.8, 1.3],
        ['t', 2.9, 1.3],
      ],
      ink: '#ffffff',
      edge: '#6d0012',
    },
    'london-blue': {
      colors: { a: '#0b3fa0', b: '#ffffff', t: '#d9b04a' },
      collar: ['crew', 'a', 'b'],
      cuffs: [
        ['b', 0.8, 1.3],
        ['t', 2.9, 1.1],
      ],
      ink: '#ffffff',
      edge: '#061f55',
    },
    'manchester-sky': {
      colors: { a: '#6cabdd', b: '#ffffff', t: '#1c2c5b' },
      collar: ['crew', 'b', 't'],
      cuffs: [
        ['b', 0, 3],
        ['t', 3, 1.4],
      ],
      ink: '#1c2c5b',
      edge: '#ffffff',
    },
    'manchester-red': {
      colors: { a: '#da291c', b: '#141416', t: '#ffffff' },
      collar: ['polo', 'b', 't'],
      cuffs: [
        ['b', 0, 3.6],
        ['t', 3.6, 1.2],
      ],
      ink: '#ffffff',
      edge: '#141416',
    },
    'london-white': {
      colors: { a: '#ffffff', b: '#132257' },
      collar: ['crew', 'b'],
      cuffs: [['b', 0, 5]],
      ink: '#132257',
      edge: '#ffffff',
    },
    newcastle: {
      colors: { a: '#17171b', b: '#ffffff' },
      stripes: 'ababa',
      sleeves: 'a',
      collar: ['crew', 'a', 'b'],
      cuffs: [['b', 0.8, 1.6]],
      ink: '#ffffff',
      edge: '#17171b',
    },
    birmingham: {
      colors: { a: '#6d0f38', b: '#95c8ea', t: '#ffffff' },
      sleeves: 'b',
      collar: ['v', 'b'],
      cuffs: [['a', 0, 3]],
      ink: '#ffffff',
      edge: '#3d0520',
    },
    'liverpool-blue': {
      colors: { a: '#0a3fae', b: '#ffffff' },
      collar: ['polo', 'b'],
      cuffs: [['b', 0, 6.5]],
      ink: '#ffffff',
      edge: '#05236a',
    },
  };

  /** Both cuffs as strips along the edge of the sleeve: `from` and `width` in units of the drawing. */
  const cuffStrip = (/** @type {string} */ fill, /** @type {number} */ from, /** @type {number} */ width) => {
    const at = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ d) => [x + d * 0.79, y - d * 0.61];
    const points = [at(3.4, 29.2, from), at(15.6, 46.8, from), at(15.6, 46.8, from + width), at(3.4, 29.2, from + width)];
    return [points, points.map(([x, y]) => [100 - x, y])].map((corners) =>
      s('polygon', { points: corners.map((p) => p.map((v) => v.toFixed(2)).join()).join(' '), fill }),
    );
  };
  /** Collars, over the inside of the neck: a band, a V, or a folded one with a button strip. @type {Record<string, (color: string, line: string | undefined, inside: string) => SVGElement[]>} */
  const COLLARS = {
    crew: (color, line, inside) => [
      s('path', { d: `${NECK}Q50 12 38 8Z`, fill: inside }),
      s('path', { d: 'M38 8Q50 12 62 8', fill: 'none', stroke: color, 'stroke-width': 2.2, 'stroke-linecap': 'round' }),
      s('path', { d: NECK, fill: 'none', stroke: color, 'stroke-width': 4.6, 'stroke-linecap': 'round' }),
      ...(line ? [s('path', { d: 'M35.6 9.4Q50 23.8 64.4 9.4', fill: 'none', stroke: line, 'stroke-width': 1.7 })] : []),
    ],
    v: (color, line, inside) => [
      s('path', { d: 'M38 8L50 23L62 8Q50 12 38 8Z', fill: inside }),
      s('path', { d: 'M38 8Q50 12 62 8', fill: 'none', stroke: color, 'stroke-width': 2.2, 'stroke-linecap': 'round' }),
      s('path', { d: 'M38 8L50 23L62 8', fill: 'none', stroke: color, 'stroke-width': 4.4, 'stroke-linecap': 'round' }),
      ...(line ? [s('path', { d: 'M35.5 9L50 27.2L64.5 9', fill: 'none', stroke: line, 'stroke-width': 1.7 })] : []),
    ],
    polo: (color, line, inside) => [
      s('path', { d: 'M40 8L50 20L60 8Q50 11 40 8Z', fill: inside }),
      s('path', { d: 'M47.6 18H52.4V32H47.6Z', fill: color }),
      ...['M37.5 6.6L50 20L42 27L29.5 13Z', 'M62.5 6.6L50 20L58 27L70.5 13Z'].map((d) =>
        s('path', {
          d,
          fill: color,
          stroke: line || shade(color, lum(color) > 0.4 ? -0.3 : 0.25),
          'stroke-width': line ? 1.3 : 0.7,
          'stroke-linejoin': 'round',
        }),
      ),
    ],
  };
  /** A club shirt as an `art` for svg(). @param {KFKitClubArt} club @returns {KFKitArt} */
  const clubArt = ({ colors, stripes, widths, hoops, sleeves, sides, collar: [shape, color, line], cuffs, ink, edge }) => ({
    uses: { c1: false, c2: false },
    bg: colors.a,
    ink,
    edge,
    busy: !!(stripes || hoops),
    draw(ctx) {
      const put = (/** @type {string} */ d, /** @type {string} */ fill) => ctx.art.append(s('path', { d, fill }));
      ctx.art.append(s('rect', { width: 100, height: 100, fill: colors.a }));
      const total = widths?.reduce((sum, w) => sum + w, 0) ?? stripes?.length;
      let x = 25;
      [...(stripes || '')].forEach((c, i) => {
        const w = (50 * (widths?.[i] ?? 1)) / total;
        ctx.art.append(s('rect', { x: x.toFixed(2), y: 0, width: (w + 0.05).toFixed(2), height: 100, fill: colors[c] }));
        x += w;
      });
      // the shoulders stay in one colour, the hoops begin at the chest
      const band = 74 / (hoops?.length || 1);
      [...(hoops || '')].forEach((c, i) =>
        ctx.art.append(s('rect', { x: 0, y: (20 + i * band).toFixed(2), width: 100, height: (band + 0.05).toFixed(2), fill: colors[c] })),
      );
      if (sleeves === 'stripes')
        SHAPES.short.sleeves.forEach((d, i) => {
          const id = `${ctx.id}-sl${i}`;
          const side = i ? -1 : 1;
          ctx.defs.append(
            s(
              'pattern',
              {
                id,
                patternUnits: 'userSpaceOnUse',
                width: 8.4,
                height: 10,
                patternTransform: `translate(${50 - side * 40.5} 38) rotate(${side * 54})`,
              },
              s('rect', { width: 8.4, height: 10, fill: colors.b }),
              s('rect', { x: 2.1, width: 4.2, height: 10, fill: colors.a }),
            ),
          );
          put(d, `url(#${id})`);
        });
      else if (stripes || hoops || sleeves) for (const d of SHAPES.short.sleeves) put(d, colors[sleeves || 'a']);
      if (sides) {
        const [c, w] = sides;
        for (const left of [25, 75 - w]) ctx.art.append(s('rect', { x: left, y: 38, width: w, height: 60, fill: colors[c] }));
      }
      for (const [c, from, width] of cuffs) ctx.art.append(...cuffStrip(colors[c], from, width));
    },
    neck: () => COLLARS[shape](colors[color], line && colors[line], shade(colors[color === 'a' ? 'a' : color], -0.5)),
  });

  /** A special without its own art yet: a plain shirt in the player's colour with a gold star. @type {KFKitArt} */
  const FALLBACK = {
    uses: { c1: true, c2: true },
    draw(ctx) {
      ctx.art.append(s('path', { d: star(50, 29, 5), fill: '#ffd54a', stroke: '#8a6200', 'stroke-width': 0.8 }));
    },
  };
  const artOf = (/** @type {string} */ pattern, /** @type {string} */ id = '') =>
    pattern === 'club' && Object.hasOwn(CLUB_ART, id)
      ? clubArt(CLUB_ART[id])
      : Object.hasOwn(BASIC, pattern)
        ? null
        : Object.hasOwn(ART, pattern)
          ? ART[pattern]
          : FALLBACK;

  /** Which of the player's colours a pattern shows (the editor hides the unused colour rows). */
  const uses = (/** @type {string} */ pattern) =>
    pattern === 'club' ? { c1: false, c2: false } : (artOf(pattern)?.uses ?? { c1: true, c2: true });

  /**
   * The shirt as an <svg>. Mark and title are text nodes (avatars come from the server: never markup).
   * @param {KFKit} kit
   * @param {KFKitSvgOpts} [opts]
   */
  const svg = (kit, { size, title, className = '', animate = false } = {}) => {
    const k = kit && typeof kit === 'object' ? kit : parse('', {});
    const hex = (/** @type {string} */ c, /** @type {string} */ dflt) => (Object.hasOwn(COLORS, c) ? COLORS[c] : dflt);
    const c1 = hex(k.c1, COLORS.blue);
    const c2 = hex(k.c2, c1);
    const art = artOf(k.pattern, k.club);
    const shape = SHAPES[art?.shape || 'short'];
    const id = `kfk${++seq}`;
    const defs = s('defs');
    const root = s('svg', {
      viewBox: '0 0 100 100',
      class: `kf-kit ${animate ? 'is-live ' : ''}${className}`.trim(),
      focusable: 'false',
      'data-kit-pattern': k.pattern,
    });
    if (k.club) root.setAttribute('data-kit-club', k.club);
    if (size) {
      root.setAttribute('width', String(size));
      root.setAttribute('height', String(size));
    }
    if (title) {
      root.setAttribute('role', 'img');
      root.append(s('title', {}, title));
    } else root.setAttribute('aria-hidden', 'true');

    /** @type {KFKitCtx} */
    const ctx = { id, defs, c1, c2, art: s('g'), top: s('g') };
    defs.append(s('clipPath', { id: `${id}-clip` }, s('path', { d: shape.body })));
    ctx.art.append(s('rect', { width: 100, height: 100, fill: c1 }));
    if (art) art.draw(ctx);
    else BASIC[/** @type {KFKitPattern} */ (k.pattern)]?.(ctx);

    const plainTrim = c1 === c2 ? contrast(c1) : c2;
    const trim = ctx.trim || art?.trim || (art && !art.uses.c2 ? contrast(c1) : plainTrim);
    const depth = art?.neck ? 0.5 : 1; // the exact shades of a club shirt stay clear
    const shading = s(
      'g',
      {},
      ...shape.sleeves.map((d) => s('path', { d, fill: '#000', opacity: 0.1 * depth })),
      s('rect', {
        width: 100,
        height: 100,
        fill: grad(
          ctx,
          'sh',
          [
            [0, '#000', 0.24 * depth],
            [0.3, '#000', 0],
            [0.5, '#fff', 0.14],
            [0.7, '#000', 0],
            [1, '#000', 0.26 * depth],
          ],
          { x1: 0, y1: 0, x2: 1, y2: 0 },
        ),
      }),
      s('rect', {
        width: 100,
        height: 100,
        fill: grad(ctx, 'sv', [
          [0, '#fff', 0.18],
          [0.3, '#fff', 0],
          [0.8, '#000', 0],
          [1, '#000', 0.16],
        ]),
      }),
      s('path', { d: 'M23 12Q28 25 25 39M77 12Q72 25 75 39', fill: 'none', stroke: '#000', opacity: 0.2, 'stroke-width': 1 }),
      ...(art?.neck ? [] : shape.cuffs.map((d) => s('path', { d, fill: trim }))),
    );
    root.append(
      defs,
      s('g', { 'clip-path': `url(#${id}-clip)` }, ctx.art, shading),
      // inside of the back of the neck, then the collar band (unless the art has its own collar)
      ...(art?.neck?.() ??
        (art?.collar === false
          ? []
          : [
              s('path', { d: `${NECK}Q50 12 38 8Z`, fill: shade(art?.bg || c1, -0.45) }),
              s('path', { d: 'M38 8Q50 12 62 8', fill: 'none', stroke: trim, 'stroke-width': 2.2, 'stroke-linecap': 'round' }),
              s('path', { d: NECK, fill: 'none', stroke: trim, 'stroke-width': 4.5, 'stroke-linecap': 'round' }),
            ])),
      s('path', { d: shape.body, fill: 'none', stroke: '#0d2a1f', 'stroke-opacity': 0.5, 'stroke-width': 2, 'stroke-linejoin': 'round' }),
      ctx.top,
    );

    // The mark: readable on any colour (ink by the colour behind it + an outline in the opposite tone).
    const bg = art?.bg || c1;
    const light = lum(bg) > 0.45;
    const ink = ctx.ink || art?.ink || (light ? '#13241d' : '#ffffff');
    const edge = ctx.edge || art?.edge || (light ? '#ffffff' : '#0b1f17');
    const mark = String(k.mark ?? '');
    if (/^[1-9][0-9]?$/.test(mark)) {
      root.append(
        s(
          'text',
          {
            x: 50,
            y: 51, // chest height, like a real kit
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            'font-family': "Bahnschrift,'DIN Alternate','Arial Narrow',system-ui,sans-serif",
            'font-weight': 800,
            'font-size': mark.length > 1 ? 31 : 35,
            'letter-spacing': mark.length > 1 ? -1 : 0,
            fill: ink,
            stroke: edge,
            'stroke-opacity': art?.neck ? 1 : light ? 0.85 : 0.6,
            'stroke-width': art?.busy ? 5 : 3.4,
            'stroke-linejoin': 'round',
            'paint-order': 'stroke',
          },
          mark,
        ),
      );
    } else if (mark) {
      defs.append(
        s(
          'filter',
          { id: `${id}-halo`, x: '-30%', y: '-30%', width: '160%', height: '160%' },
          s('feDropShadow', {
            dx: 0,
            dy: art?.busy ? 0 : 0.8,
            stdDeviation: art?.busy ? 1.8 : 1.3,
            'flood-color': edge,
            'flood-opacity': art?.busy ? 1 : light ? 0.9 : 0.55,
          }),
        ),
      );
      root.append(
        s(
          'text',
          {
            x: 50,
            y: 52,
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            'font-family': "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif",
            'font-size': 29,
            filter: `url(#${id}-halo)`,
          },
          mark,
        ),
      );
    }
    return /** @type {SVGSVGElement} */ (/** @type {unknown} */ (root));
  };

  /** @type {Pick<KFKitAPI, 'svg' | 'uses' | 'ART' | 'CLUB_ART'>} */
  const render = { svg, uses, ART, CLUB_ART };
  /** @type {any} */ (globalThis).KFKit = Object.assign(/** @type {any} */ (globalThis).KFKit || {}, api, render);
})();
