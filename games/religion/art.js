// Drawings for «El arca de Noé» (Religión Católica 3.º, temas 1–3): task pictures (`art`, 160 × 120 «stickers» with a warm dark
// outline on a soft tinted tile), the label scene `belen` (the stable at night: the Niño, María, José, the star, the angel, the
// shepherds, the Magos, the mula and the buey) and the hub hero — Noah's ark on a calm sea: every passed station boards one pair of
// animals (elephants, lions, sheep, giraffes, bears, rabbits, pigs, parrots); with all eight the rain stops, a rainbow and the dove
// with the olive branch appear. Plain SVG, our own drawings; no faces of real people. No DOM at load time (unit tests load it in a vm).
// window.REArt = { art(key), scene(name), hero(), has(key), keys() }
// @ts-check
'use strict';

window.REArt = /** @type {ExamArt} */ (
  (() => {
    const NS = 'http://www.w3.org/2000/svg';
    let uidN = 0;
    const uid = () => `re${++uidN}`;
    const svgEl = (/** @type {string} */ viewBox, inner = '', cls = 'art-svg') => {
      const el = document.createElementNS(NS, 'svg');
      el.setAttribute('viewBox', viewBox);
      el.setAttribute('class', cls);
      el.setAttribute('aria-hidden', 'true');
      el.setAttribute('focusable', 'false');
      el.innerHTML = inner;
      return el;
    };
    const at = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s, /** @type {string} */ inner, flip = false) =>
      `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">${inner}</g>`;
    const f = (/** @type {number} */ n) => n.toFixed(1);

    // The outline every sticker shares: a warm near-black, round joins.
    const K = '#33261f';
    const ol = (w = 2.2) => `stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
    const OL = ol();
    const THIN = ol(1.4);

    // Palette: a calm sea, ark wood, warm sand, a soft night.
    const SEA = ['#8fd0dc', '#5fb3c9', '#3f97b3', '#2f7f9e'];
    const WOOD = '#b9773f';
    const WOOD_D = '#8f5528';
    const GOLD = '#ffd23f';
    const SKIN = ['#f2c9a0', '#e0ae84', '#c98e5e', '#8a5a3a'];

    // ---------------- Shared bits ----------------
    const TINT = {
      sky: '#dcf0f6',
      sea: '#d8eeee',
      sand: '#fbecd2',
      gold: '#fbefc4',
      lilac: '#ece3f5',
      rose: '#fbe3e1',
      green: '#e2efcf',
      stone: '#ebe6dc',
    };
    /** A soft tile: tint, a light in the middle, the object's shadow on the floor. */
    const tile = (/** @type {string} */ tint, shadow = 46) =>
      `<rect width="160" height="120" rx="16" fill="${tint}"/><circle cx="80" cy="54" r="52" fill="#fff" opacity=".5"/>
       ${shadow ? `<ellipse cx="80" cy="104" rx="${shadow}" ry="6" fill="${K}" opacity=".1"/>` : ''}`;
    const skyTile = (/** @type {string} */ u, top = '#bfe3f2', bottom = '#f1f9f6') =>
      `<defs><linearGradient id="${u}sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
       <rect width="160" height="120" rx="16" fill="url(#${u}sk)"/>`;
    const nightTile = (/** @type {string} */ u, w = 160, h = 120, rx = 16) =>
      `<defs><linearGradient id="${u}nt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e2a58"/><stop offset="1" stop-color="#4b4f8a"/></linearGradient></defs>
       <rect width="${w}" height="${h}" rx="${rx}" fill="url(#${u}nt)"/>`;
    const dots = (/** @type {number[][]} */ pts, c = '#fff') =>
      `<g fill="${c}">${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1 : 1.6}" opacity=".85"/>`).join('')}</g>`;
    /** A wavy line from x 0 to w at height y (bumps `a` high, `s` long). */
    const waveD = (/** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ s, /** @type {number} */ w) => {
      let d = `M0 ${y}`;
      for (let x = 0; x < w; x += s) d += `q${s / 4} ${-a} ${s / 2} 0q${s / 4} ${a} ${s / 2} 0`;
      return d;
    };
    /** Water from a wavy line down to the bottom. */
    const water = (/** @type {number} */ y, /** @type {string} */ c, a = 4, s = 32, w = 160, h = 120) =>
      `<path d="${waveD(y, a, s, w)}V${h}H0Z" fill="${c}"/><path d="${waveD(y, a, s, w)}" stroke="#fff" stroke-opacity=".35" stroke-width="1.6" fill="none"/>`;
    const sun = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) =>
      `<circle cx="${x}" cy="${y}" r="${r * 1.55}" fill="#ffe08a" opacity=".45"/><circle cx="${x}" cy="${y}" r="${r}" fill="#ffcc3e"/>`;
    const cloud = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s, c = '#fff') =>
      at(x, y, s, `<path d="M-24 0Q-28 -11 -16 -13Q-12 -24 0 -20Q10 -27 19 -16Q30 -16 28 0Z" fill="${c}" fill-opacity=".95"/>`);
    const sparkle = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s, c = '#fff') =>
      `<path d="M${x} ${y - s}L${x + s * 0.25} ${y - s * 0.25}L${x + s} ${y}L${x + s * 0.25} ${y + s * 0.25}L${x} ${y + s}L${x - s * 0.25} ${y + s * 0.25}L${x - s} ${y}L${x - s * 0.25} ${y - s * 0.25}Z" fill="${c}"/>`;
    const rain = (/** @type {number[][]} */ pts, len = 9, c = '#5f8fb0') =>
      `<g stroke="${c}" stroke-width="2.2" stroke-linecap="round">${pts.map(([x, y]) => `<path d="M${x} ${y}l-3 ${len}"/>`).join('')}</g>`;
    /** The Bethlehem star: four points, the lower one long, a smaller cross behind. */
    const bigStar = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ R) => {
      const q = R * 0.2;
      const pt = (/** @type {number[][]} */ p) => `M${p.map(([a, b]) => `${f(x + a)} ${f(y + b)}`).join('L')}Z`;
      const main = pt([
        [0, -R],
        [q, -q],
        [R, 0],
        [q, q],
        [0, R * 1.9],
        [-q, q],
        [-R, 0],
        [-q, -q],
      ]);
      const d = R * 0.5;
      const back = pt([
        [d, -d],
        [q * 0.6, 0],
        [d, d],
        [0, q * 0.6],
        [-d, d],
        [-q * 0.6, 0],
        [-d, -d],
        [0, -q * 0.6],
      ]);
      return `<circle cx="${x}" cy="${y}" r="${R * 1.5}" fill="${GOLD}" opacity=".22"/><circle cx="${x}" cy="${y}" r="${R * 0.9}" fill="${GOLD}" opacity=".3"/>
        <path d="${back}" fill="#fff1b0" ${ol(1.2)}/><path d="${main}" fill="${GOLD}" ${ol(1.6)}/>`;
    };
    const flame = (/** @type {number} */ x, /** @type {number} */ y, s = 1) =>
      at(
        x,
        y,
        s,
        `<circle cy="-6" r="9" fill="#ffd56a" opacity=".35"/><path d="M0 -15Q6 -7 4 -2Q2 2 0 2Q-2 2 -4 -2Q-6 -7 0 -15Z" fill="#ff9a2e" ${ol(1.2)}/><path d="M0 -9Q2.6 -4 1.6 -1.6Q0 0 -1.6 -1.6Q-2.6 -4 0 -9Z" fill="#ffe27a"/>`,
      );
    const heart = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s, c = '#e8453c', w = 2.2) =>
      at(x, y, s, `<path d="M0 12Q-20 -2 -16 -12Q-12 -20 0 -12Q12 -20 16 -12Q20 -2 0 12Z" fill="${c}" ${ol(w / s)}/>`);
    const leaf = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ deg, c = '#6faf45', s = 1) =>
      `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${s})"><path d="M0 0Q7 -8 18 -3Q10 6 0 0Z" fill="${c}" ${THIN}/></g>`;
    const olive = (/** @type {number} */ x, /** @type {number} */ y, s = 1) =>
      at(
        x,
        y,
        s,
        `<path d="M0 0Q8 2 18 0" stroke="#7a5a2a" stroke-width="1.8" fill="none" stroke-linecap="round"/>${leaf(4, 1, -40, '#8cb04a', 0.6)}${leaf(9, 1, 30, '#7aa23e', 0.6)}${leaf(13, 0, -30, '#8cb04a', 0.55)}`,
      );

    // ---------------- Animals (heads at 0,0 unless noted) ----------------
    const eyes = (/** @type {number} */ dx, /** @type {number} */ y, r = 1.6) =>
      `<circle cx="${-dx}" cy="${y}" r="${r}" fill="${K}"/><circle cx="${dx}" cy="${y}" r="${r}" fill="${K}"/>`;
    const cheeks = (/** @type {number} */ dx, /** @type {number} */ y, r = 2) =>
      `<circle cx="${-dx}" cy="${y}" r="${r}" fill="#f08a7a" opacity=".45"/><circle cx="${dx}" cy="${y}" r="${r}" fill="#f08a7a" opacity=".45"/>`;
    const elephant = `<ellipse cx="-13" cy="-1" rx="9" ry="11" fill="#a3afbd" ${OL}/><ellipse cx="13" cy="-1" rx="9" ry="11" fill="#a3afbd" ${OL}/>
      <ellipse cx="-13" cy="0" rx="4.6" ry="6.6" fill="#e9b9be" opacity=".7"/><ellipse cx="13" cy="0" rx="4.6" ry="6.6" fill="#e9b9be" opacity=".7"/>
      <circle r="11" fill="#bac4d0" ${OL}/><path d="M0 3Q0 13 5 17" stroke="${K}" stroke-width="7.4" fill="none" stroke-linecap="round"/>
      <path d="M0 3Q0 13 5 17" stroke="#bac4d0" stroke-width="4.4" fill="none" stroke-linecap="round"/>${eyes(4.4, -2)}${cheeks(7, 3)}`;
    const lion = `<g fill="#d9792e" ${THIN}>${Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2;
      return `<circle cx="${f(Math.cos(a) * 10)}" cy="${f(Math.sin(a) * 10)}" r="5.4"/>`;
    }).join(
      '',
    )}</g><circle r="11" fill="#d9792e"/><circle cx="-6" cy="-6.4" r="3" fill="#f4c25a" ${THIN}/><circle cx="6" cy="-6.4" r="3" fill="#f4c25a" ${THIN}/>
      <circle r="8.4" fill="#f4c25a" ${OL}/><ellipse cy="3.6" rx="4.4" ry="3.2" fill="#fbe2a6"/><path d="M-1.8 1.8H1.8L0 3.6Z" fill="${K}" ${ol(1)}/>${eyes(3.4, -1.6, 1.4)}`;
    const bear = `<circle cx="-7.6" cy="-7.6" r="4.4" fill="#8a5a36" ${OL}/><circle cx="7.6" cy="-7.6" r="4.4" fill="#8a5a36" ${OL}/><circle cx="-7.6" cy="-7.6" r="2" fill="#d9a77a"/><circle cx="7.6" cy="-7.6" r="2" fill="#d9a77a"/>
      <circle r="10" fill="#9a6a40" ${OL}/><ellipse cy="3.6" rx="5" ry="3.8" fill="#e2c09a" ${THIN}/><ellipse cy="2.2" rx="2" ry="1.4" fill="${K}"/>${eyes(4, -2, 1.5)}`;
    const pig = `<path d="M-9 -5L-12 -14L-3 -9Z" fill="#f2a3b0" ${OL}/><path d="M9 -5L12 -14L3 -9Z" fill="#f2a3b0" ${OL}/><circle r="9.6" fill="#f7bcc6" ${OL}/>
      <ellipse cy="3" rx="4.6" ry="3.4" fill="#ef8fa0" ${THIN}/><circle cx="-1.6" cy="3" r="1" fill="${K}"/><circle cx="1.6" cy="3" r="1" fill="${K}"/>${eyes(4, -2.4, 1.4)}${cheeks(7, 2.6, 1.6)}`;
    const sheep = `<g fill="#fff" ${THIN}>${Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      return `<circle cx="${f(Math.cos(a) * 6.6)}" cy="${f(Math.sin(a) * 6.6 - 1)}" r="4"/>`;
    }).join(
      '',
    )}</g><circle cy="-1" r="7" fill="#fff"/><ellipse cx="-7" cy="1" rx="3.4" ry="1.8" fill="#5a4a42" ${ol(1)}/><ellipse cx="7" cy="1" rx="3.4" ry="1.8" fill="#5a4a42" ${ol(1)}/>
      <ellipse cy="2" rx="5" ry="6" fill="#5a4a42" ${THIN}/><circle cx="-2" cy="1" r="1.3" fill="#fff"/><circle cx="2" cy="1" r="1.3" fill="#fff"/>`;
    const rabbit = `<ellipse cx="-3.4" cy="-12" rx="2.8" ry="7.4" fill="#f3eee8" ${THIN}/><ellipse cx="3.4" cy="-12" rx="2.8" ry="7.4" fill="#f3eee8" ${THIN}/>
      <ellipse cx="-3.4" cy="-12" rx="1.2" ry="5" fill="#f2b4bf"/><ellipse cx="3.4" cy="-12" rx="1.2" ry="5" fill="#f2b4bf"/>
      <circle r="7.2" fill="#f3eee8" ${OL}/><ellipse cy="2" rx="1.4" ry="1" fill="#e98a9c"/>${eyes(2.8, -1, 1.2)}${cheeks(4.8, 2, 1.4)}`;
    const giraffe = `<path d="M-4.6 4L-5.6 70H5.6L4.6 4Z" fill="#f2c14e" ${OL}/><g fill="#c97a2e"><circle cx="-1" cy="16" r="2.6"/><circle cx="2" cy="28" r="2.2"/><circle cx="-2" cy="40" r="2.6"/><circle cx="1.6" cy="52" r="2.2"/></g>
      <path d="M-3 -6L-4 -14M3 -6L4 -14" stroke="${K}" stroke-width="2.2" stroke-linecap="round"/><circle cx="-4" cy="-14" r="1.9" fill="#a8652e"/><circle cx="4" cy="-14" r="1.9" fill="#a8652e"/>
      <path d="M-7 -4L-14 -7L-8 -1Z M7 -4L14 -7L8 -1Z" fill="#f2c14e" ${THIN}/><ellipse rx="8" ry="7.6" fill="#f2c14e" ${OL}/><ellipse cy="4.4" rx="5.4" ry="3.8" fill="#e8b06a" ${THIN}/>
      <circle cx="-1.6" cy="4" r=".9" fill="${K}"/><circle cx="1.6" cy="4" r=".9" fill="${K}"/>${eyes(3.4, -2, 1.3)}`;
    // Perched at the feet (0,0).
    const parrot = `<path d="M-1 -2L-5 12L1 8L3 12Z" fill="#f2c14e" ${THIN}/><ellipse cy="-9" rx="5.6" ry="8.4" fill="#e8453c" ${OL}/>
      <path d="M1 -14Q7 -8 3 0Q-1 -4 1 -14Z" fill="#2f7fc0" ${THIN}/><circle cy="-19" r="5" fill="#e8453c" ${OL}/>
      <path d="M-4 -20Q-9 -19 -7 -15Q-5 -17 -3.6 -17Z" fill="#ffd23f" ${ol(1.1)}/><circle cx="-1.4" cy="-20.6" r="1.1" fill="${K}"/><path d="M-2 0V3M2 0V3" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/>`;
    // Flying, the olive branch in the beak; centre at 0,0 (about 50 wide).
    const dove = `<path d="M-6 -4Q-22 -26 -10 -36Q-2 -22 4 -8Z" fill="#e6edf3" ${OL}/>
      <path d="M-22 2L-36 -6Q-34 2 -38 8L-34 10L-20 8Z" fill="#fff" ${OL}/><path d="M-34 -2L-24 4M-35 6L-23 6" stroke="#c9d6e2" stroke-width="1.2"/>
      <path d="M-24 4Q-12 -8 6 -6Q14 -14 22 -10Q28 -6 24 0Q18 4 16 6Q6 14 -8 12Q-18 10 -24 4Z" fill="#fff" ${OL}/>
      <path d="M-4 -4Q-4 -30 18 -40Q16 -22 8 -6Z" fill="#fff" ${OL}/><path d="M2 -8Q4 -22 12 -30M6 -6Q10 -16 14 -22" stroke="#c9d6e2" stroke-width="1.3" fill="none" stroke-linecap="round"/>
      <circle cx="18" cy="-6" r="1.5" fill="${K}"/><path d="M24 -5L31 -2.6L24 0Z" fill="#f2a33a" ${ol(1)}/>${olive(29, -1.6, 0.9)}`;

    // ---------------- Noah's ark (hero coordinates: 360 wide, deck at y 188, waterline ~236) ----------------
    // Pair order = station order: 0 elephants, 1 lions, 2 sheep, 3 giraffes, 4 bears, 5 rabbits, 6 pigs, 7 parrots.
    /** @type {((u: string) => string)[]} */
    const PAIRS = [
      () => `${at(50, 166, 1, elephant)}${at(80, 168, 0.92, elephant, true)}`,
      () => `${at(288, 166, 1, lion)}${at(316, 168, 0.95, lion, true)}`,
      () => `${at(148, 152, 0.92, sheep)}${at(165, 153, 0.86, sheep, true)}`,
      () => `${at(160, 64, 1, giraffe)}${at(196, 56, 1, giraffe, true)}`,
      () => `${at(104, 167, 1, bear)}${at(122, 169, 0.9, bear, true)}`,
      () => `${at(196, 154, 0.94, rabbit)}${at(212, 155, 0.88, rabbit, true)}`,
      () => `${at(240, 168, 0.95, pig)}${at(260, 167, 1, pig, true)}`,
      () => `${at(206, 103, 1, parrot)}${at(224, 114, 0.95, parrot, true)}`,
    ];
    const WIN = [
      [138, 134],
      [186, 134],
    ];
    /** The whole ark; `pair(i)` draws the i-th pair (or '' for none) in its layer. */
    const ark = (/** @type {string} */ u, /** @type {(i: number) => string} */ pair) => {
      const posts = Array.from({ length: 15 }, (_, i) => `M${40 + i * 20} 176V188`).join('');
      return `<defs>${WIN.map(([x, y], i) => `<clipPath id="${u}w${i}"><rect x="${x}" y="${y}" width="38" height="28" rx="5"/></clipPath>`).join('')}</defs>
        ${pair(3)}
        <rect x="126" y="118" width="108" height="72" fill="#ebc991" ${OL}/>
        <path d="M128 134H232M128 148H232M128 162H232M128 176H232" stroke="#c99f62" stroke-width="1.6"/>
        ${WIN.map(
          (
            [x, y],
            i,
          ) => `<rect x="${x}" y="${y}" width="38" height="28" rx="5" fill="#4a3222"/><g clip-path="url(#${u}w${i})">${pair(i ? 5 : 2)}</g>
          <rect x="${x}" y="${y}" width="38" height="28" rx="5" fill="none" ${OL}/><path d="M${x - 3} ${y + 28}H${x + 41}" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M${x - 2} ${y + 28}H${x + 40}" stroke="#d9a066" stroke-width="3" stroke-linecap="round"/>`,
        ).join('')}
        <path d="M114 128L180 84L246 128Z" fill="#d0613f" ${OL}/><path d="M136 114H224M156 100H204" stroke="#a8462c" stroke-width="2"/>
        ${pair(7)}
        ${pair(0)}${pair(4)}${pair(6)}${pair(1)}
        <path d="M30 176H330" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M30 176H330" stroke="#d9a066" stroke-width="3.6" stroke-linecap="round"/>
        <path d="${posts}" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="${posts}" stroke="#d9a066" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M16 164Q28 186 46 188H314Q332 186 344 164Q340 220 304 240H56Q20 220 16 164Z" fill="${WOOD}" ${OL}/>
        <path d="M22 186Q36 196 56 198H304Q324 196 338 186" stroke="${WOOD_D}" stroke-width="5" fill="none"/>
        <path d="M30 210Q60 218 80 218H280Q300 218 330 210M44 228H316" stroke="${WOOD_D}" stroke-width="1.8" fill="none" opacity=".8"/>
        <g fill="#5a3a22" ${THIN}>${[92, 140, 220, 268].map((x) => `<circle cx="${x}" cy="208" r="5"/>`).join('')}</g>
        <path d="M30 172Q36 182 46 186" stroke="#fff" stroke-opacity=".25" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    };
    /** Places the ark (360 wide, centre x 180) with its centre at x `cx`, shifted down by `y`, scaled by `s`. */
    const arkAt = (/** @type {number} */ cx, /** @type {number} */ y, /** @type {number} */ s, /** @type {string} */ inner) =>
      `<g transform="translate(${f(cx - 180 * s)} ${y}) scale(${s})">${inner}</g>`;
    const rainbow = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ r, w = 10) =>
      ['#ef6b5b', '#f59c4a', '#f7cf4a', '#7cc46a', '#5aa6dc', '#9a7bd0']
        .map(
          (c, i) =>
            `<path d="M${f(cx - r + i * w)} ${cy}A${f(r - i * w)} ${f(r - i * w)} 0 0 1 ${f(cx + r - i * w)} ${cy}" stroke="${c}" stroke-width="${w + 0.6}" fill="none"/>`,
        )
        .join('');

    // ---------------- The Christmas figures (feet at 0,0) ----------------
    /** A head at 0,0 (radius 11): `back` behind it (hair, veil), `front` over it; eyes closed in a calm smile. */
    const head = (/** @type {string} */ skin, back = '', front = '') =>
      `${back}<circle r="11" fill="${skin}" ${OL}/>${front}
       <path d="M-6.4 1.4q2.2 -2.2 4.4 0M2 1.4q2.2 -2.2 4.4 0" stroke="${K}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
       ${cheeks(6.6, 5, 2.2)}<path d="M-2.6 6q2.6 2 5.2 0" stroke="${K}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
    const BLUE = '#4f7fc4';
    // María, kneeling, hands together, a blue mantle.
    const maria = () =>
      `<path d="M-26 0Q-30 -38 -12 -56Q0 -62 12 -56Q28 -38 28 0Z" fill="${BLUE}" ${OL}/><path d="M-11 -50Q0 -44 11 -50L9 -6Q0 -2 -9 -6Z" fill="#f4ede0" ${THIN}/>
       <path d="M-6 -30L0 -42L6 -30Q0 -26 -6 -30Z" fill="${SKIN[1]}" ${THIN}/>
       ${at(0, -64, 1, head(SKIN[1], `<path d="M-15 2Q-17 -16 0 -17Q17 -16 15 2L19 20H-19Z" fill="${BLUE}" ${OL}/>`, `<path d="M-12 -2Q-13 -15 0 -15Q13 -15 12 -2Q7 -9 0 -9Q-7 -9 -12 -2Z" fill="#f4ede0" ${THIN}/>`))}`;
    // José, standing with his staff, a short beard.
    const jose = () =>
      `<path d="M24 -100V0" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M24 -100V0" stroke="#8a5a2e" stroke-width="4" stroke-linecap="round"/>
       <path d="M-21 0L-16 -68Q0 -76 16 -68L21 0Z" fill="#b07a46" ${OL}/><path d="M-14 -66L16 -10L20 0H8L-16 -44Z" fill="#7f9a5a" ${THIN}/>
       <path d="M12 -56Q22 -54 22 -46" stroke="${K}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M12 -56Q22 -54 22 -46" stroke="#b07a46" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="23" cy="-46" r="4" fill="${SKIN[2]}" ${THIN}/>
       ${at(0, -82, 1, head(SKIN[2], `<path d="M-12 -1Q-14 -15 0 -15Q14 -15 12 -1L13 8H-13Z" fill="#5a3a22" ${OL}/>`, `<path d="M-11 -2Q-12 -13 0 -13Q12 -13 11 -2Q6 -8 0 -8Q-6 -8 -11 -2Z" fill="#5a3a22"/><path d="M-9 4Q-9 15 0 16Q9 15 9 4Q5 9 0 9Q-5 9 -9 4Z" fill="#5a3a22" ${THIN}/>`))}`;
    // The Niño in the manger (manger top at y -14).
    const manger = () =>
      `<path d="M-26 8L-36 26M26 8L36 26M-20 8L-8 26M20 8L8 26" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M-26 8L-36 26M26 8L36 26M-20 8L-8 26M20 8L8 26" stroke="#8a5226" stroke-width="3" stroke-linecap="round"/>
       <path d="M-36 -14H36L27 8H-27Z" fill="#a8652e" ${OL}/><path d="M-32 -4H32" stroke="#7a4520" stroke-width="2"/>
       <path d="M-36 -14l5 -6 4 5 5 -7 4 6 5 -6 4 6 5 -7 4 6 5 -6 4 6 5 -6 4 5 4 3Z" fill="#f2c14e" ${THIN}/>
       <circle cx="-12" cy="-24" r="12" fill="${GOLD}" opacity=".55"/><ellipse cx="3" cy="-20" rx="17" ry="8.4" fill="#fbf7ee" ${OL}/>
       <path d="M-2 -27Q2 -20 -2 -13M6 -27Q10 -20 6 -13" stroke="#d9cdb8" stroke-width="1.6" fill="none"/>
       <circle cx="-12" cy="-22" r="7" fill="${SKIN[0]}" ${OL}/><path d="M-15.6 -22q1.4 -1.4 2.8 0M-11 -22q1.4 -1.4 2.8 0" stroke="${K}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
       <circle cx="-16" cy="-19" r="1.4" fill="#f08a7a" opacity=".5"/><circle cx="-8" cy="-19" r="1.4" fill="#f08a7a" opacity=".5"/>`;
    // An angel, flying (centre at 0,0): golden wings, white robe, halo.
    const angel = () =>
      `<path d="M-6 -14Q-40 -44 -46 -14Q-34 -16 -30 -4Q-20 -12 -6 -4Z" fill="#fff6d6" ${OL}/><path d="M6 -14Q40 -44 46 -14Q34 -16 30 -4Q20 -12 6 -4Z" fill="#fff6d6" ${OL}/>
       <path d="M-30 -22Q-24 -18 -18 -12M30 -22Q24 -18 18 -12" stroke="#e8c45a" stroke-width="1.6" fill="none" stroke-linecap="round"/>
       <path d="M-12 -14Q0 -20 12 -14L22 26Q0 34 -22 26Z" fill="#fbf7ee" ${OL}/><path d="M-21 22Q0 30 21 22" stroke="${GOLD}" stroke-width="3" fill="none"/>
       <path d="M-10 -8L-22 -24M10 -8L22 -24" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M-10 -8L-22 -24M10 -8L22 -24" stroke="#fbf7ee" stroke-width="4" stroke-linecap="round"/>
       <circle cx="-23" cy="-26" r="3.6" fill="${SKIN[0]}" ${THIN}/><circle cx="23" cy="-26" r="3.6" fill="${SKIN[0]}" ${THIN}/>
       <ellipse cx="0" cy="-42" rx="11" ry="3.4" fill="none" stroke="${GOLD}" stroke-width="3"/>
       ${at(0, -26, 1, head(SKIN[0], `<path d="M-13 2Q-16 -15 0 -15Q16 -15 13 2Q15 8 10 9Q12 0 0 -2Q-12 0 -10 9Q-15 8 -13 2Z" fill="#f2c14e" ${THIN}/>`, `<path d="M-11 -3Q-11 -13 0 -13Q11 -13 11 -3Q6 -8 0 -6Q-6 -8 -11 -3Z" fill="#f2c14e"/>`))}`;
    // A shepherd with a crook, a sheepskin vest and a striped head cloth.
    const shepherd = (skin = SKIN[1], robe = '#9a6a3a', cloth = '#d9a441') =>
      `<path d="M-24 0V-92Q-24 -104 -14 -104Q-4 -104 -4 -94" stroke="${K}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-24 0V-92Q-24 -104 -14 -104Q-4 -104 -4 -94" stroke="#8a5a2e" stroke-width="4" fill="none" stroke-linecap="round"/>
       <path d="M-19 0L-15 -66Q0 -74 15 -66L19 0Z" fill="${robe}" ${OL}/><path d="M-15 -64Q0 -70 15 -64L13 -30Q0 -26 -13 -30Z" fill="#f4ede0" ${THIN}/>
       <g fill="#e4dccd">${[
         [-8, -54],
         [4, -58],
         [8, -44],
         [-6, -40],
         [0, -48],
       ]
         .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`)
         .join('')}</g>
       <path d="M-12 -52L-23 -44" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M-12 -52L-23 -44" stroke="${robe}" stroke-width="4" stroke-linecap="round"/><circle cx="-24" cy="-44" r="4" fill="${skin}" ${THIN}/>
       ${at(0, -80, 1, head(skin, `<path d="M-14 -2Q-16 -17 0 -17Q16 -17 14 -2L16 14H-16Z" fill="${cloth}" ${OL}/>`, `<path d="M-13 -3Q-13 -15 0 -15Q13 -15 13 -3Q7 -9 0 -9Q-7 -9 -13 -3Z" fill="${cloth}" ${THIN}/><path d="M-13 -4Q0 -11 13 -4" stroke="#fbf4e4" stroke-width="2" fill="none"/>`))}`;
    // A whole sheep standing (feet at 0,0), facing left.
    const lamb = (s = 1) =>
      at(
        0,
        0,
        s,
        `<path d="M-10 -6V0M10 -6V0M-4 -6V0M4 -6V0" stroke="${K}" stroke-width="3" stroke-linecap="round"/>
         <g fill="#fff" ${THIN}>${[
           [-12, -14],
           [-4, -18],
           [6, -18],
           [14, -13],
           [8, -8],
           [-4, -8],
           [-12, -8],
         ]
           .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7"/>`)
           .join('')}</g>
         <ellipse cx="0" cy="-13" rx="14" ry="7" fill="#fff"/><ellipse cx="-20" cy="-16" rx="6" ry="7" fill="#5a4a42" ${THIN}/><ellipse cx="-25" cy="-18" rx="3.6" ry="1.8" fill="#5a4a42" ${ol(1)}/>
         <circle cx="-21" cy="-17" r="1.1" fill="#fff"/>`,
      );
    // One of the Magos: a crown, a long robe, a gift in the hands.
    const king = (
      /** @type {string} */ skin,
      /** @type {string} */ robe,
      /** @type {string} */ cape,
      /** @type {string} */ hair,
      beard = true,
      gift = 'box',
    ) =>
      `<path d="M-22 0L-17 -66Q0 -74 17 -66L22 0Z" fill="${robe}" ${OL}/><path d="M-17 -64Q-28 -30 -24 0H-12Q-14 -40 -8 -64Z" fill="${cape}" ${THIN}/><path d="M17 -64Q28 -30 24 0H12Q14 -40 8 -64Z" fill="${cape}" ${THIN}/>
       <path d="M-20 -4H20" stroke="${GOLD}" stroke-width="3"/>
       ${gift === 'box' ? `<rect x="-9" y="-50" width="18" height="15" rx="2" fill="#e8453c" ${OL}/><path d="M0 -50V-35M-9 -43H9" stroke="${GOLD}" stroke-width="2.4"/>` : gift === 'jar' ? `<path d="M-7 -36Q-10 -46 -5 -50H5Q10 -46 7 -36Z" fill="${GOLD}" ${OL}/><rect x="-4" y="-55" width="8" height="5" rx="1.6" fill="#d9a441" ${THIN}/>` : `<path d="M-8 -38H8L5 -50H-5Z" fill="#c9d3dc" ${OL}/><path d="M-5 -50Q0 -58 5 -50" fill="#c9d3dc" ${THIN}/><circle cy="-56" r="2" fill="${GOLD}" ${ol(1)}/>`}
       <circle cx="-10" cy="-40" r="3.6" fill="${skin}" ${THIN}/><circle cx="10" cy="-40" r="3.6" fill="${skin}" ${THIN}/>
       ${at(0, -80, 1, head(skin, `<path d="M-12 -2Q-14 -14 0 -14Q14 -14 12 -2L12 4H-12Z" fill="${hair}" ${THIN}/>`, `${beard ? `<path d="M-9 4Q-9 15 0 16Q9 15 9 4Q5 9 0 9Q-5 9 -9 4Z" fill="${hair}" ${THIN}/>` : ''}<path d="M-11 -8L-12 -22L-6 -15L0 -24L6 -15L12 -22L11 -8Z" fill="${GOLD}" ${OL}/><circle cy="-12" r="1.8" fill="#e8453c"/>`))}`;
    const MAGOS = [
      () => king(SKIN[0], '#8d5bb8', '#c44a6a', '#f4f1ea', true, 'box'),
      () => king(SKIN[1], '#2f8f7a', '#e0a23a', '#7a4a26', true, 'jar'),
      () => king(SKIN[3], '#d0613f', '#3f6fb0', '#2a1e18', false, 'pot'),
    ];
    // The ox and the mule: heads peeking over the straw at the back of the stable (head centre at 0,0).
    const ox = `<path d="M-12 -8Q-24 -12 -24 -22Q-18 -14 -10 -14M12 -8Q24 -12 24 -22Q18 -14 10 -14" fill="#f1e6cf" ${OL}/>
      <ellipse cx="-14" cy="-2" rx="6" ry="3.4" fill="#8a5232" ${THIN}/><ellipse cx="14" cy="-2" rx="6" ry="3.4" fill="#8a5232" ${THIN}/>
      <path d="M-11 -12Q0 -18 11 -12L10 8Q0 14 -10 8Z" fill="#a8683e" ${OL}/><ellipse cy="10" rx="9" ry="6.4" fill="#e3b69a" ${OL}/>
      <circle cx="-3" cy="10" r="1.2" fill="${K}"/><circle cx="3" cy="10" r="1.2" fill="${K}"/>${eyes(5, -2, 1.5)}`;
    const mule = `<ellipse cx="-7" cy="-17" rx="3.4" ry="10" fill="#8f8478" transform="rotate(-16 -7 -17)" ${OL}/><ellipse cx="7" cy="-17" rx="3.4" ry="10" fill="#8f8478" transform="rotate(16 7 -17)" ${OL}/>
      <path d="M-9 -10Q0 -14 9 -10L8 8Q0 12 -8 8Z" fill="#9d9286" ${OL}/><ellipse cy="10" rx="7.4" ry="5.6" fill="#d9d0c4" ${OL}/>
      <path d="M-2 -13Q2 -18 6 -12" stroke="#4a3a32" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="-2.4" cy="10" r="1" fill="${K}"/><circle cx="2.4" cy="10" r="1" fill="${K}"/>${eyes(4.4, -2, 1.4)}`;
    /** The stable (600 × 400 scene coordinates): back wall with a warm light, posts, a straw roof; `inside` goes on the wall. */
    const stable = (/** @type {string} */ u, inside = '') =>
      `<defs><radialGradient id="${u}gl" cx=".5" cy=".62" r=".6"><stop offset="0" stop-color="#ffe7a8"/><stop offset=".55" stop-color="#e9b46a"/><stop offset="1" stop-color="#9a6438"/></radialGradient></defs>
       <rect x="198" y="146" width="204" height="186" fill="url(#${u}gl)" ${OL}/>
       <path d="M198 196H402M198 252H232M368 252H402" stroke="#8a5a32" stroke-width="2" opacity=".5"/>
       ${inside}
       <path d="M194 140V334M406 140V334" stroke="${K}" stroke-width="14" stroke-linecap="round"/><path d="M194 140V334M406 140V334" stroke="#7a4a26" stroke-width="9" stroke-linecap="round"/>
       <path d="M168 162L300 94L432 162L420 170L300 110L180 170Z" fill="#d9a441" ${OL}/>
       <path d="M200 146L196 158M232 130L228 144M268 112L264 126M332 112L336 126M368 130L372 144M400 146L404 158" stroke="#a8742a" stroke-width="2" stroke-linecap="round"/>
       <path d="M200 330Q300 316 400 330V336H200Z" fill="#f2c14e" ${THIN}/>`;

    // ---------------- Stickers (160 × 120) ----------------
    /** @type {Record<string, { tint?: string, draw: (u: string) => string }>} */
    const ART = {
      // ---- Noé ----
      arca: {
        draw: (u) =>
          `${skyTile(u)}${sun(132, 24, 9)}${cloud(34, 26, 0.7)}<rect y="84" width="160" height="36" fill="${SEA[0]}"/>
           ${arkAt(
             80,
             -2,
             0.44,
             ark(u, (i) => (i === 0 || i === 3 || i === 1 ? PAIRS[i](u) : '')),
           )}
           ${water(98, SEA[1], 3, 32)}${water(108, SEA[2], 3, 40)}`,
      },
      diluvio: {
        draw: (u) =>
          `${skyTile(u, '#7d8ea3', '#b8c6d2')}${cloud(40, 26, 1.3, '#5f6f84')}${cloud(118, 20, 1.5, '#6c7c90')}${cloud(80, 34, 1.1, '#56667a')}
           ${rain(
             [
               [16, 44],
               [30, 56],
               [46, 46],
               [62, 60],
               [78, 48],
               [94, 58],
               [110, 44],
               [126, 56],
               [142, 46],
               [22, 70],
               [54, 74],
               [100, 72],
               [134, 70],
             ],
             10,
             '#e9f2f8',
           )}
           ${arkAt(
             80,
             19,
             0.3,
             ark(u, () => ''),
           )}
           ${water(86, SEA[2], 6, 26)}${water(98, SEA[3], 6, 32)}${water(110, '#1f5f7a', 5, 28)}`,
      },
      paloma: {
        draw: (u) =>
          `${skyTile(u, '#cfe9f5', '#fbf6e6')}${sun(122, 30, 10)}${cloud(36, 92, 0.9)}${cloud(126, 96, 0.7)}${at(80, 72, 1.35, dove)}`,
      },
      arcoiris: {
        draw: (u) =>
          `${skyTile(u, '#bfe3f2', '#f3fbf6')}${rainbow(80, 100, 66, 8)}${cloud(24, 98, 1)}${cloud(136, 98, 1)}
           ${sparkle(30, 30, 5, '#fff')}${sparkle(130, 26, 4, '#fff')}<rect y="104" width="160" height="16" fill="${SEA[1]}"/>${water(104, SEA[1], 2.4, 32)}`,
      },
      // ---- Moisés ----
      tablas: {
        tint: TINT.stone,
        draw: () => {
          const tab = (/** @type {number} */ x, /** @type {string[]} */ nums) =>
            `<path d="M${x} 100V36Q${x} 16 ${x + 22} 16Q${x + 44} 16 ${x + 44} 36V100Z" fill="#d7d0c2" ${OL}/>
             <path d="M${x + 6} 96V38Q${x + 6} 22 ${x + 22} 22" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none" stroke-linecap="round"/>
             ${nums.map((n, i) => `<text x="${x + 22}" y="${42 + i * 13}" text-anchor="middle" font-family="Georgia,serif" font-size="11" font-weight="700" fill="#6b5f50">${n}</text>`).join('')}`;
          return `${tab(30, ['I', 'II', 'III', 'IV', 'V'])}${tab(86, ['VI', 'VII', 'VIII', 'IX', 'X'])}${sparkle(24, 20, 5, '#fff')}${sparkle(138, 16, 4, '#fff')}`;
        },
      },
      'monte-sinai': {
        draw: (u) =>
          `${skyTile(u, '#f7dcae', '#fbf1dc')}
           <g stroke="${GOLD}" stroke-width="3" stroke-linecap="round" opacity=".85">${[-70, -50, -30, -110, -130, -150]
             .map((deg) => {
               const a = (deg * Math.PI) / 180;
               return `<path d="M${f(84 + Math.cos(a) * 18)} ${f(26 + Math.sin(a) * 18)}L${f(84 + Math.cos(a) * 30)} ${f(26 + Math.sin(a) * 30)}"/>`;
             })
             .join('')}</g>
           <path d="M0 120V102L40 66L58 76L84 28L120 80L136 72L160 96V120Z" fill="#c08a52" ${OL}/>
           <path d="M84 28L74 50L82 46L88 54L94 44ZM84 28L104 58L96 60" fill="#a06a3a"/><path d="M58 76L66 92M120 80L112 96" stroke="#a06a3a" stroke-width="2"/>
           ${cloud(84, 34, 1.2, '#fff')}${cloud(64, 40, 0.7, '#fff')}
           <path d="M0 108Q50 100 90 106T160 104V120H0Z" fill="#e6c48a"/>`,
      },
      // ---- La vocación, el compromiso ----
      llamada: {
        draw: (u) =>
          `${skyTile(u, '#cfe9f5', '#fbf3e0')}<path d="M54 0H106L120 120H40Z" fill="#fff3c4" opacity=".7"/>
           ${cloud(80, 18, 1.1)}
           <g fill="none" stroke="#f2a33a" stroke-width="3" stroke-linecap="round">${[24, 34, 44].map((r) => `<path d="M${80 - r} ${70 - r * 0.2}A${r} ${r} 0 0 1 ${80 + r} ${70 - r * 0.2}" opacity="${f(1.1 - r / 50)}"/>`).join('')}</g>
           ${heart(80, 78, 1.2)}<path d="M70 72Q72 66 78 66" stroke="#fff" stroke-opacity=".6" stroke-width="2.4" fill="none" stroke-linecap="round"/>
           ${sparkle(36, 52, 4, GOLD)}${sparkle(126, 50, 5, GOLD)}`,
      },
      bautismo: {
        tint: TINT.sea,
        draw: () =>
          `<path d="M44 82H116Q114 104 80 104Q46 104 44 82Z" fill="#cfc8bb" ${OL}/><ellipse cx="80" cy="82" rx="36" ry="7" fill="#9fd6e4" ${OL}/>
           <path d="M66 104L62 112H98L94 104" fill="#bdb5a6" ${OL}/>
           <g fill="#5fb3c9" ${ol(1)}>${[
             [78, 58],
             [86, 66],
             [74, 70],
           ]
             .map(([x, y]) => `<path d="M${x} ${y - 5}Q${x + 4} ${y + 1} ${x} ${y + 3}Q${x - 4} ${y + 1} ${x} ${y - 5}Z"/>`)
             .join('')}</g>
           ${at(
             92,
             36,
             1,
             `<g transform="rotate(150)"><path d="M0 14L-22 -8Q-20 -22 0 -24Q20 -22 22 -8Z" fill="#fbe3cf" ${OL}/>
               <path d="M0 12L-14 -18M0 12L-5 -22M0 12L5 -22M0 12L14 -18" stroke="#e2a47c" stroke-width="1.8" stroke-linecap="round"/>
               <path d="M-6 14H6L4 20H-4Z" fill="#f2c9a8" ${THIN}/></g>`,
           )}${sparkle(124, 70, 4, '#fff')}`,
      },
      corazon: {
        tint: TINT.rose,
        draw: () =>
          `${heart(80, 58, 2.4)}<path d="M58 44Q62 34 72 36" stroke="#fff" stroke-opacity=".6" stroke-width="4" fill="none" stroke-linecap="round"/>
           ${sparkle(30, 30, 6, '#f2a33a')}${sparkle(130, 34, 5, '#f2a33a')}${sparkle(124, 92, 4, '#f2a33a')}`,
      },
      manos: {
        tint: TINT.gold,
        draw: () =>
          `<path d="M2 86L46 62L56 80L14 104Z" fill="#4f7fc4" ${OL}/><path d="M158 86L114 62L104 80L146 104Z" fill="#e8823a" ${OL}/>
           <path d="M46 62Q62 54 76 58L98 66Q104 70 98 74L86 76Q90 84 82 88L62 90Q54 88 54 80Z" fill="${SKIN[0]}" ${OL}/>
           <path d="M114 62Q96 52 78 60Q70 64 74 68L94 70L104 80Z" fill="${SKIN[2]}" ${OL}/>
           <path d="M72 66Q76 74 72 80M80 68Q84 76 80 82M88 70Q92 76 88 82" stroke="${K}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
           <path d="M94 70Q100 64 96 60" stroke="${K}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
           ${heart(80, 26, 0.7)}${sparkle(52, 30, 4, '#f2a33a')}${sparkle(110, 28, 4, '#f2a33a')}`,
      },
      // ---- El Adviento ----
      vela: {
        tint: TINT.lilac,
        draw: () =>
          `<ellipse cx="80" cy="100" rx="30" ry="7" fill="#d9a441" ${OL}/><rect x="68" y="44" width="24" height="56" rx="4" fill="#8d5bb8" ${OL}/>
           <path d="M72 50V94" stroke="#fff" stroke-opacity=".3" stroke-width="4" stroke-linecap="round"/><path d="M80 44V38" stroke="${K}" stroke-width="2"/>
           ${flame(80, 38, 1.6)}${leaf(52, 96, -160, '#4f8f3a', 1.1)}${leaf(108, 96, -20, '#4f8f3a', 1.1)}
           <circle cx="54" cy="100" r="3" fill="#e8453c" ${THIN}/><circle cx="106" cy="100" r="3" fill="#e8453c" ${THIN}/>`,
      },
      'corona-adviento': {
        tint: TINT.lilac,
        draw: () => {
          const candle = (/** @type {number} */ x, /** @type {number} */ y) =>
            `<rect x="${x - 6}" y="${y - 34}" width="12" height="34" rx="3" fill="#e8453c" ${OL}/><path d="M${x - 2} ${y - 30}V${y - 6}" stroke="#fff" stroke-opacity=".35" stroke-width="2.4" stroke-linecap="round"/><path d="M${x} ${y - 34}V${y - 38}" stroke="${K}" stroke-width="1.6"/>${flame(x, y - 38, 0.9)}`;
          const ring = Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2;
            return leaf(
              Math.round(80 + Math.cos(a) * 44),
              Math.round(84 + Math.sin(a) * 15),
              Math.round((a * 180) / Math.PI + 90),
              i % 2 ? '#4f8f3a' : '#6faf45',
              1.15,
            );
          }).join('');
          const berries = [
            [44, 80],
            [62, 96],
            [98, 96],
            [116, 82],
            [80, 70],
          ]
            .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#e8453c" ${THIN}/>`)
            .join('');
          const flowers = [
            [52, 92],
            [108, 92],
          ]
            .map(
              ([x, y]) =>
                `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((d) => `<ellipse rx="2.4" ry="4" transform="rotate(${d}) translate(0 -3.6)" fill="#fff"/>`).join('')}<circle r="2" fill="${GOLD}"/></g>`,
            )
            .join('');
          return `<ellipse cx="80" cy="86" rx="50" ry="17" fill="#3f7a2e" ${OL}/><ellipse cx="80" cy="84" rx="30" ry="8" fill="#fbf3e6"/>
            ${candle(54, 80)}${candle(106, 80)}${ring}${candle(66, 96)}${candle(94, 96)}${berries}${flowers}`;
        },
      },
      'calendario-adviento': {
        tint: TINT.green,
        draw: () => {
          const cells = Array.from({ length: 24 }, (_, i) => {
            const x = 30 + (i % 6) * 17.6;
            const y = 34 + Math.floor(i / 6) * 16;
            const open = i < 3;
            return `<rect x="${f(x)}" y="${y}" width="15" height="13.4" rx="2.4" fill="${open ? '#fff6d6' : i === 23 ? GOLD : '#fbf4e4'}" ${ol(1)}/>
              ${open ? sparkle(x + 7.5, y + 6.7, 4.6, '#f2a33a') : `<text x="${f(x + 7.5)}" y="${y + 10.4}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="8.4" font-weight="800" fill="${K}">${i + 1}</text>`}`;
          }).join('');
          return `<path d="M22 102V30L80 10L138 30V102Z" fill="#c8413a" ${OL}/><path d="M22 30L80 10L138 30" stroke="${GOLD}" stroke-width="3" fill="none"/>
            ${cells}<circle cx="80" cy="22" r="4" fill="${GOLD}" ${THIN}/>`;
        },
      },
      // ---- La Navidad ----
      estrella: {
        draw: (u) =>
          `${nightTile(u)}${dots([
            [16, 18],
            [40, 12],
            [132, 16],
            [146, 40],
            [24, 52],
            [120, 56],
            [60, 30],
            [104, 22],
          ])}
           ${bigStar(80, 38, 22)}
           <path d="M30 120V106L56 96L80 104L104 96L130 106V120Z" fill="#2a2f5c"/><path d="M66 112L80 102L94 112V120H66Z" fill="#3a3e70" ${ol(1.2)}/>`,
      },
      angel: {
        draw: (u) =>
          `${skyTile(u, '#d9cff0', '#fbf4ea')}${cloud(30, 100, 1)}${cloud(132, 104, 0.9)}${at(80, 66, 1.18, angel())}
           ${sparkle(28, 30, 5, GOLD)}${sparkle(134, 36, 4, GOLD)}`,
      },
      pastor: {
        draw: (u) =>
          `${skyTile(u, '#cfe9f5', '#eef8ec')}<path d="M0 88Q40 74 80 82T160 78V120H0Z" fill="#9fc77a"/><path d="M0 102Q60 94 160 100V120H0Z" fill="#86bb5c"/>
           ${at(66, 110, 0.82, shepherd())}${at(118, 108, 1.15, lamb())}`,
      },
      magos: {
        draw: (u) =>
          `${nightTile(u)}${dots([
            [18, 16],
            [44, 26],
            [140, 14],
            [120, 30],
            [70, 12],
          ])}${bigStar(132, 20, 9)}
           <path d="M0 102Q80 92 160 102V120H0Z" fill="#c9a774"/>
           ${at(36, 112, 0.7, MAGOS[0]())}${at(80, 112, 0.74, MAGOS[1]())}${at(124, 112, 0.7, MAGOS[2]())}`,
      },
      belen: {
        draw: (u) =>
          `${nightTile(u)}${dots([
            [14, 16],
            [30, 40],
            [140, 18],
            [146, 50],
            [120, 10],
          ])}
           <path d="M0 102Q80 94 160 102V120H0Z" fill="#c9a774"/>
           ${at(80, 76, 0.38, `<g transform="translate(-300 -230)">${stable(u, `${at(262, 206, 1, mule)}${at(338, 204, 1, ox)}`)}${at(244, 326, 1, maria())}${at(300, 318, 1, manger())}${at(358, 330, 1, jose())}</g>`)}
           ${bigStar(80, 10, 7)}`,
      },
      villancico: {
        tint: TINT.gold,
        draw: () =>
          `<path d="M24 92L80 84L136 92V40L80 32L24 40Z" fill="#fbf7ee" ${OL}/><path d="M80 32V84" stroke="${K}" stroke-width="2"/>
           <g stroke="#b9a98f" stroke-width="1.2">${[48, 56, 64, 72].map((y) => `<path d="M32 ${y}L72 ${y - 3}M88 ${y - 3}L128 ${y}"/>`).join('')}</g>
           <g fill="${K}"><ellipse cx="44" cy="62" rx="3.6" ry="2.8"/><ellipse cx="58" cy="56" rx="3.6" ry="2.8"/><ellipse cx="100" cy="58" rx="3.6" ry="2.8"/><ellipse cx="116" cy="64" rx="3.6" ry="2.8"/></g>
           <path d="M47 62V48M61 56V44M103 58V46M119 64V50" stroke="${K}" stroke-width="1.6"/>
           <g fill="#c8413a"><text x="30" y="26" font-size="20" font-weight="900">♪</text><text x="118" y="24" font-size="18" font-weight="900">♫</text></g>
           ${at(132, 92, 1, `<circle r="16" fill="#e9c78f" ${OL}/><circle r="11" fill="#fbecd2" ${THIN}/><g fill="${GOLD}" ${ol(1)}>${[0, 60, 120, 180, 240, 300].map((d) => `<circle cx="${f(Math.cos((d * Math.PI) / 180) * 13.6)}" cy="${f(Math.sin((d * Math.PI) / 180) * 13.6)}" r="2.6"/>`).join('')}</g>`)}`,
      },
      tarjeta: {
        tint: TINT.rose,
        draw: () =>
          `<rect x="22" y="40" width="70" height="52" rx="4" fill="#f4ede0" ${OL}/><path d="M22 40L57 70L92 40" fill="none" ${THIN}/>
           <path d="M66 100L72 20L134 26L128 106Z" fill="#fff" ${OL}/><path d="M74 30L126 34L121 98L70 94Z" fill="#2f7f6a" opacity=".12"/>
           <path d="M100 38L84 70H94L80 92H120L106 70H116Z" fill="#3f8a4a" ${OL}/><rect x="96" y="92" width="8" height="8" fill="#8a5226" ${THIN}/>
           ${sparkle(100, 34, 6, GOLD)}<g fill="#e8453c"><circle cx="92" cy="66" r="2.4"/><circle cx="108" cy="80" r="2.4"/><circle cx="96" cy="84" r="2.4"/></g>
           <g fill="${GOLD}"><circle cx="104" cy="58" r="2"/><circle cx="90" cy="78" r="2"/><circle cx="114" cy="88" r="2"/></g>`,
      },
      donar: {
        tint: TINT.sand,
        draw: () =>
          `${at(50, 42, 1, bear)}<circle cx="106" cy="38" r="13" fill="#4f7fc4" ${OL}/><path d="M94 34Q106 30 118 38M100 26Q104 38 100 50" stroke="#fff" stroke-width="2.4" fill="none"/>
           <circle cx="76" cy="44" r="9" fill="#e8453c" ${OL}/><path d="M76 35Q78 30 82 30" stroke="${K}" stroke-width="2" fill="none"/>${leaf(77, 34, -40, '#6faf45', 0.6)}
           <rect x="118" y="44" width="16" height="22" rx="3" fill="#f2c14e" ${OL}/><path d="M118 52H134" stroke="${K}" stroke-width="1.4"/>
           <path d="M28 54H132L124 104H36Z" fill="#d9a066" ${OL}/><path d="M28 54L16 42M132 54L144 42" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/>
           <path d="M28 54L18 44L22 40L32 52M132 54L142 44L138 40L128 52" fill="#c98a50" ${THIN}/>${heart(80, 78, 0.9)}`,
      },
      iglesia: {
        draw: (u) =>
          `${skyTile(u, '#cfe9f5', '#f6f8ee')}${cloud(30, 30, 0.8)}<path d="M0 100Q80 92 160 100V120H0Z" fill="#9fc77a"/>
           <path d="M44 104V58H116V104Z" fill="#f4ede0" ${OL}/><path d="M38 60L80 34L122 60Z" fill="#c4553a" ${OL}/>
           <path d="M66 104V42H94V104Z" fill="#fbf7ee" ${OL}/><path d="M62 44L80 22L98 44Z" fill="#c4553a" ${OL}/>
           <path d="M80 22V8M74 13H86" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M80 22V8M74 13H86" stroke="${GOLD}" stroke-width="2.6" stroke-linecap="round"/>
           <circle cx="80" cy="56" r="6" fill="#9fd0f0" ${THIN}/><path d="M72 104V84Q80 74 88 84V104Z" fill="#8a5226" ${THIN}/>
           <rect x="52" y="70" width="8" height="14" rx="4" fill="#9fd0f0" ${THIN}/><rect x="100" y="70" width="8" height="14" rx="4" fill="#9fd0f0" ${THIN}/>
           <path d="M136 104V82" stroke="${K}" stroke-width="3"/><circle cx="136" cy="76" r="12" fill="#5e9e3a" ${OL}/>`,
      },
    };

    const art = (/** @type {string} */ key) => {
      const a = key ? ART[key] : null;
      if (!a) return null;
      const u = uid();
      return svgEl('0 0 160 120', `${a.tint ? tile(a.tint) : ''}${a.draw(u)}`, 'art-svg re-art');
    };

    // ---------------- Label scene: el belén (600 × 400) ----------------
    // Light dotted leaders (the sky is dark); data-ld lets index.html hide the leaders of spots a task does not ask.
    const leader = (
      /** @type {string} */ id,
      /** @type {number} */ x1,
      /** @type {number} */ y1,
      /** @type {number} */ x2,
      /** @type {number} */ y2,
    ) =>
      `<g data-ld="${id}"><path d="M${x1} ${y1}L${x2} ${y2}" stroke="${K}" stroke-opacity=".45" stroke-width="5" stroke-linecap="round"/>
        <path d="M${x1} ${y1}L${x2} ${y2}" stroke="#fffbe8" stroke-width="2.6" stroke-dasharray="1 6" stroke-linecap="round"/>
        <circle cx="${x2}" cy="${y2}" r="6.5" fill="#2f7f9e" stroke="${GOLD}" stroke-width="3"/></g>`;
    /** @type {Record<string, () => ExamScene>} */
    const SCENES = {
      belen() {
        const u = uid();
        const stars = dots([
          [30, 90],
          [70, 70],
          [210, 30],
          [250, 60],
          [380, 24],
          [410, 70],
          [560, 90],
          [590, 60],
          [20, 160],
          [580, 170],
          [180, 80],
          [440, 110],
        ]);
        const inner = `${nightTile(u, 600, 400, 0)}${stars}
          <path d="M0 250Q90 214 180 236Q300 200 420 232Q510 212 600 240V400H0Z" fill="#33406e"/>
          <path d="M0 300Q150 284 300 296T600 290V400H0Z" fill="#c9a774"/><path d="M0 344Q200 330 600 346V400H0Z" fill="#b8935e"/>
          ${stable(u, `${at(262, 206, 1, mule)}${at(338, 204, 1, ox)}`)}
          ${at(244, 326, 1, maria())}${at(300, 318, 1, manger())}${at(358, 330, 1, jose())}
          ${bigStar(300, 48, 20)}
          ${at(130, 116, 0.95, angel())}
          ${at(150, 344, 0.62, lamb())}${at(48, 348, 0.9, shepherd())}${at(108, 346, 0.86, shepherd(SKIN[2], '#7f9a5a', '#c8413a'))}${at(172, 352, 0.5, lamb(), true)}
          ${at(466, 346, 0.86, MAGOS[0]())}${at(516, 342, 0.9, MAGOS[1]())}${at(566, 346, 0.86, MAGOS[2]())}`;
        const spots = [
          { id: 'angel', x: 84, y: 32, w: 112, at: [130, 126] },
          { id: 'estrella', x: 474, y: 32, w: 120, at: [322, 48] },
          { id: 'mula-buey', x: 524, y: 134, w: 120, at: [300, 204] },
          { id: 'pastores', x: 62, y: 376, w: 112, at: [108, 302] },
          { id: 'maria', x: 182, y: 376, w: 112, at: [238, 294] },
          { id: 'nino', x: 300, y: 376, w: 112, at: [308, 300] },
          { id: 'jose', x: 418, y: 376, w: 112, at: [354, 292] },
          { id: 'magos', x: 538, y: 376, w: 112, at: [516, 304] },
        ];
        const lines = spots.map((s) => leader(s.id, s.x, s.y, s.at[0], s.at[1])).join('');
        const el = svgEl(
          '0 0 600 400',
          `<defs><clipPath id="${u}fr"><rect width="600" height="400" rx="18"/></clipPath></defs><g clip-path="url(#${u}fr)">${inner}</g>
           <rect x="1" y="1" width="598" height="398" rx="17" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="2"/>${lines}`,
          'scene-svg re-scene',
        );
        return {
          el,
          box: /** @type {[number, number]} */ ([600, 400]),
          spots: spots.map(({ id, x, y, w }) => ({ id, x, y, w })),
          cls: 're-scene',
        };
      },
    };
    const scene = (/** @type {string} */ name) => (SCENES[name] ? SCENES[name]() : null);

    // ---------------- Hub hero: the ark on a calm sea ----------------
    // Count based: the n-th pair boards once n stations are passed (2+ stars); the others wait as pale shapes (.re-sk).
    const passedCount = () => {
      const unit = window.RE_CONTENT;
      const st = (unit && KF.gameData(unit.slug)?.st) || {};
      return (unit?.stations || []).filter((s) => (Number(st[s.id]?.stars) || 0) >= 2).length;
    };
    const hero = () => {
      const u = uid();
      const n = passedCount();
      const total = window.RE_CONTENT?.stations?.length || PAIRS.length;
      const all = n >= Math.min(total, PAIRS.length);
      const pair = (/** @type {number} */ i) =>
        n > i
          ? `<g class="re-pair is-on" data-pair="${i}">${PAIRS[i](u)}</g>`
          : `<g class="re-pair re-sk${i === 2 || i === 5 ? ' in-win' : ''}" data-pair="${i}">${PAIRS[i](u)}</g>`;
      const sky = all
        ? `${sun(318, 50, 18)}${rainbow(180, 236, 178, 11)}${cloud(28, 226, 1.3)}${cloud(334, 224, 1.3)}${cloud(250, 40, 0.7)}`
        : `${cloud(84, 54, 1.4, '#c3ced8')}${cloud(268, 44, 1.6, '#cbd5de')}${
            n < 4
              ? rain(
                  [
                    [64, 70],
                    [84, 74],
                    [104, 68],
                    [248, 64],
                    [270, 70],
                    [292, 64],
                  ],
                  8,
                  '#9fb7c8',
                )
              : ''
          }`;
      const inner = `<defs><clipPath id="${u}fr"><rect x="4" y="4" width="352" height="292" rx="30"/></clipPath>
          <linearGradient id="${u}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${all ? '#a9dcf2' : '#c9dce6'}"/><stop offset="1" stop-color="#f1f8f4"/></linearGradient></defs>
        <rect x="4" y="4" width="352" height="292" rx="30" fill="#f4f1e2"/>
        <g clip-path="url(#${u}fr)">
          <rect width="360" height="300" fill="url(#${u}sky)"/>${sky}
          <rect y="214" width="360" height="86" fill="${SEA[0]}"/>
          <g class="re-boat">${ark(u, pair)}</g>
          ${all ? `<g class="re-dove">${at(74, 74, 1.25, dove)}</g>${sparkle(130, 40, 6, '#fff')}${sparkle(40, 130, 5, '#fff')}` : ''}
          ${water(232, SEA[1], 4, 40, 360, 300)}${water(254, SEA[2], 4, 48, 360, 300)}${water(276, SEA[3], 3, 36, 360, 300)}
        </g>
        <rect x="4" y="4" width="352" height="292" rx="30" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="2"/>`;
      const el = svgEl('0 0 360 300', inner, `hero-svg re-hero${all ? ' is-all' : ''}`);
      el.dataset.passed = String(n);
      return el;
    };

    const keys = () => Object.keys(ART);

    return {
      art,
      scene,
      hero,
      keys,
      has: (/** @type {string} */ key) => !!key && key in ART,
    };
  })()
);
