// Pixel canvas of the school: an indexed-colour buffer (one palette index per scene pixel) drawn with whole pixels only.
// Depth comes from colour ramps (darken / lighten move a pixel along its ramp) and 4×4 ordered dithering.
// The evening is the same drawing seen through another colour table. Nothing here touches the DOM at import time.

/** Colour names → daylight colours. @type {Record<string, string>} */
export const PALETTE = {
  k0: '#1b1830',
  k1: '#322e52',
  k2: '#504e78',
  s1: '#737798',
  s2: '#9ea6bf',
  s3: '#ccd4e0',
  w: '#fcf8ea',
  g0: '#143f3c',
  g1: '#1d6446',
  g2: '#2f8c4a',
  g3: '#5ab548',
  g4: '#9fdc55',
  b0: '#1b3a70',
  b1: '#2262aa',
  b2: '#3492d8',
  b3: '#6cc8ee',
  b4: '#bdeaf4',
  n0: '#40222f',
  n1: '#6f3b35',
  n2: '#a05e3c',
  n3: '#cc8b4f',
  n4: '#eaba78',
  n5: '#f8dfaa',
  r0: '#7c2140',
  r1: '#c23342',
  r2: '#ee5f49',
  o1: '#f38c36',
  y1: '#ffc63e',
  y2: '#ffeb90',
  p0: '#48296e',
  p1: '#7c49ac',
  p2: '#b680dc',
  q1: '#e66ca0',
  q2: '#f9b8c8',
  t0: '#125a66',
  t1: '#1e8f8c',
  t2: '#4cc8b2',
  f1: '#e09a72',
  f2: '#f9c8a0',
  sn: '#dbe7f6',
  sm: '#a9bee0',
  // emissive / sky: the same in every light
  e0: '#1f1c4a',
  e1: '#3b2d72',
  e2: '#6e4796',
  e3: '#b7649e',
  e4: '#f29a86',
  l1: '#ffb43a',
  l2: '#ffe27a',
  l3: '#fff6cc',
  ew: '#f4f2ff',
  // Things that change colour in the evening (see EVENING): sky, stars, sun → moon, clouds, far peaks and hills, window glass, fog.
  sk0: '#3492d8',
  sk1: '#50ade3',
  sk2: '#6cc8ee',
  sk3: '#95d9f1',
  sk4: '#bdeaf4',
  st: '#46a4de',
  su: '#ffeb90',
  sx: '#fff7c8',
  sr: '#ffeb91',
  cl: '#fcf8eb',
  cs: '#ccd4e1',
  pk1: '#a9bee1',
  pk2: '#9ea6c0',
  pk3: '#737799',
  pkc: '#fcf8ec',
  pkd: '#dbe7f7',
  gl: '#6cc8ef',
  gh: '#bdeaf5',
  gs: '#fcf8ed',
  is1: '#4cc8b3',
  is2: '#1e8f8d',
  h1: '#7fbfc6',
  h2: '#4a9f7c',
  h3: '#c3d3ea',
  fg: '#fcf8ee',
  // The pupil: hair, skin, glasses, two shirt colours with their shades. Replaced per player (toCanvas({ colors })).
  ha: '#6f3b36',
  hb: '#a05e3d',
  hd: '#402230',
  fa: '#f9c8a1',
  fb: '#e09a73',
  fc: '#f7ada6',
  fm: '#c23343',
  gf: '#2262ab',
  c1: '#2f7de1',
  c1d: '#2262aa',
  c2: '#f7f6f0',
  c2d: '#ccd4e0',
};

/** Evening colours of the names that do not simply get darker. @type {Record<string, string>} */
const EVENING = {
  sk0: '#1f1c4a',
  sk1: '#3b2d72',
  sk2: '#6e4796',
  sk3: '#b7649e',
  sk4: '#f29a86',
  st: '#f4f2ff',
  su: '#fff6cc',
  sx: '#3b2d72',
  sr: '#2c245d',
  cl: '#8a559a',
  cs: '#5d3f88',
  pk1: '#6e4796',
  pk2: '#5b3d88',
  pk3: '#3b2d72',
  pkc: '#f29a86',
  pkd: '#b7649e',
  gl: '#ffe27a',
  gh: '#fff6cc',
  gs: '#fff6cc',
  is1: '#6e4796',
  is2: '#3b2d72',
  h1: '#5b3f8a',
  h2: '#33356f',
  h3: '#7a62a6',
  fg: '#b7649e',
};
/** Evening colours under a lamp where a warm tint alone would look dirty. @type {Record<string, string>} */
const LAMPLIGHT = { sm: '#cfae93', sn: '#f1d9b2', w: '#fff1cf', s3: '#e3cfb0', s2: '#b9a48f', s1: '#8d7d7c' };
/** Lamps, night sky and snowflakes: the same in any light. */
const GLOWING = /^(e\d|l\d|ew)$/;

const NAMES = Object.keys(PALETTE);
/** Colour name → palette index (0 = transparent). @type {Record<string, number>} */
export const INDEX = Object.fromEntries(NAMES.map((name, i) => [name, i + 1]));

const RAMPS = [
  ['k0', 'k1', 'k2', 's1', 's2', 's3', 'w'],
  ['k0', 'g0', 'g1', 'g2', 'g3', 'g4', 'y2'],
  ['k0', 'b0', 'b1', 'b2', 'b3', 'b4', 'w'],
  ['k0', 'n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'w'],
  ['n0', 'r0', 'r1', 'r2', 'o1', 'y1', 'y2', 'w'],
  ['k0', 'p0', 'p1', 'p2', 'q2'],
  ['r0', 'q1', 'q2', 'w'],
  ['g0', 't0', 't1', 't2', 'b4'],
  ['n2', 'f1', 'f2', 'n5'],
  ['s1', 'sm', 'sn', 'w'],
  ['c1d', 'c1'],
  ['c2d', 'c2'],
];
/** One step darker / lighter for every palette index. */
const DARKER = new Uint8Array(256);
const LIGHTER = new Uint8Array(256);
for (const ramp of RAMPS)
  ramp.forEach((name, i) => {
    if (i && !DARKER[INDEX[name]]) DARKER[INDEX[name]] = INDEX[ramp[i - 1]];
    if (i < ramp.length - 1 && !LIGHTER[INDEX[name]]) LIGHTER[INDEX[name]] = INDEX[ramp[i + 1]];
  });
for (const [name, darker] of [
  ['w', 's3'],
  ['k0', 'k0'],
  ['q2', 'q1'],
  ['y2', 'y1'],
  ['n5', 'n4'],
  ['q1', 'r1'],
])
  DARKER[INDEX[name]] = INDEX[darker];

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dithered = (x, y, level) => BAYER[((y & 3) << 2) | (x & 3)] < level;

/** A fixed «random» number 0–1 for a pair of integers: the same picture every time. */
export const noise = (x, y = 0) => {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

/** @returns {[number, number, number]} */
const rgb = (hex) => /** @type {[number, number, number]} */ ([1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)));
/** @param {number[]} color */
const pack = ([r, g, b]) => ((255 << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0;
/** A darker copy of a hex colour. */
export const darkerHex = (hex, k = 0.74) =>
  `#${rgb(hex)
    .map((v) =>
      Math.round(v * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
/** Perceived brightness of a palette name or a hex colour, 0–255. */
export const brightness = (color) => {
  const [r, g, b] = rgb(PALETTE[color] || color);
  return r * 0.3 + g * 0.59 + b * 0.11;
};

/** Ready colour tables: index → RGBA, unlit and lit by a lamp. @type {Map<string, [Uint32Array, Uint32Array]>} */
const tables = new Map();
const colorTables = (evening, colors) => {
  const key = `${evening}|${colors ? Object.values(colors).join() : ''}`;
  const ready = tables.get(key);
  if (ready) return ready;
  const plain = new Uint32Array(256);
  const lit = new Uint32Array(256);
  NAMES.forEach((name, i) => {
    const day = rgb(colors?.[name] || PALETTE[name]);
    let dark = day;
    let warm = day;
    if (evening && EVENING[name]) dark = warm = rgb(EVENING[name]);
    else if (evening && !GLOWING.test(name)) {
      dark = [day[0] * 0.42 + 8, day[1] * 0.46 + 12, day[2] * 0.66 + 34];
      warm = LAMPLIGHT[name] ? rgb(LAMPLIGHT[name]) : [Math.min(255, day[0] * 0.98 + 10), day[1] * 0.9 + 4, day[2] * 0.76];
    }
    plain[i + 1] = pack(dark);
    lit[i + 1] = pack(warm);
  });
  if (tables.size > 8) tables.clear();
  tables.set(key, [plain, lit]);
  return [plain, lit];
};

/** The drawing buffer. Coordinates are rounded to whole pixels; everything outside the buffer or the clip is ignored. */
export class Pixels {
  /** @param {number} width @param {number} height @param {boolean} [winter] season of the tiles drawn into it */
  constructor(width, height, winter = false) {
    this.width = width;
    this.height = height;
    this.winter = winter;
    /** Palette index per pixel. */
    this.ink = new Uint8Array(width * height);
    /** 1 = lit by a lamp (keeps warm colours in the evening). */
    this.lamp = new Uint8Array(width * height);
    /** While true, everything drawn is also lit. */
    this.lighting = false;
    this.dx = 0;
    this.dy = 0;
    /** @type {number[] | null} left, top, right, bottom in buffer pixels */
    this.bounds = null;
  }

  /** Runs `draw` with the origin moved by (x, y). */
  moved(x, y, draw) {
    this.dx += x;
    this.dy += y;
    draw();
    this.dx -= x;
    this.dy -= y;
    return this;
  }

  /** Runs `draw`; nothing is painted outside the rectangle. */
  clip(x, y, w, h, draw) {
    const before = this.bounds;
    const [x0, y0, x1, y1] = this.area(x, y, w, h);
    this.bounds = [x0, y0, Math.max(x0, x1), Math.max(y0, y1)];
    draw();
    this.bounds = before;
  }

  /** A rectangle in buffer pixels, cut by the buffer and the clip: [left, top, right, bottom]. */
  area(x, y, w, h) {
    const [left, top, right, bottom] = this.bounds || [0, 0, this.width, this.height];
    const x0 = Math.round(x) + this.dx;
    const y0 = Math.round(y) + this.dy;
    return [Math.max(x0, left), Math.max(y0, top), Math.min(x0 + Math.round(w), right), Math.min(y0 + Math.round(h), bottom)];
  }

  /** Buffer position of a pixel, -1 when it is outside. */
  at(x, y) {
    const [x0, y0, x1, y1] = this.area(x, y, 1, 1);
    return x1 > x0 && y1 > y0 ? y0 * this.width + x0 : -1;
  }

  /** The palette index at (x, y), 0 outside. */
  get(x, y) {
    const i = this.at(x, y);
    return i < 0 ? 0 : this.ink[i];
  }

  dot(x, y, color) {
    const i = this.at(x, y);
    if (i < 0) return this;
    this.ink[i] = INDEX[color];
    if (this.lighting) this.lamp[i] = 1;
    return this;
  }

  rect(x, y, w, h, color) {
    const [x0, y0, x1, y1] = this.area(x, y, w, h);
    if (x1 <= x0) return this;
    const ink = INDEX[color];
    if (x1 - x0 < 6) {
      // columns and small things: fill() costs more than the few pixels
      for (let y = y0; y < y1; y++)
        for (let i = y * this.width + x0; i < y * this.width + x1; i++) {
          this.ink[i] = ink;
          if (this.lighting) this.lamp[i] = 1;
        }
      return this;
    }
    for (let row = y0 * this.width; row < y1 * this.width; row += this.width) {
      this.ink.fill(ink, row + x0, row + x1);
      if (this.lighting) this.lamp.fill(1, row + x0, row + x1);
    }
    return this;
  }

  /** A horizontal line. */
  row(x, y, w, color) {
    return this.rect(x, y, w, 1, color);
  }

  /** A vertical line. */
  col(x, y, h, color) {
    return this.rect(x, y, 1, h, color);
  }

  /** A box with an outline; `fill` null = the outline only; `round` cuts the corners. */
  box(x, y, w, h, fill, outline = 'k0', round = false) {
    if (!fill)
      return this.row(x, y, w, outline)
        .row(x, y + h - 1, w, outline)
        .col(x, y, h, outline)
        .col(x + w - 1, y, h, outline);
    this.rect(x + (round ? 1 : 0), y, w - (round ? 2 : 0), h, outline);
    if (round) this.rect(x, y + 1, w, h - 2, outline);
    return this.rect(x + 1, y + 1, w - 2, h - 2, fill);
  }

  line(x0, y0, x1, y1, color, thick = 1) {
    let x = Math.round(x0);
    let y = Math.round(y0);
    const endX = Math.round(x1);
    const endY = Math.round(y1);
    const dx = Math.abs(endX - x);
    const dy = -Math.abs(endY - y);
    const stepX = x < endX ? 1 : -1;
    const stepY = y < endY ? 1 : -1;
    let error = dx + dy;
    for (;;) {
      this.rect(x, y, thick, thick, color);
      if (x === endX && y === endY) return this;
      const twice = 2 * error;
      if (twice >= dy) {
        error += dy;
        x += stepX;
      }
      if (twice <= dx) {
        error += dx;
        y += stepY;
      }
    }
  }

  /** A filled ellipse; `fill` null = the outline only. @param {number} cx @param {number} cy @param {number} rx @param {number} ry @param {string | null} fill @param {string} [outline] */
  ellipse(cx, cy, rx, ry, fill, outline) {
    const inside = (x, y) => (x * x) / (rx + 0.3) ** 2 + (y * y) / (ry + 0.3) ** 2 <= 1;
    if (!outline) {
      // whole rows at once: most of the trees, hills and clouds are made of these
      for (let y = -Math.ceil(ry); y <= ry; y++) {
        let half = Math.ceil(rx);
        while (half >= 0 && !inside(half, y)) half--;
        if (half >= 0) this.rect(Math.round(cx) - half, cy + y, half + Math.min(half, Math.floor(rx)) + 1, 1, fill);
      }
      return this;
    }
    for (let y = -Math.ceil(ry); y <= ry; y++)
      for (let x = -Math.ceil(rx); x <= rx; x++) {
        if (!inside(x, y)) continue;
        const edge = outline && !(inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1));
        if (edge || fill) this.dot(cx + x, cy + y, edge ? outline : fill);
      }
    return this;
  }

  /** A filled polygon with an optional outline. @param {number[][]} points @param {string} fill @param {string} [outline] */
  poly(points, fill, outline) {
    const ys = points.map((p) => p[1]);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      const cuts = [];
      points.forEach(([ax, ay], i) => {
        const [bx, by] = points[(i + 1) % points.length];
        if ((ay <= y && by > y) || (by <= y && ay > y)) cuts.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      });
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2)
        this.row(Math.round(cuts[i]), y, Math.round(cuts[i + 1]) - Math.round(cuts[i]) + 1, fill);
    }
    if (outline)
      points.forEach(([ax, ay], i) => {
        const [bx, by] = points[(i + 1) % points.length];
        this.line(ax, ay, bx, by, outline);
      });
    return this;
  }

  /** Ordered dither: `level` of every 16 pixels get the colour. */
  dither(x, y, w, h, color, level = 8) {
    const ink = INDEX[color];
    this.scatter(x, y, w, h, level, (i) => {
      this.ink[i] = ink;
      if (this.lighting) this.lamp[i] = 1;
    });
    return this;
  }

  /** Calls `paint` for the pixels of a dithered rectangle. */
  scatter(x, y, w, h, level, paint) {
    const [x0, y0, x1, y1] = this.area(x, y, w, h);
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) if (dithered(i, j, level)) paint(j * this.width + i);
  }

  /** A dithered fade from one colour (top) to another (bottom). */
  fade(x, y, w, h, from, to) {
    for (let j = 0; j < h; j++) {
      this.row(x, y + j, w, from);
      this.dither(x, y + j, w, 1, to, Math.round((j / (h - 1 || 1)) * 16));
    }
    return this;
  }

  /** Moves pixels one step down their colour ramp. */
  darken(x, y, w, h, level = 16) {
    this.scatter(x, y, w, h, level, (i) => {
      this.ink[i] = DARKER[this.ink[i]] || this.ink[i];
    });
    return this;
  }

  lighten(x, y, w, h, level = 16) {
    this.scatter(x, y, w, h, level, (i) => {
      this.ink[i] = LIGHTER[this.ink[i]] || this.ink[i];
    });
    return this;
  }

  /** A flat shadow on the ground. */
  shadow(cx, cy, rx, ry) {
    for (let y = -ry; y <= ry; y++) {
      const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry + 0.4) ** 2)));
      this.darken(cx - half, cy + y, half * 2 + 1, 1);
    }
    return this;
  }

  /** Lamp light with a dithered edge: matters in the evening only. */
  glow(cx, cy, rx, ry = rx) {
    for (let y = -ry; y <= ry; y++)
      for (let x = -rx; x <= rx; x++) {
        const far = Math.sqrt((x * x) / (rx * rx) + (y * y) / (ry * ry));
        const i = far > 1 ? -1 : this.at(cx + x, cy + y);
        if (i >= 0 && dithered(i % this.width, (i / this.width) | 0, far < 0.55 ? 16 : Math.round(((1 - far) / 0.45) * 16)))
          this.lamp[i] = 1;
      }
    return this;
  }

  /** Full lamp light on a rectangle. */
  light(x, y, w, h) {
    const [x0, y0, x1, y1] = this.area(x, y, w, h);
    if (x1 > x0) for (let j = y0; j < y1; j++) this.lamp.fill(1, j * this.width + x0, j * this.width + x1);
    return this;
  }

  /** A sprite from strings; `legend` maps a character to a colour name, the rest is transparent. @param {string[]} rows @param {Record<string, string>} legend */
  sprite(rows, x, y, legend, flip = false) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const color = legend[row[flip ? row.length - 1 - i : i]];
        if (color) this.dot(x + i, y + j, color);
      }
    });
    return this;
  }

  /** Width of a text in the pixel font. */
  textWidth(text) {
    let w = -1;
    for (const ch of String(text)) w += (FONT[ch]?.w ?? 5) + 1;
    return w;
  }

  /** The pixel font: capitals, digits and a few signs, 7 px high. Unknown characters leave a gap. */
  text(text, x, y, color) {
    for (const ch of String(text)) {
      const letter = FONT[ch];
      letter?.rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) if (row[i] === '#') this.dot(x + i, y + j + letter.dy, color);
      });
      x += (letter?.w ?? 5) + 1;
    }
    return this;
  }

  textCenter(text, cx, y, color) {
    return this.text(text, Math.round(cx - this.textWidth(text) / 2), y, color);
  }

  /** A copy of a part of the picture. */
  cut(x, y, w, h) {
    const part = new Pixels(w, h, this.winter);
    for (let j = 0; j < h; j++) {
      const from = (y + j) * this.width + x;
      part.ink.set(this.ink.subarray(from, from + w), j * w);
      part.lamp.set(this.lamp.subarray(from, from + w), j * w);
    }
    return part;
  }

  /**
   * To a <canvas> of the same size (one buffer pixel = one canvas pixel).
   * @param {{ evening?: boolean, colors?: Record<string, string> | null }} [options] colors: palette names replaced for this picture
   */
  toCanvas({ evening = false, colors = null } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = this.width;
    canvas.height = this.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    const image = ctx.createImageData(this.width, this.height);
    const out = new Uint32Array(image.data.buffer);
    const [plain, lit] = colorTables(evening, colors);
    for (let i = 0; i < out.length; i++) out[i] = (this.lamp[i] ? lit : plain)[this.ink[i]];
    ctx.putImageData(image, 0, 0);
    return canvas;
  }
}

// ---- The font: our own 5 × 7 capitals (Ukrainian, Spanish, digits) ----

/** @type {Record<string, { w: number, rows: string[], dy: number }>} */
const FONT = {};
const glyph = (chars, shape, dy = 0) => {
  const rows = shape.split(' ');
  for (const ch of chars) FONT[ch] = { w: rows[0].length, rows, dy };
};
glyph('AА', '.###. #...# #...# ##### #...# #...# #...#');
glyph('Б', '##### #.... #.... ####. #...# #...# ####.');
glyph('BВ', '####. #...# #...# ####. #...# #...# ####.');
glyph('Г', '##### #.... #.... #.... #.... #.... #....');
glyph('Ґ', '....# ##### #.... #.... #.... #.... #.... #....', -1);
glyph('Д', '.###. .#.#. .#.#. .#.#. .#.#. ##### #...#');
glyph('EЕ', '##### #.... #.... ####. #.... #.... #####');
glyph('Є', '.###. #...# #.... ###.. #.... #...# .###.');
glyph('Ж', '#.#.# #.#.# .###. ..#.. .###. #.#.# #.#.#');
glyph('З', '.###. #...# ....# ..##. ....# #...# .###.');
glyph('И', '#...# #...# #..## #.#.# ##..# #...# #...#');
glyph('IІ', '### .#. .#. .#. .#. .#. ###');
glyph('Ї', '#.# ... ### .#. .#. .#. .#. .#. ###', -2);
glyph('Й', '.#.#. ..#.. #...# #...# #..## #.#.# ##..# #...# #...#', -2);
glyph('KК', '#...# #..#. #.#.. ##... #.#.. #..#. #...#');
glyph('Л', '.#### .#..# .#..# .#..# .#..# .#..# #...#');
glyph('MМ', '#...# ##.## #.#.# #.#.# #...# #...# #...#');
glyph('HН', '#...# #...# #...# ##### #...# #...# #...#');
glyph('OО', '.###. #...# #...# #...# #...# #...# .###.');
glyph('П', '##### #...# #...# #...# #...# #...# #...#');
glyph('PР', '####. #...# #...# ####. #.... #.... #....');
glyph('CС', '.###. #...# #.... #.... #.... #...# .###.');
glyph('TТ', '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..');
glyph('У', '#...# #...# #...# .#### ....# #...# .###.');
glyph('Ф', '..#.. .###. #.#.# #.#.# #.#.# .###. ..#..');
glyph('XХ', '#...# #...# .#.#. ..#.. .#.#. #...# #...#');
glyph('Ц', '#...# #...# #...# #...# #...# ##### ....#');
glyph('Ч', '#...# #...# #...# .#### ....# ....# ....#');
glyph('Ш', '#.#.# #.#.# #.#.# #.#.# #.#.# #.#.# #####');
glyph('Щ', '#.#.# #.#.# #.#.# #.#.# #.#.# ##### ....#');
glyph('Ь', '#.... #.... #.... ####. #...# #...# ####.');
glyph('Ю', '#..#. #.#.# #.#.# ###.# #.#.# #.#.# #..#.');
glyph('Я', '.#### #...# #...# .#### ..#.# .#..# #...#');
glyph('D', '####. #...# #...# #...# #...# #...# ####.');
glyph('F', '##### #.... #.... ####. #.... #.... #....');
glyph('G', '.###. #...# #.... #.### #...# #...# .###.');
glyph('J', '..### ...#. ...#. ...#. ...#. #..#. .##..');
glyph('L', '#.... #.... #.... #.... #.... #.... #####');
glyph('N', '#...# ##..# ##..# #.#.# #..## #..## #...#');
glyph('Q', '.###. #...# #...# #...# #.#.# #..#. .##.#');
glyph('R', '####. #...# #...# ####. #.#.. #..#. #...#');
glyph('S', '.#### #.... #.... .###. ....# ....# ####.');
glyph('U', '#...# #...# #...# #...# #...# #...# .###.');
glyph('V', '#...# #...# #...# #...# #...# .#.#. ..#..');
glyph('W', '#...# #...# #...# #.#.# #.#.# ##.## #...#');
glyph('Y', '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..');
glyph('Z', '##### ....# ...#. ..#.. .#... #.... #####');
/** A capital with an acute accent: the base letter plus two rows on top. */
const accented = (ch, base) => {
  const b = FONT[base].rows;
  const w = b[0].length;
  FONT[ch] = { w, dy: -3, rows: [w === 3 ? '..#' : '...#.', w === 3 ? '.#.' : '..#..', '.'.repeat(w), ...b] };
};
accented('Á', 'A');
accented('É', 'E');
accented('Í', 'I');
accented('Ó', 'O');
accented('Ú', 'U');
FONT.Ñ = { w: 5, dy: -2, rows: ['.####', '.....', ...FONT.N.rows] };
FONT.Ü = { w: 5, dy: -2, rows: ['.#.#.', '.....', ...FONT.U.rows] };
glyph('0', '.###. #...# #..## #.#.# ##..# #...# .###.');
glyph('1', '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.');
glyph('2', '.###. #...# ....# ..##. .#... #.... #####');
glyph('3', '####. ....# ....# .###. ....# ....# ####.');
glyph('4', '...#. ..##. .#.#. #..#. ##### ...#. ...#.');
glyph('5', '##### #.... ####. ....# ....# #...# .###.');
glyph('6', '.###. #.... #.... ####. #...# #...# .###.');
glyph('7', '##### ....# ...#. ...#. ..#.. ..#.. ..#..');
glyph('8', '.###. #...# #...# .###. #...# #...# .###.');
glyph('9', '.###. #...# #...# .#### ....# ....# .###.');
glyph('!', '# # # # # . #');
glyph('¡', '# . # # # # #', 1);
glyph('?', '.###. #...# ....# ..##. ..#.. ..... ..#..');
glyph('¿', '..#.. ..... ..#.. .##.. #.... #...# .###.', 1);
glyph('.', '. . . . . . #');
glyph(',', '.. .. .. .. .. .# #.');
glyph('-', '... ... ... ### ... ... ...');
glyph('+', '..... ..#.. ..#.. ##### ..#.. ..#.. .....');
glyph('×', '..... #...# .#.#. ..#.. .#.#. #...# .....');
glyph('=', '..... ..... ##### ..... ##### ..... .....');
glyph(':', '. . # . # . .');
glyph("'’ʼ", '# # . . . . .');
glyph(' ', '... ... ... ... ... ... ...');
glyph('·', '. . . # . . .');
glyph('/', '....# ...#. ...#. ..#.. .#... .#... #....');
glyph('½', '#..#. #.#.. ..#.. .#.## .#..# #..#. ...##');
