// What everything is made of. Two levels: «high» has lacquer over the paint and brushed metal that pulls its shine across the scratches.
// @ts-check

import { lit } from './light.js';
import { board, driverBoard, label } from './paint.js';

/** @param {any} THREE @param {any} numbers @param {number} sharp anisotropy of the card @param {ReturnType<typeof import('./bake.js').makeBakery>} maps */
export const makeMaterials = (THREE, numbers, sharp, maps) => {
  const picture = (/** @type {HTMLCanvasElement} */ canvas) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = sharp;
    return t;
  };
  /** Things only the high level has. @type {{ material: any, coat: number, pull: number }[]} */
  const fine = [];
  const slope = (/** @type {number} */ k) => new THREE.Vector2(k, k);
  /** @param {any} look @param {any} [how] how light.js treats it @param {{ coat?: number, pull?: number }} [rich] coat = lacquer, pull = brushed */
  const make = (look, how = {}, { coat = 0, pull = 0 } = {}) => {
    const material = lit(
      new (coat || pull ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ dithering: true, ...look }),
      numbers,
      how,
    );
    if (coat || pull) fine.push({ material, coat, pull });
    return material;
  };
  const steel = { color: '#c9ccd0', metalness: 1, roughness: 0.27, normalMap: maps.turned, normalScale: slope(0.8) };
  const steelCut = { color: '#c3c7cc', metalness: 1, roughness: 0.27, normalMap: maps.knurl };
  const coat = { color: '#131416', metalness: 0.55, roughness: 0.4, normalMap: maps.satin, normalScale: slope(0.7) };
  const coatCut = { color: '#131416', metalness: 0.55, roughness: 0.38, normalMap: maps.knurl };
  const brass = { color: '#d9a441', metalness: 1, roughness: 0.25, normalMap: maps.turned, normalScale: slope(0.8) };
  const mirror = { color: '#eef1f4', metalness: 1, roughness: 0.055, normalMap: maps.facets, normalScale: slope(0.44) };
  const nylon = { color: '#e8e4d6', metalness: 0, roughness: 0.44, normalMap: maps.satin, normalScale: slope(0.16) };
  const clear = { transparent: true, depthWrite: false };
  const cut = 0.21 / 2.5; // one diamond in the scale of the dirt
  const shell = (/** @type {any} */ look, /** @type {any} */ how, /** @type {number[]} */ rgb) => {
    const material = make({ ...look, ...clear }, { ...how, kind: 'xray' });
    material.userData.shell = new THREE.Color(...rgb);
    return material;
  };
  const glass = {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  };
  const m = {
    steel: make(steel, { smear: 0.16, wear: 0.4 }, { pull: 0.72 }),
    steelCut: make(steelCut, { smear: 0.16, wear: 0.5, scale: cut, cut: true }),
    coat: make(coat, { smear: 0.2, wear: 0.92 }, { coat: 0.55 }),
    coatCut: make(coatCut, { smear: 0.2, wear: 0.9, scale: cut, cut: true }),
    brass: make(brass, { smear: 0.2, wear: 0 }, { pull: 0.65 }),
    gold: make({ color: '#ffffff', metalness: 1, roughness: 0.24, vertexColors: true }),
    bore: make({ color: '#a4a8ad', metalness: 1, roughness: 0.46, normalMap: maps.turned }, { smear: 0.2 }),
    mirror: make(mirror, { kind: 'mirror' }),
    glass: make({ color: '#9fc4c2', metalness: 0, roughness: 0.02, opacity: 0.015, ...glass }, { kind: 'glass' }),
    glassEdge: make({ color: '#6fb0a4', metalness: 0, roughness: 0.08, opacity: 0.45, ...glass }, { kind: 'glass' }),
    seal: make({ color: '#b8301c', metalness: 0, roughness: 0.42, normalMap: maps.satin, normalScale: slope(0.4) }, { smear: 0.2 }),
    seal2: make({ color: '#17181b', metalness: 0, roughness: 0.62, normalMap: maps.satin }, { smear: 0.15 }),
    nylon: make(nylon, { smear: 0.12 }),
    plastic: make({ color: '#ffffff', metalness: 0, roughness: 0.42, vertexColors: true }),
    rubber: make({ color: '#c2570f', metalness: 0, roughness: 0.6, normalMap: maps.satin, normalScale: slope(0.45) }, { smear: 0.22 }),
    board: make({ map: picture(board()), metalness: 0, roughness: 0.32 }),
    driverBoard: make({ map: picture(driverBoard()), metalness: 0.1, roughness: 0.3 }),
    phosphor: make({ color: '#ffb800', metalness: 0, roughness: 0.6, emissive: '#ffe2a0', emissiveIntensity: 0 }),
    label: make(
      { map: picture(label()), metalness: 0.35, roughness: 0.42, normalMap: maps.satin, normalScale: slope(0.35) },
      { smear: 0.22 },
      { coat: 0.9 },
    ),
    wood: make({ color: '#9c6a52', map: maps.wood, normalMap: maps.woodSlope, metalness: 0, roughness: 0.42 }, {}, { coat: 0.7 }),
    leather: make({ map: maps.ball, normalMap: maps.ballSlope, metalness: 0, roughness: 0.46 }),
    // the same things with the light going through them: the look of «Current»
    xray: {
      steel: shell(steel, {}, [0.3, 0.33, 0.36]),
      steelCut: shell(steelCut, { cut: true, wear: 0.01, scale: cut }, [0.3, 0.33, 0.36]),
      coat: shell(coat, {}, [0.1, 0.24, 0.34]),
      coatCut: shell(coatCut, { cut: true, wear: 0.01, scale: cut }, [0.08, 0.18, 0.26]),
      brass: shell(brass, {}, [0.5, 0.3, 0.06]),
      mirror: shell({ ...mirror, normalMap: null }, {}, [0.34, 0.38, 0.42]),
      nylon: shell(nylon, {}, [0.4, 0.4, 0.36]),
    },
  };
  m.wood.normalMap.wrapS = m.wood.normalMap.wrapT = THREE.RepeatWrapping;
  return {
    ...m,
    /** @param {boolean} high */
    setLevel(high) {
      for (const { material, coat: c, pull } of fine) {
        material.clearcoat = high ? c : 0;
        material.clearcoatRoughness = 0.09;
        material.anisotropy = high ? pull : 0;
      }
    },
  };
};
