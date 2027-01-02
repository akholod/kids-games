// Pictures painted in code: wood, mat, wall, battery labels, the LED board, the football, the pattern of the grip. Canvas and pixels only.
// @ts-check

const canvasOf = (/** @type {number} */ w, /** @type {number} */ h) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  return { canvas, g: /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')) };
};
/** Always the same «chance». */
const random = (/** @type {number} */ seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/** The work mat. @param {number} w @param {number} d @param {number} most px of its longer side */
export const mat = (w, d, most) => {
  const k = Math.min(64, most / Math.max(w, d));
  const { canvas, g } = canvasOf(Math.round(w * k), Math.round(d * k));
  g.scale(k, k);
  g.fillStyle = '#12494b';
  g.fillRect(0, 0, w, d);
  const edge = 0.7;
  g.lineWidth = 0.03;
  g.strokeStyle = '#9fe0d330';
  g.beginPath();
  for (let x = edge; x <= w - edge + 0.01; x += (w - edge * 2) / Math.round(w - edge * 2)) g.rect(x, edge, 0, d - edge * 2);
  for (let z = edge; z <= d - edge + 0.01; z += (d - edge * 2) / Math.round(d - edge * 2)) g.rect(edge, z, w - edge * 2, 0);
  g.stroke();
  g.lineWidth = 0.08;
  g.strokeStyle = '#b9e6da90';
  g.strokeRect(edge, edge, w - edge * 2, d - edge * 2);
  g.lineWidth = 0.05;
  g.beginPath();
  for (let i = 0; i <= (w - edge * 2) * 2; i++) g.rect(edge + i / 2, edge, 0, i % 2 ? 0.16 : 0.3);
  g.stroke();
  return canvas;
};

/** A printed place for every loose part: a darker bed with a light dashed line. `spots` in mat units from its middle.
 * @param {number} w @param {number} d @param {{ x: number, z: number, w: number, d: number, round: boolean }[]} spots @param {number} most px of its longer side */
export const places = (w, d, spots, most) => {
  const k = Math.min(64, most / Math.max(w, d));
  const { canvas, g } = canvasOf(Math.round(w * k), Math.round(d * k));
  g.scale(k, k);
  for (const s of spots) {
    const [x, z] = [w / 2 + s.x, d / 2 + s.z];
    g.beginPath();
    if (s.round) g.arc(x, z, s.w / 2, 0, Math.PI * 2);
    else if (g.roundRect) g.roundRect(x - s.w / 2, z - s.d / 2, s.w, s.d, 0.35);
    else g.rect(x - s.w / 2, z - s.d / 2, s.w, s.d);
    g.fillStyle = '#0d3f4452';
    g.fill();
    g.setLineDash([0.3, 0.2]);
    g.lineWidth = 0.07;
    g.strokeStyle = '#d8fff0b0';
    g.stroke();
    g.setLineDash([]);
  }
  return canvas;
};

/** The label of an AA battery: canvas x = along it (plus at the right), canvas y = around. An own design, no brand. */
export const label = () => {
  const [w, h] = [1792, 1696];
  const { canvas, g } = canvasOf(w, h);
  const [plus, minus] = [w * 0.8, w * 0.1];
  const main = g.createLinearGradient(minus, 0, plus, 0);
  main.addColorStop(0, '#1c1f26');
  main.addColorStop(0.55, '#262a33');
  main.addColorStop(1, '#1c1f26');
  g.fillStyle = main;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#c4781c';
  g.fillRect(plus, 0, w - plus, h);
  g.fillStyle = '#e9b25a';
  g.fillRect(plus - 16, 0, 10, h);
  g.fillRect(plus - 34, 0, 5, h);
  g.fillStyle = '#8d9199';
  g.fillRect(minus, 0, 6, h);
  g.fillRect(0, 0, 26, h);
  for (let i = 0; i < 3; i++) {
    g.save();
    g.translate(0, (h / 3) * (i + 0.5));
    // plus and minus, big enough to be seen across the room
    g.fillStyle = '#fff8e6';
    const c = (plus + w) / 2;
    g.fillRect(c - 84, -24, 168, 48);
    g.fillRect(c - 24, -84, 48, 168);
    g.fillRect(minus * 0.58 - 20, -70, 40, 140);
    // a lightning in small squares, like all signs of the site
    g.fillStyle = '#e9b25a';
    ['...##', '..##.', '.##..', '#####', '..##.', '.##..', '##...'].forEach((row, y) => {
      for (let x = 0; x < 5; x++) if (row[x] === '#') g.fillRect(minus + 60 + x * 26, (y - 3.5) * 26, 26.5, 26.5);
    });
    g.fillStyle = '#f3efe4';
    g.font = '900 210px system-ui, sans-serif';
    g.textBaseline = 'middle';
    g.fillText('AA', minus + 250, 6);
    g.font = '800 92px system-ui, sans-serif';
    g.fillText('1,5 V', minus + 640, -52);
    g.fillStyle = '#aab0ba';
    g.font = '600 40px system-ui, sans-serif';
    g.fillText('LR6 · ALKALINE', minus + 644, 28);
    g.font = '500 30px system-ui, sans-serif';
    g.fillText('+  →  LED      12-2031', minus + 644, 82);
    g.fillStyle = '#6d737e';
    g.fillRect(minus + 40, h / 6 - 3, plus - minus - 110, 3);
    g.restore();
  }
  return canvas;
};

/** The star board of the LED from the front, 2 × 2 cm: white lacquer, copper under it, the signs of the poles. */
export const board = () => {
  const s = 1024;
  const { canvas, g } = canvasOf(s, s);
  const m = s / 2;
  const k = s / 2; // px in a cm
  g.fillStyle = '#e9e8e2';
  g.fillRect(0, 0, s, s);
  // copper paths shine through the lacquer
  g.fillStyle = '#d9d5c6';
  for (const y of [-1, 1]) {
    g.beginPath();
    g.arc(m, m, 0.86 * k, y > 0 ? 0.25 : Math.PI + 0.25, y > 0 ? Math.PI - 0.25 : -0.25);
    g.lineTo(m - 0.2 * k, m + y * 0.18 * k);
    g.lineTo(m + 0.2 * k, m + y * 0.18 * k);
    g.fill();
  }
  g.strokeStyle = '#bdb9ab';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(m, m, 0.4 * k, 0, 7);
  g.stroke();
  // canvas up = +y of the board; the solder places
  for (const [y, sign] of /** @type {[number, string][]} */ ([
    [-0.52, '−'],
    [0.52, '+'],
  ])) {
    g.fillStyle = '#c9ccce';
    g.beginPath();
    g.arc(m, m + y * k, 0.16 * k, 0, 7);
    g.fill();
    g.fillStyle = '#23262c';
    g.font = `900 ${0.26 * k}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(sign, m + 0.33 * k, m + y * k + 4);
  }
  g.fillStyle = '#4b5058';
  g.font = `700 ${0.085 * k}px system-ui, sans-serif`;
  g.fillText('3 V  LED', m - 0.5 * k, m - 0.12 * k);
  g.fillText('5000 K', m + 0.52 * k, m + 0.16 * k);
  return canvas;
};

/** The driver: left half = the side with the parts, right half = the side of the battery. 1.6 cm each. */
export const driverBoard = () => {
  const s = 1024;
  const { canvas, g } = canvasOf(s * 2, s);
  const k = s / 1.6;
  g.fillStyle = '#0d4a2c';
  g.fillRect(0, 0, s * 2, s);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const rnd = random(19);
  for (const side of [0, 1]) {
    g.save();
    g.translate(s * (side + 0.5), s / 2);
    // paths under the lacquer
    g.strokeStyle = '#176a40';
    for (let i = 0; i < 26; i++) {
      const a = rnd() * 7;
      const [r0, r1] = [0.2 + rnd() * 0.2, 0.45 + rnd() * 0.28];
      const b = a + (rnd() - 0.5) * 0.9;
      g.lineWidth = 8 + rnd() * 16;
      g.beginPath();
      g.moveTo(Math.cos(a) * r0 * k, Math.sin(a) * r0 * k);
      g.lineTo(Math.cos(a) * (r0 + r1) * 0.5 * k, Math.sin(a) * (r0 + r1) * 0.5 * k);
      g.lineTo(Math.cos(b) * r1 * k, Math.sin(b) * r1 * k);
      g.stroke();
      g.fillStyle = '#c9a24a';
      g.beginPath();
      g.arc(Math.cos(b) * r1 * k, Math.sin(b) * r1 * k, 9, 0, 7);
      g.fill();
      g.fillStyle = '#0a2015';
      g.beginPath();
      g.arc(Math.cos(b) * r1 * k, Math.sin(b) * r1 * k, 4.5, 0, 7);
      g.fill();
    }
    g.strokeStyle = '#d8ac4e';
    g.lineWidth = 0.1 * k;
    g.beginPath();
    g.arc(0, 0, 0.74 * k, 0, 7);
    g.stroke();
    if (side) {
      g.fillStyle = '#d8ac4e';
      g.beginPath();
      g.arc(0, 0, 0.34 * k, 0, 7);
      g.fill();
    }
    g.fillStyle = '#e9efe9';
    g.font = `700 ${0.075 * k}px system-ui, sans-serif`;
    g.textAlign = 'center';
    if (side) g.fillText('BAT +', 0, 0.5 * k);
    else {
      g.fillText('LED +', 0.02 * k, 0.56 * k);
      g.fillText('LED −', 0.02 * k, -0.52 * k);
    }
    g.restore();
  }
  return canvas;
};
