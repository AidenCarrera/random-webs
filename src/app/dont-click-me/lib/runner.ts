import { randomBetween } from "./random";

const JOG_SPEED = 300;
const DASH_SPEED = 2100;
const DASH_DISTANCE = 500;
/** How fast a dash turns back into a jog. */
const DRAG = 4;
const FEAR_DISTANCE = 120;
const REST_SECONDS = 0.22;
/** It gets slower and slower, so anyone can catch it in the end. */
const SECONDS_UNTIL_TIRED = 10;
const TIRED = 0.2;
const ROUTES = 16;

type Point = { x: number; y: number };
type Size = { width: number; height: number };

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Jogs around a room and dashes off whenever the mouse gets too close. */
export class Runner {
  /** Its top left corner. */
  position: Point;
  private velocity: Point;
  private energy = 1;
  private rest = 0;

  constructor(
    private size: Size,
    room: Size,
  ) {
    const angle = randomBetween(0, Math.PI * 2);
    this.position = {
      x: (room.width - size.width) / 2,
      y: (room.height - size.height) / 2,
    };
    this.velocity = {
      x: Math.cos(angle) * JOG_SPEED,
      y: Math.sin(angle) * JOG_SPEED,
    };
  }

  get isTired() {
    return this.energy === TIRED;
  }

  step(seconds: number, room: Size, mouse: Point | null) {
    const used = ((1 - TIRED) * seconds) / SECONDS_UNTIL_TIRED;
    this.energy = Math.max(TIRED, this.energy - used);
    this.rest -= seconds;
    const end = {
      x: room.width - this.size.width,
      y: room.height - this.size.height,
    };
    if (mouse && this.rest < 0 && this.getGap(mouse) < FEAR_DISTANCE) {
      this.dash(mouse, end);
    }

    const { position, velocity } = this;
    const speed = Math.hypot(velocity.x, velocity.y);
    const nextSpeed =
      JOG_SPEED + (speed - JOG_SPEED) * Math.exp(-DRAG * seconds);
    for (const axis of ["x", "y"] as const) {
      velocity[axis] *= nextSpeed / speed;
      const next = position[axis] + velocity[axis] * this.energy * seconds;
      position[axis] = clamp(next, 0, end[axis]);
      if (next !== position[axis]) velocity[axis] *= -1;
    }
  }

  private getGap({ x, y }: Point) {
    const { position, size } = this;
    return Math.hypot(
      x - clamp(x, position.x, position.x + size.width),
      y - clamp(y, position.y, position.y + size.height),
    );
  }

  /** Picks a way out with a lot of room, preferably not past the mouse. */
  private dash(mouse: Point, end: Point) {
    const { position, size } = this;
    const away = Math.atan2(
      position.y + size.height / 2 - mouse.y,
      position.x + size.width / 2 - mouse.x,
    );
    const routes = Array.from({ length: ROUTES }, (_, index) => {
      const angle = (index / ROUTES) * Math.PI * 2;
      const x = clamp(position.x + Math.cos(angle) * DASH_DISTANCE, 0, end.x);
      const y = clamp(position.y + Math.sin(angle) * DASH_DISTANCE, 0, end.y);
      const distance = Math.hypot(x - position.x, y - position.y);
      const safety = Math.cos(angle - away) * DASH_DISTANCE * 0.6;
      return { angle, score: distance + safety + randomBetween(0, 100) };
    });
    const { angle } = routes.reduce((best, route) =>
      route.score > best.score ? route : best,
    );
    this.velocity = {
      x: Math.cos(angle) * DASH_SPEED,
      y: Math.sin(angle) * DASH_SPEED,
    };
    this.rest = REST_SECONDS / this.energy;
  }
}
