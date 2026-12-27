import type { Camera, Cloud } from "./cloud";
import { BEACONS, cast, EXIT, isBlocked, START, type Hit } from "./museum";
import {
  aimAnywhere,
  aimWithin,
  getPaint,
  GREEN,
  mix,
  RED,
  scale,
  toDirection,
  WHITE,
} from "./paint";
import { along, type Vec3 } from "./solids";
import type { Sound, Source } from "./sound";
import { HEAD_HEIGHT, Stalker } from "./stalker";

const EYE_HEIGHT = 1.6;
const WALK_SPEED = 2.3;
const RUN_SPEED = 3.7;
const TURN_SPEED = 1.9;
const MAX_PITCH = 1.3;
const STRIDE = 0.78;
const BEACON_REACH = 1.1;
const EXIT_REACH = 1.4;

const SCAN_RANGE = 45;
const RAYS_PER_SECOND = 24_000;
const PULSE_RAYS = 45_000;
const PULSE_SECONDS = 0.4;
const PULSE_SPREAD = 0.95;
/** Meters per second, slow enough to watch it go. */
const PULSE_SPEED = 26;
const PULSE_COOLDOWN = 3.5;

/** The dark closes in, and then there's nothing at all. */
const DEATH = { closing: 1.5, black: 2.3, over: 3.4 };
const DEATH_REACH = { from: 30, to: 2.4 };
const DEATH_RAYS_PER_SECOND = 9000;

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

  private player = { x: START.x, y: START.y, yaw: 0.05, pitch: 0 };
  private velocity: Point = { x: 0, y: 0 };
  private walked = 0;
  private stalker: Stalker | null;

  isOver = false;
  /** Seconds since it got you. */
  private caughtFor: number | null = null;

  private raysDue = 0;
  private pulses: Pulse[] = [];
  private pulseReadyAt = 0;
  private callClock = 0;
  private heartClock = 0;

  constructor(
    private cloud: Cloud,
    private sound: Sound,
    hasStalker: boolean,
    private onEvent: (event: SurveyEvent, foundCount: number) => void,
  ) {
    this.stalker = hasStalker ? new Stalker(START) : null;
  }

  get camera(): Camera {
    return { eye: this.eye, forward: this.forward };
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

  get isCaught() {
    return this.caughtFor !== null;
  }

  /** How far you can see while it has you, in meters. */
  get reach() {
    if (this.caughtFor === null) return undefined;
    if (this.caughtFor > DEATH.black) return 0;
    const left = Math.max(0, 1 - this.caughtFor / DEATH.closing);
    return DEATH_REACH.to + (DEATH_REACH.from - DEATH_REACH.to) * left ** 2;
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
    this.pulses.push({
      origin: eye,
      aim: () => aimWithin(forward, PULSE_SPREAD),
      speed: PULSE_SPEED,
      raysLeft: PULSE_RAYS,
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
    if (this.isOpen && getGap(this.player, EXIT) < EXIT_REACH) {
      this.isOver = true;
      this.sound.finish();
      this.report("finished");
    }
  }

  /** Turns you around to it while the dark closes in. */
  stepDeath(seconds: number) {
    const { stalker, player } = this;
    if (!stalker || this.caughtFor === null || this.isOver) return;
    this.seconds += seconds;
    this.caughtFor += seconds;

    const x = stalker.position.x - player.x;
    const y = stalker.position.y - player.y;
    const turn = Math.atan2(y, x) - player.yaw;
    const tilt =
      Math.atan2(HEAD_HEIGHT - EYE_HEIGHT, Math.hypot(x, y)) - player.pitch;
    const ease = 1 - Math.exp(-5 * seconds);
    player.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
    player.pitch += tilt * ease;

    stalker.fadeGlimpses(seconds);
    for (let i = 0; i < DEATH_RAYS_PER_SECOND * seconds; i++) {
      stalker.catchLight(this.eye, aimWithin(this.forward, 0.6), 3);
    }
    if (this.caughtFor < DEATH.over) return;
    this.isOver = true;
    this.report("dead");
  }

  private walk(seconds: number, controls: Controls) {
    const { player, velocity } = this;
    player.yaw += controls.turn * TURN_SPEED * seconds;

    const { forward, strafe, isRunning } = controls;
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
    if (!isBlocked(x + velocity.x * seconds, y))
      player.x += velocity.x * seconds;
    if (!isBlocked(player.x, y + velocity.y * seconds))
      player.y += velocity.y * seconds;

    this.walked += getGap(player, { x, y });
    if (this.walked < STRIDE) return;
    this.walked = 0;
    this.trail.push([player.x, player.y, 0.05]);
    this.sound.step();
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
    const rays = Math.ceil((PULSE_RAYS / PULSE_SECONDS) * seconds);
    for (const pulse of this.pulses) {
      for (let i = 0; i < rays; i++) {
        this.paint(pulse.origin, pulse.aim(), pulse.speed);
      }
      pulse.raysLeft -= rays;
    }
    this.pulses = this.pulses.filter(({ raysLeft }) => raysLeft > 0);
  }

  /** Follows one ray, and leaves a point where it ends. */
  private paint(origin: Vec3, direction: Vec3, speed = Infinity) {
    const hit = cast(origin, direction, SCAN_RANGE);
    const distance = hit?.distance ?? SCAN_RANGE;
    if (this.stalker?.catchLight(origin, direction, distance) || !hit) return;

    const point = along(origin, direction, distance);
    const arrival = this.seconds + distance / speed;
    this.cloud.add(point, this.getColor(hit, direction), arrival, {
      isCeiling: hit.surface.kind === "ceiling",
      // Turns green even where it was painted while it was still closed.
      isOnTop: hit.surface.kind === "exit" && this.isOpen,
    });
    if (hit.surface.kind === "beacon") this.seen.add(hit.surface.index);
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
      // Its last bit of power lights up the whole room.
      this.pulses.push({
        origin: [beacon.x, beacon.y, 1.3],
        aim: aimAnywhere,
        speed: PULSE_SPEED / 3,
        raysLeft: PULSE_RAYS,
      });
      // Paint shows through walls, so this one can be seen from anywhere.
      if (this.isOpen) {
        this.pulses.push({
          origin: [EXIT.x - 1, EXIT.y, 1.3],
          aim: aimAnywhere,
          speed: PULSE_SPEED / 3,
          raysLeft: PULSE_RAYS,
        });
      }
      this.sound.beaconFound();
      this.report(this.isOpen ? "opened" : "beacon");
    });
  }

  /** What's still to be found can be heard from a few rooms away. */
  private callOut(seconds: number) {
    this.callClock += seconds;
    if (this.callClock < 2.2) return;
    this.callClock = 0;
    if (this.isOpen) {
      this.sound.exitHum(this.locate(EXIT));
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
    if (!stalker) return;
    const source = this.locate(stalker.position);

    const event = stalker.step(seconds, this.camera, this.found.size);
    if (event === "step") sound.heavyStep(source);
    if (event === "sighted") sound.sighting(source);
    if (event === "caught") {
      this.caughtFor = 0;
      sound.setScanning(false);
      sound.death(DEATH.over);
      this.report("caught");
      return;
    }

    const closeness = Math.max(0, 1 - source.distance / 8);
    this.heartClock += seconds * (0.8 + closeness * 1.4);
    if (this.heartClock < 1) return;
    this.heartClock = 0;
    if (closeness > 0) sound.heartbeat(closeness);
  }

  /** Adds what moves or blinks, which has to be drawn again every frame. */
  addSparks(isMap: boolean) {
    const { cloud, stalker } = this;
    if (stalker && !isMap) {
      for (const { center, radius } of stalker.silhouette) {
        cloud.addShadow(center, radius);
      }
      for (const { point, life } of stalker.glimpses) {
        cloud.addSpark(point, scale(WHITE, 0.6 * life));
      }
    }

    const blink = 0.5 + 0.5 * Math.sin(performance.now() / 180);
    for (const index of this.seen) {
      if (this.found.has(index)) continue;
      const { x, y } = BEACONS[index];
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2;
        const reach = 0.3 + 0.35 * blink;
        cloud.addSpark(
          [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 0.62],
          WHITE,
        );
      }
    }

    if (!isMap) return;
    for (const point of this.trail.slice(-1200))
      cloud.addSpark(point, scale(WHITE, 0.5));
    // Only shown once it can't help anymore.
    if (this.isOver) {
      const steps = stalker?.trail.slice(-1200) ?? [];
      steps.slice(1).forEach((step, index) => {
        for (const share of [0, 0.33, 0.67])
          cloud.addSpark(mix(steps[index], step, share), RED);
      });
    }
    for (let height = 0; height < 24; height++) {
      const [x, y] = this.eye;
      cloud.addSpark([x, y, height * 0.09], scale(WHITE, 0.5 + 0.5 * blink));
    }
  }
}
