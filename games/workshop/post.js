// The high level only: the scene is drawn with real brightness (more than white), then the brightest places bleed light around them
// as in a camera, and a film curve brings all to the screen. A fine grain hides the steps in dark places.
// @ts-check

const FLAT = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }';
const DEPTH = 5;

/** @param {any} THREE @param {any} renderer */
export const makePost = (THREE, renderer) => {
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1));
  sheet.frustumCulled = false;
  const page = new THREE.Scene();
  page.add(sheet);
  const film = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  /** @type {any[]} */
  const half = [];
  /** @type {any[]} */
  const grown = [];
  for (let i = 0; i < DEPTH; i++) {
    half.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    if (i < DEPTH - 1) grown.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  }
  const make = (/** @type {any} */ uniforms, /** @type {string} */ fragmentShader, more = {}) =>
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: FLAT,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      ...more,
    });
  const px = () => ({ value: new THREE.Vector2() });
  const down = make(
    { from: { value: null }, px: px(), first: { value: 0 } },
    `varying vec2 at; uniform sampler2D from; uniform vec2 px; uniform float first;
    vec3 take(vec2 d) { vec3 c = texture2D(from, at + d * px).rgb; if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.85, 2.2, l) / (1.0 + l * 0.12); } return c; }
    void main() { gl_FragColor = vec4((take(vec2(0.0)) * 4.0 + take(vec2(1.0, 1.0)) + take(vec2(-1.0, 1.0)) + take(vec2(1.0, -1.0)) + take(vec2(-1.0, -1.0))
      + (take(vec2(2.0, 0.0)) + take(vec2(-2.0, 0.0)) + take(vec2(0.0, 2.0)) + take(vec2(0.0, -2.0))) * 0.5) / 10.0, 1.0); }`,
  );
  const up = make(
    { small: { value: null }, big: { value: null }, px: px() },
    `varying vec2 at; uniform sampler2D small, big; uniform vec2 px;
    vec3 s(float x, float y) { return texture2D(small, at + vec2(x, y) * px).rgb; }
    void main() { vec3 c = (s(0.0, 0.0) * 4.0 + (s(1.0, 0.0) + s(-1.0, 0.0) + s(0.0, 1.0) + s(0.0, -1.0)) * 2.0 + s(1.0, 1.0) + s(-1.0, 1.0) + s(1.0, -1.0) + s(-1.0, -1.0)) / 16.0;
      gl_FragColor = vec4(texture2D(big, at).rgb * 0.55 + c * 0.85, 1.0); }`,
  );
  const last = make(
    { film: { value: film.texture }, glow: { value: null }, amount: { value: 0.1 }, size: px() },
    `varying vec2 at; uniform sampler2D film, glow; uniform float amount; uniform vec2 size;
    void main() {
      vec3 c = texture2D(film, at).rgb + texture2D(glow, at).rgb * amount;
      vec2 v = (at - 0.5) * vec2(1.0, 0.9); c *= 1.0 - 0.75 * dot(v, v);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
      gl_FragColor.rgb += n * (1.6 / 255.0);
    }`,
    { toneMapped: true },
  );
  const pass = (/** @type {any} */ material, /** @type {any} */ to) => {
    sheet.material = material;
    renderer.setRenderTarget(to);
    renderer.render(page, eye);
  };
  return {
    film,
    amount: last.uniforms.amount,
    /** Gives the memory back until it is needed again. */
    free() {
      for (const t of [film, ...half, ...grown]) t.dispose();
    },
    setSize(/** @type {number} */ w, /** @type {number} */ h) {
      film.setSize(w, h);
      let [a, b] = [w, h];
      for (let i = 0; i < DEPTH; i++) {
        [a, b] = [Math.max(2, a >> 1), Math.max(2, b >> 1)];
        half[i].setSize(a, b);
        grown[i]?.setSize(a, b);
      }
    },
    /** @param {any} scene @param {any} camera */
    render(scene, camera) {
      renderer.setRenderTarget(film);
      renderer.render(scene, camera);
      for (let i = 0; i < DEPTH; i++) {
        const from = i ? half[i - 1] : film;
        down.uniforms.from.value = from.texture;
        down.uniforms.px.value.set(1 / from.width, 1 / from.height);
        down.uniforms.first.value = i ? 0 : 1;
        pass(down, half[i]);
      }
      for (let i = DEPTH - 2; i >= 0; i--) {
        const small = i === DEPTH - 2 ? half[DEPTH - 1] : grown[i + 1];
        up.uniforms.small.value = small.texture;
        up.uniforms.big.value = half[i].texture;
        up.uniforms.px.value.set(1 / small.width, 1 / small.height);
        pass(up, grown[i]);
      }
      last.uniforms.glow.value = grown[0].texture;
      pass(last, null);
    },
  };
};
