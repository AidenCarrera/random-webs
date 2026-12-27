import * as THREE from "three";

import {
  createInstances,
  FRAGMENT,
  OUTPUT,
  random,
  uniforms,
  VERTEX,
} from "./shared";

const DROPS = 900;
const FLYERS = 260;

const additive = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
};

/** Rain in a box around the camera, which leans back as you speed up. */
export function createRain(speed: { value: number }) {
  const rain = createInstances(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      ...additive,
      uniforms: { ...uniforms, uSpeed: speed },
      vertexShader: /* glsl */ `
        ${VERTEX}
        uniform float uSpeed;
        attribute vec3 aSpot;
        varying vec2 vPlace;
        varying float vFade;
        void main() {
          vec3 area = vec3(26.0, 14.0, 34.0);
          vec3 drop = aSpot * area;
          drop.y -= uTime * 21.0;
          drop.z += uDistance;
          drop = mod(drop - cameraPosition + area * 0.5, area) - area * 0.5 + cameraPosition;
          vec4 head = viewMatrix * vec4(drop, 1.0);
          vec4 tail = viewMatrix * vec4(drop + vec3(0.0, 0.55, -0.026 * uSpeed), 1.0);
          vec2 along = normalize(tail.xy / tail.z - head.xy / head.z + 1e-5);
          vec4 view = mix(head, tail, position.y + 0.5);
          view.xy += vec2(-along.y, along.x) * position.x * 0.016;
          vPlace = position.xy;
          vFade = smoothstep(0.8, 3.0, -head.z) * smoothstep(17.0, 9.0, -head.z);
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vPlace;
        varying float vFade;
        void main() {
          gl_FragColor = vec4(vec3(0.75, 0.68, 0.58), (0.5 - abs(vPlace.y)) * vFade * 0.42);
          ${OUTPUT}
        }
      `,
    }),
    {
      aSpot: Array.from({ length: DROPS }, () => [
        random(),
        random(),
        random(),
      ]),
    },
  );
  rain.renderOrder = 3;
  return rain;
}

/** Lines of traffic high above the road. */
export function createFlyers() {
  const lanes = Array.from({ length: 9 }, (_, index) => ({
    height: random(38, 88),
    across: random(-1, 1) * 60,
    z: random(-420, -110),
    isCrossing: index % 3 !== 0 ? 1 : 0,
    speed: random(16, 34) * (index % 2 ? 1 : -1),
  }));
  const flyers = Array.from({ length: FLYERS }, (_, index) => {
    const lane = lanes[index % lanes.length];
    return { lane, offset: random(0, 500) };
  });
  const mesh = createInstances(
    new THREE.PlaneGeometry(),
    new THREE.ShaderMaterial({
      ...additive,
      uniforms,
      vertexShader: /* glsl */ `
        ${VERTEX}
        attribute vec4 aLane;
        attribute vec2 aMove;
        varying vec2 vPlace;
        varying vec3 vWorld;
        varying float vIsLeaving;
        void main() {
          float along = mod(aMove.x + uTime * aMove.y, 500.0) - 250.0;
          vec3 world = aLane.w > 0.5
            ? vec3(along, aLane.x, aLane.z)
            : vec3(aLane.y, aLane.x, along - 260.0);
          vWorld = world;
          vPlace = position.xy;
          vIsLeaving = step(aMove.y, 0.0);
          vec4 view = viewMatrix * bend(world);
          view.xy += position.xy * vec2(aLane.w > 0.5 ? 4.2 : 2.2, 1.5);
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: /* glsl */ `
        ${FRAGMENT}
        varying vec2 vPlace;
        varying vec3 vWorld;
        varying float vIsLeaving;
        void main() {
          float light = pow(max(1.0 - length(vPlace) * 2.0, 0.0), 2.5);
          vec3 color = mix(vec3(1.0, 0.85, 0.6), vec3(1.0, 0.13, 0.04), vIsLeaving);
          float fog = exp(-distance(vWorld, cameraPosition) / 420.0);
          gl_FragColor = vec4(color * 2.4, light * fog);
          ${OUTPUT}
        }
      `,
    }),
    {
      aLane: flyers.map(({ lane }) => [
        lane.height,
        lane.across,
        lane.z,
        lane.isCrossing,
      ]),
      aMove: flyers.map(({ lane, offset }) => [offset, lane.speed]),
    },
  );
  return mesh;
}
