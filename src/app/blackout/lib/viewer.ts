import { canvasToBlob } from "@/lib/canvasExport";

import { Cloud, normalize, type Camera } from "./cloud";
import { tyrannosaurus } from "./exhibits";
import { DEPTH, getWalls, WIDTH } from "./museum";
import { getSpectrumColor, mix, scale, toDirection } from "./paint";
import { along, getBounds, hitSolid, type Solid, type Vec3 } from "./solids";
import { Sound } from "./sound";
import { Survey, type Controls, type SurveyEvent } from "./survey";

const MAP_CENTER: Vec3 = [WIDTH / 2, DEPTH / 2, 0];
const MAP_DISTANCE = 35;
const MAP_TILT = -0.95;
/** How fast the map comes out of the dark after dying, in meters per second. */
const REVEAL_SPEED = 30;

const INTRO_RAYS_PER_SECOND = 60_000;
/** One pass of the laser, from the tip of the tail to the snout and back. */
const SWEEP_SECONDS = 9;
const SWEEP_REACH = 5.8;
const LASER_WIDTH = 0.25;
/** How far the floor under the skeleton goes to either side, in meters. */
const FLOOR_REACH = 4.5;

/** Decides what's on the screen: the intro, the survey, or the map at its end. */
export class Viewer {
  survey: Survey | null = null;
  private cloud: Cloud;
  private sound: Sound | null = null;
  private showpiece = tyrannosaurus().map((solid) => ({
    solid,
    bounds: getBounds([solid]),
  }));
  private introTime = 0;
  /** From 0 on the ground to 1 above the building. */
  private height = 0;
  private mapTime = 0;
  private revealTime = 0;
  /** How far the visitor has turned the map. */
  private mapTurn = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    maxPoints: number,
  ) {
    this.cloud = new Cloud(canvas, maxPoints);
  }

  /** Has to follow a click, or the browser won't play any sound. */
  begin(
    hasStalker: boolean,
    onEvent: (event: SurveyEvent, foundCount: number) => void,
  ) {
    this.sound ??= new Sound();
    this.sound.begin();
    this.cloud.clear();
    this.cloud.setWalls(getWalls());
    this.height = 0;
    this.revealTime = 0;
    this.survey = new Survey(this.cloud, this.sound, hasStalker, onEvent);
  }

  /** Gives up on the visit, and goes back to the intro. */
  leave() {
    this.sound?.setPaused(true);
    this.survey = null;
    this.cloud.clear();
    this.cloud.setWalls(new Float32Array());
  }

  /** Browsers stop drawing hidden pages, but they keep playing sound. */
  hide() {
    this.sound?.setPaused(true);
  }

  setVolume(volume: number) {
    this.sound?.setVolume(volume);
  }

  /** Turns the visitor's head, or the whole map. */
  look(turn: number, tilt: number) {
    if (this.survey?.isOver) this.mapTurn += turn;
    else this.survey?.look(turn, tilt);
  }

  /** Without controls, the visit is on hold. The map is only for afterwards. */
  update(seconds: number, controls: Controls | null) {
    const { survey, cloud } = this;
    if (!survey) {
      this.playIntro(seconds);
      return;
    }

    const isMap = survey.isOver;
    this.sound?.setPaused(!controls && !survey.isCaught && !isMap);
    if (survey.isCaught) survey.stepDeath(seconds);
    else if (controls) survey.step(seconds, controls);
    if (isMap) {
      this.sound?.setScanning(false);
      this.mapTime += seconds;
    }

    const target = isMap ? 1 : 0;
    this.height += (target - this.height) * (1 - Math.exp(-3.2 * seconds));
    let { reach } = survey;
    if (isMap && survey.isCaught) {
      // It's too dark to see the way up.
      this.height = 1;
      this.revealTime += seconds;
      reach = this.revealTime * REVEAL_SPEED;
    }
    survey.addSparks(isMap);
    const camera = this.blendCameras(survey.camera);
    cloud.draw(camera, survey.seconds, this.height, reach);
  }

  private get aspect() {
    return this.canvas.clientWidth / this.canvas.clientHeight;
  }

  private blendCameras({ eye, forward }: Camera): Camera {
    // The long side of the building goes along the long side of the screen.
    const isWide = this.aspect > 1;
    const angle =
      (isWide ? -Math.PI / 2 : 0) +
      this.mapTurn +
      Math.sin(this.mapTime * 0.25) * 0.2;
    const distance =
      MAP_DISTANCE * Math.max(1, (isWide ? 1.45 : 1) / this.aspect);
    const above = toDirection(angle, MAP_TILT);
    // Looks a little lower, to keep the building clear of the panel.
    const gaze = toDirection(angle, MAP_TILT - 0.08);
    return {
      eye: mix(eye, along(MAP_CENTER, above, -distance), this.height),
      forward: normalize(mix(forward, gaze, this.height)),
    };
  }

  /** A laser sweeps across a skeleton that slowly turns behind the title. */
  private playIntro(seconds: number) {
    this.introTime += seconds;
    const time = this.introTime;
    const sweep = -Math.cos((time / SWEEP_SECONDS) * Math.PI * 2) * SWEEP_REACH;
    // Only the bones that the laser is on can be hit.
    const bones = this.showpiece
      .filter(
        ({ bounds: { center, radius } }) =>
          Math.abs(center[0] - sweep) < radius + LASER_WIDTH,
      )
      .map(({ solid }) => solid);
    const rays = Math.round(INTRO_RAYS_PER_SECOND * seconds);
    for (let i = 0; i < rays; i++) this.scanShowpiece(bones, sweep, time);

    // Leaves room for the title on the left, or below it on phones.
    const isWide = this.aspect > 1;
    const turn = -0.95 + Math.sin(time * 0.13) * 0.65;
    const distance = isWide ? 11 : 17;
    const eye: Vec3 = [
      Math.cos(turn) * distance,
      Math.sin(turn) * distance,
      2.6,
    ];
    const forward = toDirection(
      turn + Math.PI - (isWide ? 0.43 : 0),
      isWide ? 0 : -0.27,
    );
    this.cloud.draw({ eye, forward }, time, 0);
  }

  /** Sends one ray in from the side or from above, close to the laser line. */
  private scanShowpiece(bones: Solid[], sweep: number, time: number) {
    const x = sweep + (Math.random() - 0.5) * LASER_WIDTH;
    const side = Math.random() < 0.5 ? 1 : -1;
    const isFromAbove = Math.random() < 0.3;
    const origin: Vec3 = isFromAbove
      ? [x, (Math.random() - 0.5) * 2 * FLOOR_REACH, 9]
      : [x, side * 9, Math.random() * 5.6];
    const direction: Vec3 = isFromAbove ? [0, 0, -1] : [0, -side, 0];

    let distance = isFromAbove ? origin[2] : Infinity;
    for (const solid of bones) {
      const hit = hitSolid(solid, origin, direction);
      if (hit && hit.distance < distance) distance = hit.distance;
    }
    if (distance === Infinity) return;

    const point = along(origin, direction, distance);
    let fade = 1;
    if (point[2] < 0.01) {
      // The floor fades into the dark, so its edges don't show.
      const edge = Math.hypot(point[0] / SWEEP_REACH, point[1] / FLOOR_REACH);
      fade = Math.max(0, 1 - edge) ** 1.5;
      // Fresh paint is always bright, so there has to be less of it as well.
      if (Math.random() > fade) return;
    }
    // Colored as if the scanner stood in front of it.
    const color = getSpectrumColor(
      Math.hypot(point[0] - 7, point[1], point[2]),
    );
    this.cloud.add(point, scale(color, fade), time);
  }

  /** WebGL clears the canvas between frames, so this draws one to save. */
  capture() {
    this.update(0, null);
    return canvasToBlob(this.canvas);
  }

  close() {
    this.sound?.close();
  }
}
