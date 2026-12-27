// Generator for the app icon and the favicon: a school that smiles, with a clock tower. All of it is the pixel data below.
// Usage: node scripts/build-icons.mjs [out-dir]   (default: the repo root; writes images/icons/*.png and favicon.ico)
// Every pixel of the drawing becomes a square of whole pixels, so nothing is blurred. The 16 px favicon has its own, simpler drawing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const OUT = path.resolve(process.argv[2] || fileURLToPath(new URL('..', import.meta.url)));

/** The colours of the school (home/pixel.js). The sky is also the colour the page has while the school loads. */
const COLORS = {
  K: '#1b1830', // outline
  C: '#f8dfaa', // wall
  c: '#eaba78', // wall in the shade
  o: '#ee5f49', // roof
  r: '#c23342', // roof in the shade, mouth, a hand of the clock
  W: '#fcf8ea',
  q: '#f9b8c8', // cheeks, tongue
  sky: '#6cc8ee',
  grass: '#5ab548',
  edge: '#9fdc55', // the light edge of the grass
};

/** The left half of a drawing → all of it. */
const mirrored = (/** @type {string[]} */ rows) => rows.map((row) => row + [...row].reverse().join(''));
/** Puts a small drawing over a bigger one; dots are transparent. */
const over = (/** @type {string[]} */ rows, /** @type {string[]} */ small, /** @type {number} */ x, /** @type {number} */ y) =>
  rows.map((row, j) => [...row].map((ch, i) => (small[j - y]?.[i - x] ?? '.').replace('.', ch)).join(''));

const CLOCK = ['..KKKK..', '.KWWWWK.', 'KWWKWWWK', 'KWWKWWWK', 'KWWKrrWK', 'KWWWWWWK', '.KWWWWK.', '..KKKK..'];
const EYE = ['.KKKK.', 'KWWKKK', 'KWWKKK', 'KKKKKK', 'KKKWKK', '.KKKK.'];
const SCHOOL = mirrored([
  '................',
  '................',
  '...............K',
  '.............KKr',
  '...........KKroo',
  '..........Kroooo',
  '.........KKKKKKK',
  '...........KCCCC',
  '...........KCCCC',
  '....KKKKKKKKCCCC',
  '...KrooooooKCCCC',
  '..KroooooooKCCCC',
  '.KrooooooooKCCCC',
  'KrrrrrrrrrrKCCCC',
  'KKKKKKKKKKKKCCCC',
  '..KCCCCCCCCCCCCC',
  '..KCCCCCCCCCCCCC',
  '..KCCCCCCCCCCCCC',
  '..KCCCCCCCCCCCCC',
  '..KCCCCCCCCCCCCC',
  '..KCCCCCCCCCCCCC',
  '..KCCCCCCCCCCCCC',
  '..KCCCCCCCCCKKKK',
  '..KCqqqCCCCCKrrr',
  '..KCqqqCCCCCKrrr',
  '..KCCCCCCCCCCKqq',
  '..KcCCCCCCCCCCKK',
  '..Kccccccccccccc',
  '..KKKKKKKKKKKKKK',
  '................',
  '................',
  '................',
]);
const BIG = { rows: over(over(over(SCHOOL, CLOCK, 12, 7), EYE, 5, 17), EYE, 21, 17), meadow: 25 };

const SMALL = {
  rows: mirrored([
    '.......K',
    '.....KKo',
    '....Kooo',
    '....KKKK',
    '.KKKKKWW',
    'KoooKKWW',
    'KooooKWW',
    'KKKKKKKK',
    '.KCCCCCC',
    '.KCKKCCC',
    '.KCKKCCC',
    '.KCKKCKK',
    '.KqqCCKr',
    '.KCCCCCK',
    '.Kcccccc',
    '.KKKKKKK',
  ]),
  meadow: 13,
};

// ---- Pictures: a list of colour names, one per pixel ----

/**
 * A square icon: sky and meadow to the edges, the school in the middle.
 * @param {number} size px @param {number} cell px per pixel of the drawing @param {number} corner steps cut off at every corner, 0 = none
 */
const icon = (size, cell, corner = 0, { rows, meadow } = BIG) => {
  const shift = (size - rows.length * cell) / 2;
  if (!Number.isInteger(shift)) throw new Error(`${size} px: the drawing at ${cell} px does not stand on whole pixels`);
  const at = (/** @type {number} */ px) => Math.floor((px - shift) / cell);
  /** Is the pixel in one of the cut corners? The steps look like the outlines of the school. */
  const cut = (/** @type {number} */ x, /** @type {number} */ y) => {
    const [i, j] = [x, y].map((px) => Math.floor(Math.min(px, size - 1 - px) / cell));
    return i < corner && j < corner && (corner - i - 0.5) ** 2 + (corner - j - 0.5) ** 2 > corner ** 2;
  };
  return Array.from({ length: size * size }, (_, n) => {
    const [x, y] = [n % size, Math.floor(n / size)];
    if (cut(x, y)) return '';
    const ink = rows[at(y)]?.[at(x)] ?? '.';
    if (ink !== '.') return ink;
    if (at(y) < meadow) return 'sky';
    return at(y) === meadow ? 'edge' : 'grass';
  });
};

// ---- Files ----

const chunk = (/** @type {string} */ type, /** @type {Buffer | number[]} */ data) => {
  const body = Buffer.concat([Buffer.from(type), Buffer.from(data)]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(body.length - 4);
  body.copy(out, 4);
  out.writeUInt32BE(zlib.crc32(body), body.length + 4);
  return out;
};
/** PNG with a colour table: a few kilobytes even at 512 px. @param {string[]} pixels */
const png = (pixels) => {
  const size = Math.sqrt(pixels.length);
  const names = [...new Set(pixels)].sort(); // '' (transparent) comes first
  const rows = Array.from({ length: size }, (_, y) => [0, ...pixels.slice(y * size, (y + 1) * size).map((name) => names.indexOf(name))]);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 3], 8); // 8 bits, colour table
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk(
      'PLTE',
      names.flatMap((name) => [...Buffer.from((COLORS[name] || '#000000').slice(1), 'hex')]),
    ),
    ...(names[0] === '' ? [chunk('tRNS', [0])] : []),
    chunk('IDAT', zlib.deflateSync(Buffer.from(rows.flat()), { level: 9 })),
    chunk('IEND', []),
  ]);
};
/** An .ico file with PNG pictures inside. @param {[number, Buffer][]} pictures size and file */
const ico = (pictures) => {
  const head = Buffer.alloc(6 + 16 * pictures.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pictures.length, 4);
  let offset = head.length;
  pictures.forEach(([size, file], i) => {
    const at = 6 + 16 * i;
    head.set([size, size], at);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(file.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += file.length;
  });
  return Buffer.concat([head, ...pictures.map(([, file]) => file)]);
};

const favicon32 = png(icon(32, 1, 3));
const files = {
  'images/icons/icon-192.png': png(icon(192, 5, 7)),
  'images/icons/icon-512.png': png(icon(512, 14, 7)),
  // Android may cut everything outside the middle circle (80 % = 409 px): roof, clock and face are inside it, only the two lower corners
  // of the wall reach 5 px over it
  'images/icons/maskable-512.png': png(icon(512, 11)),
  'images/icons/apple-touch-icon.png': png(icon(180, 5)), // iOS rounds the corners itself
  'images/icons/favicon-32.png': favicon32,
  'favicon.ico': ico([
    [16, png(icon(16, 1, 1, SMALL))],
    [32, favicon32],
  ]),
};
for (const [name, data] of Object.entries(files)) {
  const file = path.join(OUT, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
  console.log(`${name}: ${data.length} bytes`);
}
