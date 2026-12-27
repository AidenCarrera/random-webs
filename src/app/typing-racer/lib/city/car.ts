import * as THREE from "three";
import {
  mergeGeometries,
  toCreasedNormals,
} from "three/addons/utils/BufferGeometryUtils.js";

import { createInstances, FRAGMENT, OUTPUT, random, uniforms } from "./shared";

/**
 * Slices of the body from tail to nose. Each has its place along the car, then
 * the points of its right half from the floor to the middle of the roof.
 */
const SLICES: [number, ...[number, number][]][] = [
  [
    2.28,
    [0.84, 0.36],
    [0.95, 0.5],
    [0.95, 0.8],
    [0.82, 0.86],
    [0.5, 0.87],
    [0, 0.87],
  ],
  [
    2.0,
    [0.9, 0.2],
    [1.02, 0.44],
    [1.0, 0.85],
    [0.8, 0.92],
    [0.52, 0.93],
    [0, 0.93],
  ],
  [
    1.25,
    [0.92, 0.15],
    [1.04, 0.42],
    [1.01, 0.84],
    [0.76, 0.93],
    [0.54, 1.0],
    [0, 1.01],
  ],
  [
    0.4,
    [0.9, 0.15],
    [0.96, 0.4],
    [0.93, 0.75],
    [0.76, 0.84],
    [0.52, 1.15],
    [0, 1.17],
  ],
  [
    -0.2,
    [0.9, 0.15],
    [0.95, 0.38],
    [0.92, 0.7],
    [0.76, 0.78],
    [0.5, 1.15],
    [0, 1.17],
  ],
  [
    -1.15,
    [0.92, 0.15],
    [0.98, 0.38],
    [0.98, 0.77],
    [0.76, 0.74],
    [0.48, 0.75],
    [0, 0.77],
  ],
  [
    -1.8,
    [0.92, 0.16],
    [1.04, 0.4],
    [1.0, 0.76],
    [0.74, 0.68],
    [0.42, 0.6],
    [0, 0.61],
  ],
  [
    -2.72,
    [0.74, 0.18],
    [0.9, 0.26],
    [0.86, 0.4],
    [0.62, 0.4],
    [0.4, 0.38],
    [0, 0.38],
  ],
];
/** Panels that meet at a smaller angle than this look like one, in radians. */
const CREASE = 0.45;
/** Bands between points, counted from the floor. The rest is paint. */
const isGlass = (slice: number, band: number) =>
  (band === 3 && slice >= 2 && slice <= 4) ||
  (band === 4 && (slice === 2 || slice === 4));

function createBody() {
  const paint: number[] = [];
  const glass: number[] = [];
  const addQuad = (target: number[], corners: number[][]) => {
    const [a, b, c, d] = corners;
    target.push(...a, ...b, ...c, ...a, ...c, ...d);
    // The left half is a mirror image, so it goes around the other way.
    const [e, f, g, h] = corners.map(([x, y, z]) => [-x, y, z]);
    target.push(...e, ...g, ...f, ...e, ...h, ...g);
  };

  for (let slice = 0; slice < SLICES.length - 1; slice++) {
    const [z1, ...back] = SLICES[slice];
    const [z2, ...front] = SLICES[slice + 1];
    for (let band = 0; band < back.length - 1; band++) {
      addQuad(isGlass(slice, band) ? glass : paint, [
        [...back[band], z1],
        [...front[band], z2],
        [...front[band + 1], z2],
        [...back[band + 1], z1],
      ]);
    }
  }
  for (const [slice, isTail] of [
    [SLICES[0], true],
    [SLICES.at(-1)!, false],
  ] as const) {
    const [z, ...points] = slice;
    for (let band = 0; band < points.length - 1; band++) {
      const [x1, y1] = points[band];
      const [x2, y2] = points[band + 1];
      const quad = [
        [0, y1, z],
        [x1, y1, z],
        [x2, y2, z],
        [0, y2, z],
      ];
      addQuad(paint, isTail ? quad : quad.toReversed());
    }
  }

  return [paint, glass].map((positions) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    return toCreasedNormals(geometry, CREASE);
  });
}

type Vector = [number, number, number];

const boxes = (...parts: [size: Vector, spot: Vector][]) =>
  mergeGeometries(
    parts.map(([size, spot]) =>
      new THREE.BoxGeometry(...size).translate(...spot),
    ),
  );

/** The same part on both sides. */
const pair = (size: Vector, [x, y, z]: Vector): [Vector, Vector][] => [
  [size, [x, y, z]],
  [size, [-x, y, z]],
];

const [BODY, GLASS] = createBody();
const TRIM = boxes(
  [
    [1.72, 0.3, 0.12],
    [0, 0.32, 2.24],
  ],
  [
    [1.8, 0.34, 0.02],
    [0, 0.69, 2.29],
  ],
  ...[-0.5, -0.25, 0, 0.25, 0.5].map((x): [Vector, Vector] => [
    [0.03, 0.2, 0.5],
    [x, 0.24, 2.14],
  ]),
  ...pair([0.05, 0.1, 3], [0.97, 0.2, -0.2]),
  // Slats over the engine.
  ...[0.7, 0.9, 1.1, 1.3].map((z): [Vector, Vector] => [
    [0.86, 0.03, 0.1],
    [0, 1.13 - (z - 0.5) * 0.17, z],
  ]),
  ...pair([0.08, 0.1, 0.12], [0.5, 1.12, -0.5]),
);
const WING = boxes(
  [
    [1.96, 0.03, 0.34],
    [0, 1.24, 2.12],
  ],
  ...pair([0.03, 0.1, 0.4], [0.98, 1.235, 2.12]),
  ...pair([0.03, 0.34, 0.16], [0.5, 1.07, 2.08]),
);
const EXHAUST = mergeGeometries(
  [-0.3, 0.3].map((x) =>
    new THREE.CylinderGeometry(0.1, 0.12, 0.25, 6, 1, true)
      .rotateX(Math.PI / 2)
      .translate(x, 0.4, 2.32),
  ),
);
const createDisc = (radius: number, width: number) =>
  new THREE.CylinderGeometry(radius, radius, width, 32).rotateZ(Math.PI / 2);
const TIRE = createDisc(0.34, 0.3);
/** The dark gap around a wheel, which pokes out of the body a little less. */
const ARCH = createDisc(0.41, 0.3);
const RIM = mergeGeometries([
  new THREE.TorusGeometry(0.23, 0.02, 6, 20).rotateY(Math.PI / 2),
  ...Array.from({ length: 5 }, (_, i) =>
    new THREE.BoxGeometry(0.03, 0.46, 0.05).rotateX((i * Math.PI) / 5),
  ),
]);
const WHEELS = [
  [0.92, 0.34, 1.36],
  [-0.92, 0.34, 1.36],
  [0.92, 0.34, -1.52],
  [-0.92, 0.34, -1.52],
];

const dark = new THREE.MeshStandardMaterial({
  color: "#0a0b0b",
  roughness: 0.55,
  metalness: 0.4,
});
const glass = new THREE.MeshStandardMaterial({
  color: "#050607",
  roughness: 0.06,
  metalness: 0.9,
});
const steel = new THREE.MeshStandardMaterial({
  color: "#c9beb0",
  roughness: 0.3,
  metalness: 1,
});
// Brighter than white, so it still looks lit after tone mapping.
const lamp = (color: string, strength: number) =>
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(strength),
  });
const TAIL_LIGHT = lamp("#ff0c02", 1.15);
const HEADLIGHT = lamp("#fff0d0", 3);

const additive = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
};

export type CarStyle = {
  paint: string;
  hasWing?: boolean;
  /** Width, height, and place of each tail light on the right half. */
  tailLights: [width: number, height: number, x: number, y: number][];
};

/** Follows a car with the water its tires throw up. */
function createSpray(speed: { value: number }) {
  const drops = Array.from({ length: 46 }, (_, index) => [
    index % 2 ? 0.9 : -0.9,
    random(),
    random(),
  ]);
  return createInstances(
    new THREE.PlaneGeometry(),
    new THREE.ShaderMaterial({
      ...additive,
      uniforms: { ...uniforms, uSpeed: speed },
      vertexShader: /* glsl */ `
        uniform float uTime, uSpeed;
        attribute vec3 aDrop;
        varying vec2 vPlace;
        varying float vAge;
        void main() {
          vAge = fract(uTime * (1.1 + aDrop.y * 0.7) + aDrop.z);
          float power = min(uSpeed / 60.0, 1.4);
          vec3 spot = vec3(
            aDrop.x * (1.0 + vAge * 0.35) + (aDrop.y - 0.5) * vAge * 1.4,
            0.12 + vAge * (0.5 + aDrop.y * 0.8) * power,
            1.7 + vAge * 5.5 * power
          );
          vec4 view = modelViewMatrix * vec4(spot, 1.0);
          view.xy += position.xy * (0.3 + vAge * 1.5) * power;
          vPlace = position.xy;
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uSpeed;
        varying vec2 vPlace;
        varying float vAge;
        void main() {
          float light = pow(max(1.0 - length(vPlace) * 2.0, 0.0), 1.5);
          float strength = min(uSpeed / 60.0, 1.0) * (1.0 - vAge) * smoothstep(0.0, 0.1, vAge);
          vec3 color = mix(vec3(0.9, 0.22, 0.1), vec3(0.5, 0.42, 0.34), vAge);
          gl_FragColor = vec4(color, light * strength * 0.16);
          ${OUTPUT}
        }
      `,
    }),
    { aDrop: drops },
  );
}

export class Car {
  readonly group = new THREE.Group();
  /** Leans and slides without its spray. */
  private body = new THREE.Group();
  private wheels: THREE.Group[] = [];
  /** From 0 to 1, the length of the flames. */
  private heat = { value: 0 };
  private speed = { value: 0 };

  constructor({ paint, hasWing, tailLights }: CarStyle) {
    const coat = new THREE.MeshPhysicalMaterial({
      color: paint,
      roughness: 0.42,
      metalness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
    });
    this.body.add(
      new THREE.Mesh(BODY, coat),
      new THREE.Mesh(GLASS, glass),
      new THREE.Mesh(TRIM, dark),
      new THREE.Mesh(EXHAUST, steel),
      new THREE.Mesh(
        boxes(
          ...tailLights.flatMap(([width, height, x, y]) =>
            pair([width, height, 0.04], [x, y, 2.31]),
          ),
        ),
        TAIL_LIGHT,
      ),
      new THREE.Mesh(
        boxes(...pair([0.36, 0.05, 0.06], [0.64, 0.42, -2.66])),
        HEADLIGHT,
      ),
    );
    if (hasWing) this.body.add(new THREE.Mesh(WING, coat));

    for (const [x, y, z] of WHEELS) {
      const wheel = new THREE.Group();
      wheel.position.set(x, y, z);
      const rim = new THREE.Mesh(RIM, steel);
      rim.position.x = Math.sign(x) * 0.15;
      wheel.add(new THREE.Mesh(TIRE, dark), rim);
      this.wheels.push(wheel);
      const arch = new THREE.Mesh(ARCH, dark);
      arch.position.set(x - Math.sign(x) * 0.02, y + 0.03, z);
      this.body.add(wheel, arch);
    }

    this.body.add(this.createGlow(), ...this.createFlames());
    this.group.add(this.body, createSpray(this.speed));
  }

  /** The haze around the tail lights. */
  private createGlow() {
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 2.2),
      new THREE.ShaderMaterial({
        ...additive,
        vertexShader: /* glsl */ `
          varying vec2 vPlace;
          varying float vFacing;
          void main() {
            vPlace = position.xy;
            // From the side, it would cover the car instead of surrounding it.
            vFacing = pow(max(normalize(cameraPosition - modelMatrix[3].xyz).z, 0.0), 8.0);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec2 vPlace;
          varying float vFacing;
          void main() {
            vec2 gap = vec2(max(abs(vPlace.x) - 0.8, 0.0), vPlace.y);
            float light = pow(max(1.0 - length(gap * vec2(0.68, 1.0)), 0.0), 3.0);
            gl_FragColor = vec4(vec3(1.0, 0.05, 0.012) * light * 0.6 * vFacing, 1.0);
            ${OUTPUT}
          }
        `,
      }),
    );
    // Inside the body, so it only shows around it.
    glow.position.set(0, 0.7, 2.2);
    return glow;
  }

  private createFlames() {
    const material = new THREE.ShaderMaterial({
      ...additive,
      uniforms: { ...uniforms, uHeat: this.heat },
      vertexShader: /* glsl */ `
        uniform float uHeat;
        varying vec2 vPlace;
        void main() {
          vPlace = uv;
          vec3 spot = position;
          spot.z *= 0.35 + uHeat * 2.4;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(spot, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        ${FRAGMENT}
        uniform float uHeat;
        varying vec2 vPlace;
        void main() {
          float along = vPlace.x;
          float across = abs(vPlace.y - 0.5) * 2.0;
          float shake = noise(vec2(along * 5.0 - uTime * 22.0, vPlace.y * 3.0));
          float body = smoothstep(1.0, 0.0, (across + shake * along * 0.7) / max(1.0 - along, 0.01)) * (1.0 - along);
          vec3 color = mix(vec3(1.0, 0.95, 0.8) * 3.0, vec3(1.0, 0.24, 0.03) * 2.0, smoothstep(0.0, 0.5, along));
          gl_FragColor = vec4(color * body * smoothstep(0.0, 0.15, uHeat), 1.0);
          ${OUTPUT}
        }
      `,
    });
    // Two crossed sheets per exhaust, from z = 0 backwards.
    const sheet = new THREE.PlaneGeometry(1, 0.26)
      .translate(0.5, 0, 0)
      .rotateY(-Math.PI / 2);
    const shape = mergeGeometries([sheet, sheet.clone().rotateZ(Math.PI / 2)]);
    return [-0.3, 0.3].map((x) => {
      const flame = new THREE.Mesh(shape, material);
      flame.position.set(x, 0.4, 2.42);
      return flame;
    });
  }

  /** Drives on by one frame. Slides sideways by `slide`, from -1 to 1. */
  update(seconds: number, speed: number, heat: number, slide: number) {
    this.speed.value = speed;
    this.heat.value = heat;
    const { uTime, uDistance } = uniforms;
    for (const wheel of this.wheels)
      wheel.rotation.x -= (speed * seconds) / 0.34;
    // The road is never quite flat.
    const bumps = Math.min(speed / 60, 1);
    this.body.position.y =
      Math.sin(uDistance.value * 0.9 + uTime.value) * 0.008 * bumps;
    this.body.rotation.set(-heat * 0.012, slide * 0.32, slide * 0.05);
  }
}
