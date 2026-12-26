import {
  MathUtils,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Vector2,
  Vector3,
} from "three";

import type { Shot } from "./shots";

const { clamp, damp, degToRad, lerp, smootherstep } = MathUtils;

const FLIGHT_SECONDS = 1.9;
const TURN = Math.PI * 2;
const MAX_TILT = 1.45;
const FARTHEST = 420;
const FARTHEST_POINT = 250;
const FLAT = new Plane(new Vector3(0, 1, 0));

type Pose = {
  /** Radians around whatever it looks at. The star is at -π/2. */
  turn: number;
  tilt: number;
  /** As a logarithm, so zooming feels the same up close and far away. */
  zoom: number;
};

/** A camera that circles something, and flies over when that changes. */
export class CameraRig {
  readonly camera = new PerspectiveCamera(38, 1, 0.05, 2000);
  /** The closest it may get, which is just outside of what it looks at. */
  nearest = 1;

  private from: Pose = { turn: 0, tilt: 0, zoom: 0 };
  private to: Pose = { turn: 0, tilt: 0, zoom: 0 };
  private progress = 1;
  private flightSeconds = FLIGHT_SECONDS;
  private target = new Vector3();
  /** From the new target back to where the camera looked before. */
  private slip = new Vector3();
  private heading = 0;
  /** Movement from the pointer that hasn't been used up yet. */
  private push = { turn: 0, tilt: 0, zoom: 0 };
  /** Pixels to move the picture by, to leave room for panels. */
  private shift = { x: 0, y: 0 };

  private screen = { width: 1, height: 1 };
  private raycaster = new Raycaster();

  constructor(readonly isCalm: boolean) {}

  resize(width: number, height: number) {
    this.screen = { width, height };
    this.camera.aspect = width / height;
    this.camera.fov = this.isPortrait ? 50 : 38;
  }

  get isPortrait() {
    return this.screen.width < this.screen.height;
  }

  private get slope() {
    return Math.tan(degToRad(this.camera.fov / 2));
  }

  /** How many radians one pixel covers. */
  get pixelAngle() {
    return (2 * this.slope) / this.screen.height;
  }

  /** How far away something has to be to fill the screen. */
  fit = (radius: number) =>
    radius / (this.slope * Math.min(1, this.camera.aspect));

  /** Where something is on the screen, in pixels. */
  project(position: Vector3, radius: number) {
    const { x, y, z } = position.clone().project(this.camera);
    const away = position.distanceTo(this.camera.position);
    return {
      x: ((x + 1) / 2) * this.screen.width,
      y: ((1 - y) / 2) * this.screen.height,
      size: radius / (away * this.pixelAngle),
      away,
      isVisible: z < 1,
    };
  }

  private getRay(x: number, y: number) {
    const { width, height } = this.screen;
    const pointer = new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2);
    this.raycaster.setFromCamera(pointer, this.camera);
    return this.raycaster.ray;
  }

  /** Where the pointer is on a tilted orbit, or null if it's edge-on. */
  getPointOnPlane(x: number, y: number, normal: Vector3) {
    return this.getRay(x, y).intersectPlane(new Plane(normal), new Vector3());
  }

  /** Where the pointer is on the flat system, or right below the sky. */
  getFlatPoint(x: number, y: number) {
    const ray = this.getRay(x, y);
    const away = ray.distanceToPlane(FLAT) ?? Infinity;
    return ray.at(Math.min(away, FARTHEST_POINT), new Vector3()).setY(0);
  }

  start({ turn, tilt, distance }: Shot) {
    this.from = { turn, tilt, zoom: Math.log(distance) };
    this.to = { ...this.from };
  }

  /** Heads for a target from wherever it is now. */
  fly(
    { turn, tilt, distance }: Shot,
    anchor: Vector3,
    heading: number,
    seconds = FLIGHT_SECONDS,
  ) {
    const pose = this.getPose();
    pose.turn += this.heading - heading;
    // The short way around.
    pose.turn =
      turn + ((((pose.turn - turn + Math.PI) % TURN) + TURN) % TURN) - Math.PI;
    this.from = pose;
    this.to = { turn, tilt, zoom: Math.log(distance) };
    this.slip.copy(this.target).sub(anchor);
    this.heading = heading;
    this.progress = this.isCalm ? 1 : 0;
    this.flightSeconds = seconds;
  }

  turn(turn: number, tilt: number) {
    this.push.turn += turn;
    this.push.tilt += tilt;
  }

  zoom(factor: number) {
    this.push.zoom += Math.log(factor);
  }

  private get ease() {
    return smootherstep(this.progress, 0, 1);
  }

  private getPose(): Pose {
    const { from, to, ease } = this;
    return {
      turn: lerp(from.turn, to.turn, ease),
      tilt: lerp(from.tilt, to.tilt, ease),
      zoom: lerp(from.zoom, to.zoom, ease),
    };
  }

  private usePush(seconds: number) {
    const share = 1 - Math.exp(-11 * seconds);
    for (const key of ["turn", "tilt", "zoom"] as const) {
      const part = this.push[key] * share;
      this.push[key] -= part;
      this.from[key] += part;
      this.to[key] += part;
    }
    this.to.tilt = clamp(this.to.tilt, -MAX_TILT, MAX_TILT);
    this.to.zoom = clamp(
      this.to.zoom,
      Math.log(this.nearest),
      Math.log(FARTHEST),
    );
  }

  /** Follows its target, whose heading turns the camera along with it. */
  update(
    seconds: number,
    anchor: Vector3,
    heading: number,
    room: { x: number; y: number },
  ) {
    this.progress = Math.min(1, this.progress + seconds / this.flightSeconds);
    this.usePush(seconds);
    const { turn, tilt, zoom } = this.getPose();
    this.heading = heading;
    this.target
      .copy(this.slip)
      .multiplyScalar(1 - this.ease)
      .add(anchor);

    this.camera.position
      .setFromSphericalCoords(
        Math.exp(zoom),
        Math.PI / 2 - tilt,
        turn + heading,
      )
      .add(this.target);
    this.camera.lookAt(this.target);

    this.shift.x = damp(this.shift.x, room.x, 4, seconds);
    this.shift.y = damp(this.shift.y, room.y, 4, seconds);
    const { width, height } = this.screen;
    this.camera.setViewOffset(
      width,
      height,
      this.shift.x,
      this.shift.y,
      width,
      height,
    );
    this.camera.updateMatrixWorld();
  }
}
