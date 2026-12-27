import * as THREE from "three";

import {
  createInstances,
  FRAGMENT,
  LOOP,
  OUTPUT,
  random,
  uniforms,
  VERTEX,
  WALL,
} from "./shared";

/** The expressway is on stilts, so the towers start below it. */
const GROUND = -30;

type Block = { spot: number[]; size: number[]; seed: number };

/** A tower that gets narrower in steps, with machines on top. */
function stackTower(x: number, z: number, width: number, height: number) {
  const blocks: Block[] = [];
  const seed = random();
  const depth = random(16, 26);
  const steps = Math.floor(random(1, 4));
  let base = GROUND;
  let size = 1;
  for (let step = 0; step < steps; step++) {
    const top = GROUND + (height - GROUND) * ((step + 1) / steps) ** 0.7;
    blocks.push({
      spot: [x, base, z],
      size: [width * size, top - base, depth * size],
      seed,
    });
    base = top;
    size *= random(0.6, 0.82);
  }
  for (let i = 0; i < 3; i++) {
    const isMast = i === 0;
    blocks.push({
      spot: [
        x + random(-0.3, 0.3) * width * size,
        base,
        z + random(-0.3, 0.3) * depth * size,
      ],
      size: isMast ? [0.5, random(8, 22), 0.5] : [4, random(2, 5), 4],
      // Below zero means that nobody lives there.
      seed: -1,
    });
  }
  return blocks;
}

function createBlocks() {
  const blocks: Block[] = [];
  for (const side of [-1, 1]) {
    for (let z = 0; z < LOOP; z += 24) {
      const width = random(14, 22);
      blocks.push(
        ...stackTower(side * (WALL + width / 2), z, width, random(16, 85)),
        ...stackTower(side * random(54, 72), z + 10, 24, random(60, 190)),
      );
      // Balconies, ducts, and boxes that stick out towards the road.
      for (let i = 0; i < 12; i++) {
        const isDuct = i % 4 === 0;
        blocks.push({
          spot: [side * (WALL - 0.2), random(-4, 40), z + random(-10, 10)],
          size: isDuct
            ? [1.2, random(12, 40), 0.8]
            : [random(1, 4), random(0.3, 1.8), random(1.5, 6)],
          seed: -1,
        });
      }
    }
  }
  // Bridges from one side of the road to the other.
  for (let z = 60; z < LOOP; z += 180) {
    blocks.push({
      spot: [0, random(19, 34), z],
      size: [80, random(4, 8), 7],
      seed: random(),
    });
  }
  return blocks;
}

export function createBuildings() {
  const blocks = createBlocks();
  const box = new THREE.BoxGeometry().translate(0, 0.5, 0);

  return createInstances(
    box,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        ${VERTEX}
        attribute vec3 aSpot, aSize;
        attribute float aSeed;
        varying vec3 vMeters, vNormal2, vWorld;
        flat varying float vSeed;
        void main() {
          vMeters = position * aSize + vec3(0.0, aSpot.y, 0.0);
          vNormal2 = normal;
          vSeed = aSeed;
          vec3 world = position * aSize + vec3(aSpot.xy, loopZ(aSpot.z));
          vWorld = world;
          gl_Position = projectionMatrix * viewMatrix * bend(world);
        }
      `,
      fragmentShader: /* glsl */ `
        ${FRAGMENT}
        varying vec3 vMeters, vNormal2, vWorld;
        flat varying float vSeed;

        void main() {
          bool isSide = abs(vNormal2.x) > 0.5;
          bool isWall = abs(vNormal2.y) < 0.5;
          vec2 wall = vec2(isSide ? vMeters.z : vMeters.x, vMeters.y);

          // Dark panels with seams, and streaks from years of rain.
          vec2 panel = abs(fract(wall / vec2(2.4, 3.2)) - 0.5);
          float seam = smoothstep(0.5, 0.47, max(panel.x, panel.y));
          float streaks = noise(wall * vec2(1.9, 0.07)) * 0.7 + noise(wall * 0.35) * 0.3;
          float surface = (0.3 + streaks) * (0.55 + 0.45 * seam);
          vec3 color = vec3(0.007, 0.0135, 0.0155) * surface;
          // The streets below light the lower floors.
          color += vec3(0.05, 0.016, 0.006) * exp(-max(vWorld.y + 6.0, 0.0) / 9.0) * surface;
          color *= isWall ? isSide ? 1.0 : 0.6 : 0.4;

          if (vSeed >= 0.0 && isWall) {
            float style = fract(vSeed * 91.7);
            bool isOffice = style < 0.4;
            bool isSlit = style > 0.8;
            // Long ribbons of glass, homes, or slits as tall as the tower.
            vec2 room = isOffice ? vec2(1.3, 3.6) : isSlit ? vec2(4.8, 14.0) : vec2(1.6, 2.7);
            vec2 low = isOffice ? vec2(0.04, 0.42) : isSlit ? vec2(0.46, 0.02) : vec2(0.22, 0.3);
            vec2 high = isOffice ? vec2(0.96, 0.8) : isSlit ? vec2(0.54, 0.98) : vec2(0.78, 0.76);
            vec2 cell = wall / room;
            vec2 id = floor(cell) + floor(vSeed * 431.0);
            vec2 inside = fract(cell);
            vec2 blur = fwidth(cell);
            vec2 edges = smoothstep(low - blur, low + blur, inside) * smoothstep(high + blur, high - blur, inside);
            float pane = edges.x * edges.y;

            // Offices light up in groups, and homes one by one.
            vec2 group = isOffice ? vec2(floor(id.x / 5.0), id.y) : id;
            float chance = isOffice ? 0.34 : isSlit ? 0.6 : 0.3;
            float isLit = step(hash(group), chance);
            float brightness = 0.2 + 0.8 * hash(group + 9.0);
            float mood = hash(group + 5.0);
            vec3 lamp = mood < 0.72 ? vec3(1.0, 0.47, 0.14) : mood < 0.9 ? vec3(0.95, 0.85, 0.65) : vec3(0.2, 0.85, 0.62);
            if (isSlit) lamp = vSeed < 0.5 ? vec3(1.3, 0.1, 0.02) : vec3(1.2, 0.6, 0.2);
            // Ceiling lights, and shapes of furniture and people.
            else brightness *= (0.45 + 0.55 * inside.y) * (0.45 + 0.75 * noise(id * 7.0 + inside * vec2(5.0, 3.0)));

            // Windows smaller than a pixel would flicker.
            float detail = 1.0 - smoothstep(0.35, 1.0, max(blur.x, blur.y));
            vec3 near = mix(color, vec3(0.006, 0.008, 0.009), pane) + lamp * isLit * brightness * pane;
            vec3 far = color + lamp * chance * 0.13;
            color = mix(far, near, detail);
          }
          gl_FragColor = vec4(addSmog(color, vWorld), 1.0);
          ${OUTPUT}
        }
      `,
    }),
    {
      aSpot: blocks.map(({ spot }) => spot),
      aSize: blocks.map(({ size }) => size),
      aSeed: blocks.map(({ seed }) => [seed]),
    },
  );
}
