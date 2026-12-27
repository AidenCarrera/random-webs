import * as THREE from "three";

import { PAPER, type Lcd } from "../lcd";

/** Fine grain, so big plastic faces don't look like they were drawn. */
function createGrain() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let index = 0; index < data.length; index += 4) {
    const value = 110 + Math.random() * 60;
    data.set([value, value, value, 255], index);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.repeat.set(0.45, 0.45);
  texture.needsUpdate = true;
  return texture;
}

export function createMaterials() {
  const grain = createGrain();
  const plastic = (color: string, roughness: number) =>
    new THREE.MeshStandardMaterial({ color, roughness });
  const shell = plastic("#c9c8c0", 0.52);
  shell.bumpMap = grain;
  shell.bumpScale = 0.55;
  const wheel = plastic("#4a4f55", 0.5);
  // Every side of the cylinder is a groove.
  wheel.flatShading = true;

  return {
    shell,
    /** The bottoms of the holes. */
    pit: plastic("#1b1d1f", 0.8),
    seam: plastic("#3a3b3c", 0.9),
    dark: plastic("#3b4046", 0.4),
    wheel,
    rubber: plastic("#7b8189", 0.7),
    berry: plastic("#b32a5c", 0.26),
    metal: new THREE.MeshStandardMaterial({
      color: "#c9ccd0",
      roughness: 0.3,
      metalness: 1,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: "#d08a4e",
      roughness: 0.28,
      metalness: 0.9,
    }),
    cartridge: plastic("#7d8288", 0.55),
    lens: new THREE.MeshPhysicalMaterial({
      color: "#4a5058",
      roughness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
    }),
    /** Black, so all that's left of it are its reflections. */
    glass: new THREE.MeshStandardMaterial({
      color: "#000000",
      roughness: 0.12,
      envMapIntensity: 0.45,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    light: new THREE.MeshStandardMaterial({
      color: "#4a1010",
      emissive: "#ff2a1c",
      roughness: 0.3,
    }),
    hidden: new THREE.MeshBasicMaterial({ visible: false }),
  };
}

export type Materials = ReturnType<typeof createMaterials>;

/** Shows a picture made of big pixels on something in the scene. */
export function createPictureTexture(lcd: Lcd) {
  const texture = new THREE.DataTexture(
    new Uint8Array(lcd.pixels.buffer),
    lcd.width,
    lcd.height,
  );
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  // The first row of pixels is the top one.
  texture.repeat.y = -1;
  texture.offset.y = 1;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Pixels that sit in front of the paper of an old display: they have small gaps
 * in between, and throw a shadow on it.
 */
export function createLcdMaterial(lcd: Lcd) {
  const map = new THREE.DataTexture(
    new Uint8Array(lcd.pixels.buffer),
    lcd.width,
    lcd.height,
  );
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;

  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: map },
      size: { value: new THREE.Vector2(lcd.width, lcd.height) },
      // The colors go straight to the screen, without any lighting.
      paper: {
        value: new THREE.Color().setStyle(PAPER, THREE.LinearSRGBColorSpace),
      },
      power: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vFacing;
      void main() {
        vUv = uv;
        vFacing = normalize(normalMatrix * normal).z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform vec2 size;
      uniform vec3 paper;
      uniform float power;
      varying vec2 vUv;
      varying float vFacing;

      const vec3 LUMA = vec3(0.3, 0.59, 0.11);

      // Sharp pixels, with edges as soft as one pixel of the real screen.
      vec3 readPixel(vec2 place, vec2 width) {
        vec2 inside = fract(place);
        vec2 edge = clamp(inside / width, 0.0, 0.5) +
          clamp((inside - 1.0) / width + 0.5, 0.0, 0.5);
        return texture2D(map, (floor(place) + edge) / size).rgb;
      }

      void main() {
        vec2 place = vec2(vUv.x, 1.0 - vUv.y) * size;
        vec2 width = max(fwidth(place), 0.0001);
        vec3 color = readPixel(place, width);

        float light = dot(color, LUMA);
        float above = dot(readPixel(place - vec2(1.1, 1.3), width * 2.5), LUMA);
        float shadow = max(0.0, light - above) * smoothstep(0.2, 0.5, light);
        color *= 1.0 - shadow * 0.3;

        vec2 cell = abs(fract(place) - 0.5) * 2.0;
        float gap = smoothstep(0.72, 1.0, max(cell.x, cell.y));
        float isVisible = 1.0 - smoothstep(0.22, 0.5, max(width.x, width.y));
        color = mix(color, paper, gap * isVisible * 0.22);

        vec3 off = paper * vec3(0.74, 0.76, 0.76);
        color = mix(off, color, power);

        // The glass sits a little above the display.
        vec2 fromCorner = vUv * vec2(size.x / size.y, 1.0);
        float shade = smoothstep(0.05, 0.0, 1.0 - vUv.y) * 0.3 +
          smoothstep(0.035, 0.0, fromCorner.x) * 0.2;
        color *= 1.0 - shade;
        color *= 0.55 + 0.45 * smoothstep(0.0, 0.8, vFacing);
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
}
