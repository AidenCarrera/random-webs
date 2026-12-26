import * as THREE from "three";

import {
  DOT_FRAGMENT,
  DOT_VERTEX,
  STRAND_FRAGMENT,
  STRAND_VERTEX,
} from "./shaders";

export type Uniforms = Record<string, THREE.IUniform>;

/** How a dot looks. */
export const DISC = 0;
export const GLOW = 1;
export const RING = 2;
export const FOLDER = 3;
/** How much of its square a folder is wide. */
export const FOLDER_WIDTH = 0.7;

const STRAND_SEGMENTS = 14;

type Field = [name: string, size: number];
const STRAND_FIELDS: Field[] = [
  ["start", 2],
  ["bend", 2],
  ["end", 2],
  ["widths", 2],
  ["startColor", 4],
  ["endColor", 4],
];
const DOT_FIELDS: Field[] = [
  ["position", 2],
  ["color", 4],
  ["size", 1],
  ["look", 1],
];
const getStride = (fields: Field[]) =>
  fields.reduce((total, [, size]) => total + size, 0);

/** Records of floats that go to the GPU as one buffer, which grows to fit. */
class Records {
  values = new Float32Array(0);
  count = 0;
  readonly stride: number;
  private buffer: THREE.InterleavedBuffer | null = null;

  constructor(
    private readonly geometry: THREE.BufferGeometry,
    private readonly fields: Field[],
  ) {
    this.stride = getStride(fields);
  }

  /** Where to write the next record. */
  claim() {
    const start = this.count++ * this.stride;
    if (start + this.stride > this.values.length) {
      const bigger = new Float32Array(Math.max(1024, start * 2) * this.stride);
      bigger.set(this.values);
      this.values = bigger;
    }
    return start;
  }

  upload() {
    if (this.buffer?.array.length !== this.values.length) {
      this.buffer = this.allocate();
    }
    this.buffer.array = this.values;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.count * this.stride);
    this.buffer.needsUpdate = true;
  }

  private allocate() {
    const isInstanced = this.geometry instanceof THREE.InstancedBufferGeometry;
    // Frees the old buffer, which can't change its size.
    this.geometry.dispose();
    const buffer = isInstanced
      ? new THREE.InstancedInterleavedBuffer(this.values, this.stride)
      : new THREE.InterleavedBuffer(this.values, this.stride);
    buffer.setUsage(THREE.DynamicDrawUsage);
    let offset = 0;
    for (const [name, size] of this.fields) {
      this.geometry.setAttribute(
        name,
        new THREE.InterleavedBufferAttribute(buffer, size, offset),
      );
      offset += size;
    }
    return buffer;
  }
}

/** Draws in the order things were added. Light adds up, paint covers. */
const createMaterial = (
  [vertexShader, fragmentShader]: [string, string],
  uniforms: Uniforms,
  isLight: boolean,
) =>
  new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: isLight ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
  });

/** Curved lines that taper from one width and color to another. */
export class Strands {
  readonly mesh: THREE.Mesh;
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly records = new Records(this.geometry, STRAND_FIELDS);

  constructor(
    uniforms: Uniforms,
    isLight: boolean,
    segments = STRAND_SEGMENTS,
  ) {
    const corners: number[] = [];
    const triangles: number[] = [];
    for (let step = 0; step <= segments; step++) {
      corners.push(step / segments, -1, 0, step / segments, 1, 0);
      const corner = step * 2;
      if (step === segments) break;
      triangles.push(corner, corner + 1, corner + 2);
      triangles.push(corner + 2, corner + 1, corner + 3);
    }
    this.geometry.setIndex(triangles);
    this.geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(corners, 3),
    );
    const material = createMaterial(
      [STRAND_VERTEX, STRAND_FRAGMENT],
      uniforms,
      isLight,
    );
    material.side = THREE.DoubleSide;
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
  }

  clear() {
    this.records.count = 0;
  }

  add(
    start: THREE.Vector2,
    bend: THREE.Vector2,
    end: THREE.Vector2,
    startWidth: number,
    endWidth: number,
    startColor: THREE.Color,
    startAlpha: number,
    endColor = startColor,
    endAlpha = startAlpha,
  ) {
    const at = this.records.claim();
    const { values } = this.records;
    start.toArray(values, at);
    bend.toArray(values, at + 2);
    end.toArray(values, at + 4);
    values[at + 6] = startWidth;
    values[at + 7] = endWidth;
    startColor.toArray(values, at + 8);
    values[at + 11] = startAlpha;
    endColor.toArray(values, at + 12);
    values[at + 15] = endAlpha;
  }

  upload() {
    this.records.upload();
    this.geometry.instanceCount = this.records.count;
  }
}

/** Round things, and folders. */
export class Dots {
  readonly mesh: THREE.Points;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly records = new Records(this.geometry, DOT_FIELDS);

  constructor(uniforms: Uniforms, isLight: boolean) {
    const shaders: [string, string] = [DOT_VERTEX, DOT_FRAGMENT];
    this.mesh = new THREE.Points(
      this.geometry,
      createMaterial(shaders, uniforms, isLight),
    );
    this.mesh.frustumCulled = false;
  }

  clear() {
    this.records.count = 0;
  }

  /** `strength` makes the color brighter than a screen can show. */
  add(
    position: THREE.Vector2,
    color: THREE.Color,
    size: number,
    look: number,
    alpha = 1,
    strength = 1,
  ) {
    const at = this.records.claim();
    const { values } = this.records;
    position.toArray(values, at);
    values[at + 2] = color.r * strength;
    values[at + 3] = color.g * strength;
    values[at + 4] = color.b * strength;
    values[at + 5] = alpha;
    values[at + 6] = size;
    values[at + 7] = look;
  }

  upload() {
    this.records.upload();
    this.geometry.setDrawRange(0, this.records.count);
  }
}
