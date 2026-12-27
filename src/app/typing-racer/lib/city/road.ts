import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import {
  createInstances,
  FRAGMENT,
  LAMP_GAP,
  LOOP,
  OUTPUT,
  ROAD_HALF_WIDTH,
  uniforms,
  VERTEX,
} from "./shared";

const LENGTH = 620;

/** Wet asphalt, a mirror that smears what it shows. */
export function createRoad(cars: THREE.Vector4[]) {
  const plane = new THREE.PlaneGeometry(
    2 * ROAD_HALF_WIDTH + 1,
    LENGTH,
    1,
    120,
  );
  // Only its height matters to the mirror, so it can start behind the camera.
  plane.translate(0, LENGTH / 2 - 30, 0);

  const road = new Reflector(plane, {
    multisample: 0,
    shader: {
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
      },
      vertexShader: /* glsl */ `
        ${VERTEX}
        uniform mat4 textureMatrix;
        varying vec4 vMirror;
        varying vec3 vWorld;
        void main() {
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          vec4 world = bend(vWorld);
          // The plane lies flat, so its own y points away from the camera.
          vMirror = textureMatrix * vec4(world.x, -world.z, 0.0, 1.0);
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: /* glsl */ `
        ${FRAGMENT}
        uniform sampler2D tDiffuse;
        uniform vec4 uCars[3];
        varying vec4 vMirror;
        varying vec3 vWorld;

        void main() {
          vec2 road = vec2(vWorld.x, vWorld.z - uDistance);
          float far = distance(vWorld, cameraPosition);
          float grain = (noise(road * 9.0) + noise(road * 23.0)) * 0.5 * smoothstep(50.0, 8.0, far);
          float wet = noise(road * vec2(0.5, 0.11)) * 0.65 + noise(road * vec2(1.3, 0.4)) * 0.35;
          float puddle = smoothstep(0.42, 0.62, wet);

          vec3 color = vec3(0.006, 0.0075, 0.008) * (0.5 + grain);

          // Lane lines, worn off in places.
          float blur = fwidth(road.x) + 0.02;
          float lane = abs(fract(road.x / 4.2) - 0.5) * 4.2;
          float dash = step(fract(road.y / 12.0), 0.42) * step(abs(road.x), 7.4);
          float paint = smoothstep(0.07 + blur, 0.07, lane) * dash;
          paint += smoothstep(0.09 + blur, 0.09, abs(abs(road.x) - 8.1));
          color += vec3(0.5, 0.42, 0.3) * paint * (0.25 + 0.4 * noise(road * 5.0));

          // Pools of light under the lamps.
          float lamp = (fract(road.y / ${LAMP_GAP.toFixed(1)} + 0.5) - 0.5) * ${LAMP_GAP.toFixed(1)};
          color += vec3(0.04, 0.022, 0.01) * exp(-lamp * lamp / 60.0) * (0.5 + grain);

          // Mirrored light smears towards the camera, less so in puddles.
          vec2 uv = vMirror.xy / vMirror.w;
          vec2 ripple = vec2(noise(road * vec2(9.0, 3.0) + uTime), noise(road * vec2(7.0, 4.0) - uTime)) - 0.5;
          uv += ripple * mix(0.012, 0.004, puddle) * vec2(1.0, 2.0);
          float smear = mix(0.12, 0.03, puddle);
          float shift = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.0058))));
          vec3 mirror = vec3(0.0);
          float total = 0.0;
          for (float i = 0.0; i < 14.0; i++) {
            float t = (i + shift) / 14.0;
            float weight = (1.0 - t) * (1.0 - t);
            mirror += texture2D(tDiffuse, uv - vec2(0.0, (t - 0.15) * smear)).rgb * weight;
            total += weight;
          }
          float grazing = pow(1.0 - normalize(cameraPosition - vWorld).y, 3.0);
          color += mirror / total * mix(0.22, 0.95, grazing) * mix(0.75, 1.0, puddle);

          // Head and tail lights of the three cars. Each has x, z, and heat.
          for (int i = 0; i < 3; i++) {
            vec2 gap = vWorld.xz - uCars[i].xy;
            float beam = smoothstep(-2.0, -9.0, gap.y) * exp(gap.y / 16.0);
            color += vec3(0.8, 0.72, 0.55) * beam * exp(-gap.x * gap.x / (3.0 + gap.y * gap.y * 0.03)) * (0.12 + 0.25 * grain);
            vec2 tail = gap - vec2(0.0, 3.4);
            color += vec3(0.9, 0.05, 0.015) * exp(-dot(tail * vec2(0.8, 0.5), tail * vec2(0.8, 0.5))) * (0.07 + 0.12 * uCars[i].z) * (0.4 + grain);
          }

          gl_FragColor = vec4(addSmog(color, vWorld), 1.0);
          ${OUTPUT}
        }
      `,
    },
  });
  // The mirror clones its uniforms, but these have to stay shared.
  Object.assign((road.material as THREE.ShaderMaterial).uniforms, uniforms, {
    uCars: { value: cars },
  });
  road.rotation.x = -Math.PI / 2;
  road.frustumCulled = false;
  return road;
}

const box = (size: number[], spot: number[], light = 0) => {
  const geometry = new THREE.BoxGeometry(...size).translate(
    ...(spot as [number, number, number]),
  );
  const count = geometry.attributes.position.count;
  geometry.setAttribute(
    "aLight",
    new THREE.BufferAttribute(new Float32Array(count).fill(light), 1),
  );
  return geometry;
};

/** Everything along the road that repeats with the lamps. */
export function createRoadside() {
  const edge = ROAD_HALF_WIDTH + 0.6;
  const shape = mergeGeometries([
    // The barrier, in pieces short enough to follow a bend.
    ...Array.from({ length: 6 }, (_, i) => {
      const z = (i - 2.5) * (LAMP_GAP / 6);
      return [
        box([0.5, 1.1, LAMP_GAP / 6], [edge, 0.55, z]),
        box([0.1, 0.09, LAMP_GAP / 6 - 0.5], [edge - 0.27, 0.92, z], 1),
        box([0.35, 0.5, 0.25], [edge, 1.35, z]),
        box([0.12, 0.12, LAMP_GAP / 6], [edge, 1.65, z]),
      ];
    }).flat(),
    // The lamp, which leans over the road.
    box([0.35, 8.4, 0.5], [edge + 0.4, 4.2, 0]),
    box([4.4, 0.25, 0.4], [edge - 1.6, 8.3, 0]),
    box([3, 0.1, 0.28], [edge - 2.2, 8.13, 0], 2),
  ]);

  const spots = [-1, 1].flatMap((side) =>
    Array.from({ length: LOOP / LAMP_GAP }, (_, i) => [side, i * LAMP_GAP]),
  );
  return createInstances(
    shape,
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        ${VERTEX}
        attribute vec2 aSpot;
        attribute float aLight;
        varying vec3 vWorld, vNormal2;
        varying float vLight, vSide;
        void main() {
          vLight = aLight;
          vSide = aSpot.x;
          vNormal2 = normal;
          // One middle for the whole piece, or it would tear at the seam.
          vec3 world = vec3(position.x * aSpot.x, position.y, position.z + loopZ(aSpot.y));
          vWorld = world;
          gl_Position = projectionMatrix * viewMatrix * bend(world);
        }
      `,
      fragmentShader: /* glsl */ `
        ${FRAGMENT}
        varying vec3 vWorld, vNormal2;
        varying float vLight, vSide;
        void main() {
          float lamp = abs(fract((vWorld.z - uDistance) / ${LAMP_GAP.toFixed(1)} + 0.5) - 0.5) * ${LAMP_GAP.toFixed(1)};
          vec3 color = vec3(0.03, 0.033, 0.034) * (0.35 + 0.65 * noise(vec2(vWorld.z - uDistance, vWorld.y * 3.0)));
          color += vec3(0.07, 0.036, 0.015) * exp(-lamp * lamp / 40.0) * (0.4 + 0.6 * abs(vNormal2.x));
          if (vLight > 1.5) color = vec3(2.4, 1.5, 0.8);
          else if (vLight > 0.5) color = vSide < 0.0 ? vec3(1.1, 0.02, 0.003) : vec3(1.3, 0.42, 0.06);
          gl_FragColor = vec4(addSmog(color, vWorld), 1.0);
          ${OUTPUT}
        }
      `,
    }),
    { aSpot: spots },
  );
}
