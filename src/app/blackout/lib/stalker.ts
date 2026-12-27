import { cast, measureSteps } from "./museum";
import {
  along,
  bone,
  dot,
  hitSolid,
  place,
  type Solid,
  type Vec3,
} from "./solids";

/** A bit slower than walking, until there are enough beacons to carry. */
const SPEED = 1.8;
const SPEED_PER_BEACON = 0.22;
/** It never falls far behind. */
const CATCH_UP = { distance: 15, speed: 3.2 };
const WATCHED_SPEED = 0.8;
/** How long it stands still when someone looks at it. */
const STILL_SECONDS = 2;
/** Half the angle that counts as looking at it. */
const VIEW_ANGLE = 0.7;

const STRIDE = 0.95;
const REACH = 0.95;
const FIRST_REST_SECONDS = 20;
const START_DISTANCE = 14;
const GLIMPSE_SECONDS = 1.2;
const SIGHTING = { distance: 12, hits: 25, pause: 10 };

const side = (y: number): Solid[] => [
  bone([0, y * 0.5, 1.2], [0.05, y * 0.6, 0.62], 0.06),
  bone([0.05, y * 0.6, 0.62], [0, y * 0.6, 0.05], 0.05),
  bone([0, y, 1.78], [0.03, y * 1.4, 1.25], 0.045),
  bone([0.03, y * 1.4, 1.25], [0.12, y * 1.3, 0.66], 0.035),
  bone([0.12, y * 1.3, 0.66], [0.2, y * 1.2, 0.42], 0.015),
  bone([0.12, y * 1.3, 0.66], [0.2, y * 1.5, 0.43], 0.015),
];

const BODY_RADIUS = 0.45;
export const HEAD_HEIGHT = 2.2;
/** Too tall, too thin, arms down to its knees, and a head that hangs askew. */
const BODY: Solid[] = [
  ...side(-0.2),
  ...side(0.2),
  bone([0, 0, 1.2], [0.02, 0, 1.68], 0.11),
  bone([0, -0.18, 1.76], [0.02, 0, 1.82], 0.05),
  bone([0, 0.18, 1.76], [0.02, 0, 1.82], 0.05),
  bone([0.02, 0, 1.8], [0.1, -0.02, 2.08], 0.035),
  bone([0.12, -0.02, 2.1], [0.12, 0.06, 2.3], 0.075),
];

/** The same body as rows of balls, close enough together to look solid. */
const SILHOUETTE = BODY.flatMap((part) => {
  if (part.kind !== "capsule") return [];
  const { from, to, radius } = part;
  const core: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const count = Math.ceil(Math.hypot(...core) / (radius * 0.6)) + 1;
  return Array.from({ length: count }, (_, index) => ({
    center: along(from, core, index / Math.max(1, count - 1)),
    radius,
  }));
});

type Point = { x: number; y: number };
type Gaze = { eye: Vec3; forward: Vec3 };
type StalkerEvent = "step" | "sighted" | "caught" | null;

/** Follows whoever is in the building, and never stops for long. */
export class Stalker {
  position: Point;
  /** Its edges, where the scanner has just caught them. */
  glimpses: { point: Vec3; life: number }[] = [];
  /** Everywhere it has been. */
  readonly trail: Vec3[] = [];

  private body: Solid[] = [];
  private restsFor = FIRST_REST_SECONDS;
  private watchedFor = 0;
  private hits = 0;
  private unlitFor = Infinity;
  private walked = 0;
  private facing = 0;
  private route: number[][] = [];
  private routeAge = Infinity;

  constructor(player: Point) {
    const spots = measureSteps(player.x, player.y).flatMap((row, y) =>
      row.flatMap((steps, x) =>
        steps >= START_DISTANCE && steps < Infinity
          ? [{ x: x + 0.5, y: y + 0.5 }]
          : [],
      ),
    );
    this.position = spots[Math.floor(Math.random() * spots.length)];
  }

  getDistance({ x, y }: Point) {
    return Math.hypot(x - this.position.x, y - this.position.y);
  }

  /** What it blocks from view. */
  get silhouette() {
    const { x, y } = this.position;
    const cos = Math.cos(this.facing);
    const sin = Math.sin(this.facing);
    return SILHOUETTE.map(({ center: [ahead, aside, z], radius }) => ({
      center: [
        x + ahead * cos - aside * sin,
        y + ahead * sin + aside * cos,
        z,
      ] satisfies Vec3,
      radius,
    }));
  }

  fadeGlimpses(seconds: number) {
    for (const glimpse of this.glimpses) {
      glimpse.life -= seconds / GLIMPSE_SECONDS;
    }
    this.glimpses = this.glimpses.filter(({ life }) => life > 0);
  }

  step(seconds: number, gaze: Gaze, beacons = 0): StalkerEvent {
    const [x, y] = gaze.eye;
    const player = { x, y };
    this.fadeGlimpses(seconds);
    this.restsFor -= seconds;

    const distance = this.getDistance(player);
    if (distance < REACH) {
      this.face(player);
      this.placeBody();
      return "caught";
    }

    const toward: Vec3 = [
      (this.position.x - x) / distance,
      (this.position.y - y) / distance,
      0,
    ];
    const wall = cast(gaze.eye, toward, distance);
    const isInSight = !wall || wall.distance >= distance;
    const isWatched =
      isInSight && dot(gaze.forward, toward) > Math.cos(VIEW_ANGLE);
    this.watchedFor = Math.max(
      0,
      this.watchedFor + (isWatched ? seconds : -seconds),
    );

    let event: StalkerEvent = null;
    const isStill = isWatched && this.watchedFor < STILL_SECONDS;
    if (this.restsFor <= 0 && !isStill) {
      const following =
        distance > CATCH_UP.distance
          ? CATCH_UP.speed
          : SPEED + SPEED_PER_BEACON * beacons;
      const speed = isWatched ? WATCHED_SPEED : following;
      event = this.walk(speed * seconds, seconds, player, isInSight);
    }
    if (isInSight) this.face(player);
    this.placeBody();
    return this.checkSighting(seconds, distance) ? "sighted" : event;
  }

  private face({ x, y }: Point) {
    this.facing = Math.atan2(y - this.position.y, x - this.position.x);
  }

  private placeBody() {
    const { x, y } = this.position;
    this.body = BODY.map((part) => place(part, [x, y, 0], this.facing));
  }

  /** Only the first look in a while counts. */
  private checkSighting(seconds: number, distance: number) {
    const isLit = this.hits >= SIGHTING.hits && distance < SIGHTING.distance;
    const isSighting = isLit && this.unlitFor > SIGHTING.pause;
    this.unlitFor = isLit ? 0 : this.unlitFor + seconds;
    this.hits = 0;
    return isSighting;
  }

  /** Straight ahead if it can, or along squares that are fewer steps away. */
  private walk(
    length: number,
    seconds: number,
    player: Point,
    isInSight: boolean,
  ): StalkerEvent {
    this.face(isInSight ? player : this.findWay(seconds, player));
    this.position = {
      x: this.position.x + Math.cos(this.facing) * length,
      y: this.position.y + Math.sin(this.facing) * length,
    };
    this.walked += length;
    if (this.walked < STRIDE) return null;
    this.walked = 0;
    this.trail.push([this.position.x, this.position.y, 0.05]);
    return "step";
  }

  private findWay(seconds: number, player: Point): Point {
    this.routeAge += seconds;
    if (this.routeAge > 0.5) {
      this.route = measureSteps(player.x, player.y);
      this.routeAge = 0;
    }
    const column = Math.floor(this.position.x);
    const row = Math.floor(this.position.y);
    if (this.route[row][column] === 0) return player;
    const [nextColumn, nextRow] = [
      [column + 1, row],
      [column - 1, row],
      [column, row + 1],
      [column, row - 1],
    ].reduce((best, square) =>
      this.route[square[1]][square[0]] < this.route[best[1]][best[0]]
        ? square
        : best,
    );
    return { x: nextColumn + 0.5, y: nextRow + 0.5 };
  }

  /** Checks if a ray meets it first. It swallows all but the edges. */
  catchLight(origin: Vec3, direction: Vec3, range: number) {
    const x = this.position.x - origin[0];
    const y = this.position.y - origin[1];
    const missedBy =
      Math.abs(x * direction[1] - y * direction[0]) /
      Math.hypot(direction[0], direction[1]);
    if (missedBy > BODY_RADIUS) return false;

    let nearest = { distance: range, normal: direction };
    for (const solid of this.body) {
      const hit = hitSolid(solid, origin, direction);
      if (hit && hit.distance < nearest.distance) nearest = hit;
    }
    if (nearest.distance === range) return false;

    this.hits++;
    if (Math.abs(dot(nearest.normal, direction)) < 0.45) {
      const point = along(origin, direction, nearest.distance);
      this.glimpses.push({ point, life: 1 });
    }
    return true;
  }
}
