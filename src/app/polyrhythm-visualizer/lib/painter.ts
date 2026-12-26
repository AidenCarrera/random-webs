import { getCycleSeconds, getRhythm, type Layer } from "./rhythms";
import {
  getRingGap,
  LAYOUTS,
  VIEWS,
  type Spot,
  type Track,
  type View,
} from "./views";

const INK = "#faf9f6";
const BACKGROUND = "#0d0c12";
const MAX_PIXEL_RATIO = 2;
/** How long a struck beat takes to fade to about a third. */
const FLASH_SECONDS = 0.13;
const ECHO_SECONDS = 0.3;
const MORPH_SPEED = 7;
const CAMERA_SPEED = 0.12;
const TOUCH_RADIUS = 24;
/** With more rhythms than this, everything but the beats gets quieter. */
const CROWD = 6;

export type Scene = {
  layers: Layer[];
  bpm: number;
  position: number;
  view: View;
};

const toTracks = (layers: Layer[]): Track[] =>
  layers.map(({ count }, index) => ({ count, index, total: layers.length }));

/** A soft light in the color of a rhythm. Drawing one is far cheaper than blur. */
function createGlow(color: string) {
  const glow = new OffscreenCanvas(128, 128);
  const context = glow.getContext("2d")!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.18, `${color}88`);
  gradient.addColorStop(0.5, `${color}1e`);
  gradient.addColorStop(1, `${color}00`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return glow;
}

export class Painter {
  private context: CanvasRenderingContext2D;
  private glows = new Map<string, OffscreenCanvas>();
  private center = { x: 0, y: 0 };
  private radius = 1;
  private halfWidth = 1;
  /** How much each view counts, so a change of view can bend one into the other. */
  private weights = { Circle: 1, Timeline: 0, Bloom: 0, "3D": 0 };
  private camera = { turn: 0, tilt: 0.3 };
  private position = 0;
  private cycleSeconds = 1;
  private tracks: Track[] = [];
  private isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private canvas: HTMLCanvasElement) {
    this.context = canvas.getContext("2d")!;
  }

  /** Fills the canvas's own space, and centers the rhythms on the free part. */
  resize(space: DOMRect) {
    const { canvas } = this;
    const pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    canvas.width = canvas.clientWidth * pixelRatio;
    canvas.height = canvas.clientHeight * pixelRatio;
    this.context.scale(pixelRatio, pixelRatio);
    this.center = {
      x: space.left + space.width / 2,
      y: space.top + space.height / 2,
    };
    this.radius = Math.min(space.width, space.height) * 0.46;
    this.halfWidth = Math.min(space.width / 2 / this.radius, 2.2);
  }

  orbit(turn: number, tilt: number) {
    this.camera.turn -= turn;
    this.camera.tilt = Math.min(1.4, Math.max(0.1, this.camera.tilt + tilt));
  }

  /** The beat at a point on the canvas, silent or not. */
  findBeat(x: number, y: number) {
    let nearest = TOUCH_RADIUS;
    let found: { count: number; beat: number } | undefined;
    for (const track of this.tracks) {
      for (let beat = 0; beat < track.count; beat++) {
        const spot = this.place(track, beat / track.count);
        const distance = Math.hypot(spot.x - x, spot.y - y);
        if (distance >= nearest) continue;
        nearest = distance;
        found = { count: track.count, beat };
      }
    }
    return found;
  }

  paint({ layers, bpm, position, view }: Scene, seconds: number) {
    const { context, canvas } = this;
    this.position = position;
    this.cycleSeconds = getCycleSeconds(bpm);
    this.tracks = toTracks(layers);
    if (!this.isCalm) this.camera.turn += seconds * CAMERA_SPEED;
    const morph = this.isCalm ? 1 : 1 - Math.exp(-seconds * MORPH_SPEED);
    for (const name of VIEWS) {
      const target = name === view ? 1 : 0;
      this.weights[name] += (target - this.weights[name]) * morph;
    }

    context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    context.lineJoin = "round";
    layers.forEach((layer, index) => {
      this.paintTrack(this.tracks[index]);
      this.paintEcho(layer, this.tracks[index]);
    });
    this.paintHand();
    this.paintBeats(layers);
    context.globalAlpha = 1;
  }

  /** Seconds since a beat was last struck. */
  private getAge(count: number, beat: number) {
    const cycles = this.position - beat / count;
    return cycles > 0 ? (cycles % 1) * this.cycleSeconds : Infinity;
  }

  private place(track: Track, time: number): Spot {
    const { center, radius, halfWidth, position, camera } = this;
    const stage = { halfWidth, position, ...camera };
    const total = { x: 0, y: 0, scale: 0 };
    for (const view of VIEWS) {
      const weight = this.weights[view];
      if (weight < 0.001) continue;
      const spot = LAYOUTS[view](track, time, stage);
      total.x += spot.x * weight;
      total.y += spot.y * weight;
      total.scale += spot.scale * weight;
    }
    return {
      x: center.x + total.x * radius,
      y: center.y + total.y * radius,
      scale: total.scale,
    };
  }

  private tracePath(track: Track, grow = 1) {
    const { context, center } = this;
    // Every corner gets a point, and curves enough of them to look round.
    const steps = track.count * Math.ceil(96 / track.count);
    context.beginPath();
    for (let step = 0; step <= steps; step++) {
      // The very end would count as the start of the next cycle.
      const { x, y } = this.place(track, Math.min(step / steps, 0.99999));
      context.lineTo(
        center.x + (x - center.x) * grow,
        center.y + (y - center.y) * grow,
      );
    }
  }

  private paintTrack(track: Track) {
    const { context } = this;
    this.tracePath(track);
    context.strokeStyle = getRhythm(track.count).color;
    context.globalAlpha = track.total > CROWD ? 0.22 : 0.35;
    context.lineWidth = 1.5;
    context.stroke();
  }

  /** In Bloom, a struck shape sends one outline toward the next ring. */
  private paintEcho({ count, beats }: Layer, track: Track) {
    if (this.weights.Bloom < 0.01) return;
    const ages = beats.map((isOn, beat) =>
      isOn ? this.getAge(count, beat) : Infinity,
    );
    const progress = Math.min(...ages) / ECHO_SECONDS;
    if (progress >= 1) return;
    const { context } = this;
    this.tracePath(track, 1 + progress * getRingGap(track.total));
    context.strokeStyle = getRhythm(count).color;
    context.lineWidth = 1.5;
    const strength = track.total > CROWD ? 0.35 : 0.7;
    context.globalAlpha = this.weights.Bloom * (1 - progress) ** 2 * strength;
    context.stroke();
  }

  /** Marks the current moment on every track, and joins the marks. */
  private paintHand() {
    const { context, position } = this;
    const heads = this.tracks.map((track) => this.place(track, position % 1));
    context.strokeStyle = INK;
    context.fillStyle = INK;
    context.lineWidth = 1.5;
    // Bloom turns every shape on its own, so there it would only zigzag.
    context.globalAlpha = 0.45 * (1 - this.weights.Bloom);
    context.beginPath();
    for (const { x, y } of heads) context.lineTo(x, y);
    context.stroke();
    const isCrowded = this.tracks.length > CROWD;
    context.globalAlpha = 0.9 * (isCrowded ? 1 - this.weights.Bloom : 1);
    for (const { x, y, scale } of heads) {
      context.beginPath();
      context.arc(x, y, 2.5 * scale, 0, Math.PI * 2);
      context.fill();
    }
  }

  private paintGlow(
    color: string,
    { x, y }: Spot,
    radius: number,
    alpha: number,
  ) {
    if (!this.glows.has(color)) this.glows.set(color, createGlow(color));
    this.context.globalAlpha = alpha;
    this.context.drawImage(
      this.glows.get(color)!,
      x - radius,
      y - radius,
      radius * 2,
      radius * 2,
    );
  }

  private paintBeats(layers: Layer[]) {
    const { context } = this;
    const gap = getRingGap(layers.length) * this.radius;
    const size = Math.min(7, Math.max(3.5, gap * 0.24));
    const spots = layers.flatMap(({ count, beats }, index) =>
      beats.map((isOn, beat) => ({
        ...this.place(this.tracks[index], beat / count),
        color: getRhythm(count).color,
        isDownbeat: beat === 0,
        isOn,
        flash: isOn ? Math.exp(-this.getAge(count, beat) / FLASH_SECONDS) : 0,
      })),
    );
    // The latest strikes go on top, so their neighbors never cover them.
    spots.sort((a, b) => a.flash - b.flash);
    context.lineWidth = 1.5;
    for (const spot of spots) {
      const { x, y, scale, color, isDownbeat, isOn, flash } = spot;
      const radius = size * scale * (1 + flash * 1.3);
      if (flash > 0.02) this.paintGlow(color, spot, radius * 3.4, flash * 0.75);
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.globalAlpha = 1;
      context.fillStyle = BACKGROUND;
      context.fill();
      context.globalAlpha = isOn ? 0.6 + flash * 0.4 : 0.4;
      context.strokeStyle = color;
      context.fillStyle = isDownbeat ? INK : color;
      if (isOn) context.fill();
      if (!isOn || isDownbeat) context.stroke();
    }
  }
}
