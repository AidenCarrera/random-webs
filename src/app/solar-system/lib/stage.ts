import {
  ACESFilmicToneMapping,
  MathUtils,
  Scene,
  Vector2,
  WebGLRenderer,
  type Vector3,
} from "three";

import { CameraRig } from "./camera-rig";
import { Comets, type Crash } from "./comets";
import { getSpot, getYear, toDays, type Spot } from "./orbit";
import { Portraits } from "./portraits";
import { Belt, Zone } from "./scenery";
import { getShot, STAR_ID, type View } from "./shots";
import { Sky } from "./sky";
import { Sparks } from "./sparks";
import { Star } from "./star";
import { Surfaces } from "./surfaces";
import { fromReach, toRadius, type Planet, type System } from "./system";
import { getPlane, World } from "./world";

const { clamp, damp } = MathUtils;

const TURN = Math.PI * 2;
/** How long Earth's year takes at normal speed. */
const YEAR_SECONDS = 12;
/** Up close, time slows down until an orbit takes at least this long. */
const CLOSE_YEAR_SECONDS = 90;
/** Longer frames would make things jump. */
const MAX_STEP = 1 / 20;
const INTRO_SECONDS = 4.5;
const SMALLEST_PIXELS = 3.2;
/** Planets bigger than this get drawn in full detail. */
const CLOSE_PIXELS = 40;
const TAP_PIXELS = 24;
const EXPORT_SIZE = 2560;
const MAX_PIXEL_RATIO = 2;
/** Phones that save power draw 30 a second, which is still fine. */
const SLOW_FRAME = 1 / 27;
const MIN_SHARPNESS = 0.5;

export type StageState = {
  system: System;
  view: View;
  /** Compared to normal speed, and negative to go back in time. */
  speed: number;
  showOrbits: boolean;
  showZone: boolean;
  /** Pixels covered by panels on each side. */
  covered: { top: number; right: number; bottom: number };
  /** Someone is dragging a planet. */
  isMoving: boolean;
  /** Slowly circles whatever it looks at. */
  isDrifting: boolean;
};

type StageEvents = {
  onCrash: (pan: number) => void;
};

/** Everything that's drawn in space, and the time that moves it. */
export class Stage {
  readonly canvas: HTMLCanvasElement;
  readonly portraits: Portraits;
  /** Days since the start of the year 2000. */
  days = toDays(new Date());
  /** Days per second. */
  pace = 0;

  private renderer = new WebGLRenderer({
    antialias: true,
    // Portraits need a clear background.
    alpha: true,
    powerPreference: "high-performance",
  });
  private scene = new Scene();
  private rig: CameraRig;
  private surfaces = new Surfaces(this.renderer);
  private sky = new Sky();
  private star = new Star(this.sky.map);
  private worlds = new Map<string, World>();
  private sparks = new Sparks();
  private comets = new Comets(this.sparks, (crash) => this.handleCrash(crash));
  private zone = new Zone();
  private belt = new Belt(this.star.shine);

  /** What was drawn last. */
  private state: StageState | null = null;
  private screen = { width: 1, height: 1 };
  /** Goes down on devices that can't keep up. */
  private sharpness = 1;
  private slowSeconds = 0;
  private smoothSeconds = 0;
  /** Seconds of smooth frames before it tries more pixels again. */
  private patience = 2;
  /** 1 up close at a planet, and 0 when looking at the whole system. */
  private focus = 0;
  private slowness = 1;
  /** Lights up the night side of planets that are far away. */
  private fill = { value: 0 };
  private jolt = 0;
  /** How far away the best place to see the current view from is. */
  private shotDistance = 1;

  constructor(private events: StageEvents) {
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.autoClear = false;
    this.canvas = this.renderer.domElement;
    this.portraits = new Portraits(this.renderer, this.surfaces);

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.rig = new CameraRig(calm.matches);
    this.rig.start({ turn: -2.2, tilt: 0.06, distance: 26 });
    this.scene.add(
      this.sky.group,
      this.star.group,
      this.zone,
      this.belt,
      this.sparks.points,
      this.comets.line,
    );
  }

  resize(width: number, height: number) {
    const wasPortrait = this.rig.isPortrait;
    this.screen = { width, height };
    this.rig.resize(width, height);
    this.fitCanvas();
    // A phone's address bar also comes and goes, which shouldn't move anything.
    if (this.state && wasPortrait !== this.rig.isPortrait)
      this.look(this.state);
  }

  private fitCanvas() {
    const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    this.renderer.setPixelRatio(ratio * this.sharpness);
    this.renderer.setSize(this.screen.width, this.screen.height);
  }

  /** Draws fewer pixels while frames keep taking too long. */
  private keepUp(seconds: number) {
    // One long pause doesn't make a slow device.
    if (seconds > SLOW_FRAME) this.slowSeconds += Math.min(0.25, seconds);
    else this.slowSeconds = Math.max(0, this.slowSeconds - seconds);
    this.smoothSeconds =
      seconds > SLOW_FRAME ? 0 : this.smoothSeconds + seconds;

    if (this.slowSeconds > 1 && this.sharpness > MIN_SHARPNESS) {
      this.sharpness = Math.max(MIN_SHARPNESS, this.sharpness * 0.75);
      // Longer every time, so it doesn't go back and forth forever.
      this.patience *= 2;
    } else if (this.smoothSeconds > this.patience && this.sharpness < 1) {
      this.sharpness = Math.min(1, this.sharpness / 0.75);
    } else return;
    this.slowSeconds = 0;
    this.smoothSeconds = 0;
    this.fitCanvas();
  }

  turn(x: number, y: number) {
    this.rig.turn(x, y);
  }

  goToToday() {
    this.days = toDays(new Date());
  }

  zoom(factor: number) {
    this.rig.zoom(factor);
  }

  /** The planet or star under a point on the screen, or null. */
  pick(x: number, y: number) {
    const { rig, star, starSize } = this;
    const bodies = [...this.worlds].map(([id, { group, radius }]) => ({
      id,
      ...rig.project(group.position, radius),
    }));
    bodies.push({
      id: STAR_ID,
      ...rig.project(star.group.position, starSize),
    });
    // Whatever is closest to the finger, or in front if it's on several.
    const [best] = bodies
      .filter(({ isVisible }) => isVisible)
      .map((body) => ({
        id: body.id,
        away: body.away,
        gap: Math.max(0, Math.hypot(body.x - x, body.y - y) - body.size),
      }))
      .filter(({ gap }) => gap < TAP_PIXELS)
      .sort((a, b) => a.gap - b.gap || a.away - b.away);
    return best?.id ?? null;
  }

  /** Where a planet is on the screen, or null when it can't be seen. */
  locate(id: string) {
    const world = this.worlds.get(id);
    if (!world) return null;
    const spot = this.rig.project(world.group.position, world.radius);
    const star = this.rig.project(this.star.group.position, this.starSize);
    const isBehindStar =
      spot.away > star.away &&
      Math.hypot(spot.x - star.x, spot.y - star.y) <
        star.size * this.star.glare;
    return spot.isVisible && !isBehindStar ? spot : null;
  }

  /** The spot below the pointer that a planet could move to. */
  getSpot(x: number, y: number, planet: Planet): Spot | null {
    const { normal, toAngle } = getPlane(planet);
    const point = this.rig.getPointOnPlane(x, y, normal);
    if (!point || !this.state) return null;
    const { spread } = this.state.system;
    return {
      angle: toAngle(point),
      distance: fromReach(point.length(), spread),
    };
  }

  aim(from: Vector2, to: Vector2) {
    const start = this.rig.getFlatPoint(from.x, from.y);
    const back = this.rig.getFlatPoint(to.x, to.y);
    this.comets.aim(start, back, this.starSize);
  }

  throw(from: Vector2, to: Vector2) {
    this.cancelAim();
    const start = this.rig.getFlatPoint(from.x, from.y);
    const back = this.rig.getFlatPoint(to.x, to.y);
    this.comets.throw(start, back);
  }

  cancelAim() {
    this.comets.line.visible = false;
  }

  private get starSize() {
    return this.star.group.scale.x;
  }

  /** Where something should sound like it comes from, from -1 to 1. */
  private getPan(position: Vector3) {
    const { x } = position.clone().project(this.rig.camera);
    return clamp(x, -0.8, 0.8);
  }

  private handleCrash({ world, position }: Crash) {
    if (world) world.hit(position);
    else this.star.flare();
    const away = position.distanceTo(this.rig.camera.position);
    if (!this.rig.isCalm) this.jolt = Math.min(1, 25 / away);
    this.events.onCrash(this.getPan(position));
  }

  /** What the camera follows: where it is, and its angle around the star. */
  private getTarget({ view }: StageState) {
    const world = view.isOrbit ? undefined : this.worlds.get(view.id ?? "");
    return world
      ? {
          anchor: world.group.position,
          heading: world.angle,
          radius: world.radius,
        }
      : {
          anchor: this.star.group.position,
          heading: 0,
          radius: this.starSize,
        };
  }

  private getShot({ view, system }: StageState) {
    return getShot(view, system, this.rig.fit, this.rig.isPortrait);
  }

  private look(state: StageState, seconds?: number) {
    const shot = this.getShot(state);
    this.shotDistance = shot.distance;
    const { anchor, heading } = this.getTarget(state);
    this.rig.fly(shot, anchor, heading, seconds);
  }

  /** Moves everything along and draws it. */
  update(frameSeconds: number, state: StageState) {
    const seconds = Math.min(MAX_STEP, frameSeconds);
    const last = this.state;
    this.state = state;
    this.keepUp(frameSeconds);
    this.star.show(state.system.star);
    this.star.update(seconds);
    this.advance(seconds, state);
    this.moveWorlds(seconds, state);

    if (!last) this.look(state, INTRO_SECONDS);
    else if (!isSame(state.view, last.view)) this.look(state);
    this.keepOrbitInView(state);
    this.moveCamera(seconds, state);

    const flow = seconds * clamp(state.speed, -3, 3) * this.slowness ** 0.5;
    this.comets.update(flow, [...this.worlds.values()], this.starSize);
    this.comets.shed(seconds, flow !== 0);
    this.sparks.update(seconds);

    this.sizeWorlds(seconds, state);
    this.zone.update(seconds, state.system, state.showZone);
    this.belt.update(state.system, this.days, 1 - 0.8 * this.focus);
    this.portraits.draw();
    this.render();
  }

  /** Backs up while an orbit grows, but not right under a finger. */
  private keepOrbitInView(state: StageState) {
    if (!state.view.isOrbit || state.isMoving) return;
    const { distance } = this.getShot(state);
    if (distance !== this.shotDistance)
      this.rig.zoom(distance / this.shotDistance);
    this.shotDistance = distance;
  }

  private moveCamera(seconds: number, state: StageState) {
    const { rig } = this;
    const { top, right, bottom } = state.covered;
    const { anchor, heading, radius } = this.getTarget(state);
    rig.nearest = radius * 1.3;
    if (state.isDrifting) rig.turn(seconds * 0.05, 0);
    rig.update(seconds, anchor, heading, {
      x: right / 2,
      y: (bottom - top) / 2,
    });
    this.jolt *= Math.exp(-5 * seconds);
    rig.camera.position.x += Math.sin(this.jolt * 60) * this.jolt * 0.12;
    rig.camera.position.y += Math.cos(this.jolt * 47) * this.jolt * 0.12;
  }

  private advance(seconds: number, { system, view, speed }: StageState) {
    const normal = getYear(system.spread, system.mass) / YEAR_SECONDS;
    const planet = view.isOrbit
      ? undefined
      : system.planets.find(({ id }) => id === view.id);
    const slowness = planet
      ? Math.min(
          1,
          getYear(planet.distance, system.mass) / normal / CLOSE_YEAR_SECONDS,
        )
      : 1;
    this.slowness = damp(this.slowness, slowness, 2.5, seconds);
    this.focus = damp(this.focus, planet ? 1 : 0, 2.5, seconds);
    this.fill.value = 0.3 * (1 - this.focus) + 0.012;
    this.pace = normal * speed * this.slowness;
    this.days += this.pace * seconds;
  }

  private moveWorlds(seconds: number, { system, speed }: StageState) {
    const { worlds, days } = this;
    for (const planet of system.planets) {
      let world = worlds.get(planet.id);
      const isNew = !world;
      if (!world) {
        world = new World(this.star.shine, this.fill);
        worlds.set(planet.id, world);
        this.scene.add(world.group, world.orbit);
      }
      const last = world.angle;
      const spot = getSpot(planet, system.mass, days);
      const pace = Math.sign(speed) * Math.sqrt(Math.abs(speed));
      world.show(planet, this.surfaces);
      world.move(planet, spot, system.spread, { pace, seconds });

      // Angles jump by a whole turn wherever they wrap around.
      const isPast = (angle: number) =>
        ((angle % TURN) + TURN) % TURN < Math.PI;
      const isNear = Math.cos(spot.angle) > 0;
      if (
        !isNew &&
        speed !== 0 &&
        isNear &&
        isPast(last) !== isPast(spot.angle)
      ) {
        world.pulse();
      }
    }
    for (const [id, world] of worlds) {
      if (system.planets.some((planet) => planet.id === id)) continue;
      this.scene.remove(world.group, world.orbit);
      world.dispose();
      worlds.delete(id);
    }
  }

  private sizeWorlds(
    seconds: number,
    { system, view, showOrbits }: StageState,
  ) {
    const { camera } = this.rig;
    const screen = new Vector2(this.screen.width, this.screen.height);
    for (const planet of system.planets) {
      const world = this.worlds.get(planet.id)!;
      const away = world.group.position.distanceTo(camera.position);
      const isChosen = planet.id === view.id;
      // The others would look far too big from up close.
      const share = isChosen ? 1 : 1 - 0.75 * this.focus;
      const pixel = away * this.rig.pixelAngle;
      const size = Math.max(SMALLEST_PIXELS * pixel, toRadius(planet.size));
      world.resize(size * share, size > CLOSE_PIXELS * pixel, seconds);

      const isShown = isChosen && view.isOrbit;
      const faintness = 0.8 - 0.55 * this.focus;
      world.drawOrbit(
        isShown ? 1.5 : showOrbits ? faintness : 0,
        // Thinner than a pixel would look like dashes.
        Math.max(isShown ? 2.4 : 1.7, 1.7 / this.renderer.getPixelRatio()),
        screen,
      );
    }
  }

  private render() {
    const { renderer, screen, rig, starSize } = this;
    const pixels = renderer.getPixelRatio();
    const isHole = this.state!.system.star === "hole";
    // Light bends less the farther away the hole is.
    const bend = Math.sqrt((2 * starSize) / rig.camera.position.length());
    this.sky.prepare(pixels, isHole ? bend : 0);
    this.sparks.points.material.uniforms.pixels.value = pixels;
    this.belt.material.uniforms.pixels.value = pixels;

    renderer.setViewport(0, 0, screen.width, screen.height);
    renderer.clear();
    renderer.render(this.scene, rig.camera);
  }

  /** A larger picture of what's on the screen right now. */
  capture() {
    const { renderer } = this;
    const { width, height } = this.screen;
    renderer.setPixelRatio(EXPORT_SIZE / Math.max(width, height));
    renderer.setSize(width, height);
    this.render();
    const image = this.canvas.toDataURL("image/png");
    this.fitCanvas();
    this.render();
    return image;
  }

  dispose() {
    for (const world of this.worlds.values()) world.dispose();
    this.portraits.dispose();
    this.surfaces.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}

const isSame = (a: View, b: View) =>
  a.id === b.id && a.isOrbit === b.isOrbit && a.visit === b.visit;
