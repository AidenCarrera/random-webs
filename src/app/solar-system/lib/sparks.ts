import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  ShaderMaterial,
  Vector3,
} from "three";

import { DOT_FRAGMENT, SPARK_VERTEX } from "./shaders/scenery";

const MAX_SPARKS = 6000;

type Spark = {
  position: Vector3;
  velocity: Vector3;
  color: Color;
  size: number;
  seconds: number;
};

/** Glowing dust, for comet tails and explosions. */
export class Sparks {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private positions = new Float32Array(MAX_SPARKS * 3);
  private colors = new Float32Array(MAX_SPARKS * 4);
  private sizes = new Float32Array(MAX_SPARKS);
  private velocities = new Float32Array(MAX_SPARKS * 3);
  private fades = new Float32Array(MAX_SPARKS);
  private next = 0;

  constructor() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new BufferAttribute(this.colors, 4));
    geometry.setAttribute("size", new BufferAttribute(this.sizes, 1));
    this.points = new Points(
      geometry,
      new ShaderMaterial({
        vertexShader: SPARK_VERTEX,
        fragmentShader: DOT_FRAGMENT,
        uniforms: { pixels: { value: 1 } },
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    this.points.frustumCulled = false;
  }

  add({ position, velocity, color, size, seconds }: Spark) {
    const at = this.next;
    this.next = (at + 1) % MAX_SPARKS;
    position.toArray(this.positions, at * 3);
    velocity.toArray(this.velocities, at * 3);
    color.toArray(this.colors, at * 4);
    this.colors[at * 4 + 3] = 1;
    this.sizes[at] = size;
    this.fades[at] = 1 / seconds;
  }

  explode(position: Vector3, color: Color, size: number, count: number) {
    const drift = new Vector3();
    for (let i = 0; i < count; i++) {
      this.add({
        position,
        velocity: drift
          .randomDirection()
          .multiplyScalar(size * Math.random() * 3),
        color,
        size: size * (0.1 + Math.random() * 0.25),
        seconds: 0.5 + Math.random() * 1.6,
      });
    }
    this.add({
      position,
      velocity: drift.set(0, 0, 0),
      color,
      size: size * 6,
      seconds: 0.7,
    });
  }

  update(seconds: number) {
    for (let i = 0; i < MAX_SPARKS; i++) {
      const fade = i * 4 + 3;
      if (this.colors[fade] <= 0) continue;
      this.colors[fade] = Math.max(
        0,
        this.colors[fade] - this.fades[i] * seconds,
      );
      for (let axis = i * 3; axis < i * 3 + 3; axis++)
        this.positions[axis] += this.velocities[axis] * seconds;
    }
    for (const attribute of Object.values(this.points.geometry.attributes))
      (attribute as BufferAttribute).needsUpdate = true;
  }
}
