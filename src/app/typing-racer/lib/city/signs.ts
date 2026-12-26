import * as THREE from "three";

import {
  createInstances,
  FRAGMENT,
  LOOP,
  OUTPUT,
  pick,
  random,
  uniforms,
  VERTEX,
  WALL,
} from "./shared";

/** Where each sign is on signs.webp, in squares of an eighth of the image. */
const TALL = [
  { cell: [0, 0, 1, 4], glow: "#ff2f12" },
  { cell: [1, 0, 1, 4], glow: "#ff5a1c" },
  { cell: [2, 0, 1, 4], glow: "#ffd9a0" },
  { cell: [3, 0, 1, 4], glow: "#4dff9a" },
];
const SPACE_BAR = { cell: [4, 0, 4, 2], glow: "#ff4a1c" };
const SQUARE = [
  { cell: [4, 2, 2, 2], glow: "#ff9a1f" },
  { cell: [6, 2, 2, 2], glow: "#4dff9a" },
  { cell: [0, 4, 2, 2], glow: "#ff6a1c" },
  { cell: [2, 4, 2, 2], glow: "#fff1d6" },
  { cell: [4, 4, 2, 2], glow: "#ff6a3c" },
  { cell: [6, 4, 2, 2], glow: "#ff3a1c" },
];
const WIDE = [
  { cell: [0, 6, 2, 1], glow: "#ff8a1f" },
  { cell: [2, 6, 2, 1], glow: "#ff2f12" },
  { cell: [4, 6, 2, 1], glow: "#ffab1f" },
  { cell: [6, 6, 2, 1], glow: "#2fd6c4" },
];
const ROAD_SIGN = { cell: [0, 7, 4, 1], glow: "#000000" };
const FINISH = { cell: [4, 7, 4, 1], glow: "#ff8a3c" };

type Sign = {
  cell: number[];
  glow: string;
  spot: number[];
  /** Meters per square of the image. */
  scale: number;
  /** Quarter turns. Zero faces the drivers. */
  turn: number;
};

/** How far the glow reaches, compared to the short side of the sign. */
const REACH = 0.85;

const vertexShader = /* glsl */ `
  ${VERTEX}
  uniform float uFinish, uReach;
  attribute vec4 aSpot, aCell;
  attribute vec3 aGlow;
  attribute vec2 aSize;
  varying vec2 vPlace, vSize;
  varying vec3 vWorld, vGlow;
  varying vec4 vCell;
  varying float vFlicker;
  void main() {
    vCell = aCell;
    vGlow = aGlow;
    vSize = aSize;
    // A few of them are about to break.
    float luck = fract(aSpot.z * 0.137 + aSpot.y);
    vFlicker = luck < 0.12 ? 0.3 + 0.7 * step(0.2, fract(sin(floor(uTime * 13.0) + aSpot.z) * 437.5)) : 1.0;

    vPlace = position.xy * (aSize + 2.0 * uReach * min(aSize.x, aSize.y));
    float angle = aSpot.w * 1.5708;
    float z = uFinish < 0.0 ? uFinish : loopZ(aSpot.z);
    vWorld = vec3(aSpot.xy, z) + vec3(cos(angle) * vPlace.x, vPlace.y, -sin(angle) * vPlace.x);
    gl_Position = projectionMatrix * viewMatrix * bend(vWorld);
  }
`;

const VARYINGS = /* glsl */ `
  varying vec2 vPlace, vSize;
  varying vec3 vWorld, vGlow;
  varying vec4 vCell;
  varying float vFlicker;
`;

const boardShader = /* glsl */ `
  ${FRAGMENT}
  ${VARYINGS}
  uniform sampler2D uSigns;
  void main() {
    vec2 spot = vPlace / vSize + 0.5;
    spot = (vCell.xy + vec2(spot.x, 1.0 - spot.y) * vCell.zw) / 8.0;
    vec3 color = texture2D(uSigns, vec2(spot.x, 1.0 - spot.y)).rgb;
    color = gl_FrontFacing ? pow(color, vec3(1.25)) * 1.6 * vFlicker : vec3(0.01);
    gl_FragColor = vec4(addSmog(color, vWorld), 1.0);
    ${OUTPUT}
  }
`;

const glowShader = /* glsl */ `
  ${FRAGMENT}
  ${VARYINGS}
  uniform float uReach;
  void main() {
    vec2 outside = max(abs(vPlace) - vSize * 0.5, 0.0);
    float gap = length(outside) / (min(vSize.x, vSize.y) * uReach);
    // The board is there, at exactly the same depth.
    if (gap == 0.0) discard;
    float fog = exp(-pow(distance(vWorld, cameraPosition) / 330.0, 1.5));
    float light = pow(max(1.0 - gap, 0.0), 2.6) * 0.2 * vFlicker * fog;
    gl_FragColor = vec4(vGlow * light, 1.0);
    ${OUTPUT}
  }
`;

function createMesh(signs: Sign[], texture: THREE.Texture) {
  const attributes = {
    aSpot: signs.map(({ spot, turn }) => [...spot, turn]),
    aCell: signs.map(({ cell }) => cell),
    aGlow: signs.map(({ glow }) => new THREE.Color(glow).toArray()),
    aSize: signs.map(({ cell, scale }) => [cell[2] * scale, cell[3] * scale]),
  };
  const shared = {
    ...uniforms,
    uSigns: { value: texture },
    /** Below zero, this is where the sign is. */
    uFinish: { value: 0 },
  };
  const boards = createInstances(
    new THREE.PlaneGeometry(),
    new THREE.ShaderMaterial({
      uniforms: { ...shared, uReach: { value: 0 } },
      side: THREE.DoubleSide,
      vertexShader,
      fragmentShader: boardShader,
    }),
    attributes,
  );
  const glow = createInstances(
    new THREE.PlaneGeometry(),
    new THREE.ShaderMaterial({
      uniforms: { ...shared, uReach: { value: REACH } },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader,
      fragmentShader: glowShader,
    }),
    attributes,
  );
  const group = new THREE.Group().add(boards, glow);
  return { group, place: shared.uFinish };
}

export function createSigns(texture: THREE.Texture) {
  const signs: Sign[] = [];
  for (const side of [-1, 1]) {
    for (let z = 6; z < LOOP; z += 24) {
      const kind = random();
      if (kind < 0.42) {
        const scale = random(2.8, 4.6);
        signs.push({
          ...pick(TALL),
          scale,
          spot: [side * (WALL - scale / 2), random(9, 24), z],
          turn: 0,
        });
      } else if (kind < 0.8) {
        const scale = random(2.4, 4.2);
        signs.push({
          ...pick(SQUARE),
          scale,
          spot: [side * (WALL - scale), random(8, 20), z],
          turn: 0,
        });
      } else {
        signs.push({
          ...pick(SQUARE),
          scale: 5,
          spot: [side * (WALL - 0.9), random(9, 22), z],
          turn: -side,
        });
      }
      const scale = random(1.8, 2.8);
      signs.push({
        ...pick(WIDE),
        scale,
        spot: [side * (WALL - scale), random(3.5, 7), z + 11],
        turn: 0,
      });
    }
  }
  for (let z = 100; z < LOOP; z += 240) {
    signs.push(
      { ...SPACE_BAR, scale: 6, spot: [18 * pick([-1, 1]), 32, z], turn: 0 },
      { ...ROAD_SIGN, scale: 2.6, spot: [3.2, 9.4, z + 90], turn: 0 },
    );
  }
  return createMesh(signs, texture).group;
}

/** The gate over the finish line, which is where the END on the road signs is. */
export function createFinish(texture: THREE.Texture) {
  return createMesh(
    [{ ...FINISH, scale: 4.9, spot: [0, 9.6, 0], turn: 0 }],
    texture,
  );
}
