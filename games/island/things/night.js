// What only the 3D island needs for evening and snow: the pieces of its shaders, the soft lights and the flakes. No Three.js here.
// @ts-check

import { chance, rgb } from './clay.js';
import { DRIFT, SNOW, WARM } from './mood.js';

const toLinear = (/** @type {number} */ v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** A colour as light, for a shader. */
const light = (/** @type {string} */ hex) => `vec3(${rgb(hex).map((v) => toLinear(v).toFixed(4))})`;

/**
 * Teaches a Lambert material the packed corners, the evening and the snow. Both are numbers 0 … 1 that change every frame of a sunset:
 * no shader is made anew.
 * @param {any} material
 * @param {{ time: { value: number }, evening: { value: number }, snow: { value: number } }} mood
 * @param {{ dyed?: boolean, windy?: boolean, land?: boolean, clear?: number, people?: { wear: any, folk: number, parts: number } }} [what]
 *   dyed: colours by thing; land: snow in drifts; clear = keeps so much of its colour in the evening: the things in hand, the people
 */
export const awake = (material, mood, { dyed = false, windy = false, land = false, clear = 0, people } = {}) => {
  const own = people
    ? `int part = int(soft.y * 8.0 + 0.5);
       vec3 own = color.rgb * color.rgb * (part > 0 ? wear[int(instanceColor.r + 0.5) * ${people.parts} + part - 1] : vec3(1.0));`
    : dyed
      ? 'vec3 own = color.rgb * color.rgb * mix(vec3(1.0), instanceColor.rgb, step(0.06, soft.y));'
      : 'vec3 own = color.rgb * color.rgb;';
  material.onBeforeCompile = (/** @type {any} */ shader) => {
    Object.assign(shader.uniforms, mood);
    if (people) shader.uniforms.wear = people.wear;
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `attribute vec4 soft; uniform float time; uniform float evening; uniform float snow; varying vec3 vShine;
        ${land ? 'varying vec3 vDrift;' : ''}
        ${people ? `uniform vec3 wear[${people.folk * people.parts}];` : ''}
        void main() {`,
      )
      .replace(
        '#include <color_vertex>',
        `${own}
        float self = step(0.505, soft.w);
        float bright = soft.w * 2.0 - self;
        // 1 = it shines by day too
        float always = step(0.985, soft.w);
        vShine = mix(${light(WARM)} * bright * 1.15, own * (0.1 + bright * 0.95), self) * evening + own * always * (0.95 - 0.55 * evening);
        ${clear ? `vShine += own * ${clear.toFixed(2)} * evening;` : ''}
        ${land ? 'vDrift = vec3(position.xz, soft.z * snow * (soft.y > 0.06 ? 1.0 : -1.0));' : people || clear ? '' : `own = mix(own, ${light(SNOW)}, soft.z * snow);`}
        own *= 1.0 - evening * 0.85 * step(0.01, bright) * (1.0 - self);
        vColor = vec4(own, 1.0);`,
      )
      .replace(
        '#include <begin_vertex>',
        people
          ? `#include <begin_vertex>
        transformed.z += soft.x * 0.25 * sin(instanceColor.g) * instanceColor.b;`
          : windy
            ? `#include <begin_vertex>
        float gust = time * 1.8 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.7;
        transformed.xz += soft.x * 0.25 * vec2(sin(gust) * 0.5, sin(gust * 1.7 - position.x * 9.0));`
            : '#include <begin_vertex>',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `varying vec3 vShine;
        ${land ? `varying vec3 vDrift;\n${DRIFT}` : ''}
        void main() {`,
      )
      .replace(
        '#include <color_fragment>',
        land
          ? `#include <color_fragment>
        if (vDrift.z != 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, ${light(SNOW)}, vDrift.z > 0.0 ? vDrift.z * (0.2 + 0.8 * drift(vDrift.xy)) : -vDrift.z);`
          : '#include <color_fragment>',
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vShine;');
  };
  // materials that differ only in this must not share a program
  material.customProgramCacheKey = () => `island ${dyed} ${windy} ${land} ${clear} ${!!people}`;
  return material;
};

// ---------- Soft lights: one mesh of quads, added to the picture ----------

/** Instances: middle of a light in the last column, its size and kind on the diagonal. Kinds: 0 lies on the ground, 1 looks at us, 2 a beam. */
export const LIGHTS = {
  points: `varying vec3 at; varying vec3 tone; uniform float evening; uniform float time;
void main() {
  vec3 middle = instanceMatrix[3].xyz; float size = instanceMatrix[0][0]; float kind = instanceMatrix[1][1];
  at = vec3(position.xy * 2.0, kind); tone = instanceColor * evening; vec4 seen;
  if (kind < 0.5) seen = viewMatrix * vec4(middle + vec3(position.x, 0.0, position.y) * size, 1.0);
  else if (kind < 1.5) { seen = viewMatrix * vec4(middle, 1.0); seen.xy += position.xy * size; seen.z += 0.2; }
  else {
    float a = time * 0.45 + kind * 3.14159; float along = position.x + 0.5;
    vec2 way = vec2(sin(a), cos(a));
    seen = viewMatrix * vec4(middle + vec3(way.x, -0.04, way.y) * along * size + vec3(way.y, 0.0, -way.x) * position.y * (0.12 + along * size * 0.2), 1.0);
  }
  gl_Position = projectionMatrix * seen;
}`,
  color: `varying vec3 at; varying vec3 tone;
void main() {
  float a = max(0.0, 1.0 - (at.z < 1.5 ? dot(at.xy, at.xy) : at.y * at.y));
  a = at.z < 1.5 ? a * a : a * 0.5 * (1.0 - at.x) * 0.55;
  gl_FragColor = vec4(tone * a, 1.0);
}`,
};

// ---------- Flakes: they fall before the picture, near ones faster; all of it in the shader ----------

export const FLAKES = 230;
/** Corners of the flakes: [x, y] of the corner; [across, height, depth] of the flake. */
export const flakes = () => {
  const position = new Float32Array(FLAKES * 12);
  const seed = new Float32Array(FLAKES * 12);
  const index = new Uint16Array(FLAKES * 6);
  for (let i = 0; i < FLAKES; i++) {
    const one = [chance(i, 1, 71), chance(i, 2, 72), chance(i, 3, 73) ** 1.6];
    for (let k = 0; k < 4; k++) {
      position.set([k === 1 || k === 2 ? 1 : -1, k > 1 ? 1 : -1, 0], (i * 4 + k) * 3);
      seed.set(one, (i * 4 + k) * 3);
    }
    index.set(
      [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k),
      i * 6,
    );
  }
  return { position, seed, index };
};
export const FALL = {
  points: `attribute vec3 seed; uniform float time; uniform vec3 frame; varying vec3 at;
void main() {
  float near = 0.3 + 0.7 * seed.z;
  vec2 p = vec2(seed.x + frame.z * near * 0.5 + sin(time * (0.5 + seed.y) + seed.y * 40.0) * 0.018 * near,
    seed.y - time * (0.035 + 0.075 * near));
  p = fract(p) * 2.2 - 1.1;
  float size = (1.6 + 4.6 * seed.z) * frame.y;
  at = vec3(position.xy, 0.35 + 0.6 * near);
  gl_Position = vec4(p + position.xy * size * vec2(frame.x, 1.0), 0.0, 1.0);
}`,
  color: `varying vec3 at; uniform float snow; uniform float evening;
void main() {
  float a = 1.0 - smoothstep(0.35, 1.0, length(at.xy));
  gl_FragColor = vec4(mix(vec3(1.0), vec3(0.86, 0.91, 1.0), evening), a * at.z * snow);
}`,
};
