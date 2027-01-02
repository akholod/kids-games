// Everything about light: the studio that metal mirrors, the beam of the torch on things and in the air, the glow of the LED.
// The beam is not a lamp of Three.js: one small formula is added to every material, so it costs little and looks the same everywhere.
// @ts-check

import { WALL } from './bake.js';

/** One set of numbers for all materials. @param {any} THREE */
export const lightNumbers = (THREE) => ({
  wkNose: { value: new THREE.Vector3(0, 3, 0) },
  wkDir: { value: new THREE.Vector3(1, 0, 0) },
  wkPower: { value: 0 },
  wkWide: { value: 0 }, // 1 = without the reflector
  wkTint: { value: new THREE.Color(1, 1, 1) },
  wkBall: { value: new THREE.Vector3() },
  wkXray: { value: 0 },
  wkBack: { value: new THREE.Vector3() }, // the bright place on the wall gives light back
  wkBackPower: { value: 0 },
  wkLed: { value: new THREE.Vector3() },
  wkLedOn: { value: 0 }, // the LED stands in the focus of the mirror
  wkBowl: { value: new THREE.Vector3(1, 0, 0) }, // where the mirror looks
  wkHot: { value: 0 }, // brightness of the LED itself
  wkDark: { value: 0 },
  wkAir: { value: 1 }, // how thick the air in the beam looks
  wkShell: { value: new THREE.Color(0.2, 0.24, 0.28) },
  wkGrime: { value: null },
  wkWallSlope: { value: null },
  wkWallShade: { value: null },
});

export const WALL_Z = -15;
export const BALL_R = 1.85;
const APERTURE = 1.26;
const SPREAD = 0.225; // how fast the beam grows

/** What comes to a point `p` from the torch, without the angle of the surface. */
const BEAM = /* glsl */ `
uniform vec3 wkNose; uniform vec3 wkDir; uniform vec3 wkTint; uniform vec3 wkBall;
uniform float wkPower; uniform float wkWide; uniform float wkAir;
float wkBallShade(vec3 p, vec3 from) {
  vec3 way = p - from; float far = length(way); way /= far;
  vec3 c = wkBall - from; float t = dot(c, way);
  if (t < 0.0 || t > far) return 1.0;
  float soft = 0.05 + 0.05 * max(0.0, far - t);
  return smoothstep(${BALL_R.toFixed(2)} - soft, ${BALL_R.toFixed(2)} + soft, length(c - way * t));
}
vec3 wkBeam(vec3 p) {
  vec3 d = p - wkNose; float t = dot(d, wkDir);
  if (t <= 0.02) return vec3(0.0);
  float r = length(d - wkDir * t);
  float q = r / (${APERTURE.toFixed(2)} + t * ${SPREAD.toFixed(3)});
  float fall = 1.0 / (1.0 + t * t * 0.0022);
  float narrow = exp(-q * q * 10.0) * 1.25 + exp(-q * q * 2.2) * 0.62 + (1.0 - smoothstep(0.84, 1.08, q)) * 0.2 + (1.0 - smoothstep(1.0, 3.0, q)) * 0.03;
  float open = smoothstep(0.0, 0.75, t / length(d)) * 2.4 / (1.0 + dot(d, d) * 0.006);
  vec3 tone = mix(vec3(1.0, 0.96, 0.86), vec3(1.0, 0.83, 0.56), smoothstep(0.2, 1.05, q));
  return mix(narrow * fall * tone, open * vec3(1.0, 0.93, 0.8), wkWide) * wkPower;
}`;

/** Adds to a material of Three.js: the beam, the light back from the wall, wear and dirt, darkness in deep places.
 * Its normalMap is a «slope» picture from bake.js: r g = slope, b = roughness around 0.5, a = height or mask.
 * kind: 'solid', 'glass' (seen by its shine, with a coating), 'xray' (clear in the middle, bright at the edge), 'bench', 'wall' (a relief),
 * 'mirror' (the LED is seen in every facet).
 * @param {any} material @param {any} numbers @param {{ kind?: string, scale?: number, wear?: number, smear?: number, cut?: boolean }} [how]
 * scale = cm of dirt per step of the slope picture, wear = how much of the coating is gone at the edges, smear = finger marks, cut = the diamonds of the grip */
export const lit = (material, numbers, { kind = 'solid', scale = 1, wear = 0, smear = 0, cut = false } = {}) => {
  const f = (/** @type {number} */ v) => v.toFixed(4);
  const dirty = smear > 0 || wear > 0;
  let surface = `
    #ifdef USE_NORMALMAP_TANGENTSPACE
      vec4 wkTex = texture2D(normalMap, vNormalMapUv);
      vec2 wkXY = (wkTex.xy * 2.0 - 1.0) * normalScale;
      normal = normalize(tbn * vec3(wkXY, sqrt(max(0.08, 1.0 - dot(wkXY, wkXY)))));
      roughnessFactor *= 0.5 + wkTex.b;
    #endif
    float wkOpen = 1.0 - wkAux.y; float wkWear = 0.0;`;
  if (dirty)
    surface += `
      vec2 wkUv = vNormalMapUv * ${f(scale)};
      vec4 wkG1 = texture2D(wkGrime, wkUv); vec4 wkG2 = texture2D(wkGrime, wkUv * 0.31 + 0.37);
      roughnessFactor += (wkG2.r - 0.45) * ${f(smear)} + wkG1.a * 0.14;`;
  if (cut)
    surface += `
      wkOpen *= mix(0.3, 1.0, smoothstep(0.0, 0.55, wkTex.a));
      wkWear = smoothstep(0.8, 0.87, wkTex.a) * smoothstep(0.55, 0.85, wkG2.g + (wkG1.g - 0.5) * 0.5) * ${f(wear)};`;
  else if (wear)
    surface += `\n      wkWear = smoothstep(0.74, 0.98, wkAux.x * 0.7 + (texture2D(wkGrime, wkUv * 3.1).g - 0.5) * 0.4 + (wkG1.g - 0.5) * 0.45 + (wkG2.g - 0.5) * 0.5) * ${f(wear)};`;
  if (wear)
    surface += `
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.61, 0.62), wkWear); metalnessFactor = mix(metalnessFactor, 1.0, wkWear);
      roughnessFactor = mix(roughnessFactor, 0.3, wkWear);`;
  if (dirty)
    surface += '\n diffuseColor.rgb *= 1.0 - 0.35 * wkAux.y; roughnessFactor = clamp(roughnessFactor + wkAux.y * 0.25, 0.03, 1.0);';
  if (kind === 'wall')
    surface = `
      vec4 wkW = texture2D(wkWallSlope, vMapUv), wkM = texture2D(wkWallShade, vMapUv);
      vec2 wkXY = wkW.xy * 2.0 - 1.0; normal = normalize((viewMatrix * vec4(wkXY, sqrt(max(0.05, 1.0 - dot(wkXY, wkXY))), 0.0)).xyz);
      roughnessFactor = wkM.b; metalnessFactor = wkM.a; float wkOpen = 1.0; float wkWear = 0.0; vec4 wkTex = vec4(0.5);`;
  let end = `outgoingLight *= wkTint * (1.0 - 0.94 * (1.0 - wkOpen));
    if (wkPower > 0.0) {
      vec3 wkN = inverseTransformDirection(normal, viewMatrix);
      vec3 wkFrom = wkNose - wkDir * mix(4.0, 0.0, wkWide);
      vec3 wkTo = normalize(wkFrom - wkAt);
      float wkFace = max(0.0, dot(wkN, wkTo));
      vec3 wkGot = wkBeam(wkAt) * wkBallShade(wkAt, wkFrom);
      ${kind === 'wall' ? 'if (dot(wkGot, vec3(1.0)) > 0.002) wkGot *= wkReliefShade(vMapUv, wkW.b, wkTo) * mix(0.6, 1.0, wkM.r);' : ''}
      vec3 wkEye = normalize(cameraPosition - wkAt);
      float wkGloss = pow(max(0.0, dot(wkN, normalize(wkTo + wkEye))), mix(220.0, 6.0, sqrt(roughnessFactor)));
      vec3 wkF0 = mix(vec3(0.04), diffuseColor.rgb, metalnessFactor);
      outgoingLight += wkGot * wkFace * (diffuseColor.rgb * (1.0 - metalnessFactor) + wkF0 * wkGloss * mix(6.0, 0.5, roughnessFactor));
      ${
        kind === 'bench' || kind === 'wall'
          ? 'outgoingLight += diffuseColor.rgb * vec3(1.0, 0.85, 0.62) * wkBackPower * 0.12 * exp(-0.075 * length(wkBack - wkAt));'
          : `vec3 wkL = normalize(wkBack - wkAt);
      float wkD = max(0.0, dot(wkN, wkL));
      float wkS = pow(max(0.0, dot(wkN, normalize(wkL + wkEye))), mix(46.0, 5.0, roughnessFactor));
      outgoingLight += wkOpen * (diffuseColor.rgb * (1.0 - metalnessFactor) * wkD * 0.4 + (wkF0 + 0.03) * (wkS * 3.0 + wkD * 0.2)) * vec3(1.0, 0.87, 0.66) * wkBackPower;`
      }
    }`;
  let lights = '';
  if (kind === 'wall')
    lights =
      'reflectedLight.directDiffuse *= wkM.g; reflectedLight.directSpecular *= wkM.g; reflectedLight.indirectDiffuse *= wkM.r; reflectedLight.indirectSpecular *= wkM.r * wkM.r;';
  if (kind === 'bench') end = `outgoingLight *= 1.0 - 0.62 * exp(-max(wkAt.y, wkAt.z - (${WALL_Z.toFixed(1)})) * 0.5);\n${end}`;
  if (kind === 'wall') end = `outgoingLight *= 1.0 - 0.4 * exp(-wkAt.y * 0.6);\n${end}`;
  if (kind === 'mirror')
    end += `
      { // what a facet shows: the room, the other side of the bowl (darker), or the LED itself
        vec3 n = inverseTransformDirection(normal, viewMatrix); vec3 look = normalize(wkAt - cameraPosition);
        vec3 way = reflect(look, n); vec3 to = wkLed - wkAt; float t = dot(to, way);
        outgoingLight *= mix(0.42, 1.0, smoothstep(-0.15, 0.45, dot(way, wkBowl)));
        float hit = t > 0.0 ? 1.0 - smoothstep(0.15, 0.2, length(to - way * t)) : 0.0;
        float around = t > 0.0 ? 1.0 - smoothstep(0.2, 0.42, length(to - way * t)) : 0.0;
        outgoingLight = mix(outgoingLight, outgoingLight * 0.45 + vec3(0.16, 0.15, 0.12) * wkTint, around * wkLedOn * 0.8);
        outgoingLight = mix(outgoingLight, vec3(0.95, 0.6, 0.05) * mix(0.75, 0.06, wkDark), hit * wkLedOn * 0.92);
        outgoingLight += wkHot * wkLedOn * vec3(1.0, 0.93, 0.78) * (hit * 1.0 + around * 0.3 + 0.24);
      }`;
  if (kind === 'glass')
    end += `
      { // the coating: what is left of the reflection is violet, green at a flat angle
        float side = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        float fres = 0.035 + 0.965 * pow(side, 5.0);
        vec3 coat = mix(vec3(0.62, 0.5, 1.15), vec3(0.75, 1.1, 0.85), smoothstep(0.25, 0.7, side));
        float body = clamp(opacity + 0.35 * fres, 0.0, 1.0);
        outgoingLight = totalDiffuse * body * wkTint + totalSpecular * wkTint * mix(coat * 1.6, vec3(1.0), fres) + (outgoingLight - (totalDiffuse + totalSpecular) * wkTint) * 0.1;
        diffuseColor.a = clamp(body + fres * 0.6, 0.0, 1.0);
      }`;
  if (kind === 'xray')
    end += `
      float wkRim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      outgoingLight = mix(outgoingLight, outgoingLight * 0.9 + wkShell * (0.25 + 1.1 * wkRim * wkRim), wkXray);
      diffuseColor.a = mix(1.0, clamp(0.07 + 0.72 * wkRim * wkRim * wkRim + dot(totalSpecular, vec3(0.1)), 0.0, 0.8), wkXray);`;
  material.onBeforeCompile = (/** @type {any} */ shader) => {
    Object.assign(shader.uniforms, numbers);
    if (material.userData.shell) shader.uniforms.wkShell = { value: material.userData.shell };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wkAt; attribute vec2 aux; varying vec2 wkAux;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nwkAt = (modelMatrix * vec4(transformed, 1.0)).xyz; wkAux = aux;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 wkAt; varying vec2 wkAux; uniform float wkXray, wkBackPower, wkLedOn, wkHot, wkDark; uniform vec3 wkBack, wkLed, wkBowl, wkShell; uniform sampler2D wkGrime;\n${BEAM}${kind === 'wall' ? RELIEF : ''}`,
      )
      .replace('#include <normal_fragment_maps>', surface)
      .replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= 1.0 - wkWear; \n#endif',
      )
      .replace('#include <aomap_fragment>', lights)
      // very bright glints would leave stairs at their edges
      .replace('#include <opaque_fragment>', `${end}\noutgoingLight = min(outgoingLight, vec3(14.0));\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `wk-${kind}-${scale}-${wear}-${smear}-${cut}`;
  return material;
};

/** Things on the wall throw shadows in the beam: some steps through the heights of the relief. */
const RELIEF = /* glsl */ `
uniform sampler2D wkWallSlope, wkWallShade;
float wkReliefShade(vec2 uv, float h, vec3 to) {
  float open = 1.0, up = h * ${WALL.high.toFixed(1)}; vec2 step1 = to.xy / max(to.z, 0.3) / vec2(${WALL.w.toFixed(1)}, ${WALL.h.toFixed(1)});
  float luck = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < 18; i++) {
    float z = (float(i) + 0.2 + luck * 0.8) * 0.3;
    float over = textureLod(wkWallSlope, uv + step1 * z, 0.0).b * ${WALL.high.toFixed(1)} - up - z;
    open = min(open, 1.0 - smoothstep(-0.02, 0.1 + z * 0.12, over));
  }
  return open;
}`;

/** The studio around the torch: only metal and glass see it. Soft boxes, a window, dark gaps between them, the real wall and the real bench.
 * @param {any} THREE @param {any} renderer @param {any} maps the pictures of bake.js @param {number} size */
export const studio = (THREE, renderer, maps, size) => {
  const scene = new THREE.Scene();
  /** @type {any[]} */
  const used = [];
  const sheet = new THREE.PlaneGeometry(1, 1);
  used.push(sheet);
  const add = (/** @type {any} */ material, /** @type {number[]} */ at, /** @type {number} */ w, /** @type {number} */ h) => {
    used.push(material);
    const mesh = new THREE.Mesh(sheet, material);
    mesh.position.set(at[0], at[1], at[2]);
    mesh.lookAt(0, 3, 0);
    mesh.scale.set(w, h, 1);
    scene.add(mesh);
    return mesh;
  };
  /** A lamp behind cloth: brightest in the middle. bars = a window. */
  const lamp = (
    /** @type {string} */ color,
    /** @type {number} */ power,
    /** @type {number[]} */ at,
    /** @type {number} */ w,
    /** @type {number} */ h,
    bars = 0,
  ) =>
    add(
      new THREE.ShaderMaterial({
        uniforms: { c: { value: new THREE.Color(color).multiplyScalar(power) } },
        side: THREE.DoubleSide,
        transparent: true,
        vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 at; uniform vec3 c; void main() { vec2 e = min(at, 1.0 - at); float edge = smoothstep(0.0, 0.035, min(e.x, e.y)); float r = length(at - 0.5);
          float bar = ${bars ? 'step(0.03, abs(at.x - 0.5)) * step(0.012, abs(at.y - 0.36)) * step(0.012, abs(at.y - 0.68))' : '1.0'};
          gl_FragColor = vec4(c * (1.0 - r * 0.85) * bar, edge); }`,
      }),
      at,
      w,
      h,
    );
  const room = new THREE.MeshBasicMaterial({ color: '#3a3f45', side: THREE.BackSide });
  used.push(room);
  const box = new THREE.Mesh(new THREE.BoxGeometry(60, 40, 60), room);
  used.push(box.geometry);
  box.position.y = 14;
  scene.add(box);
  const wall = new THREE.Mesh(sheet, new THREE.MeshBasicMaterial({ map: maps.wall, color: new THREE.Color(0.75, 0.75, 0.75) }));
  wall.scale.set(90, 45, 1);
  wall.position.set(0, 18, -24);
  const floor = new THREE.Mesh(sheet, new THREE.MeshBasicMaterial({ map: maps.wood, color: new THREE.Color(0.62, 0.62, 0.62) }));
  floor.scale.set(60, 60, 1);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -5;
  const cloth = new THREE.Mesh(sheet, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.018, 0.1, 0.1) }));
  cloth.scale.set(24, 20, 1);
  cloth.rotation.x = -Math.PI / 2;
  cloth.position.set(0, -4.6, 2);
  used.push(wall.material, floor.material, cloth.material);
  scene.add(wall, floor, cloth);
  lamp('#fff3e0', 11, [-5, 24, 7], 20, 7); // the big soft box above
  lamp('#fff3e0', 5, [16, 22, 12], 5, 5);
  lamp('#eef4ff', 9, [-26, 11, 9], 9, 16, 1); // a tall window at the left
  lamp('#cfe3ff', 7, [25, 12, -10], 3, 18); // a cold narrow light behind at the right
  lamp('#ffd9ac', 1.5, [9, 9, 27], 20, 9); // the warm room in front
  for (const [x, y, z] of [
    [-14, 21, -6],
    [2, 25, -9],
    [21, 17, 10],
  ])
    lamp('#fff0d8', 60, [x, y, z], 1.1, 1.1); // small lamps: the glints
  const maker = new THREE.PMREMGenerator(renderer);
  const target = maker.fromScene(scene, 0, 0.1, 120, { size, position: new THREE.Vector3(0, 3, 0) });
  maker.dispose();
  for (const x of used) x.dispose();
  return target;
};

/** The beam in the air: a few steps through the cone, wall and bench cut it. Two faces: from outside and from inside of it.
 * @param {any} THREE @param {any} numbers */
export const airBeam = (THREE, numbers) => {
  const LENGTH = 40;
  const wide = 1.25;
  const [r0, r1] = [APERTURE * wide, (APERTURE + LENGTH * SPREAD) * wide];
  const seg = 40;
  const position = [];
  const index = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    position.push(0, Math.cos(a) * r0, Math.sin(a) * r0, LENGTH, Math.cos(a) * r1, Math.sin(a) * r1);
    if (i < seg) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const [near, far] = [position.length / 3, position.length / 3 + 1];
  position.push(0, 0, 0, LENGTH, 0, 0);
  for (let i = 0; i < seg; i++) index.push(near, i * 2 + 2, i * 2, far, i * 2 + 1, i * 2 + 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  const steps = { value: 14 };
  const make = (/** @type {boolean} */ inside) =>
    new THREE.ShaderMaterial({
      uniforms: { ...numbers, wkSteps: steps, wkEye: { value: new THREE.Vector3() } },
      transparent: true,
      depthWrite: false,
      depthTest: !inside,
      side: inside ? THREE.BackSide : THREE.FrontSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 wkAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); wkAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 wkAt; uniform int wkSteps; ${BEAM}
      void main() {
        vec3 way = normalize(wkAt - cameraPosition);
        // in and out of the cone (${wide} times wider than the light), then the wall and the bench
        float k = ${(SPREAD * wide).toFixed(4)};
        vec3 o = cameraPosition - (wkNose - wkDir * ${(APERTURE / SPREAD).toFixed(4)});
        float a0 = dot(way, wkDir), b0 = dot(o, wkDir), k2 = 1.0 + k * k;
        float a = a0 * a0 * k2 - 1.0, b = a0 * b0 * k2 - dot(o, way), c = b0 * b0 * k2 - dot(o, o);
        float root = sqrt(max(0.0, b * b - a * c));
        float t0 = (-b - root) / a, t1 = (-b + root) / a;
        float enter = ${inside ? '0.0' : 'length(wkAt - cameraPosition)'};
        float leave = ${inside ? 'length(wkAt - cameraPosition)' : 'max(t0, t1)'};
        if (leave <= enter) leave = enter + ${LENGTH.toFixed(1)};
        if (way.z < 0.0) leave = min(leave, (${WALL_Z.toFixed(1)} - cameraPosition.z) / way.z);
        if (way.y < 0.0) leave = min(leave, -cameraPosition.y / way.y);
        leave = min(leave, enter + ${LENGTH.toFixed(1)});
        float n = float(wkSteps), piece = max(0.0, leave - enter) / n;
        float luck = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        vec3 sum = vec3(0.0);
        for (int i = 0; i < 16; i++) {
          if (i >= wkSteps) break;
          vec3 p = cameraPosition + way * (enter + piece * (float(i) + luck));
          vec3 d = p - wkNose; float t = dot(d, wkDir);
          float q = length(d - wkDir * t) / (${APERTURE.toFixed(2)} + t * ${SPREAD.toFixed(3)});
          float smooth1 = 1.0 - smoothstep(0.55, 1.12, q);
          float body = (exp(-q * q * 3.0) * 0.75 + 0.25) * smooth1;
          sum += step(0.0, t) * body * mix(vec3(1.0, 0.93, 0.78), vec3(1.0, 0.8, 0.52), q * 0.8) / (1.0 + t * 0.12 + t * t * 0.01);
        }
        gl_FragColor = vec4(sum * piece * wkPower * wkAir * (1.0 - wkWide) * ${inside ? '0.03' : '0.075'}, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
  const outside = new THREE.Mesh(geometry, make(false));
  const inside = new THREE.Mesh(geometry, make(true));
  outside.renderOrder = 20;
  inside.renderOrder = 21;
  outside.frustumCulled = inside.frustumCulled = false;
  outside.visible = inside.visible = false;
  const o = new THREE.Vector3();
  return {
    outside,
    inside,
    steps,
    /** Which of the two is seen. @param {any} eye @param {boolean} on */
    look(eye, on) {
      o.copy(eye).sub(numbers.wkNose.value);
      const t = o.dot(numbers.wkDir.value);
      const r = Math.sqrt(Math.max(0, o.lengthSq() - t * t));
      const within = t > -0.6 && t < LENGTH + 1 && r < (APERTURE + t * SPREAD) * wide + 0.6;
      outside.visible = on && !within;
      inside.visible = on && within;
    },
  };
};

/** Glow of the lamp seen from the front, always turned to the eye. @param {any} THREE */
export const glow = (THREE) => {
  const material = new THREE.ShaderMaterial({
    uniforms: { power: { value: 0 }, facing: { value: 0 }, ratio: { value: 1 } },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 at; uniform float facing; void main() { at = uv * 2.0 - 1.0;
      vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * (5.0 + facing * 13.0); gl_Position = projectionMatrix * c; }`,
    fragmentShader: `varying vec2 at; uniform float power; uniform float facing;
      void main() {
        float r = length(at); float a = atan(at.y, at.x);
        float halo = pow(max(0.0, 1.0 - r), 3.2) * 0.75;
        float core = exp(-r * r * 70.0) * 1.1;
        float star = pow(max(0.0, 1.0 - r), 2.0) * (pow(abs(cos(a * 3.0 + 0.4)), 60.0) + 0.5 * pow(abs(cos(a * 4.0 - 0.7)), 90.0)) * 0.35;
        vec3 c = vec3(1.0, 0.93, 0.78) * (halo + core) + vec3(1.0, 0.86, 0.6) * star;
        gl_FragColor = vec4(c * power * facing, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.renderOrder = 30;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
};

/** Dust in the beam. It moves only while the page draws. @param {any} THREE @param {any} numbers */
export const dust = (THREE, numbers) => {
  const count = 170;
  const seed = new Float32Array(count * 3);
  let s = 41;
  for (let i = 0; i < seed.length; i++) {
    s = (s * 16807) % 2147483647;
    seed[i] = s / 2147483647;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { ...numbers, time: { value: 0 }, size: { value: 30 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `uniform vec3 wkNose; uniform vec3 wkDir; uniform float time; uniform float size; varying float bright;
      void main() {
        vec3 side = normalize(cross(wkDir, vec3(0.0, 1.0, 0.0))); vec3 up = cross(side, wkDir);
        float t = fract(position.x + time * 0.006 * (0.5 + position.z)) * 20.0 + 0.6;
        float a = position.y * 6.283 + time * 0.09 * (position.z - 0.5); float q = sqrt(fract(position.z * 7.31)) * 0.86;
        float r = q * (${APERTURE.toFixed(2)} + t * ${SPREAD.toFixed(3)});
        vec3 p = wkNose + wkDir * t + side * cos(a) * r + up * (sin(a) * r + sin(time * 0.3 + position.x * 40.0) * 0.12);
        bright = (0.35 + 0.65 * fract(position.x * 13.7)) * (1.0 - q * 0.75) * smoothstep(0.6, 2.0, t) * (1.0 - t / 21.0) * (0.75 + 0.25 * sin(time * 1.4 + position.z * 60.0));
        vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m;
        gl_PointSize = clamp(size * (0.05 + 0.09 * fract(position.y * 9.7)) / -m.z, 1.5, 14.0);
      }`,
    fragmentShader: `varying float bright; uniform float wkPower; uniform float wkWide;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.95, 0.82) * (1.0 - smoothstep(0.2, 1.0, r)) * bright * wkPower * (1.0 - wkWide) * 1.6, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 22;
  points.visible = false;
  return points;
};
