import * as THREE from "three";

/** The city repeats after this many meters. */
export const LOOP = 720;
/** Meters between street lamps. Fits into the loop. */
export const LAMP_GAP = 48;
export const ROAD_HALF_WIDTH = 9;
/** How far the walls beside the road are from its middle. */
export const WALL = 19;

/** Shared by every shader, so one change moves the whole city. */
export const uniforms = {
  uTime: { value: 0 },
  /** Meters driven. */
  uDistance: { value: 0 },
  /** How much the road bends to the right. */
  uCurve: { value: 0 },
};

/** The city always comes out the same. */
let seed = 7;
export function random(min = 0, max = 1) {
  seed = (seed * 16807) % 2147483647;
  return min + ((max - min) * seed) / 2147483647;
}

export const pick = <T>(items: readonly T[]) =>
  items[Math.floor(random(0, items.length))];

/** Moves things past the camera, which stays near zero and looks towards -z. */
export const VERTEX = /* glsl */ `
  uniform float uTime, uDistance, uCurve;
  const float LOOP = ${LOOP.toFixed(1)};

  float loopZ(float z) {
    return mod(z + uDistance, LOOP) - LOOP + 40.0;
  }

  vec4 bend(vec3 world) {
    world.x += uCurve * world.z * world.z;
    return vec4(world, 1.0);
  }
`;

export const FRAGMENT = /* glsl */ `
  uniform float uTime, uDistance;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1, 0)), f.x),
      mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
      f.y
    );
  }

  /** Smog, lit from below by the streets. */
  vec3 getSky(vec3 direction) {
    float height = max(direction.y, 0.0);
    float ahead = smoothstep(0.35, 1.0, -direction.z);
    vec3 color = mix(vec3(0.13, 0.05, 0.022), vec3(0.62, 0.17, 0.035), ahead);
    color = mix(color, vec3(0.028, 0.034, 0.034), smoothstep(-0.05, 0.3, height));
    return mix(color, vec3(0.004, 0.009, 0.012), smoothstep(0.2, 0.7, height));
  }

  vec3 addSmog(vec3 color, vec3 world) {
    vec3 ray = world - cameraPosition;
    float amount = 1.0 - exp(-pow(length(ray) / 270.0, 1.5));
    return mix(color, getSky(normalize(ray)), amount);
  }
`;

export const OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** One copy of a shape per item, with a value for every attribute. */
export function createInstances(
  shape: THREE.BufferGeometry,
  material: THREE.Material,
  attributes: Record<string, number[][]>,
) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = shape.index;
  geometry.attributes = { ...shape.attributes };
  for (const [name, values] of Object.entries(attributes)) {
    geometry.setAttribute(
      name,
      new THREE.InstancedBufferAttribute(
        new Float32Array(values.flat()),
        values[0].length,
      ),
    );
    geometry.instanceCount = values.length;
  }
  const mesh = new THREE.Mesh(geometry, material);
  // The shader decides where they are, so three can't know if they're in view.
  mesh.frustumCulled = false;
  return mesh;
}
