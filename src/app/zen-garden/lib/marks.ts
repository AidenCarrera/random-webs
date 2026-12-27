import {
  BufferGeometry,
  CatmullRomCurve3,
  CustomBlending,
  DoubleSide,
  Float32BufferAttribute,
  MaxEquation,
  Mesh,
  OneFactor,
  ShaderMaterial,
  Vector3,
} from "three";

import { GARDEN_SIZE, TINE_GAP, type Mark, type Point } from "./garden";

const RIBBON_STEP = 0.07;
const WAVE_LENGTH = 1.7;
const WAVE_HEIGHT = 0.2;
const RING_SEGMENTS = 160;
const TURN = Math.PI * 2;

const flat = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  side: DoubleSide,
  /** Draws marks straight onto a texture that covers the whole garden. */
  vertexShader: /* glsl */ `
    attribute vec4 mark;
    varying vec4 vMark;
    varying vec2 vPlace;
    void main() {
      vMark = mark;
      vPlace = position.xz;
      gl_Position = vec4(position.xz / ${(GARDEN_SIZE / 2).toFixed(1)}, 0.0, 1.0);
    }
  `,
};

/** Round ridges between narrow grooves. The mark is: across, width, along, length. */
const rakeMaterial = new ShaderMaterial({
  ...flat,
  fragmentShader: /* glsl */ `
    varying vec4 vMark;
    void main() {
      float gap = ${TINE_GAP.toFixed(2)};
      float ridge = 0.5 - 0.5 * cos(6.28318 * vMark.x / gap);
      float toEdge = min(vMark.x, vMark.y - vMark.x);
      float toEnd = min(vMark.z, vMark.w - vMark.z);
      float cover = smoothstep(0.0, gap * 0.1, toEdge) * smoothstep(0.0, 0.12, toEnd);
      gl_FragColor = vec4(vec3(ridge), cover);
    }
  `,
});

/** A thick line with round ends. The mark is: start x and z, end x and z. */
const createLineMaterial = (output: string) =>
  new ShaderMaterial({
    ...flat,
    uniforms: { reach: { value: 1 } },
    fragmentShader: /* glsl */ `
      uniform float reach;
      varying vec4 vMark;
      varying vec2 vPlace;
      void main() {
        vec2 line = vMark.zw - vMark.xy;
        vec2 toPlace = vPlace - vMark.xy;
        float t = clamp(dot(toPlace, line) / max(dot(line, line), 1e-6), 0.0, 1.0);
        float middle = clamp(1.0 - length(toPlace - line * t) / reach, 0.0, 1.0);
        gl_FragColor = ${output};
      }
    `,
  });

const waterMaterial = createLineMaterial("vec4(middle)");
// Streams that touch join into one, instead of piling up.
waterMaterial.blending = CustomBlending;
waterMaterial.blendEquation = MaxEquation;
waterMaterial.blendSrc = OneFactor;
waterMaterial.blendDst = OneFactor;

const levelMaterial = createLineMaterial(
  "vec4(vec3(0.5), smoothstep(0.0, 0.4, middle))",
);
const drainMaterial = createLineMaterial(
  "vec4(vec3(0.0), smoothstep(0.0, 0.4, middle))",
);

class Quads {
  private positions: number[] = [];
  private marks: number[] = [];
  private index: number[] = [];

  corner(x: number, z: number, mark: number[]) {
    this.positions.push(x, 0, z);
    this.marks.push(...mark);
  }

  /** Joins the last four corners: two before, and two after. */
  join() {
    const end = this.positions.length / 3;
    this.index.push(end - 4, end - 3, end - 2, end - 3, end - 1, end - 2);
  }

  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute("mark", new Float32BufferAttribute(this.marks, 4));
    return geometry.setIndex(this.index);
  }
}

/** Points sideways from a line. */
function getSide(line: Vector3[], step: number) {
  const before = line[Math.max(step - 1, 0)];
  const after = line[Math.min(step + 1, line.length - 1)];
  const length = before.distanceTo(after) || 1;
  return new Vector3(before.z - after.z, 0, after.x - before.x).divideScalar(
    length,
  );
}

/** A strip of raked sand along a smooth line through the points. */
function createStrip(points: Point[], width: number, isWavy: boolean) {
  const curve = new CatmullRomCurve3(
    points.map(([x, z]) => new Vector3(x, 0, z)),
  );
  const length = curve.getLength();
  const count = Math.max(2, Math.ceil(length / RIBBON_STEP));
  const straight = curve.getSpacedPoints(count);

  const line = straight.map((point, step) => {
    if (!isWavy) return point;
    const along = (step / count) * length;
    const fade = Math.min(1, along, length - along);
    const shift = Math.sin((along / WAVE_LENGTH) * TURN) * WAVE_HEIGHT * fade;
    return point.clone().addScaledVector(getSide(straight, step), shift);
  });

  const quads = new Quads();
  line.forEach(({ x, z }, step) => {
    const side = getSide(line, step).multiplyScalar(width / 2);
    const along = (step / count) * length;
    quads.corner(x - side.x, z - side.z, [0, width, along, length]);
    quads.corner(x + side.x, z + side.z, [width, width, along, length]);
    if (step > 0) quads.join();
  });
  return quads.build();
}

function createRing(
  [x, z]: Point,
  radius: number,
  width: number,
  part: number,
) {
  const count = Math.max(2, Math.ceil(RING_SEGMENTS * part));
  const length = (radius + width / 2) * part * TURN;

  const quads = new Quads();
  for (let step = 0; step <= count; step += 1) {
    const angle = (step / count) * part * TURN;
    // A whole ring has no ends to fade out.
    const along = part < 1 ? [(step / count) * length, length] : [1, 2];
    for (const across of [0, width]) {
      const reach = radius + across;
      quads.corner(x + Math.cos(angle) * reach, z + Math.sin(angle) * reach, [
        across,
        width,
        ...along,
      ]);
    }
    if (step > 0) quads.join();
  }
  return quads.build();
}

/** One rectangle per segment, large enough to hold its round ends. */
function createLine(points: Point[], reach: number) {
  const quads = new Quads();
  points.forEach((end, step) => {
    if (step === 0 && points.length > 1) return;
    const start = points[step - 1] ?? end;
    const mark = [...start, ...end];
    const left = Math.min(start[0], end[0]) - reach;
    const right = Math.max(start[0], end[0]) + reach;
    const top = Math.min(start[1], end[1]) - reach;
    const bottom = Math.max(start[1], end[1]) + reach;
    quads.corner(left, top, mark);
    quads.corner(right, top, mark);
    quads.corner(left, bottom, mark);
    quads.corner(right, bottom, mark);
    quads.join();
  });
  return quads.build();
}

function createLineMesh(
  geometry: BufferGeometry,
  material: ShaderMaterial,
  reach: number,
) {
  const mesh = new Mesh(geometry, material);
  mesh.onBeforeRender = () => {
    material.uniforms.reach.value = reach;
    material.uniformsNeedUpdate = true;
  };
  return mesh;
}

/** These outlive a stage, and would keep its renderer in memory. */
export function disposeMarkMaterials() {
  for (const material of [
    rakeMaterial,
    waterMaterial,
    levelMaterial,
    drainMaterial,
  ]) {
    material.dispose();
  }
}

const createGeometry = (mark: Mark, part: number) => {
  switch (mark.kind) {
    case "rake":
      return createStrip(mark.points, mark.width, mark.isWavy);
    case "ring":
      return createRing(mark.center, mark.radius, mark.width, part);
    case "water":
    case "smooth":
      return createLine(mark.points, mark.width / 2);
  }
};

/** Undoing draws every mark again, and working out their shapes takes longest. */
const shapes = new WeakMap<Mark, BufferGeometry>();

function getGeometry(mark: Mark, part: number) {
  if (part < 1) return createGeometry(mark, part);
  const shape = shapes.get(mark) ?? createGeometry(mark, 1);
  shapes.set(mark, shape);
  return shape;
}

type MarkMeshes = { sand?: Mesh; water?: Mesh };

/** What a mark changes about the shape of the sand, and about the water. */
export function createMarkMeshes(mark: Mark, part = 1): MarkMeshes {
  const geometry = getGeometry(mark, part);
  const reach = mark.width / 2;
  switch (mark.kind) {
    case "rake":
    case "ring":
      return { sand: new Mesh(geometry, rakeMaterial) };
    case "water":
      return { water: createLineMesh(geometry, waterMaterial, reach) };
    case "smooth":
      return {
        sand: createLineMesh(geometry, levelMaterial, reach),
        water: createLineMesh(geometry, drainMaterial, reach),
      };
  }
}
