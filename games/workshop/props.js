// The things on the wall: a board with holes, tools, shelves with tins and boxes. They are built once, photographed as a relief (bake.js) and thrown away.
// Sizes in cm, z = away from the wall, y = up from the bench.
// @ts-check

import { lathe, slab } from './shapes.js';

/** Kind of the surface: what the photo shader paints on it. */
const [PLASTER, HOLES, WOOD, STEEL, PAINT, CARD] = [0, 1, 2, 3, 4, 5];

/** @param {any} THREE @param {string} noise */
export const wallThings = (THREE, noise) => {
  const mode = { value: 0 };
  /** @type {any[]} */
  const used = [];
  const material = new THREE.ShaderMaterial({
    uniforms: { mode },
    vertexShader: `attribute vec3 tone; attribute vec2 kind; varying vec3 n; varying vec3 p; varying vec3 c; varying vec2 k; varying vec3 own;
      void main() { own = position; vec4 w = modelMatrix * vec4(position, 1.0); p = w.xyz; n = mat3(modelMatrix) * normal; c = tone; k = kind; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp int; uniform int mode; varying vec3 n; varying vec3 p; varying vec3 c; varying vec2 k; varying vec3 own; ${noise}
      const vec2 BIG = vec2(4096.0);
      void main() {
        vec3 col = c, N = normalize(n); float rough = k.y, metal = 0.0, h = p.z; int what = int(k.x + 0.5); vec2 slope = vec2(0.0);
        if (what == ${PLASTER}) {
          float a = fbm(p.xy * 0.12 + 40.0, BIG, 3.0), b = fbm(p.xy * 1.6 + 40.0, BIG, 7.0);
          col *= mix(0.78, 1.12, a) * mix(0.93, 1.05, b); rough = 0.86;
          float e = 0.05; slope = -vec2(fbm((p.xy + vec2(e, 0.0)) * 1.6 + 40.0, BIG, 7.0) - b, fbm((p.xy + vec2(0.0, e)) * 1.6 + 40.0, BIG, 7.0) - b) / e * 0.035;
        } else if (what == ${HOLES}) {
          float fib = fbm(p.xy * vec2(3.0, 9.0) + 90.0, BIG, 11.0), big = fbm(p.xy * 0.2 + 9.0, BIG, 13.0);
          col *= mix(0.82, 1.16, fib) * mix(0.84, 1.1, big);
          vec2 q = mod(p.xy, 1.25) - 0.625; float r = length(q);
          float hole = 1.0 - smoothstep(0.13, 0.16, r); float rim = smoothstep(0.12, 0.16, r) * (1.0 - smoothstep(0.17, 0.22, r));
          if (N.z > 0.9) { col *= 1.0 - 0.94 * hole; slope = -q / max(r, 0.01) * rim * 0.55; h -= 0.35 * hole; }
          rough = 0.62;
        } else if (what == ${WOOD}) {
          vec2 g = abs(N.z) > 0.0 ? own.xy : own.xy; if (k.y > 0.5) g = g.yx;
          vec4 w = oak(g * 1.4 + 60.0, BIG, 33.0 + floor(c.b * 40.0)); col = w.rgb * c; rough = 0.42 + 0.2 * (0.5 - w.a);
        } else if (what == ${STEEL}) {
          float a = fbm(own.xy * 1.3 + 30.0, BIG, 17.0), line = vn(own.xy * vec2(3.0, 60.0) + 200.0, BIG, 19.0);
          float rust = smoothstep(0.62, 0.78, fbm(own.xy * 2.2 + 70.0, BIG, 23.0));
          metal = 1.0 - rust * 0.8; rough = mix(rough * mix(0.8, 1.35, a) + (line - 0.5) * 0.08, 0.8, rust);
          col = mix(col * mix(0.8, 1.05, a), vec3(0.16, 0.07, 0.03), rust * 0.75);
        } else if (what == ${PAINT}) {
          float a = fbm(own.xy * 1.1 + 50.0, BIG, 27.0); float chip = smoothstep(0.76, 0.79, fbm(own.xy * 2.6 + 10.0, BIG, 29.0) + (1.0 - N.z) * 0.12);
          col = mix(col * mix(0.82, 1.08, a), vec3(0.3, 0.3, 0.32), chip * 0.8); rough = mix(rough, 0.45, chip); metal = chip * 0.8;
        } else {
          float a = fbm(own.xy * vec2(1.0, 14.0) + 20.0, BIG, 31.0); col *= mix(0.86, 1.08, a); rough = 0.88;
        }
        N = normalize(N + vec3(slope, 0.0));
        if (mode == 0) gl_FragColor = vec4(col, 1.0);
        else if (mode == 1) gl_FragColor = vec4(N.xy * 0.5 + 0.5, clamp(h / 6.0, 0.0, 1.0), 1.0);
        else gl_FragColor = vec4(rough, metal, 0.0, 1.0);
      }`,
  });
  used.push(material);
  const group = new THREE.Group();
  group.userData = { mode };
  const colour = new THREE.Color();
  /** @param {any} geometry @param {number} kind @param {string} tone @param {number} [rough] */
  const put = (geometry, kind, tone, rough = 0.4) => {
    const n = geometry.getAttribute('position').count;
    colour.set(tone);
    const [tones, kinds] = [new Float32Array(n * 3), new Float32Array(n * 2)];
    for (let i = 0; i < n; i++) {
      tones.set([colour.r, colour.g, colour.b], i * 3);
      kinds.set([kind, rough], i * 2);
    }
    geometry.setAttribute('tone', new THREE.BufferAttribute(tones, 3));
    geometry.setAttribute('kind', new THREE.BufferAttribute(kinds, 2));
    used.push(geometry);
    return new THREE.Mesh(geometry, material);
  };
  const raw = (/** @type {import('./shapes.js').Shape} */ s) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(s.position), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(s.normal), 3));
    g.setIndex(s.index);
    return g;
  };
  /** Turned things stand upright: the axis of the lathe becomes y. */
  const turned = (/** @type {number[][]} */ corners, /** @type {number} */ kind, /** @type {string} */ tone, rough = 0.4) => {
    const g = raw(lathe(corners, { seg: 40 }));
    g.rotateZ(Math.PI / 2);
    return put(g, kind, tone, rough);
  };
  /** A plate with a round edge, cut along a line. @param {any} shape @param {number} deep @param {number} bevel */
  const plate = (shape, deep, bevel, /** @type {number} */ kind, /** @type {string} */ tone, rough = 0.4) =>
    put(
      new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(0.01, deep - bevel * 2),
        bevelEnabled: true,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 4,
        curveSegments: 20,
      }).translate(0, 0, bevel),
      kind,
      tone,
      rough,
    );
  const box = (
    /** @type {number} */ w,
    /** @type {number} */ h,
    /** @type {number} */ d,
    /** @type {number} */ r,
    /** @type {number} */ kind,
    /** @type {string} */ tone,
    rough = 0.5,
  ) => {
    const g = raw(slab(w, h, d, r, Math.min(0.12, d / 3)));
    g.rotateX(Math.PI / 2);
    return put(g, kind, tone, rough);
  };
  const hang = (
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {number} */ z,
    /** @type {number} */ turn,
    /** @type {any[]} */ ...meshes
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.z = turn;
    g.add(...meshes);
    group.add(g);
    return g;
  };
  const move = (/** @type {any} */ mesh, /** @type {number} */ x, /** @type {number} */ y, z = 0, turn = 0) => {
    mesh.position.set(x, y, z);
    mesh.rotation.z = turn;
    return mesh;
  };
  const outline = (/** @type {number[][]} */ points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

  // the wall itself and the board
  const back = put(new THREE.PlaneGeometry(120, 90), PLASTER, '#b4b1a6');
  group.add(back);
  hang(0, 12.4, 0.35, 0, box(32.5, 15, 0.55, 0.5, HOLES, '#b98d5c'));
  for (const x of [-15.3, 15.3])
    for (const y of [5.7, 19.1])
      hang(
        x,
        y,
        0.9,
        0,
        put(
          raw(
            lathe(
              [
                [0, 0.26],
                [0.1, 0.24, 0.05],
                [0.12, 0],
              ],
              { seg: 20 },
            ),
          ).rotateY(-Math.PI / 2),
          STEEL,
          '#b9bcc0',
          0.35,
        ),
      );
  const Z = 1.1; // tools hang on hooks a little before the board
  const hook = (/** @type {number} */ x, /** @type {number} */ y) =>
    hang(
      x,
      y,
      0.8,
      0,
      put(
        raw(
          lathe(
            [
              [0, 0.12],
              [1.5, 0.12],
              [1.55, 0],
            ],
            { seg: 12 },
          ),
        ).rotateY(-Math.PI / 2),
        STEEL,
        '#8e9297',
        0.4,
      ),
    );

  // hammer
  {
    const head = put(
      raw(
        lathe(
          [
            [-2.1, 0],
            [-2.1, 0.62, 0.1],
            [-1.5, 0.66, 0.1],
            [-1.2, 0.46, 0.15],
            [-0.6, 0.5, 0.1],
            [0.7, 0.55, 0.1],
            [0.9, 0.4],
            [0.9, 0],
          ],
          { seg: 32 },
        ),
      ),
      STEEL,
      '#7d8288',
      0.33,
    );
    const claw = plate(
      outline([
        [0.6, 0.55],
        [1.5, 0.5],
        [2.5, 0.1],
        [3, -0.5],
        [2.4, -0.2],
        [1.5, -0.1],
        [0.6, -0.5],
      ]),
      0.9,
      0.16,
      STEEL,
      '#7d8288',
      0.33,
    );
    const handle = turned(
      [
        [-9.4, 0],
        [-9.4, 0.5, 0.2],
        [-8.6, 0.62, 0.3],
        [-5.4, 0.5, 0.8],
        [-3, 0.4, 0.6],
        [-0.3, 0.42],
        [0.8, 0.42, 0.05],
        [0.8, 0],
      ],
      WOOD,
      '#ffffff',
      0.4,
    );
    hang(-12.4, 17, Z + 0.55, 0.03, handle, head, move(claw, 0, 0, -0.45));
    hook(-13, 16.2);
    hook(-11.7, 16.2);
  }
  // combination wrench
  {
    const s = outline([
      [-0.42, -3.4],
      [-0.38, 2.6],
      [-0.75, 3.2],
      [-1.45, 3.7],
      [-1.65, 4.6],
      [-1.3, 5.5],
      [-0.72, 5.9],
      [-0.78, 4.75],
      [0, 4.25],
      [0.78, 4.75],
      [0.72, 5.9],
      [1.3, 5.5],
      [1.65, 4.6],
      [1.45, 3.7],
      [0.75, 3.2],
      [0.38, 2.6],
      [0.42, -3.4],
    ]);
    const ring = new THREE.Shape().absarc(0, -4.3, 1.28, 0, Math.PI * 2, false);
    ring.holes.push(new THREE.Path().absarc(0, -4.3, 0.72, 0, Math.PI * 2, true));
    hang(-8.3, 12.2, Z, -0.03, plate(s, 0.55, 0.14, STEEL, '#c3c7cb', 0.2), plate(ring, 0.7, 0.16, STEEL, '#c3c7cb', 0.2));
    hook(-8.3, 16.1);
  }
  // screwdrivers
  for (const [x, y, tone, l] of /** @type {[number, number, string, number][]} */ ([
    [-5, 15, '#b3161e', 6.4],
    [-2.9, 15.2, '#d99a10', 5.6],
    [-0.8, 15.4, '#1c6b3a', 4.8],
  ])) {
    const grip = turned(
      [
        [-0.2, 0.26],
        [0, 0.46, 0.12],
        [0.5, 0.5, 0.2],
        [0.9, 0.4, 0.2],
        [1.3, 0.58, 0.2],
        [3.4, 0.62, 0.3],
        [3.8, 0.42, 0.2],
        [3.8, 0],
      ],
      PAINT,
      tone,
      0.24,
    );
    const flutes = [];
    for (let i = 0; i < 4; i++)
      flutes.push(
        move(
          turned(
            [
              [1.3, 0],
              [1.4, 0.09, 0.05],
              [3.3, 0.09, 0.05],
              [3.4, 0],
            ],
            PAINT,
            '#15151a',
            0.5,
          ),
          (i - 1.5) * 0.27,
          0,
          0.56 - Math.abs(i - 1.5) * 0.09,
        ),
      );
    const blade = turned(
      [
        [-l, 0],
        [-l, 0.12],
        [-l + 0.5, 0.19, 0.1],
        [0, 0.19],
      ],
      STEEL,
      '#c9ccd0',
      0.18,
    );
    const ferrule = turned(
      [
        [-0.5, 0.2],
        [-0.45, 0.3, 0.05],
        [0, 0.32],
      ],
      STEEL,
      '#9da1a6',
      0.25,
    );
    hang(x, y, Z + 0.5, 0, grip, blade, ferrule, ...flutes);
    hook(x, y - 0.6);
  }
  // hand saw
  {
    const blade = [
      [-4.2, 1.9],
      [6.6, 0.5],
      [6.75, -0.5],
    ];
    for (let i = 0; i <= 44; i++) blade.push([6.6 - i * 0.245, -1 - (i % 2 ? 0.17 : 0) - (i / 44) * 0.8]);
    const grip = outline([
      [-7.6, 1.6],
      [-7, 2.35],
      [-5.6, 2.5],
      [-3.4, 2.1],
      [-2.9, 1.3],
      [-3.5, 0.4],
      [-3.3, -0.7],
      [-3.9, -1.9],
      [-5.6, -2.3],
      [-7.3, -2.2],
      [-7.9, -1.5],
      [-7.3, -0.9],
      [-7.6, 0.2],
    ]);
    grip.holes.push(new THREE.Path().absellipse(-5.6, 0.15, 0.95, 1.35, 0, Math.PI * 2, true));
    hang(
      6.4,
      15.2,
      Z,
      0.02,
      plate(outline(blade), 0.12, 0.03, STEEL, '#b8bcc1', 0.24),
      move(plate(grip, 1.1, 0.3, WOOD, '#f4c9a0', 0.4), 0, 0, -0.35),
    );
    for (const [x, y] of [
      [-3.9, 1.3],
      [-3.9, -0.9],
    ])
      hang(
        6.4 + x,
        15.2 + y,
        Z + 0.72,
        0,
        put(
          raw(
            lathe(
              [
                [0, 0.24],
                [0.1, 0.22, 0.04],
                [0.12, 0],
              ],
              { seg: 20 },
            ),
          ).rotateY(-Math.PI / 2),
          STEEL,
          '#c9a55a',
          0.25,
        ),
      );
    hook(1, 16.6);
  }
  // pliers
  {
    const half = (/** @type {number} */ k) => {
      const handle = plate(
        outline(
          [
            [0.15 * k, -0.6],
            [0.75 * k, -0.4],
            [1.35 * k, -2],
            [1.6 * k, -4],
            [1.35 * k, -6.4],
            [0.95 * k, -6.9],
            [0.62 * k, -6.5],
            [0.8 * k, -4],
            [0.62 * k, -2.2],
          ].sort(() => 0),
        ),
        0.85,
        0.3,
        PAINT,
        '#174a9c',
        0.38,
      );
      const jaw = plate(
        outline([
          [-0.55 * k, -0.9],
          [0.55 * k, -0.7],
          [0.95 * k, 0.3],
          [0.8 * k, 1.5],
          [0.42 * k, 3.1],
          [0.05 * k, 3.2],
          [0.06 * k, 0.9],
          [-0.5 * k, 0.3],
        ]),
        0.7,
        0.16,
        STEEL,
        '#6f757c',
        0.28,
      );
      return [handle, jaw];
    };
    hang(
      13,
      10.2,
      Z,
      0.02,
      ...half(1),
      ...half(-1),
      put(
        raw(
          lathe(
            [
              [0, 0.5],
              [0.95, 0.5, 0.06],
              [1, 0.4, 0.05],
              [1, 0],
            ],
            { seg: 24 },
          ),
        ).rotateY(-Math.PI / 2),
        STEEL,
        '#a9adb2',
        0.25,
      ),
    );
    hook(12.5, 11.6);
  }
  // a roll of tape and a square below
  {
    const tape = new THREE.Shape().absarc(0, 0, 1.75, 0, Math.PI * 2, false);
    tape.holes.push(new THREE.Path().absarc(0, 0, 1.12, 0, Math.PI * 2, true));
    const core = new THREE.Shape().absarc(0, 0, 1.14, 0, Math.PI * 2, false);
    core.holes.push(new THREE.Path().absarc(0, 0, 0.98, 0, Math.PI * 2, true));
    hang(5.2, 9.3, Z, 0, plate(tape, 1.3, 0.05, PAINT, '#d8b23c', 0.3), plate(core, 1.34, 0.03, CARD, '#8a6a48'));
    hook(5.2, 10.2);
    hang(
      0.6,
      9.4,
      Z,
      0,
      move(box(0.95, 6.2, 0.75, 0.12, WOOD, '#e2a878', 0.3), -1.9, 0),
      move(box(7, 0.85, 0.14, 0.04, STEEL, '#c4c8cc', 0.24), 1.4, 2.4, 0.3),
    );
  }

  // shelves
  const tin = (/** @type {number} */ r, /** @type {number} */ h, /** @type {string} */ tone, /** @type {string} */ band) => [
    turned(
      [
        [0, 0],
        [0, r, 0.05],
        [0.12, r + 0.06, 0.03],
        [0.24, r, 0.03],
        [h - 0.24, r, 0.03],
        [h - 0.12, r + 0.06, 0.03],
        [h, r, 0.05],
        [h, 0],
      ],
      STEEL,
      '#b4b8bc',
      0.28,
    ),
    turned(
      [
        [0.42, r - 0.02],
        [0.44, r + 0.025, 0.01],
        [h - 0.44, r + 0.025, 0.01],
        [h - 0.42, r - 0.02],
      ],
      PAINT,
      tone,
      0.36,
    ),
    turned(
      [
        [h * 0.34, r + 0.01],
        [h * 0.35, r + 0.04, 0.01],
        [h * 0.68, r + 0.04, 0.01],
        [h * 0.69, r + 0.01],
      ],
      CARD,
      band,
    ),
  ];
  const TIN = [
    ['#a3151d', '#efe6cf'],
    ['#15508f', '#f0e3b8'],
    ['#d9960f', '#f6f0dd'],
    ['#22262e', '#c9b27a'],
    ['#2c6e49', '#efe9d6'],
  ];
  for (const side of [-1, 1])
    for (const [y, seed] of [
      [7.2, 0],
      [17, 3],
    ]) {
      const x0 = side < 0 ? -39 : 20;
      const board = put(raw(slab(19, 5.4, 0.75, 0.08, 0.06)), WOOD, '#d8b08a', 0.2);
      group.add(move(board, x0 + 9.5, y - 0.75, 2.7));
      for (const x of [2, 17]) group.add(move(box(1.1, 1.9, 0.9, 0.12, STEEL, '#4a4d52', 0.45), x0 + x, y - 1.6, 0));
      let x = x0 + 0.8;
      for (let i = 0; i < 7 && x < x0 + 17; i++) {
        const n = (i * 3 + seed + (side > 0 ? 1 : 0)) % 7;
        if (n === 2 || n === 5) {
          const [w, h] = [2.4 + (n % 3) * 0.5, 2.2 + ((i + seed) % 3) * 0.8];
          const card = box(w, h, 3.4, 0.05, CARD, n === 2 ? '#a5794c' : '#8f6a45');
          group.add(
            move(card, x + w / 2, y + h / 2, 1),
            move(box(w * 0.55, h * 0.4, 0.05, 0.02, CARD, '#efe9dc'), x + w / 2, y + h * 0.55, 4.4),
          );
          x += w + 0.35;
        } else {
          const [r, h] = [0.95 + (n % 4) * 0.24, 2.5 + ((n * 2 + i) % 4) * 0.65];
          const [tone, band] = TIN[(n + i + seed) % TIN.length];
          const g = hang(x + r, y, 1.2 + r + (i % 2) * 0.6, 0, ...tin(r, h, tone, band));
          g.rotation.y = i;
          x += r * 2 + 0.4;
        }
      }
    }
  // where the wall meets the bench: a strip of wood
  group.add(move(put(raw(slab(110, 0.6, 1.1, 0.02, 0.1)), WOOD, '#a9805c', 0.2), 0, 0, 0.3));
  return {
    group,
    dispose() {
      for (const x of used) x.dispose();
    },
  };
};
