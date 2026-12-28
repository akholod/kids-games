// Everything around the school: sky, hills, water, the yard's landmarks. Every function draws at a base point: (x, y) is
// the middle of the thing on the ground. The season comes from the canvas (g.winter), the evening from the colour table.
import { noise } from './pixel.js';

/** Ground colours by season: edge, top, shade, dark, tufts. */
const groundTiles = (g) =>
  g.winter ? { hi: 'w', top: 'sn', mid: 'sm', dk: 's1', tuft: 'sm' } : { hi: 'g4', top: 'g3', mid: 'g2', dk: 'g1', tuft: 'g2' };
export { groundTiles };

/** Sky: five dithered bands and stars that hide in the daylight colour. */
export const sky = (g, W, H) => {
  const c = ['sk0', 'sk1', 'sk2', 'sk3', 'sk4'],
    k = [0.24, 0.26, 0.26, 0.24];
  g.rect(0, 0, W, H, 'sk4');
  let y = 0;
  k.forEach((f, i) => {
    const h = Math.round(H * f);
    g.fade(0, y, W, h, c[i], c[i + 1]);
    y += h;
  });
  for (let i = 0; i < W / 5; i++) {
    const x = Math.floor(noise(i, 3) * W),
      yy = Math.floor(noise(i, 9) * H * 0.42);
    g.dot(x, yy, 'st');
    if (noise(i, 5) > 0.9) {
      g.dot(x - 1, yy, 'sk1');
      g.dot(x + 1, yy, 'sk1');
    }
  }
};

export const cloud = (g, x, y, s = 1) => {
  const q = [
    [0, 0, 9, 5],
    [10, -3, 9, 7],
    [21, 0, 10, 5],
    [-8, 2, 6, 3],
    [32, 2, 7, 3],
  ];
  for (const [cx, cy, rx, ry] of q) g.ellipse(x + cx * s, y + cy * s, rx * s, ry * s, 'cl');
  g.rect(x - 14 * s, y + 3 * s, 53 * s, 3, 'cl');
  g.dither(x - 14 * s, y + 3 * s, 53 * s, 3, 'cs', 8);
  g.row(x - 10 * s, y + 3 * s + 3, 44 * s, 'cs');
};

/** One disc for both: in the evening its shaded part and the rays take the colour of the sky. */
export const sunMoon = (g, x, y, rays = true) => {
  g.ellipse(x, y, 9, 9, 'su');
  g.clip(x - 10, y - 10, 21, 21, () => {
    for (let j = -7; j <= 7; j++)
      for (let i = -7; i <= 9; i++) if ((i - 4) ** 2 + (j + 2) ** 2 <= 58 && i * i + j * j <= 86) g.dot(x + i, y + j, 'sx');
  });
  for (let a = 0; rays && a < 8; a++) {
    const c = Math.cos((a * Math.PI) / 4),
      s = Math.sin((a * Math.PI) / 4);
    g.line(x + c * 12, y + s * 12, x + c * 15, y + s * 15, 'sr');
  }
};

/** Limestone peaks (Picos de Europa): a lit side, a shaded side along a broken ridge, snow caps. */
export const peaks = (g, list, base) => {
  const lit = 'pk1',
    mid = 'pk2',
    dk = 'pk3',
    cap = 'pkc',
    capd = 'pkd';
  for (const [px, py, l, r] of list) {
    const H = base - py;
    let ridge = 0;
    for (let j = 0; j <= H; j++) {
      const jag = Math.round(Math.sin(j / 4 + px) * 1.5 + Math.sin(j / 9 + px) * 2.5) * Math.min(1, j / 8);
      const xl = Math.round(px - (l * j) / H - Math.abs(jag)),
        xr = Math.round(px + (r * j) / H + Math.abs(Math.round(Math.sin(j / 5 + px * 2) * 2)) * Math.min(1, j / 8));
      ridge = Math.round(px + jag * 1.4 + j * 0.08);
      g.row(xl, py + j, xr - xl + 1, lit);
      g.row(ridge, py + j, xr - ridge + 1, mid);
      g.dither(ridge + Math.round((xr - ridge) * 0.35), py + j, Math.round((xr - ridge) * 0.65), 1, dk, 5);
      if (noise(px, j >> 1) > 0.72) g.dither(xl + ((ridge - xl) >> 1), py + j, (ridge - xl) >> 2, 1, mid, 8);
      const ch = H * (g.winter ? 0.45 : 0.3);
      if (j < ch) {
        const cut = (x) => j < ch - 1 - ((noise(Math.floor((x - px) / 3), px) * Math.min(7, ch * 0.4)) | 0);
        for (let x = xl; x <= xr; x++) if (cut(x)) g.dot(x, py + j, x > ridge ? capd : cap);
      }
    }
  }
};

/** Rolling far hills with a dithered crest. */
export const hills = (g, W, y0, amp, seed, c, c2, H) => {
  for (let x = 0; x < W; x++) {
    const y = Math.round(y0 + Math.sin(x / 31 + seed) * amp + Math.sin(x / 13 + seed * 2) * amp * 0.35);
    g.col(x, y, H - y, c);
    g.dot(x, y, c2);
    if (x & 1) g.dot(x, y + 1, c2);
  }
};

/** `longest` = of the white lines, which get longer towards the viewer. */
export const water = (g, x, y, w, h, longest = 99) => {
  const [a, b, c] = ['b2', 'b1', 'b3'];
  g.rect(x, y, w, h, a);
  g.dither(x, y + Math.round(h * 0.35), w, h, b, 4);
  g.dither(x, y + Math.round(h * 0.65), w, h - Math.round(h * 0.65), b, 9);
  for (let j = 1; j < h; j += 4)
    for (let i = 0; i < w; i += 14) {
      const k = Math.floor(noise(i + x, j + y) * 12);
      if (noise(i, j + 7) > 0.35) g.row(x + i + k, y + j, Math.min(4 + (j >> 3), longest, w - i - k), noise(i, j) > 0.7 ? 'w' : c);
    }
};

/** The ground in side view: a grass lip and earth with stones. */
export const earth = (g, x, y, w, h) => {
  const t = groundTiles(g);
  const [e1, e2, e3] = ['n2', 'n1', 'n3'];
  g.rect(x, y, w, h, e1);
  for (let j = 6; j < h; j += 7)
    for (let i = 0; i < w; i += 9) {
      const k = noise(i + x, j + y);
      if (k > 0.72) {
        g.rect(x + i + 1, y + j, Math.min(4, w - i - 2), 2, e3);
        g.row(x + i + 1, y + j + 2, Math.min(4, w - i - 2), e2);
      } else if (k < 0.3) g.row(x + i, y + j + 3, Math.min(3, w - i), e2);
    }
  g.dither(x, y + Math.round(h * 0.5), w, Math.ceil(h * 0.5), e2, 5);
  g.darken(x, y + 5, w, 3, 9);
  g.rect(x, y, w, 4, t.top);
  g.row(x, y, w, t.hi);
  for (let i = 0; i < w; i++) {
    const d = Math.floor(noise(i + x, 4) * 3);
    g.col(x + i, y + 4, d, t.top);
    g.dot(x + i, y + 4 + d, t.mid);
    if (noise(i + x, 8) > 0.86) g.dot(x + i, y - 1, t.hi);
  }
};

/** A meadow with tufts and flowers. */
export const grass = (g, x, y, w, h) => {
  const t = groundTiles(g);
  g.rect(x, y, w, h, t.top);
  for (let j = 0; j < h; j += 8)
    for (let i = 0; i < w; i += 8) {
      const k = noise(i + x, j + y),
        a = x + i + Math.floor(noise(i, j) * 5),
        b = y + j + Math.floor(noise(j, i) * 5);
      if (k > 0.66) {
        g.dot(a, b, t.tuft);
        g.dot(a + 2, b, t.tuft);
        g.dot(a + 1, b + 1, t.tuft);
      } else if (k > 0.6) g.rect(a, b, 2, 1, t.hi);
      else if (k < 0.05 && !g.winter) {
        const c = k < 0.025 ? 'w' : 'y1';
        g.dot(a, b - 1, c);
        g.dot(a - 1, b, c);
        g.dot(a + 1, b, c);
        g.dot(a, b + 1, c);
        g.dot(a, b, 'o1');
      }
    }
};

export const tree = (g, x, y, s = 1, seed = 0) => {
  const R = Math.round(9 * s);
  g.shadow(x + 3, y, R, 3);
  g.rect(x - 2, y - 8, 4, 8, 'n1');
  g.col(x - 1, y - 7, 7, 'n2');
  g.row(x - 3, y - 1, 6, 'n1');
  const cy = y - 8 - R;
  const L = [
    [0, 0, R, R - 1],
    [-R * 0.5, R * 0.35, R * 0.7, R * 0.6],
    [R * 0.5, R * 0.35, R * 0.7, R * 0.6],
  ].map((a) => a.map(Math.round));
  for (const [a, b, c, d] of L) g.ellipse(x + a, cy + b, c + 1, d + 1, 'k0');
  for (const [a, b, c, d] of L) g.ellipse(x + a, cy + b, c, d, 'g1');
  for (const [a, b, c, d] of L) g.ellipse(x + a - 1, cy + b - 1, c - 1, d - 1, 'g2');
  g.ellipse(x - Math.round(R * 0.25), cy - Math.round(R * 0.3), Math.round(R * 0.6), Math.round(R * 0.5), 'g3');
  for (let i = 0; i < 9; i++)
    g.dot(x - R + Math.floor(noise(i, seed + x) * R * 2), cy - R * 0.4 + Math.floor(noise(seed + x, i) * R * 1.2), 'g1');
  g.row(x - Math.round(R * 0.5), cy - Math.round(R * 0.6), 3, 'g4');
  g.row(x - Math.round(R * 0.1), cy - Math.round(R * 0.3), 2, 'g4');
  if (g.winter) {
    g.ellipse(x, cy - Math.round(R * 0.45), Math.round(R * 0.8), Math.round(R * 0.45), 'w');
    g.dither(x - R, cy - 1, R * 2, 3, 'sn', 6);
    g.row(x - R + 1, cy + 2, 4, 'w');
    g.row(x + R - 5, cy + 1, 4, 'w');
  }
};

/** The New Year tree; always lit. */
export const fir = (g, x, y, s = 1) => {
  g.shadow(x + 2, y, Math.round(8 * s), 2);
  g.rect(x - 1, y - 5, 3, 5, 'n1');
  g.lighting = true;
  const n = 5;
  const ww = Math.round(15 * s),
    hh = Math.round(11 * s);
  for (let i = 0; i < n; i++) {
    const by = y - 4 - i * Math.round(hh * 0.62),
      w = Math.round(ww * (1 - i / (n + 0.6)));
    g.poly(
      [
        [x - w - 1, by + 1],
        [x, by - hh - 1],
        [x + w + 1, by + 1],
      ],
      'k0',
    );
    g.poly(
      [
        [x - w, by],
        [x, by - hh],
        [x + w, by],
      ],
      'g1',
    );
    g.poly(
      [
        [x - w + 1, by - 1],
        [x - 1, by - hh + 1],
        [x, by - 1],
      ],
      'g2',
    );
  }
  const top = y - 4 - (n - 1) * Math.round(hh * 0.62) - hh;
  const C = ['l1', 'r2', 'l3', 't2', 'q1'];
  for (let i = 0; i < 15; i++) {
    const yy = top + 6 + i * ((y - 7 - top - 6) / 15);
    const w = ((yy - top) / (y - top)) * ww * 0.75;
    const xx = x + Math.sin(i * 2.3) * w;
    g.rect(xx, yy, 2, 2, C[i % 5]);
  }
  g.sprite(['..Y..', '.YWY.', 'YWWWY', '.YWY.', '.Y.Y.'], x - 2, top - 4, { Y: 'l1', W: 'l3' });
  g.lighting = false;
  g.glow(x, y, Math.round(ww * 1.9), 5);
};

export const bush = (g, x, y, w = 10) => {
  g.ellipse(x, y - 3, w / 2 + 1, 4, 'k0');
  g.ellipse(x, y - 3, w / 2, 3, 'g1');
  g.ellipse(x - 1, y - 4, w / 2 - 1, 2, g.winter ? 'w' : 'g2');
  if (!g.winter) {
    g.dot(x - 2, y - 5, 'g4');
    g.dot(x + 2, y - 3, 'g3');
  }
};

/** Snow lying on a ledge. */
export const snowcap = (g, x, y, w) => {
  if (!g.winter) return;
  for (let i = 0; i < w; i++) {
    const d = 1 + Math.round(noise(i + x, y) * 1.4 + (i > 1 && i < w - 2 ? 1 : 0));
    g.col(x + i, y - 1, d, 'w');
    if (noise(i, x) > 0.8) g.dot(x + i, y - 1 + d, 'sn');
  }
};

/** A window; it glows in the evening. */
export const glass = (g, x, y, w, h, o = {}) => {
  g.box(x, y, w, h, 'gl', o.frame || 'k0');
  g.glow(x + (w >> 1), y + (h >> 1), w + 3, h + 2);
  g.row(x + 1, y + 1, w - 2, 'gh');
  g.line(x + 2, y + h - 3, x + w - 3, y + 2, 'gs');
  if (o.bar !== false) {
    if (w > 6) g.col(x + (w >> 1), y + 1, h - 2, o.barc || 'w');
    if (h > 7) g.row(x + 1, y + (h >> 1), w - 2, o.barc || 'w');
  }
  snowcap(g, x, y + h, w);
};

/** Asturian hórreo: stone legs with flat caps, a wooden body with a gallery and corn, a tiled roof. 62 × 56. */
export const horreo = (g, x, y) => {
  const X = x - 31,
    Y = y - 56;
  g.shadow(x + 2, y, 30, 3);
  g.darken(X + 8, y - 16, 46, 16, 10);
  for (const [dx, back] of [
    [17, 1],
    [40, 1],
    [6, 0],
    [50, 0],
  ]) {
    const b = back ? y - 3 : y;
    g.poly(
      [
        [X + dx, b - 1],
        [X + dx + 1, b - 13],
        [X + dx + 5, b - 13],
        [X + dx + 6, b - 1],
      ],
      back ? 's1' : 's3',
      'k0',
    );
    if (!back) g.col(X + dx + 4, b - 12, 11, 's1');
    g.box(X + dx - 2, b - 16, 11, 3, back ? 's1' : 'w', 'k0');
  }
  g.box(X + 3, Y + 37, 56, 4, 'n2');
  g.row(X + 4, Y + 38, 54, 'n3');
  g.box(X + 7, Y + 17, 48, 21, 'n3');
  for (let i = 0; i < 46; i += 5) g.col(X + 8 + i, Y + 18, 19, 'n2');
  g.darken(X + 8, Y + 18, 46, 5, 10);
  g.box(X + 26, Y + 21, 10, 17, 'n1');
  g.col(X + 28, Y + 22, 15, 'n2');
  g.col(X + 32, Y + 22, 15, 'n2');
  g.dot(X + 34, Y + 30, 'y1');
  glass(g, X + 12, Y + 23, 8, 8);
  glass(g, X + 42, Y + 23, 8, 8);
  g.row(X + 3, Y + 32, 23, 'n0');
  g.row(X + 36, Y + 32, 23, 'n0');
  for (let i = 0; i < 56; i += 4) if (i < 22 || i > 32) g.col(X + 4 + i, Y + 32, 6, 'n1');
  for (let i = 0; i < 9; i++) {
    const cx = X + 9 + i * 5;
    if (i !== 4) {
      g.rect(cx, Y + 18, 2, 5, 'y1');
      g.dot(cx, Y + 18, 'y2');
      g.dot(cx + 1, Y + 22, 'o1');
    }
  }
  g.poly(
    [
      [X, Y + 17],
      [X + 22, Y],
      [X + 40, Y],
      [X + 62, Y + 17],
    ],
    'r1',
    'k0',
  );
  for (let j = 2; j < 17; j++) {
    const a = X + 22 - Math.round((22 * j) / 17) + 1,
      b = X + 40 + Math.round((22 * j) / 17) - 1;
    if (j % 3 === 0) g.row(a, Y + j, b - a, 'r0');
    else for (let i = a; i < b; i++) if ((i + (Math.floor(j / 3) & 1) * 2) % 4 === 0) g.dot(i, Y + j, 'r2');
  }
  for (let j = 1; j < 17; j++) g.darken(X + 40, Y + j, Math.round((22 * j) / 17), 1, 9);
  g.row(X + 22, Y + 1, 18, 'o1');
  g.rect(X + 30, Y - 3, 3, 3, 's2');
  g.row(X, Y + 17, 62, 'k0');
  if (g.winter) {
    for (let j = 0; j < 9; j++) {
      const a = X + 22 - Math.round((22 * j) / 17),
        b = X + 40 + Math.round((22 * j) / 17);
      g.row(a, Y + j, b - a, j > 6 ? 'sn' : 'w');
    }
    for (let i = 0; i < 42; i++) if (noise(i, 77) > 0.4) g.col(X + 11 + i, Y + 9, Math.round(noise(i, 5) * 4), 'w');
  }
};

/** Noah's ark on the water, 70 × 47; y = the waterline. */
export const ark = (g, x, y) => {
  const X = x - 35;
  // giraffes
  for (const [dx, h] of [
    [12, 27],
    [19, 22],
  ]) {
    g.rect(X + dx, y - 16 - h + 8, 4, h, 'k0');
    g.rect(X + dx + 1, y - 16 - h + 8, 2, h, 'y1');
    for (let i = 3; i < h; i += 4) g.dot(X + dx + 1 + (i & 1), y - 8 - h + i, 'n2');
    g.box(X + dx - 3, y - 16 - h + 5, 8, 5, 'y1', 'k0', true);
    g.dot(X + dx - 1, y - 9 - h, 'k0');
    g.col(X + dx + 1, y - 13 - h, 2, 'n1');
    g.col(X + dx + 3, y - 13 - h, 2, 'n1');
  }
  // elephant
  g.sprite(
    [
      '...KKKKKKK....',
      '.KKSSSSSSSKK..',
      'KDDSKSSSSSSSK.',
      'KDDDKSSSKSSSK.',
      'KDDDKSSSSSSSKK',
      'KDDDKSSSSSqSSK',
      '.KDDKSSSSSSSSK',
      '..KKSSSSSWKSSK',
      '..KSSSSSSWKSSK',
      '..KSSSSSSSKSK.',
      '..KSSSSSSSKK..',
      '..KSSSSSSSK...',
    ],
    X + 47,
    y - 27,
    { K: 'k0', S: 's2', D: 's1', W: 'w', q: 'q2' },
  );
  // cabin
  g.box(X + 25, y - 30, 20, 16, 'n4');
  g.row(X + 26, y - 24, 18, 'n3');
  g.row(X + 26, y - 19, 18, 'n3');
  glass(g, X + 28, y - 26, 6, 6, { bar: false });
  g.box(X + 37, y - 25, 6, 11, 'n1');
  g.poly(
    [
      [X + 22, y - 29],
      [X + 35, y - 39],
      [X + 48, y - 29],
    ],
    'r1',
    'k0',
  );
  g.row(X + 29, y - 32, 13, 'r2');
  g.row(X + 32, y - 35, 7, 'r2');
  snowcap(g, X + 28, y - 34, 15);
  // dove
  g.sprite(['..WW...', 'WWWW.W.', '.WWWWWO', '..WWW..'], X + 36, y - 46, { W: 'w', O: 'o1' });
  g.dot(X + 43, y - 43, 'g2');
  // hull
  g.poly(
    [
      [X, y - 20],
      [X + 7, y - 15],
      [X + 62, y - 15],
      [X + 70, y - 21],
      [X + 64, y - 3],
      [X + 58, y + 2],
      [X + 12, y + 2],
      [X + 5, y - 4],
    ],
    'n2',
    'k0',
  );
  for (const j of [-11, -7, -3]) g.row(X + 6, y + j, 59, 'n1');
  g.row(X + 8, y - 14, 54, 'n4');
  g.row(X + 7, y - 13, 57, 'n3');
  for (let i = 0; i < 6; i++) g.dot(X + 10 + i * 10, y - 9, 'n4');
  for (const i of [18, 33, 48]) {
    g.box(X + i, y - 11, 6, 6, 'gl', 'k0', true);
    g.glow(X + i + 3, y - 8, 7);
  }
  g.darken(X + 6, y - 3, 58, 5, 9);
  for (let i = 0; i < 74; i += 9) {
    g.row(X - 2 + i, y + 1 + (i % 2), 6, 'w');
    g.row(X + i, y + 3, 5, 'b3');
  }
};

/** Stand, roof and goal, `w` × 66. */
export const stadium = (g, x, y, W) => {
  const X = x - (W >> 1),
    Y = y - 60;
  for (const mx of [X + 1, X + W - 5]) {
    g.rect(mx, Y + 2, 4, 54, 'k0');
    g.rect(mx + 1, Y + 2, 2, 54, 's2');
    g.box(mx - 4, Y - 6, 12, 9, 'k1');
    for (const [a, b] of [
      [-3, -5],
      [1, -5],
      [5, -5],
      [-3, -1],
      [1, -1],
      [5, -1],
    ])
      g.rect(mx + a, Y + b, 2, 2, 'l3');
    g.glow(mx + 2, Y - 2, 16);
  }
  g.box(X + 6, Y + 14, W - 12, 34, 's2');
  const C = ['r2', 'y1', 'w', 'g3', 'b2', 'q1', 'o1', 'f2'];
  for (let j = 0; j < 4; j++) {
    g.row(X + 7, Y + 22 + j * 7, W - 14, 's1');
    g.row(X + 7, Y + 21 + j * 7, W - 14, j & 1 ? 'b1' : 'b2');
    for (let i = 0; i < (W - 16) / 5; i++)
      if (noise(i + 3, j + 11) > 0.22) {
        const c = C[Math.floor(noise(i, j) * 8)],
          px = X + 9 + i * 5 + (j & 1),
          py = Y + 16 + j * 7;
        g.rect(px, py, 3, 2, noise(j, i) > 0.4 ? 'f2' : 'f1');
        g.dot(px, py - 1, 'n0');
        g.dot(px + 1, py - 1, 'n0');
        g.rect(px, py + 2, 3, 3, c);
      }
  }
  g.darken(X + 7, Y + 15, W - 14, 5, 10);
  g.poly(
    [
      [X + 2, Y + 13],
      [X + 8, Y + 4],
      [X + W - 9, Y + 4],
      [X + W - 3, Y + 13],
    ],
    'w',
    'k0',
  );
  for (let i = 0; i < W - 12; i += 12)
    g.poly(
      [
        [X + 6 + i, Y + 12],
        [X + 9 + i, Y + 5],
        [X + 14 + i, Y + 5],
        [X + 12 + i, Y + 12],
      ],
      'r2',
    );
  snowcap(g, X + 8, Y + 4, W - 16);
  g.box(X + 4, Y + 46, W - 8, 8, 'g1');
  g.row(X + 5, Y + 47, W - 10, 'g2');
  for (let i = 0; i < W - 14; i += 14) {
    g.rect(X + 7 + i, Y + 48, 11, 4, ['y1', 'r2', 'b3', 'w'][(i / 14) % 4]);
    g.row(X + 9 + i, Y + 50, 7, 'k2');
  }
  g.light(X + 5, Y + 14, W - 10, 48);
  for (let i = 0; i < W; i += 13)
    g.rect(X + i, y - 6, Math.min(13, W - i), 8, g.winter ? ((i / 13) & 1 ? 'sn' : 'w') : (i / 13) & 1 ? 'g3' : 'g4');
  g.row(X, y - 6, W, 'w');
  // goal with net
  const gx = x - 21,
    gy = y - 28;
  g.clip(gx, gy, 42, 26, () => {
    for (let i = -30; i < 72; i += 4) {
      g.line(gx + i, gy, gx + i + 26, gy + 26, 's3');
      g.line(gx + i + 26, gy, gx + i, gy + 26, 's3');
    }
  });
  g.rect(gx - 1, gy - 1, 44, 4, 'k0');
  g.rect(gx - 1, gy - 1, 4, 29, 'k0');
  g.rect(gx + 39, gy - 1, 4, 29, 'k0');
  g.rect(gx, gy, 42, 2, 'w');
  g.rect(gx, gy, 2, 27, 'w');
  g.rect(gx + 40, gy, 2, 27, 'w');
  for (let i = 0; i < 27; i += 6) {
    g.rect(gx, gy + i, 2, 3, 'r2');
    g.rect(gx + 40, gy + i, 2, 3, 'r2');
  }
  for (let i = 4; i < 40; i += 8) g.rect(gx + i, gy, 4, 2, 'r2');
};

export const boat = (g, x, y) => {
  g.rect(x, y - 24, 2, 20, 'n1');
  g.poly(
    [
      [x + 3, y - 23],
      [x + 3, y - 7],
      [x + 14, y - 7],
    ],
    'w',
    'k0',
  );
  g.poly(
    [
      [x - 2, y - 20],
      [x - 2, y - 7],
      [x - 10, y - 7],
    ],
    'r2',
    'k0',
  );
  g.poly(
    [
      [x - 13, y - 5],
      [x + 16, y - 5],
      [x + 11, y + 2],
      [x - 9, y + 2],
    ],
    'n3',
    'k0',
  );
  g.row(x - 11, y - 4, 26, 'n5');
  g.row(x - 14, y + 2, 32, 'w');
};

export const island = (g, x, y, s = 1) =>
  g.clip(x - 60, y - 60, 120, 62, () => {
    const f = ['is1', 'is2'];
    g.ellipse(x, y, 26 * s, 10 * s, f[0]);
    g.ellipse(x + 8 * s, y - 6 * s, 14 * s, 13 * s, f[0]);
    g.poly(
      [
        [x + 2, y - 10 * s],
        [x + 10 * s, y - 26 * s],
        [x + 18 * s, y - 10 * s],
      ],
      f[0],
    );
    g.line(x - 12 * s, y - 7 * s, x - 9 * s, y - 20 * s, f[1], 2);
    for (const [a, b] of [
      [-8, 0],
      [8, 1],
      [-6, -4],
      [6, -3],
      [-3, 4],
    ])
      g.line(x - 9 * s, y - 20 * s, x - 9 * s + a, y - 20 * s + b + 1, f[1]);
  });

/** Dithered fog banks. */
export const fog = (g, x, y, w, h) => {
  for (const [k, a, b, lv] of [
    [0, 0, 1, 5],
    [3, 0.12, 0.8, 8],
    [9, 0.05, 0.9, 11],
    [14, 0.2, 0.7, 7],
    [19, 0, 1, 9],
  ])
    if (k < h) {
      const xx = x + Math.round(w * a),
        ww = Math.round(w * b);
      g.dither(xx, y + k, ww, 3, 'fg', lv);
      g.dither(xx + 5, y + k + 3, ww - 10, 2, 'fg', lv >> 1);
    }
};

export const clock = (g, x, y, r = 7) => {
  g.ellipse(x, y, r, r, 'w', 'k0');
  g.col(x, y - r + 3, r - 2, 'k0');
  g.row(x, y, r - 3, 'r1');
  g.dot(x, y - r + 1, 's1');
  g.dot(x, y + r - 1, 's1');
  g.dot(x - r + 1, y, 's1');
  g.dot(x + r - 1, y, 's1');
  g.glow(x, y, r + 4);
};

export const ball = (g, x, y) => {
  g.shadow(x + 1, y, 4, 1);
  g.sprite(['..KKK..', '.KWWWK.', 'KWWKWWK', 'KWKKKWK', 'KWWKWSK', '.KKWKK.', '..KKK..'], x - 3, y - 7, { K: 'k0', W: 'w', S: 's3' });
};

export const snowman = (g, x, y) => {
  g.shadow(x + 1, y, 7, 2);
  g.ellipse(x, y - 5, 6, 5, 'w', 'k0');
  g.ellipse(x, y - 14, 5, 5, 'w', 'k0');
  g.dot(x - 2, y - 15, 'k0');
  g.dot(x + 2, y - 15, 'k0');
  g.rect(x, y - 13, 3, 1, 'o1');
  g.row(x - 4, y - 10, 9, 'r2');
  g.box(x - 4, y - 23, 9, 5, 'k1');
  g.row(x - 6, y - 19, 13, 'k0');
};
