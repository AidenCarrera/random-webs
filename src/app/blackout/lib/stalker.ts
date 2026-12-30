import { pickFacePoint } from "./face";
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

/** Its head once it has you: how far ahead of its feet, and how high. */
const HEAD = { ahead: 0.5, height: 1.62 };
/** How far away its face ends up, and how fast it gets there. */
const LUNGE = { from: 0.95, to: 0.36, seconds: 0.12 };
const FACE_POINTS = 9000;

const reach = (y: number): Solid[] => [
  bone([0.1, y * 0.24, 1.36], [0.3, y * 0.44, 1.1], 0.04),
  bone([0.3, y * 0.44, 1.1], [0.62, y * 0.34, 1.36], 0.028),
  ...[-0.09, -0.03, 0.03, 0.09].map((spread) =>
    bone(
      [0.62, y * 0.34, 1.36],
      [0.8, y * 0.3 + spread, 1.55 - Math.abs(spread)],
      0.009,
    ),
  ),
];
/** Bent down to look you in the eyes, with its hands coming up. */
const GRAB: Solid[] = [
  bone([-0.1, 0, 0.9], [0.1, 0, 1.36], 0.11),
  bone([0.1, -0.24, 1.36], [0.1, 0.24, 1.36], 0.05),
  bone([0.1, 0, 1.36], [0.46, 0, 1.52], 0.035),
  ...reach(-1),
  ...reach(1),
];

/** A body as rows of balls, close enough together to look solid. */
const getSilhouette = (body: Solid[]) =>
  body.flatMap((part) => {
    if (part.kind !== "capsule") return [];
    const { from, to, radius } = part;
    const core: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const count = Math.ceil(Math.hypot(...core) / (radius * 0.6)) + 1;
    return Array.from({ length: count }, (_, index) => ({
      center: along(from, core, index / Math.max(1, count - 1)),
      radius,
    }));
  });
const SILHOUETTE = getSilhouette(BODY);
const GRAB_SILHOUETTE = getSilhouette(GRAB);

type Point = { x: number; y: number };
type Gaze = { eye: Vec3; forward: Vec3 };
type StalkerEvent = "step" | "sighted" | "caught" | null;

const canSee = ([x, y, z]: Vec3, to: Point) => {
  const distance = Math.hypot(to.x - x, to.y - y);
  const toward: Vec3 = [(to.x - x) / distance, (to.y - y) / distance, 0];
  const wall = cast([x, y, z], toward, distance);
  return !wall || wall.distance >= distance;
};

/** Follows whoever is in the building, and never stops for long. */
export class Stalker {
  position: Point;
  /** Its edges, where the scanner has just caught them. */
  glimpses: { point: Vec3; life: number }[] = [];
  /** Everywhere it has been. */
  readonly trail: Vec3[] = [];

  private isGrabbing = false;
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
    const spots = measureSteps(player.x, player.y)
      .flatMap((row, y) =>
        row.flatMap((steps, x) =>
          steps >= START_DISTANCE && steps < Infinity
            ? [{ x: x + 0.5, y: y + 0.5 }]
            : [],
        ),
      )
      // Nobody gets to watch it appear.
      .filter((spot) => !canSee([player.x, player.y, 1.6], spot));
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
    const balls = this.isGrabbing ? GRAB_SILHOUETTE : SILHOUETTE;
    return balls.map(({ center: [ahead, aside, z], radius }) => ({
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
    const isInSight = canSee(gaze.eye, this.position);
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

  /** Puts its face right in front of someone, `seconds` after catching them. */
  grab({ x, y }: Point, seconds: number) {
    if (!this.isGrabbing) {
      this.isGrabbing = true;
      this.glimpses = [];
      this.face({ x, y });
    }
    const share = Math.min(1, seconds / LUNGE.seconds);
    const gap = HEAD.ahead + LUNGE.from + (LUNGE.to - LUNGE.from) * share;
    this.position = {
      x: x - Math.cos(this.facing) * gap,
      y: y - Math.sin(this.facing) * gap,
    };
    this.placeBody();
  }

  /** Its face, `seconds` after catching someone. Never the same twice. */
  getFace(seconds: number) {
    const jaw = Math.min(1, 0.15 + seconds / 0.35);
    const cos = Math.cos(this.facing);
    const sin = Math.sin(this.facing);
    return Array.from({ length: FACE_POINTS }, () => {
      const spot = pickFacePoint(jaw);
      if (!spot) return [];
      const [depth, across, up] = spot.point;
      const ahead = HEAD.ahead + depth;
      const point: Vec3 = [
        this.position.x + ahead * cos - across * sin,
        this.position.y + ahead * sin + across * cos,
        HEAD.height + up,
      ];
      return [{ point, shade: spot.shade }];
    }).flat();
  }

  private face({ x, y }: Point) {
    this.facing = Math.atan2(y - this.position.y, x - this.position.x);
  }

  private placeBody() {
    const { x, y } = this.position;
    const body = this.isGrabbing ? GRAB : BODY;
    this.body = body.map((part) => place(part, [x, y, 0], this.facing));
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
    if (missedBy > (this.isGrabbing ? 1 : BODY_RADIUS)) return false;

    let nearest = { distance: range, normal: direction };
    for (const solid of this.body) {
      const hit = hitSolid(solid, origin, direction);
      if (hit && hit.distance < nearest.distance) nearest = hit;
    }
    if (nearest.distance === range) return false;

    this.hits++;
    const point = along(origin, direction, nearest.distance);
    const facing = Math.abs(dot(nearest.normal, direction));
    if (this.isGrabbing) {
      this.glimpses.push({ point, life: 0.1 + 0.4 * facing ** 2 });
    } else if (facing < 0.45) {
      this.glimpses.push({ point, life: 1 });
    }
    return true;
  }
}
