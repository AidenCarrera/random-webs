import { MathUtils, PerspectiveCamera, Vector3 } from "three";

const { clamp, damp, degToRad } = MathUtils;

const VIEW_ANGLE = 24;
/** How much further up the view reaches with every step away. */
const VIEW_SLOPE = Math.tan(degToRad(VIEW_ANGLE / 2));
/** Every screen shape shows about this much ground at first. */
const HOME_AREA = 235;
const FURTHEST_PAN = 12;
const ZOOM = { closest: 0.32, furthest: 1.7 };
const TILT = { lowest: degToRad(24), highest: degToRad(82) };
const SMOOTHNESS = 9;

type View = { x: number; z: number; turn: number; tilt: number; zoom: number };

// A little further down, because the tools cover the bottom.
const HOME: View = { x: 0, z: 1, turn: 0, tilt: degToRad(47), zoom: 1 };

export type Spot = { x: number; y: number };

const measure = ([first, second]: [Spot, Spot]) => ({
  x: (first.x + second.x) / 2,
  y: (first.y + second.y) / 2,
  apart: Math.hypot(second.x - first.x, second.y - first.y),
  angle: Math.atan2(second.y - first.y, second.x - first.x),
});

/** Moves the camera smoothly toward wherever it was asked to look. */
export class CameraRig {
  readonly camera = new PerspectiveCamera(VIEW_ANGLE, 1, 1, 250);
  readonly target = new Vector3();
  isDrifting = false;

  private goal = { ...HOME };
  /** Starts out a little off, so the camera glides in. */
  private view = { ...HOME, tilt: HOME.tilt + 0.16, zoom: 1.22 };
  private homeDistance = 30;
  private height = 1;
  private driftSeconds = 0;

  resize(width: number, height: number) {
    this.height = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const halfHeight = Math.sqrt(
      (HOME_AREA * Math.sin(HOME.tilt)) / (4 * this.camera.aspect),
    );
    this.homeDistance = halfHeight / VIEW_SLOPE;
  }

  /** Moves the ground along with a finger, in pixels. */
  pan(x: number, y: number) {
    const { goal } = this;
    const perPixel =
      (2 * VIEW_SLOPE * this.homeDistance * goal.zoom) / this.height;
    const right = -x * perPixel;
    const down = (-y * perPixel) / Math.sin(goal.tilt);
    const [cos, sin] = [Math.cos(goal.turn), Math.sin(goal.turn)];
    goal.x = clamp(
      goal.x + right * cos + down * sin,
      -FURTHEST_PAN,
      FURTHEST_PAN,
    );
    goal.z = clamp(
      goal.z - right * sin + down * cos,
      -FURTHEST_PAN,
      FURTHEST_PAN,
    );
  }

  zoomBy(factor: number) {
    this.goal.zoom = clamp(
      this.goal.zoom * factor,
      ZOOM.closest,
      ZOOM.furthest,
    );
  }

  turnBy(turn: number, tilt = 0) {
    this.goal.turn += turn;
    this.goal.tilt = clamp(this.goal.tilt + tilt, TILT.lowest, TILT.highest);
  }

  /** Follows two fingers that pan, zoom, and turn all at once. */
  pinch(before: [Spot, Spot], after: [Spot, Spot]) {
    const [from, to] = [measure(before), measure(after)];
    this.pan(to.x - from.x, to.y - from.y);
    if (from.apart > 0 && to.apart > 0) this.zoomBy(from.apart / to.apart);
    const turn = to.angle - from.angle;
    this.turnBy(Math.atan2(Math.sin(turn), Math.cos(turn)));
  }

  update(seconds: number) {
    this.driftSeconds = this.isDrifting ? this.driftSeconds + seconds : 0;
    const drift = this.driftSeconds;
    const goal = this.isDrifting
      ? {
          ...this.goal,
          turn: this.goal.turn + Math.sin(drift * 0.06) * 0.5,
          tilt: this.goal.tilt - 0.14 + Math.sin(drift * 0.045) * 0.08,
          zoom: this.goal.zoom * (0.8 + Math.cos(drift * 0.05) * 0.12),
        }
      : this.goal;

    const smoothness = this.isDrifting ? 0.6 : SMOOTHNESS;
    for (const key of Object.keys(goal) as (keyof View)[]) {
      this.view[key] = damp(this.view[key], goal[key], smoothness, seconds);
    }

    const { x, z, turn, tilt, zoom } = this.view;
    this.target.set(x, 0, z);
    this.camera.position
      .setFromSphericalCoords(
        this.homeDistance * zoom,
        Math.PI / 2 - tilt,
        turn,
      )
      .add(this.target);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }
}
