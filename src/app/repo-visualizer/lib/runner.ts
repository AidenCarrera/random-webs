import { Color, MathUtils, Vector2 } from "three";

import type { Author } from "./history";

import { GOLDEN_ANGLE, type Folder } from "./tree";

const STIFFNESS = 95;
const DAMPING = 13;
const TRAIL_SECONDS = 0.75;
/** How far apart the points of a trail are, so it stays smooth when slow. */
const TRAIL_GAP = 4;
/** How long to spend on one branch before taking the next. */
const HOP_SECONDS = 0.13;
/** How fast they circle a folder while they work on it. */
const CIRCLE_SPEED = 2;
const MAX_STEP = 1 / 120;

const { damp } = MathUtils;
const goal = new Vector2();
const pull = new Vector2();

/** One contributor, who runs along the branches to wherever there is work. */
export class Runner {
  readonly color: Color;
  readonly position = new Vector2();
  readonly velocity = new Vector2();
  /** Where they have been, newest first, and how long ago. */
  readonly trail: { position: Vector2; age: number }[] = [];
  /** From 0 when away to 1 when here. */
  presence = 0;
  /** From 1 when working to 0 when idle. */
  energy = 0;
  /** Where to go next. Null means there is nothing left to do. */
  destination: Folder | null = null;
  idleSeconds = 0;

  private hopSeconds = 0;

  private angle: number;

  constructor(
    readonly author: Author,
    index: number,
    /** The folder they are at. */
    public at: Folder,
  ) {
    // The first one is the pale blue of the root.
    this.color =
      index === 0
        ? new Color("#8fb2ff")
        : new Color().setHSL((0.61 + index * 0.382) % 1, 0.95, 0.66);
    this.angle = index * GOLDEN_ANGLE;
  }

  /** Comes in from far outside the tree. */
  arrive(folder: Folder) {
    this.at = folder;
    this.position
      .copy(folder.position)
      .addScaledVector(folder.facing, 160 + folder.radius);
    this.velocity.set(0, 0);
    this.trail.length = 0;
  }

  appear(isHere: boolean, seconds: number) {
    this.presence = damp(this.presence, isHere ? 1 : 0, 3, seconds);
  }

  update(seconds: number, pace: number) {
    const isBusy = this.destination !== null;
    this.idleSeconds = isBusy ? 0 : this.idleSeconds + seconds;
    this.energy = damp(this.energy, isBusy ? 1 : 0, isBusy ? 9 : 1.4, seconds);
    this.hop(seconds * pace);
    this.angle += seconds * this.energy * CIRCLE_SPEED;

    this.findGoal();
    const steps = Math.ceil((seconds * pace) / MAX_STEP);
    const step = (seconds * pace) / steps;
    for (let index = 0; index < steps; index++) {
      this.velocity
        .addScaledVector(pull.subVectors(goal, this.position), STIFFNESS * step)
        .multiplyScalar(Math.exp(-DAMPING * step));
      this.position.addScaledVector(this.velocity, step);
    }
    this.leaveTrail(seconds);
  }

  /** Moves on to the next folder on the way, one branch at a time. */
  private hop(seconds: number) {
    this.hopSeconds += seconds;
    if (!this.destination || this.at === this.destination) return;
    if (this.hopSeconds < HOP_SECONDS) return;

    let next = this.destination;
    while (next.parent && next.parent !== this.at && next.depth > this.at.depth)
      next = next.parent;
    if (next.parent !== this.at) next = this.at.parent ?? this.destination;
    // The branch between the two belongs to the deeper one.
    (next.depth > this.at.depth ? next : this.at).heat = 1;
    this.at = next;
    this.hopSeconds = 0;
  }

  /** Circles the folder they work on, and cuts corners on the way there. */
  private findGoal() {
    const { position, facing, radius } = this.at;
    goal.copy(position);
    if (this.destination && this.at !== this.destination) {
      goal.addScaledVector(facing, radius * 0.5);
      return;
    }
    const reach = radius + 15;
    goal.x += Math.cos(this.angle) * reach;
    goal.y += Math.sin(this.angle) * reach;
  }

  private leaveTrail(seconds: number) {
    const { trail, position } = this;
    for (const point of trail) point.age += seconds;
    while (trail.length > 0 && trail.at(-1)!.age > TRAIL_SECONDS) trail.pop();
    const gap = trail[0]?.position.distanceTo(position) ?? Infinity;
    if (gap > TRAIL_GAP) trail.unshift({ position: position.clone(), age: 0 });
  }
}
