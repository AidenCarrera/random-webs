import { Color, MathUtils, Quaternion, Vector3, type Ray } from "three";

import type { Shape } from "./shapes";

export const FLOOR = -3.2;
/** Dropped cubes stay inside a ring this big. */
export const RING_RADIUS = 4.2;

/** Phones get fewer, bigger cubes. */
export const getCubeSpec = () =>
  window.matchMedia("(pointer: coarse), (max-width: 700px)").matches
    ? { count: 12 ** 3, size: 0.14 }
    : { count: 14 ** 3, size: 0.12 };

const GRAVITY = 16;
const SPRING = 30;
const WAKE_SECONDS = 0.45;
/** Landing any slower than this makes no sound. */
const LOUD_SPEED = 2.5;

const SWEEP_REACH = 0.9;
const PULL_REACH = 3;
/** Pulled cubes circle the point at this distance instead of piling up. */
const PULL_ORBIT = 0.7;
/** Any cube this close to the pointer's ray counts as under the pointer. */
const PICK_DISTANCE = 0.3;

const GRID_CELLS = 8192;
const HOT = new Color(2.4, 2.1, 1.8);
const HOT_SPEED = 12;
const UP = new Vector3(0, 1, 0);

type Cube = {
  position: Vector3;
  velocity: Vector3;
  rotation: Quaternion;
  spin: Vector3;
  /** Its place in the shape. */
  home: Vector3;
  /** Seconds before it heads home, once a shape starts to form. */
  delay: number;
  baseColor: Color;
  /** The base color, or closer to white while it's hot. */
  color: Color;
  /** From 0 to 1. Fast cubes heat up, then cool down slowly. */
  heat: number;
};

export type Arrangement = {
  shape: Shape;
  colors: readonly [string, string];
  isDropped: boolean;
};

const randomVector = (size: number) =>
  new Vector3().random().subScalar(0.5).multiplyScalar(size);

const hashCell = (x: number, y: number, z: number) =>
  ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (GRID_CELLS - 1);

// Reused, to keep thousands of cubes from creating garbage on every frame.
const offset = new Vector3();
const axis = new Vector3();
const turn = new Quaternion();
const gradient = new Color();

/** Cubes that hold a shape, get knocked about, and find their way back. */
export class Cubes {
  readonly items: Cube[];
  /** The cubes' size, which eases toward what the shape needs. */
  scale = 1;
  /** How many cubes have landed hard. Reset by whoever plays the sound. */
  landings = 0;

  private arrangement: Arrangement | null = null;
  private startColor = new Color();
  private endColor = new Color();

  private time = 0;
  private assembledAt = 0;
  /** Stands still for people who prefer less motion. */
  private shapeTime = 0;
  private homeRotation = new Quaternion();

  // Every grid cell is a linked list of the cubes in it.
  private firstInCell = new Int32Array(GRID_CELLS);
  private nextInCell: Int32Array;

  constructor(
    count: number,
    /** Of the ball that stands in for a cube when it hits something. */
    private radius: number,
    private isCalm: boolean,
  ) {
    this.nextInCell = new Int32Array(count);
    // Scattered overhead, so the first shape falls into place.
    this.items = Array.from({ length: count }, () => ({
      position: randomVector(16).setY(3 + Math.random() * 8),
      velocity: new Vector3(),
      rotation: new Quaternion().random(),
      spin: new Vector3(),
      home: new Vector3(),
      delay: 0,
      baseColor: new Color(),
      color: new Color(),
      heat: 0,
    }));
  }

  arrange(next: Arrangement) {
    const last = this.arrangement;
    this.arrangement = next;
    this.startColor.set(next.colors[0]);
    this.endColor.set(next.colors[1]);

    if (next.isDropped) {
      if (last?.isDropped) return;
      for (const { velocity } of this.items) velocity.add(randomVector(1.5));
    } else if (!last || last.isDropped) {
      this.assemble(1.1);
    } else if (last.shape !== next.shape) {
      this.assemble(0.6);
    }
  }

  /** Sends the cubes home, starting with the bottom of the shape. */
  private assemble(seconds: number) {
    this.assembledAt = this.time;
    this.placeHomes();
    const heights = this.items.map(({ home }) => home.y);
    const bottom = Math.min(...heights);
    const height = Math.max(...heights) - bottom || 1;
    for (const cube of this.items) {
      const rise = (cube.home.y - bottom) / height;
      cube.delay = rise * seconds + Math.random() * 0.25;
    }
  }

  private placeHomes() {
    const { shape } = this.arrangement!;
    this.homeRotation.setFromAxisAngle(UP, shape.turn(this.shapeTime));
    this.items.forEach(({ home }, index) => {
      shape.place(index, this.items.length, this.shapeTime, home);
      home.applyQuaternion(this.homeRotation);
    });
  }

  step(seconds: number) {
    const { shape, isDropped } = this.arrangement!;
    this.time += seconds;
    if (!this.isCalm) this.shapeTime += seconds;
    this.placeHomes();

    // Two short steps are steadier than a long one.
    for (let half = 0; half < 2; half++) {
      for (const cube of this.items) this.move(cube, seconds / 2);
      if (isDropped) this.collide();
    }

    const size = isDropped ? 1 : (shape.cubeScale ?? 1);
    this.scale = MathUtils.damp(this.scale, size, 6, seconds);
    this.updateColors(seconds);
  }

  private move(cube: Cube, seconds: number) {
    const { isDropped } = this.arrangement!;
    const { position, velocity, rotation, spin } = cube;

    if (isDropped) velocity.y -= GRAVITY * seconds;
    else this.pullHome(cube, seconds);
    position.addScaledVector(velocity, seconds);

    const floor = FLOOR + this.radius;
    if (position.y < floor) {
      position.y = floor;
      if (velocity.y < -LOUD_SPEED) this.landings++;
      if (velocity.y < 0) velocity.y *= -0.3;
      velocity.x *= 0.92;
      velocity.z *= 0.92;
      spin.multiplyScalar(0.85);
    }
    if (isDropped) this.keepInRing(cube);

    spin.multiplyScalar(Math.exp((isDropped ? -0.4 : -2.5) * seconds));
    const spinSpeed = spin.length();
    if (spinSpeed > 0.001) {
      axis.copy(spin).divideScalar(spinSpeed);
      rotation.premultiply(turn.setFromAxisAngle(axis, spinSpeed * seconds));
    }
  }

  private pullHome(cube: Cube, seconds: number) {
    const { position, velocity, rotation, home, delay } = cube;
    const sinceAwake = this.time - this.assembledAt - delay;
    const awake = MathUtils.clamp(sinceAwake / WAKE_SECONDS, 0, 1);
    const stiffness = SPRING * awake ** 2;
    // Too little to stop them dead, so cubes overshoot and wobble into place.
    const damping = Math.sqrt(stiffness) * 1.1 + 0.6;

    velocity.multiplyScalar(1 - damping * seconds);
    velocity.addScaledVector(
      offset.subVectors(home, position),
      stiffness * seconds,
    );
    rotation.slerp(this.homeRotation, (1 - Math.exp(-5 * seconds)) * awake);
  }

  private keepInRing({ position, velocity }: Cube) {
    const distance = Math.hypot(position.x, position.z);
    if (distance <= RING_RADIUS) return;
    offset.set(position.x / distance, 0, position.z / distance);
    position.x = offset.x * RING_RADIUS;
    position.z = offset.z * RING_RADIUS;
    const speed = velocity.dot(offset);
    if (speed > 0) velocity.addScaledVector(offset, -1.4 * speed);
  }

  /** Pushes touching cubes apart, only comparing those in nearby cells. */
  private collide() {
    const { items, firstInCell, nextInCell } = this;
    const cellSize = this.radius * 2;
    const toCell = (value: number) => Math.floor(value / cellSize);

    firstInCell.fill(-1);
    items.forEach(({ position: { x, y, z } }, index) => {
      const cell = hashCell(toCell(x), toCell(y), toCell(z));
      nextInCell[index] = firstInCell[cell];
      firstInCell[cell] = index;
    });

    items.forEach((cube, index) => {
      const cellX = toCell(cube.position.x);
      const cellY = toCell(cube.position.y);
      const cellZ = toCell(cube.position.z);
      for (let x = cellX - 1; x <= cellX + 1; x++) {
        for (let y = cellY - 1; y <= cellY + 1; y++) {
          for (let z = cellZ - 1; z <= cellZ + 1; z++) {
            let other = firstInCell[hashCell(x, y, z)];
            while (other !== -1) {
              // Each pair comes up twice, so skip it once.
              if (other > index) this.separate(cube, items[other]);
              other = nextInCell[other];
            }
          }
        }
      }
    });
  }

  private separate(a: Cube, b: Cube) {
    offset.subVectors(b.position, a.position);
    const distance = offset.length();
    const overlap = this.radius * 2 - distance;
    if (overlap <= 0 || distance === 0) return;

    offset.divideScalar(distance);
    a.position.addScaledVector(offset, -overlap / 2);
    b.position.addScaledVector(offset, overlap / 2);

    const closing = b.velocity.dot(offset) - a.velocity.dot(offset);
    if (closing >= 0) return;
    a.velocity.addScaledVector(offset, closing * 0.55);
    b.velocity.addScaledVector(offset, -closing * 0.55);
  }

  private updateColors(seconds: number) {
    const cooling = Math.exp(-2.5 * seconds);
    const ease = 1 - Math.exp(-5 * seconds);
    const last = this.items.length - 1;
    this.items.forEach((cube, index) => {
      gradient.lerpColors(this.startColor, this.endColor, index / last);
      cube.baseColor.lerp(gradient, ease);
      const warmth = Math.min(1, cube.velocity.length() / HOT_SPEED);
      cube.heat = Math.max(cube.heat * cooling, warmth);
      // Warm cubes glow in their own color, and the hottest turn paler.
      cube.color
        .copy(cube.baseColor)
        .multiplyScalar(1 + cube.heat)
        .lerp(HOT, cube.heat ** 4 * 0.2);
    });
  }

  /** Finds the cube under the pointer, or a point near the middle without one. */
  pick(ray: Ray, out: Vector3) {
    let nearest = Infinity;
    for (const { position } of this.items) {
      const distance = offset
        .subVectors(position, ray.origin)
        .dot(ray.direction);
      if (distance <= 0 || distance >= nearest) continue;
      if (ray.distanceSqToPoint(position) > PICK_DISTANCE ** 2) continue;
      nearest = distance;
      out.copy(position);
    }
    if (nearest < Infinity) return;

    ray.closestPointToPoint(new Vector3(0, 0, 0), out);
    // Fallen cubes are all on the floor, so aim there instead.
    if (this.arrangement!.isDropped && ray.direction.y < 0) {
      ray.at((FLOOR - ray.origin.y) / ray.direction.y, out);
    }
  }

  /** Shoves cubes away from the ray, and returns how many it touched. */
  sweep(ray: Ray, strength: number) {
    let touched = 0;
    for (const { position, velocity, spin } of this.items) {
      ray.closestPointToPoint(position, offset);
      offset.subVectors(position, offset);
      const distance = offset.length();
      if (distance > SWEEP_REACH || distance === 0) continue;

      touched++;
      const force = (1 - distance / SWEEP_REACH) * strength;
      offset.divideScalar(distance);
      velocity.addScaledVector(offset, force);
      // Tumbles as if the pointer brushed past one side.
      spin.addScaledVector(axis.crossVectors(ray.direction, offset), force * 4);
    }
    return touched;
  }

  /** Draws cubes into a whirl around a point. */
  pull(point: Vector3, strength: number, seconds: number) {
    for (const { position, velocity } of this.items) {
      offset.subVectors(point, position);
      const distance = offset.length();
      if (distance > PULL_REACH || distance === 0) continue;

      const force = strength * seconds;
      offset.divideScalar(distance);
      velocity.multiplyScalar(1 - Math.min(1, 5 * force));
      velocity.addScaledVector(offset, (distance - PULL_ORBIT) * 170 * force);
      velocity.addScaledVector(axis.crossVectors(UP, offset), 34 * force);
    }
  }

  blast(point: Vector3, power: number) {
    for (const { position, velocity, spin } of this.items) {
      offset.subVectors(position, point);
      const reach = (6 * power ** 2) / (0.15 + offset.lengthSq());
      const force = Math.min(22 * power, reach);
      if (force < 0.05) continue;

      velocity.addScaledVector(offset.normalize(), force);
      // Off the floor, there's only one way to go.
      if (this.arrangement!.isDropped) velocity.y += force * 0.6;
      spin.add(randomVector(force * 3));
    }
  }
}
