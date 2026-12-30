import { LAMP_SPEED, type Camera, type Cloud } from "./cloud";
import {
  BEACONS,
  cast,
  EXIT,
  findObstacle,
  isBlocked,
  measureSteps,
  START,
  type Hit,
} from "./museum";
import { Route } from "./navigation";
import {
  aimAnywhere,
  aimWithin,
  getPaint,
  getSpectrumColor,
  GREEN,
  mix,
  RED,
  scale,
  toDirection,
  WHITE,
} from "./paint";
import { along, type Vec3 } from "./solids";
import type { Sound, Source } from "./sound";
import { Stalker } from "./stalker";

const EYE_HEIGHT = 1.6;
const WALK_SPEED = 2.3;
const RUN_SPEED = 3.7;
/**
 * In seconds. Averages 2.9 meters per second with the walking in between, just
 * ahead of the stalker once every beacon is found.
 */
const BREATH = { lasts: 4, returns: 5 };
const TURN_SPEED = 1.9;
const MAX_PITCH = 1.3;
const STRIDE = 0.78;
export const BEACON_REACH = 1.1;
const EXIT_REACH = 1.4;

/** In meters. Light starts to fade halfway there. */
const SCAN_REACH = 12;
const PULSE_REACH = 8;
const BEACON_LIGHT_REACH = 90;
const RAYS_PER_SECOND = 6000;
const PULSE_RAYS = 10_000;
/** The most that a pulse or a beacon sends out, to spread the work. */
const WAVE_RAYS_PER_SECOND = 50_000;
const PULSE_SPREAD = 0.95;
/** Meters per second, slow enough to watch it go. */
const PULSE_SPEED = 26;
const PULSE_COOLDOWN = 3.5;

/** How finely the museum is divided up for the score. */
const PATCHES_PER_METER = 4;

/** What a beacon has left: light for its own room, and a peek at the next. */
const FLOOD = {
  /** How far it gets, in steps. */
  steps: 7,
  /** Meters between the places it spreads out from. */
  gap: 4.5,
  /** Rays, as a share of all the paint there's room for. */
  rays: 0.025,
};

/** Everything goes dark except for its face, and then that does too. */
const DEATH = { black: 1.05, over: 6.5 };
const DEATH_REACH = 2.2;
const DEATH_RAYS_PER_SECOND = 12_000;
const SHAKE = 0.035;

/** Seconds between two noises from somewhere in the building. */
const QUIET = { first: 18, min: 30, max: 62 };
/** How long to let go of something before it sounds again, in seconds. */
const TOUCH_PAUSE = 0.4;

export type Controls = {
  /** From -1 to 1. */
  forward: number;
  strafe: number;
  turn: number;
  isRunning: boolean;
  isScanning: boolean;
  /** Half the angle of the beam, in radians. */
  spread: number;
};

export type SurveyEvent = "beacon" | "opened" | "caught" | "dead" | "finished";

type Pulse = {
  origin: Vec3;
  aim: () => Vec3;
  speed: number;
  raysLeft: number;
  startsAt: number;
  /** How far its light has come already. */
  travelled: number;
  reach: number;
  isFromBeacon: boolean;
};
const SCAN = {
  speed: Infinity,
  travelled: 0,
  reach: SCAN_REACH,
  isFromBeacon: false,
};
type Point = { x: number; y: number };

const getGap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** One visit to the museum: the visitor, the scanner, and what happens. */
export class Survey {
  seconds = 0;
  readonly found = new Set<number>();
  /** Where the visitor has been, for the map. */
  readonly trail: Vec3[] = [];
  private seen = new Set<number>();
  /** What the visitor has scanned, without the light of the beacons. */
  private patches = new Set<string>();

  private player = { x: START.x, y: START.y, yaw: 0.05, pitch: 0 };
  private velocity: Point = { x: 0, y: 0 };
  private walked = 0;
  /** What's left for running, from 0 to 1. */
  private breath = 1;
  private isWinded = false;
  /** Not in the building until the first beacon is found. */
  private stalker: Stalker | null = null;

  isOver = false;
  /** Seconds since it got you. */
  private caughtFor: number | null = null;

  private raysDue = 0;
  private pulses: Pulse[] = [];
  private pulseReadyAt = 0;
  private callClock = 0;
  private heartClock = 0;
  private nextNoiseAt = QUIET.first;
  private touchedAt = -Infinity;
  private isCalm = window.matchMedia("(prefers-reduced-motion: reduce)")
    .matches;

  constructor(
    private cloud: Cloud,
    private sound: Sound,
    private hasStalker: boolean,
    private onEvent: (event: SurveyEvent, foundCount: number) => void,
  ) {
    // The first route takes a moment, which would show when it appears.
    if (hasStalker) new Route(START);
  }

  get camera(): Camera {
    const { eye, forward } = this;
    if (this.caughtFor === null || this.isCalm) return { eye, forward };
    const { yaw, pitch } = this.player;
    const force = SHAKE * Math.exp(-2 * this.caughtFor);
    const time = this.caughtFor * 70;
    return {
      eye,
      forward: toDirection(
        yaw + Math.sin(time) * force,
        pitch + Math.sin(time * 1.31 + 1) * force,
      ),
    };
  }

  private get eye(): Vec3 {
    return [this.player.x, this.player.y, EYE_HEIGHT];
  }

  private get forward() {
    return toDirection(this.player.yaw, this.player.pitch);
  }

  private get isOpen() {
    return this.found.size === BEACONS.length;
  }

  get scanned() {
    return this.patches.size;
  }

  get isCaught() {
    return this.caughtFor !== null;
  }

  /** How far you can see while it has you, in meters. */
  get reach() {
    if (this.caughtFor === null) return undefined;
    return this.caughtFor > DEATH.black ? 0 : DEATH_REACH;
  }

  private report(event: SurveyEvent) {
    this.onEvent(event, this.found.size);
  }

  look(turn: number, tilt: number) {
    if (this.isCaught) return;
    const { player } = this;
    player.yaw += turn;
    player.pitch = Math.max(
      -MAX_PITCH,
      Math.min(MAX_PITCH, player.pitch + tilt),
    );
  }

  sendPulse() {
    if (this.seconds < this.pulseReadyAt) return;
    this.pulseReadyAt = this.seconds + PULSE_COOLDOWN;
    const { eye, forward } = this;
    this.pulses.unshift({
      origin: eye,
      aim: () => aimWithin(forward, PULSE_SPREAD),
      speed: PULSE_SPEED,
      raysLeft: PULSE_RAYS,
      startsAt: this.seconds,
      travelled: 0,
      reach: PULSE_REACH,
      isFromBeacon: false,
    });
    this.sound.pulse();
  }

  step(seconds: number, controls: Controls) {
    // The page can take a frame to hear that the visit has ended.
    if (this.isOver) return;
    this.seconds += seconds;
    this.walk(seconds, controls);
    this.scan(seconds, controls);
    this.spreadPulses(seconds);
    this.checkBeacons();
    this.callOut(seconds);
    this.stepStalker(seconds);
    this.stepAmbience();
    if (this.isOpen && getGap(this.player, EXIT) < EXIT_REACH) {
      this.isOver = true;
      this.sound.end("finish");
      this.report("finished");
    }
  }

  /** Turns you around to it, whether you want to see it or not. */
  stepDeath(seconds: number) {
    const { stalker, player } = this;
    if (!stalker || this.caughtFor === null || this.isOver) return;
    this.seconds += seconds;
    this.caughtFor += seconds;

    const x = stalker.position.x - player.x;
    const y = stalker.position.y - player.y;
    const turn = Math.atan2(y, x) - player.yaw;
    const ease = 1 - Math.exp(-45 * seconds);
    player.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
    player.pitch += -player.pitch * ease;

    stalker.fadeGlimpses(seconds);
    if (this.caughtFor < DEATH.black) {
      stalker.grab(player, this.caughtFor);
      const forward = toDirection(Math.atan2(y, x), 0);
      for (let i = 0; i < DEATH_RAYS_PER_SECOND * seconds; i++) {
        stalker.catchLight(this.eye, aimWithin(forward, 0.7), 3);
      }
    }
    if (this.caughtFor < DEATH.over) return;
    this.isOver = true;
    this.report("dead");
  }

  private walk(seconds: number, controls: Controls) {
    const { player, velocity } = this;
    player.yaw += controls.turn * TURN_SPEED * seconds;

    const { forward, strafe } = controls;
    const isMoving = Math.hypot(forward, strafe) > 0;
    const isRunning = this.spendBreath(seconds, controls.isRunning, isMoving);
    const speed =
      (isRunning ? RUN_SPEED : WALK_SPEED) /
      Math.max(1, Math.hypot(forward, strafe));
    const cos = Math.cos(player.yaw);
    const sin = Math.sin(player.yaw);
    const ease = 1 - Math.exp(-12 * seconds);
    velocity.x += ((cos * forward - sin * strafe) * speed - velocity.x) * ease;
    velocity.y += ((sin * forward + cos * strafe) * speed - velocity.y) * ease;

    // One direction at a time, to slide along walls instead of sticking.
    const { x, y } = player;
    const aside = findObstacle(x + velocity.x * seconds, y);
    if (!aside) player.x += velocity.x * seconds;
    const ahead = findObstacle(player.x, y + velocity.y * seconds);
    if (!ahead) player.y += velocity.y * seconds;
    this.touch(aside);
    this.touch(ahead);

    this.walked += getGap(player, { x, y });
    if (this.walked < STRIDE) return;
    this.walked = 0;
    this.trail.push([player.x, player.y, 0.05]);
    this.sound.play(isRunning ? "run" : "step", {
      volume: 0.06,
      isLoose: true,
    });
  }

  /** Returns whether there's enough breath to run. */
  private spendBreath(seconds: number, isHeld: boolean, isMoving: boolean) {
    const isRunning = isHeld && isMoving && !this.isWinded;
    const change = isRunning ? -1 / BREATH.lasts : 1 / BREATH.returns;
    this.breath = Math.max(0, Math.min(1, this.breath + change * seconds));
    if (this.breath === 0) this.isWinded = true;
    // Running never starts again by itself, only with a new press.
    else if (this.breath === 1 && !isHeld) this.isWinded = false;
    return isRunning;
  }

  /** Some things make a sound when you walk into them, but only once. */
  private touch(obstacle: ReturnType<typeof findObstacle>) {
    if (!obstacle || obstacle === "wall" || !obstacle.touch) return;
    if (this.seconds - this.touchedAt > TOUCH_PAUSE)
      this.sound.play(obstacle.touch, { volume: 0.5 });
    this.touchedAt = this.seconds;
  }

  private scan(seconds: number, { isScanning, spread }: Controls) {
    this.sound.setScanning(isScanning);
    if (!isScanning) return;

    const { eye, forward } = this;
    this.raysDue += RAYS_PER_SECOND * seconds;
    const rays = Math.floor(this.raysDue);
    this.raysDue -= rays;
    for (let i = 0; i < rays; i++) {
      this.paint(eye, aimWithin(forward, spread));
    }
  }

  /** A few rays per frame, since nobody sees them until the wave arrives. */
  private spreadPulses(seconds: number) {
    const most = Math.ceil(WAVE_RAYS_PER_SECOND * seconds);
    // Slow devices can't follow the light into every room at once.
    let budget = most * 2;
    for (const pulse of this.pulses) {
      if (pulse.startsAt > this.seconds) continue;
      const rays = Math.min(most, budget, pulse.raysLeft);
      for (let i = 0; i < rays; i++) {
        this.paint(pulse.origin, pulse.aim(), pulse);
      }
      pulse.raysLeft -= rays;
      budget -= rays;
    }
    this.pulses = this.pulses.filter(({ raysLeft }) => raysLeft > 0);
  }

  /** Follows one ray, and leaves a point where it ends. */
  private paint(
    origin: Vec3,
    direction: Vec3,
    {
      speed,
      travelled,
      reach,
      isFromBeacon,
    }: Pick<Pulse, "speed" | "travelled" | "reach" | "isFromBeacon"> = SCAN,
  ) {
    const range = reach * (0.5 + Math.random() * 0.5);
    const hit = cast(origin, direction, range);
    const distance = Math.min(hit?.distance ?? range, range);
    if (this.stalker?.catchLight(origin, direction, distance)) return;
    if (!hit || hit.distance > range) return;

    const point = along(origin, direction, distance);
    const arrival = this.seconds + distance / speed;
    const total = { ...hit, distance: distance + travelled };
    this.cloud.add(point, this.getColor(total, direction), arrival, {
      isQuiet: travelled > 0,
      isCeiling: hit.surface.kind === "ceiling",
      // Turns green even where it was painted while it was still closed.
      isOnTop: hit.surface.kind === "exit" && this.isOpen,
    });
    if (hit.surface.kind === "beacon") this.seen.add(hit.surface.index);
    if (isFromBeacon) return;
    // Just short of the surface, so rounding can't put a wall in two patches.
    const patch = along(origin, direction, distance - 0.01);
    this.patches.add(
      patch.map((part) => Math.floor(part * PATCHES_PER_METER)).join(),
    );
  }

  private getColor(hit: Hit, direction: Vec3) {
    const { surface } = hit;
    if (surface.kind === "beacon" && !this.found.has(surface.index))
      return WHITE;
    if (surface.kind === "exit" && this.isOpen) return GREEN;
    return getPaint(hit, direction);
  }

  private checkBeacons() {
    BEACONS.forEach((beacon, index) => {
      if (this.found.has(index)) return;
      if (getGap(beacon, this.player) > BEACON_REACH) return;

      this.found.add(index);
      this.flood(beacon);
      if (this.hasStalker) this.stalker ??= new Stalker(this.player);
      this.cloud.addLamp([beacon.x, beacon.y, beacon.z], this.seconds);
      this.sound.beaconFound();
      if (this.isOpen) {
        this.flood({ x: EXIT.x - 1, y: EXIT.y });
        // Loud enough to be heard from the other side of the building.
        const { pan, distance } = this.locate(EXIT);
        const source = { pan, distance: Math.min(9, distance) };
        this.sound.play("exit-open", { volume: 0.35, source });
      }
      this.report(this.isOpen ? "opened" : "beacon");
    });
  }

  /** Sends light through the doorways and into the rooms around a point. */
  private flood({ x, y }: Point) {
    const spots = [{ x, y, steps: 0 }];
    const squares = measureSteps(x, y)
      .flatMap((row, rowIndex) =>
        row.map((steps, column) => ({
          x: column + 0.5,
          y: rowIndex + 0.5,
          steps,
        })),
      )
      .filter(({ steps }) => steps <= FLOOD.steps)
      .sort((a, b) => a.steps - b.steps);
    for (const square of squares) {
      if (spots.some((spot) => getGap(spot, square) < FLOOD.gap)) continue;
      if (!isBlocked(square.x, square.y)) spots.push(square);
    }

    const rays = Math.round((this.cloud.capacity * FLOOD.rays) / spots.length);
    for (const spot of spots) {
      this.pulses.push({
        origin: [spot.x, spot.y, 1.3],
        aim: aimAnywhere,
        speed: LAMP_SPEED,
        raysLeft: rays,
        startsAt: this.seconds + spot.steps / LAMP_SPEED,
        travelled: spot.steps,
        reach: BEACON_LIGHT_REACH,
        isFromBeacon: true,
      });
    }
  }

  /** Rare, far away, and never explained. */
  private stepAmbience() {
    if (this.seconds < this.nextNoiseAt) return;
    this.nextNoiseAt =
      this.seconds + QUIET.min + Math.random() * (QUIET.max - QUIET.min);
    const pan = Math.random() * 1.6 - 0.8;
    this.sound.play("cave", { volume: 0.4, source: { pan, distance: 0 } });
  }

  /** What's still to be found can be heard from a few rooms away. */
  private callOut(seconds: number) {
    this.callClock += seconds;
    if (this.callClock < 2.2) return;
    this.callClock = 0;
    if (this.isOpen) {
      this.sound.play("exit-call", { volume: 0.3, source: this.locate(EXIT) });
      return;
    }
    const missing = BEACONS.filter((_, index) => !this.found.has(index));
    const nearest = missing.reduce((a, b) =>
      getGap(a, this.player) < getGap(b, this.player) ? a : b,
    );
    this.sound.beaconCall(this.locate(nearest));
  }

  private locate({ x, y }: Point): Source {
    const angle = Math.atan2(y - this.player.y, x - this.player.x);
    return {
      pan: Math.sin(angle - this.player.yaw) * 0.9,
      distance: getGap({ x, y }, this.player),
    };
  }

  private stepStalker(seconds: number) {
    const { stalker, sound } = this;
    const found = this.found.size / BEACONS.length;
    if (!stalker) sound.setDread(found * 0.4);
    if (!stalker) return;
    const source = this.locate(stalker.position);

    const event = stalker.step(seconds, this.camera, this.found.size);
    if (event === "step")
      sound.play("heavy", { volume: 0.7, source, isLoose: true });
    // Always loud, however far away it was.
    if (event === "sighted")
      sound.play("sighting", {
        volume: 0.65,
        source: { ...source, distance: 0 },
      });
    if (event === "caught") {
      this.caughtFor = 0;
      stalker.grab(this.player, 0);
      // It can lunge from around a corner, and nothing may cover its face.
      this.cloud.setWalls(new Float32Array());
      sound.setScanning(false);
      sound.end("death");
      this.report("caught");
      return;
    }

    const closeness = Math.max(0, 1 - source.distance / 8);
    sound.setDread(found * 0.4 + closeness * 0.6);
    this.heartClock += seconds * (0.8 + closeness * 1.4);
    if (this.heartClock < 1) return;
    this.heartClock = 0;
    if (closeness > 0) sound.play("heartbeat", { volume: 0.75 * closeness });
  }

  /** Adds what moves or blinks, which has to be drawn again every frame. */
  addSparks(isMap: boolean) {
    const { cloud, stalker } = this;
    if (stalker && !isMap) {
      for (const { center, radius } of stalker.silhouette) {
        cloud.addShadow(center, radius);
      }
      // Colored like the walls, so it's easy to miss until it has you.
      const { eye } = this;
      for (const { point, life } of stalker.glimpses) {
        const distance = Math.hypot(...point.map((part, i) => part - eye[i]));
        const color = this.isCaught ? WHITE : getSpectrumColor(distance);
        cloud.addSpark(point, scale(color, 0.6 * life));
      }
      if (this.caughtFor !== null && this.caughtFor < DEATH.black) {
        for (const { point, shade } of stalker.getFace(this.caughtFor))
          cloud.addSpark(point, scale(WHITE, shade));
      }
    }

    const blink = 0.5 + 0.5 * Math.sin(performance.now() / 180);
    for (const index of this.seen) {
      if (this.found.has(index)) continue;
      const { x, y, z, radius } = BEACONS[index];
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2;
        const reach = radius + 0.17 + 0.35 * blink;
        cloud.addSpark(
          [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, z],
          WHITE,
        );
      }
    }

    if (!isMap) return;
    for (const point of this.trail.slice(-1200))
      cloud.addSpark(point, scale(WHITE, 0.5));
    const steps = stalker?.trail.slice(-1200) ?? [];
    steps.slice(1).forEach((step, index) => {
      for (const share of [0, 0.33, 0.67])
        cloud.addSpark(mix(steps[index], step, share), RED);
    });
    for (let height = 0; height < 24; height++) {
      const [x, y] = this.eye;
      cloud.addSpark([x, y, height * 0.09], scale(WHITE, 0.5 + 0.5 * blink));
    }
  }
}
