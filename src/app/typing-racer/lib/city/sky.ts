import * as THREE from "three";

import { FRAGMENT, OUTPUT, uniforms } from "./shared";

/** Smog, and the towers that are too far away to ever reach. */
export function createSky() {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 24),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vDirection;
        void main() {
          vDirection = position;
          gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        ${FRAGMENT}
        varying vec3 vDirection;

        /** A row of towers. More haze puts it further away. */
        vec3 addTowers(vec3 color, vec3 direction, float width, float height, float haze) {
          float angle = atan(direction.x, -direction.z) * width;
          float id = floor(angle);
          float inside = fract(angle);
          float tall = height * (0.35 + 0.65 * hash(vec2(id, width)));
          // Some get narrower on their way up.
          float step1 = step(0.5, hash(vec2(id, 3.0))) * 0.22;
          if (inside < step1 || inside > 1.0 - step1) tall *= 0.7;
          float edge = fwidth(direction.y);
          float mask = smoothstep(tall + edge, tall - edge, direction.y);

          vec2 cell = vec2(inside * 14.0, direction.y * 14.0 * width);
          float isLit = step(0.8, hash(floor(cell) + id * 17.0));
          vec2 pane = step(0.3, fract(cell));
          vec3 tower = vec3(0.012, 0.015, 0.016) + isLit * pane.x * pane.y * vec3(0.5, 0.24, 0.08);
          return mix(color, mix(tower, getSky(direction), haze), mask);
        }

        void main() {
          vec3 direction = normalize(vDirection);
          vec3 color = getSky(direction);
          // Low clouds that catch the light of the city.
          vec2 clouds = direction.xz / (0.12 + max(direction.y, 0.0));
          float cloud = noise(clouds * 1.3 + uTime * 0.02) * 0.6 + noise(clouds * 3.1 - uTime * 0.03) * 0.4;
          color += vec3(0.11, 0.035, 0.012) * smoothstep(0.35, 0.85, cloud) * smoothstep(0.8, 0.1, direction.y);
          color = addTowers(color, direction, 13.0, 0.42, 0.88);
          color = addTowers(color, direction, 21.0, 0.27, 0.7);
          gl_FragColor = vec4(color, 1.0);
          ${OUTPUT}
        }
      `,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  return sky;
}
