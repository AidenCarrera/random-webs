import { loadFont } from "@/lib/load-font";

import { BALLS } from "./balls";
import { AT_WINDOW, keepBehindWindow, SIDES } from "./die";
import { Painter } from "./painter";
import { EYE } from "./shader";
import { Spring } from "./spring";
import {
  lookAt,
  multiply,
  normalize,
  rotate,
  type Mat3,
  type Vec3,
} from "./vectors";

const X_AXIS: Vec3 = [1, 0, 0];
const Y_AXIS: Vec3 = [0, 1, 0];
const Z_AXIS: Vec3 = [0, 0, 1];
const CAMERA_UP: Vec3 = [0, EYE[2], -EYE[1]];

/** Held closer to the camera to read the answer. */
const RAISED = { y: 0.15, z: 0.6 };
/** Where the middle of the die is before it floats up to the window. */
const SUNK = 0.12;
const FLOAT_DELAY_SECONDS = 0.6;

const SHAKE_SECONDS = 0.8;
/** A change of direction only counts at this speed. */
const KNOCK_SPEED = 1.6;
const KNOCKS_TO_SHAKE = 3;
/** The next ball waits until the last one is this close to its spot. */
const OUT_OF_THE_WAY = 0.05;
/** On its way, so that it clears the others. */
const HOP = 0.6;

type Point = { x: number; y: number };

type MagicBallOptions = {
  rack: HTMLElement;
  fontFamily: string;
  isCalm: boolean;
  /** The answer can be read now. */
  onSettled: () => void;
};

const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share;

export class MagicBall {
  private painter: Painter;
  private time = 0;
  private needsDrawing = true;
  private isClosed = false;

  /** The one that answers. */
  private picked = 0;
  private balls = BALLS.map((_, index) => ({
    /** From 0 in its spot to 1 in the middle. */
    place: new Spring(index === 0 ? 1 : 0),
    flip: new Spring(0),
  }));
  private x = new Spring(0);
  private y = new Spring(0);
  private z = new Spring(0);

  private dieOwner = 0;
  private dieZ = new Spring(SUNK);
  private tumble = new Spring(0);
  private tumbleAxis = Y_AXIS;
  private side = 0;
  /** Waits until the window is out of sight. */
  private nextSide = 0;
  private foam = 0;

  private shakesFor = 0;
  private floatsIn = Infinity;
  private isAnswering = false;
  /** From the pointer to the middle of the ball, while it's being held. */
  private grip: Point | null = null;
  private knocks = 0;
  private ways = { x: 0, y: 0 };

  constructor(
    canvas: HTMLCanvasElement,
    private options: MagicBallOptions,
  ) {
    this.painter = new Painter(canvas, options.rack);
    this.write();
    // Anything written before the font arrived has to be written again.
    void loadFont(`700 100px ${options.fontFamily}`).then(() => {
      if (!this.isClosed) this.write();
    });
  }

  private write() {
    this.painter.setNumbers(this.options.fontFamily);
    this.painter.setDie(this.dieOwner, this.options.fontFamily);
    this.needsDrawing = true;
  }

  close() {
    this.isClosed = true;
  }

  /** For devices that can't keep up. */
  simplify() {
    this.painter.simplify();
  }

  private get flip() {
    return this.balls[this.picked].flip;
  }

  /** Turns CSS pixels into ball radiuses from where the ball rests. */
  private locate({ x, y }: Point): Point {
    const { frame } = this.painter;
    return { x: (x - frame.x) / frame.unit, y: (frame.y - y) / frame.unit };
  }

  isUnder(pointer: Point) {
    if (this.balls[this.picked].place.value < 0.9) return false;
    const { x, y } = this.locate(pointer);
    const size = 1 + this.z.value * 0.2;
    return Math.hypot(x - this.x.value, y - this.y.value) < size;
  }

  grab(pointer: Point) {
    const { x, y } = this.locate(pointer);
    this.grip = { x: this.x.value - x, y: this.y.value - y };
    this.knocks = 0;
  }

  drag(pointer: Point) {
    if (!this.grip) return;
    const { x, y } = this.locate(pointer);
    this.x.target = x + this.grip.x;
    this.y.target = y + this.grip.y;
  }

  /** Lets go, and returns whether that was a shake that asks for an answer. */
  release() {
    if (!this.grip) return false;
    this.grip = null;
    this.x.target = 0;
    this.y.target = this.isRaised ? RAISED.y : 0;
    const isShaken = this.knocks >= KNOCKS_TO_SHAKE;
    // It may still owe the last one, which the shaking has sent back down.
    if (isShaken && this.isAnswering) this.turnOver();
    return isShaken && !this.isAnswering;
  }

  private get isRaised() {
    return this.flip.target > 0;
  }

  ask(side: number, isShaken: boolean) {
    this.nextSide = side;
    this.isAnswering = true;
    if (isShaken || this.options.isCalm) {
      this.turnOver();
      return;
    }
    this.putDown();
    this.shakesFor = SHAKE_SECONDS;
  }

  private turnOver() {
    if (this.dieOwner !== this.picked) {
      this.dieOwner = this.picked;
      this.painter.setDie(this.picked, this.options.fontFamily);
    }
    this.side = this.nextSide;
    this.flip.target = Math.PI;
    this.x.target = 0;
    this.y.target = RAISED.y;
    this.z.target = RAISED.z;
    this.dieZ.value = SUNK;
    this.dieZ.target = SUNK;
    this.floatsIn = FLOAT_DELAY_SECONDS;
    this.tumble.value = 3.5 + Math.random() * 2.5;
    this.tumbleAxis = normalize([
      Math.random() - 0.5,
      Math.random() - 0.5,
      Math.random() - 0.5,
    ]);
  }

  /** Back to where it hangs, with the number up. */
  putDown() {
    this.flip.target = 0;
    this.y.target = 0;
    this.z.target = 0;
    this.dieZ.target = SUNK;
    this.floatsIn = Infinity;
  }

  /** Sends the ball back to its spot, and brings in another one. */
  changeTo(index: number) {
    this.grip = null;
    this.isAnswering = false;
    this.shakesFor = 0;
    this.x.target = 0;
    this.putDown();
    this.balls[this.picked].place.target = 0;
    this.picked = index;
    if (!this.options.isCalm) return;
    this.balls.forEach(({ place }, i) => {
      place.value = place.target = i === index ? 1 : 0;
    });
    this.needsDrawing = true;
  }

  step(seconds: number) {
    this.time += seconds;
    const { x, y, z, dieZ, tumble, balls, picked } = this;

    if (this.shakesFor > 0) {
      this.shakesFor -= seconds;
      x.target = Math.sin(this.time * 34) * 0.75;
      y.target = 0.6 + Math.sin(this.time * 25) * 0.45;
      if (this.shakesFor <= 0) this.turnOver();
    }
    this.floatsIn -= seconds;
    if (this.floatsIn <= 0) dieZ.target = AT_WINDOW;

    const isClear = balls.every(
      ({ place }, index) => index === picked || place.value < OUT_OF_THE_WAY,
    );
    if (isClear) balls[picked].place.target = 1;
    for (const { place, flip } of balls) {
      place.step(seconds, 120, 22);
      flip.step(seconds, 34, 9);
    }
    x.step(seconds, 240, 17);
    y.step(seconds, 240, 17);
    z.step(seconds, 40, 11);
    dieZ.step(seconds, 7, 4.4);
    tumble.step(seconds, 5, 3);
    this.foam *= Math.exp(-0.9 * seconds);

    this.feelKnocks();
    const isSettled =
      dieZ.target === AT_WINDOW &&
      Math.abs(dieZ.value - AT_WINDOW) < 0.015 &&
      Math.abs(tumble.value) < 0.04;
    if (this.isAnswering && isSettled) {
      this.isAnswering = false;
      this.options.onSettled();
    }
  }

  /** The die knocks against the ball whenever that changes direction. */
  private feelKnocks() {
    for (const axis of ["x", "y"] as const) {
      const { speed } = this[axis];
      if (Math.abs(speed) < KNOCK_SPEED) continue;
      const way = Math.sign(speed);
      const hasTurned = way === -this.ways[axis];
      this.ways[axis] = way;
      if (!hasTurned || (!this.grip && this.shakesFor <= 0)) continue;

      this.knocks++;
      this.foam = Math.min(1, this.foam + 0.3);
      // An old answer sinks as soon as someone really shakes the ball.
      if (this.knocks === KNOCKS_TO_SHAKE) this.putDown();
    }
  }

  private placeBall(index: number) {
    const { x, y, z } = this;
    const { place, flip } = this.balls[index];
    const spot = this.painter.spots[index];
    const share = place.value;
    const hop = HOP * Math.sin(Math.PI * Math.min(1, Math.max(0, share)));
    const hover = this.options.isCalm
      ? 0
      : Math.sin(this.time * 0.9 + index * 1.7) * mix(0.006, 0.025, share);
    const position: Vec3 = [
      mix(spot.position[0], x.value, share),
      mix(spot.position[1], y.value, share) + hop + hover,
      mix(spot.position[2], z.value, share),
    ];

    // Its number faces the camera from its spot and from the middle, but a
    // ball that's held doesn't keep turning toward it.
    const away = 1 - share;
    const [spotX, spotY, spotZ] = spot.position;
    const turn = [
      rotate(Z_AXIS, x.speed * -0.02 * share),
      rotate(Y_AXIS, x.speed * 0.02 * share),
      lookAt([spotX * away, spotY * away, spotZ * away], EYE, CAMERA_UP),
      rotate(X_AXIS, flip.value - share * 2 * Math.PI - y.speed * 0.02 * share),
    ].reduce(multiply);
    return { position, radius: mix(spot.radius, 1, share), turn };
  }

  /** Without this, there's only the hovering. */
  private get isMoving() {
    const springs = [this.x, this.y, this.z];
    for (const { place, flip } of this.balls) springs.push(place, flip);
    // The die keeps bobbing once it's in sight.
    return this.isRaised || springs.some(({ isResting }) => !isResting);
  }

  draw() {
    const { dieZ, tumble, time, balls } = this;
    if (this.painter.resize()) this.needsDrawing = true;
    if (!this.needsDrawing && this.options.isCalm && !this.isMoving) return;
    this.needsDrawing = false;

    const { right, up, normal } = SIDES[this.side];
    // The right way around for someone who looks in through the window.
    const facingWindow: Mat3 = [
      right,
      [-up[0], -up[1], -up[2]],
      [-normal[0], -normal[1], -normal[2]],
    ];
    const dieTurn = [
      rotate(X_AXIS, Math.sin(time * 1.1) * 0.035),
      rotate(Y_AXIS, Math.sin(time * 0.8) * 0.035),
      rotate(this.tumbleAxis, tumble.value),
      facingWindow,
    ].reduce(multiply);

    this.painter.draw({
      balls: balls.map((_, index) => this.placeBall(index)),
      dieZ: keepBehindWindow(dieZ.value, dieTurn),
      dieTurn,
      foam: this.foam,
    });
  }
}
