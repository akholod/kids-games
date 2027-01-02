// Surfaces computed once at the start by the graphics card itself: turned metal, blasted metal, dirt, the facets of the mirror, wood, leather,
// and the wall with its tools as a flat relief (colour, slope, height, shade). Nothing is downloaded.
// Packing of a «slope» picture: r g = slope of the surface, b = roughness (0.5 = as the material says), a = height or a mask.
// @ts-check

import { wallThings } from './props.js';

const NOISE = /* glsl */ `
uint wkHash(uvec2 q) { q = 1103515245u * ((q >> 1u) ^ q.yx); return 1103515245u * (q.x ^ (q.y >> 3u)); }
float rnd(vec2 p, float seed) { return float(wkHash(uvec2(ivec2(p) + ivec2(4096)) + uvec2(uint(seed) * 7919u, uint(seed) * 104729u)) & 0xffffffu) / 16777215.0; }
/* smooth noise that repeats after «per» cells */
float vn(vec2 p, vec2 per, float seed) {
  vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 a = mod(i, per), b = mod(i + 1.0, per);
  return mix(mix(rnd(a, seed), rnd(vec2(b.x, a.y), seed), f.x), mix(rnd(vec2(a.x, b.y), seed), rnd(b, seed), f.x), f.y);
}
float fbm(vec2 p, vec2 per, float seed) {
  float s = 0.0, k = 0.5;
  for (int i = 0; i < 5; i++) { s += k * vn(p, per, seed + float(i)); p *= 2.0; per *= 2.0; k *= 0.5; }
  return s / 0.97;
}
/* thin straight scratches: depth 0 … 1 */
float scratches(vec2 uv, float seed, int count, float width, float along) {
  float s = 0.0;
  for (int i = 0; i < 90; i++) {
    if (i >= count) break;
    vec2 at = vec2(rnd(vec2(float(i), 1.0), seed), rnd(vec2(float(i), 2.0), seed));
    float a = (rnd(vec2(float(i), 3.0), seed) - 0.5) * 3.1416 * along + (along < 1.0 ? 1.5708 : 0.0);
    float l = 0.03 + 0.2 * pow(rnd(vec2(float(i), 4.0), seed), 2.0);
    vec2 d = uv - at; d -= floor(d + 0.5);
    vec2 w = vec2(cos(a), sin(a));
    float x = dot(d, w), y = dot(d, vec2(-w.y, w.x)) + x * x * (rnd(vec2(float(i), 5.0), seed) - 0.5) * 1.4;
    float k = (1.0 - smoothstep(width * 0.3, width, abs(y))) * (1.0 - smoothstep(l * 0.6, l, abs(x)));
    s = max(s, k * (0.35 + 0.65 * rnd(vec2(float(i), 6.0), seed)));
  }
  return s;
}
/* oak: p in cm, x along the grain. rgb = colour (linear), a = height */
vec4 oak(vec2 p, vec2 per, float seed) {
  float far = fbm(p * vec2(0.05, 0.35), per * vec2(0.05, 0.35), seed);
  float mid = rnd(vec2(seed, 3.0), 5.0) * 2.4 - 1.2;
  float y = p.y + (far - 0.5) * 2.6 + (vn(p * vec2(0.1, 0.2), per * vec2(0.1, 0.2), seed + 9.0) - 0.5) * 3.4;
  float ring = sqrt(pow(y - mid, 2.0) + 0.6) * 2.6 + far * 1.5;
  float r = fract(ring);
  float late = smoothstep(0.15, 0.85, r) * (1.0 - smoothstep(0.9, 1.0, r));
  float fibre = fbm(p * vec2(0.8, 28.0), per * vec2(0.8, 28.0), seed + 3.0);
  float hair = vn(p * vec2(2.0, 90.0), per * vec2(2.0, 90.0), seed + 5.0);
  float pore = smoothstep(0.7, 0.86, vn(p * vec2(2.2, 44.0), per * vec2(2.2, 44.0), seed + 7.0)) * (0.35 + 0.65 * (1.0 - late));
  float tone = 0.3 * late + 0.42 * (fibre - 0.5) + 0.2 * (hair - 0.5) + 0.42 * (far - 0.5);
  vec3 c = mix(vec3(0.53, 0.305, 0.142), vec3(0.25, 0.115, 0.043), clamp(tone + 0.28, 0.0, 1.0));
  c *= 1.0 - 0.55 * pore;
  return vec4(c, 0.5 + 0.14 * (fibre - 0.5) - 0.42 * pore - 0.1 * late);
}`;

const FLAT = `varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }`;
/** A picture of slopes from the heights in `tall` (channel `from`); `steep` in texture lengths, `rest` = roughness, mask (h = the height). */
const SLOPES = (/** @type {string} */ from) => `uniform sampler2D tall;
  float T(ivec2 p) { ivec2 s = textureSize(tall, 0); return texelFetch(tall, (p + s) % s, 0).${from}; }`;
const slopes = (/** @type {string} */ steep, /** @type {string} */ rest) => `
  ivec2 p = ivec2(gl_FragCoord.xy); float h = T(p);
  vec2 n = -vec2(T(p + ivec2(1, 0)) - T(p - ivec2(1, 0)), T(p + ivec2(0, 1)) - T(p - ivec2(0, 1))) * vec2(textureSize(tall, 0)) * ${steep} * 0.5;
  n /= sqrt(1.0 + dot(n, n));
  gl_FragColor = vec4(n * 0.5 + 0.5, ${rest});`;

/** @param {any} THREE @param {any} renderer @param {number} sharp anisotropy @param {() => Promise<any>} settle waits until the card has done its work:
 * one big job after another would leave it busy long after the page looks ready */
export const makeBakery = (THREE, renderer, sharp, settle) => {
  let small = false; // half the size for a weak card: a quarter of the work and of the memory
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1));
  sheet.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(sheet);
  const target = (
    /** @type {number} */ w,
    /** @type {number} */ h,
    /** @type {{ srgb?: boolean, repeat?: boolean, mip?: boolean, depth?: boolean, fine?: boolean }} */ {
      srgb = false,
      repeat = true,
      mip = true,
      depth = false,
      fine = false,
    } = {},
  ) => {
    const t = new THREE.WebGLRenderTarget(w, h, {
      depthBuffer: depth,
      type: fine ? THREE.HalfFloatType : THREE.UnsignedByteType,
      generateMipmaps: mip,
      minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      colorSpace: srgb ? THREE.SRGBColorSpace : '',
      anisotropy: sharp,
    });
    t.texture.wrapS = t.texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    return t;
  };
  /** @type {any[]} */
  const targets = [];
  const inkOf = (/** @type {string} */ body, /** @type {string} */ main, uniforms = {}) =>
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: FLAT,
      fragmentShader: `precision highp int; varying vec2 at; ${NOISE}\n${body}\nvoid main() { ${main} }`,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
  /** Paints a picture in some strips, so that no single job keeps the card busy for long.
   * @param {any} to @param {string} body @param {string} main @param {any} [uniforms] @param {number} [strips] */
  const paint = async (to, body, main, uniforms = {}, strips = 1) => {
    sheet.material = inkOf(body, main, uniforms);
    const { material } = sheet;
    const mips = to.texture.generateMipmaps;
    for (let i = 0; i < strips; i++) {
      const [y0, y1] = [Math.round((to.height * i) / strips), Math.round((to.height * (i + 1)) / strips)];
      to.scissorTest = strips > 1;
      to.scissor.set(0, y0, to.width, y1 - y0);
      // the smaller copies are made once, after the last strip (the first one makes room for them)
      to.texture.generateMipmaps = mips && (i === 0 || i === strips - 1);
      renderer.setRenderTarget(to);
      sheet.material = material;
      renderer.render(scene, eye);
      renderer.setRenderTarget(null);
      await settle();
    }
    to.scissorTest = false;
    material.dispose();
  };
  /** Heights first, then the slopes from them: every height is computed once, not five times.
   * @param {any} to @param {string} body with `float H(vec2)` @param {string} steep @param {string} rest */
  const relief = async (to, body, steep, rest) => {
    const tall = target(to.width, to.height, { mip: false, fine: true });
    await paint(tall, body, 'gl_FragColor = vec4(H(at), 0.0, 0.0, 1.0);');
    await paint(to, SLOPES('r'), slopes(steep, rest), { tall: { value: tall.texture } });
    tall.dispose();
  };
  /** The same pictures are painted again when the graphics card was lost. @type {(() => Promise<any>)[]} */
  const jobs = [];
  const make = (/** @type {any} */ to, /** @type {() => Promise<any>} */ job) => {
    targets.push(to);
    jobs.push(job);
    return to.texture;
  };

  // ---- Metal ----
  const g = target(1024, 1024);
  const GRIME = `
      float smear = fbm(at * 3.0 + 0.6 * vec2(fbm(at * 5.0, vec2(5.0), 3.0), fbm(at * 5.0, vec2(5.0), 8.0)), vec2(3.0), 1.0);
      float wear = fbm(at * vec2(9.0, 9.0), vec2(9.0), 21.0);
      float grain = vn(at * 256.0, vec2(256.0), 31.0);
      gl_FragColor = vec4(smoothstep(0.25, 0.75, smear), smoothstep(0.2, 0.8, wear), grain, scratches(at, 41.0, 70, 0.0016, 1.0));`;
  const grime = make(g, () => paint(g, '', GRIME));
  // u goes along the axis, the marks of the cutter go around
  const t = target(1024, 1024);
  const turned = make(t, () =>
    relief(
      t,
      `float H(vec2 p) {
        float bend = (vn(p * vec2(2.0, 3.0), vec2(2.0, 3.0), 5.0) - 0.5) * 0.004;
        float u = p.x + bend;
        float s = vn(vec2(u * 70.0, p.y * 2.0), vec2(70.0, 2.0), 1.0) * 0.5 + vn(vec2(u * 190.0, p.y * 3.0), vec2(190.0, 3.0), 2.0) * 0.32 + vn(vec2(u * 420.0, p.y * 5.0), vec2(420.0, 5.0), 3.0) * 0.18;
        return s * 0.0016 - scratches(p, 11.0, 46, 0.0018, 0.35) * 0.0011 - scratches(p, 13.0, 26, 0.0014, 1.0) * 0.001;
      }`,
      '1.0',
      '0.36 + 0.28 * vn(vec2(at.x * 48.0, at.y * 3.0), vec2(48.0, 3.0), 6.0) + 0.2 * scratches(at, 11.0, 46, 0.003, 0.35), 1.0',
    ),
  );
  const s = target(1024, 1024);
  const satin = make(s, () =>
    relief(
      s,
      `float H(vec2 p) {
        return vn(p * 190.0, vec2(190.0), 1.0) * 0.00062 + vn(p * 84.0, vec2(84.0), 2.0) * 0.0007 - scratches(p, 17.0, 30, 0.0015, 1.0) * 0.0012;
      }`,
      '1.0',
      '0.42 + 0.16 * vn(at * 60.0, vec2(60.0), 4.0) + 0.24 * scratches(at, 17.0, 30, 0.0028, 1.0), 1.0',
    ),
  );
  const k = target(256, 256);
  const knurl = make(k, () =>
    relief(
      k,
      `float cut(float s) { return min(1.0, abs(fract(s) * 2.0 - 1.0) * 1.22); }
      float H(vec2 p) { float a = cut(p.x + p.y), b = cut(p.x - p.y); float m = min(a, b); return min(m, 0.86) + 0.02 * vn(p * 40.0, vec2(40.0), 1.0); }`,
      '0.3',
      '0.5 + 0.12 * vn(at * 24.0, vec2(24.0), 2.0), clamp(h, 0.0, 1.0)',
    ),
  );
  // two rows of facets, the second one half a step aside; every facet is a shallow pillow
  const f = target(512, 512);
  const facets = make(f, () =>
    paint(
      f,
      `vec3 facet(vec2 p) {
        float row = floor(p.x * 2.0); vec2 q = vec2(fract(p.x * 2.0), fract(p.y + row * 0.5));
        vec2 c = q * 2.0 - 1.0; vec2 cell = vec2(row, floor(p.y + row * 0.5));
        vec2 edge = smoothstep(vec2(1.0), vec2(0.9), abs(c));
        return vec3(c * 0.25 * mix(0.3, 1.0, min(edge.x, edge.y)), min(edge.x, edge.y));
      }`,
      `vec3 q = facet(at); gl_FragColor = vec4(q.xy * 0.5 + 0.5, 0.46 + 0.1 * (1.0 - q.z), q.z);`,
    ),
  );

  // ---- Wood: four boards on 24 cm ----
  const BOARD = `
    vec4 bench(vec2 p) {
      vec2 cm = p * 24.0; float board = floor(p.y * 4.0); float y = fract(p.y * 4.0);
      vec4 c = oak(vec2(cm.x + rnd(vec2(board, 1.0), 3.0) * 24.0, y * 6.0), vec2(24.0, 6.0), 20.0 + board * 17.0);
      c.rgb *= mix(vec3(0.86, 0.84, 0.8), vec3(1.12, 1.1, 1.06), rnd(vec2(board, 2.0), 3.0));
      float gap = min(y, 1.0 - y) * 6.0;
      float dark = smoothstep(0.012, 0.045, gap);
      c.rgb *= mix(0.1, 1.0, dark) * mix(0.8, 1.0, smoothstep(0.03, 0.4, gap));
      c.a = mix(0.0, c.a, smoothstep(0.0, 0.09, gap));
      /* years of work: dents, scratches, one ring from a cup */
      float worn = scratches(p, 3.0, 60, 0.0011, 1.0);
      c.rgb = mix(c.rgb, c.rgb * 1.5 + 0.02, worn * 0.45); c.a -= worn * 0.25;
      float stain = fbm(p * 5.0, vec2(5.0), 51.0); c.rgb *= mix(0.84, 1.06, smoothstep(0.3, 0.7, stain));
      return c;
    }`;
  const wc = target(2048, 2048, { srgb: true });
  const wn = target(2048, 2048);
  targets.push(wc, wn);
  jobs.push(async () => {
    // colour and height in one go
    const both = target(wc.width, wc.height, { mip: false, fine: true });
    await paint(both, BOARD, 'gl_FragColor = bench(at);', {}, 6);
    const from = { tall: { value: both.texture } };
    await paint(wc, 'uniform sampler2D tall;', 'gl_FragColor = vec4(texelFetch(tall, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);', from);
    await paint(wn, SLOPES('a'), slopes('0.0011', '0.36 + 0.34 * fbm(at * 6.0, vec2(6.0), 61.0) + 0.5 * (0.5 - h), 1.0'), from);
    both.dispose();
  });

  // ---- A football: 12 dark and 20 light patches ----
  const PATCHES = `
    float gR = 1.6180340;
    vec3 patches(vec3 d) { /* nearest, second, 1 = dark */
      vec3 a = abs(d); float best = -1.0, second = -1.0, kind = 0.0;
      vec3 q[6]; vec3 five = normalize(vec3(0.0, 1.0, gR)), six = normalize(vec3(1.0)), six2 = normalize(vec3(0.0, 1.0 / gR, gR)).zxy;
      for (int i = 0; i < 32; i++) {
        vec3 v; float w = 1.0, dark = 0.0;
        if (i < 12) { float s1 = (i & 1) == 0 ? 1.0 : -1.0, s2 = (i & 2) == 0 ? 1.0 : -1.0; v = vec3(0.0, five.y * s1, five.z * s2); int r = i / 4; if (r == 1) v = v.zxy; if (r == 2) v = v.yzx; w = 0.974; dark = 1.0; }
        else if (i < 20) { int j = i - 12; v = six * vec3((j & 1) == 0 ? 1.0 : -1.0, (j & 2) == 0 ? 1.0 : -1.0, (j & 4) == 0 ? 1.0 : -1.0); }
        else { int j = i - 20; float s1 = (j & 1) == 0 ? 1.0 : -1.0, s2 = (j & 2) == 0 ? 1.0 : -1.0; vec3 u = normalize(vec3(0.0, gR * s1, s2 / gR)); int r = j / 4; v = r == 0 ? u : r == 1 ? u.zxy : u.yzx; }
        float x = dot(d, v) * w;
        if (x > best) { second = best; best = x; kind = dark; } else if (x > second) second = x;
      }
      return vec3(best, second, kind);
    }
    vec3 ray(vec2 p) { float a = p.x * 6.2831853, b = (1.0 - p.y) * 3.14159265; return vec3(-cos(a) * sin(b), cos(b), sin(a) * sin(b)); }
    float H(vec2 p) { vec3 q = patches(ray(p)); float e = q.x - q.y; return smoothstep(0.0, 0.035, e) * 0.9 + 0.05 * vn(p * vec2(260.0, 130.0), vec2(260.0, 130.0), 5.0); }`;
  const bc = target(1024, 512, { srgb: true });
  const ball = make(bc, () =>
    paint(
      bc,
      PATCHES,
      `vec3 q = patches(ray(at)); float seam = smoothstep(0.002, 0.014, q.x - q.y); float dirt = fbm(at * vec2(8.0, 4.0), vec2(8.0, 4.0), 3.0);
      vec3 c = mix(vec3(0.74, 0.72, 0.67), vec3(0.018, 0.018, 0.022), q.z); c *= mix(0.72, 1.05, smoothstep(0.3, 0.65, dirt)); c *= mix(0.18, 1.0, seam);
      gl_FragColor = vec4(c, 1.0);`,
    ),
  );
  const bn = target(1024, 512);
  const ballSlope = make(bn, () => relief(bn, PATCHES, '0.008', '0.4 + 0.3 * fbm(at * vec2(8.0, 4.0), vec2(8.0, 4.0), 3.0), 1.0'));

  // ---- The wall as a relief ----
  const [ww, wh] = [2880, 1440];
  const wallColour = target(ww, wh, { srgb: true, repeat: false });
  const wallSlope = target(ww, wh, { repeat: false });
  const wallShade = target(ww, wh, { repeat: false });
  targets.push(wallColour, wallSlope, wallShade);
  const wallJob = async () => {
    const front = new THREE.OrthographicCamera(-WALL.w / 2, WALL.w / 2, WALL.h, 0, 0, 30);
    front.position.z = 20;
    const { group, dispose } = wallThings(THREE, NOISE);
    const show = new THREE.Scene();
    show.add(group);
    // things that hide each other need a depth picture; only the results stay in the memory of the card
    const [width, height] = [wallColour.width, wallColour.height];
    const shot = target(width, height, { repeat: false, mip: false, depth: true });
    const shotColour = target(width, height, { srgb: true, repeat: false, mip: false, depth: true });
    const photo = async (/** @type {any} */ to, /** @type {number} */ mode) => {
      group.userData.mode.value = mode;
      renderer.setRenderTarget(to);
      renderer.render(show, front);
      renderer.setRenderTarget(null);
      await settle();
    };
    const copy = (/** @type {any} */ from, /** @type {any} */ to) =>
      paint(to, 'uniform sampler2D tall;', 'gl_FragColor = texelFetch(tall, ivec2(gl_FragCoord.xy), 0);', {
        tall: { value: from.texture },
      });
    await photo(shotColour, 0);
    await copy(shotColour, wallColour);
    shotColour.dispose();
    await photo(shot, 1);
    await copy(shot, wallSlope);
    await photo(shot, 2);
    dispose();
    const sun = new THREE.Vector3(...SUN).normalize();
    await paint(
      wallShade,
      `uniform sampler2D slope; uniform sampler2D stuff; uniform vec3 sun; const vec2 SIZE = vec2(${WALL.w.toFixed(1)}, ${WALL.h.toFixed(1)});
      float high(vec2 p) { return texture2D(slope, p / SIZE).b * ${WALL.high.toFixed(1)}; }`,
      `vec2 p = at * SIZE; float h = high(p); float dark = 0.0;
      for (int i = 0; i < 110; i++) {
        float r = 0.12 + 3.4 * pow((float(i) + 0.5) / 110.0, 1.6), a = float(i) * 2.39996;
        float up = high(p + vec2(cos(a), sin(a)) * r) - h;
        dark += clamp(up / (abs(up) + r) * 1.7 - 0.06, 0.0, 1.0) * (1.0 - r / 4.0);
      }
      float open = 1.0;
      for (int i = 0; i < 90; i++) {
        float z = (float(i) + 0.8) * 0.062;
        float over = high(p + sun.xy / sun.z * z) - h - z;
        open = min(open, 1.0 - smoothstep(-0.04 - z * 0.03, 0.06 + z * 0.2, over));
      }
      vec4 m = texture2D(stuff, at);
      gl_FragColor = vec4(clamp(1.0 - dark / 110.0 * 2.7, 0.0, 1.0), open, m.r, m.g);`,
      { slope: { value: wallSlope.texture }, stuff: { value: shot.texture }, sun: { value: sun } },
      8,
    );
    shot.dispose();
  };
  jobs.push(wallJob);

  return {
    grime,
    turned,
    satin,
    knurl,
    facets,
    wood: wc.texture,
    woodSlope: wn.texture,
    ball,
    ballSlope,
    wall: wallColour.texture,
    wallSlope: wallSlope.texture,
    wallShade: wallShade.texture,
    /** How fast is this card? ms for one middle-sized picture, the best of some. */
    async weigh() {
      const pixel = new Uint8Array(4);
      sheet.material = inkOf('', GRIME);
      let best = 1e9;
      for (let i = 0; i < 5; i++) {
        const from = performance.now();
        renderer.setRenderTarget(g);
        renderer.render(scene, eye);
        renderer.readRenderTargetPixels(g, 0, 0, 1, 1, pixel);
        if (i) best = Math.min(best, performance.now() - from);
      }
      renderer.setRenderTarget(null);
      sheet.material.dispose();
      await settle();
      return best;
    },
    /** The big pictures at half their size. Before `run`. */
    shrink() {
      if (small) return;
      small = true;
      for (const t of [wc, wn, bc, bn, wallColour, wallSlope, wallShade]) t.setSize(t.width / 2, t.height / 2);
    },
    /** Paints everything. */
    async run() {
      for (const job of jobs) await job();
    },
  };
};

/** The part of the wall in the pictures, cm; `high` = the greatest height of a thing on it. */
export const WALL = { w: 90, h: 45, high: 6 };
/** Where the sun stands. @type {[number, number, number]} */
export const SUN = [-13, 25, 15];
