import { STIR, type Brush } from "./brushes";
import { PALETTES, toRgb } from "./palettes";
import type { Settings } from "./settings";

// The fastest a stroke can push, in screen heights per second.
const MAX_SPEED = 3;
const MAX_BURST = 2.5;
const BURST_SECONDS = 0.3;
const DROP_SECONDS = 0.18;
const DROP_PULL = -0.5;

// If they're let in, these keep the fluid moving while nobody touches it.
const GHOSTS = 3;
const GHOST_BRUSH: Brush = { ...STIR, drag: 2.2 };
const IDLE_SECONDS = 2;

const FIRST_WHIRLS = [
  { at: { x: 0.24, y: 0.36 }, radius: 0.3, spin: 0.9 },
  { at: { x: 0.72, y: 0.62 }, radius: 0.36, spin: -0.8 },
  { at: { x: 0.5, y: 0.18 }, radius: 0.2, spin: 0.6 },
];

/** From 0 to 1 on each axis, starting at the bottom left. */
export type Point = { x: number; y: number };

type Stroke = {
  brush: Brush;
  /** Where the last frame left it. */
  from: Point;
  to: Point;
  color: number;
  seconds: number;
  releasedAt?: number;
};

/** What a stroke does to the fluid this frame, in screen heights. */
export type Mark = {
  from: number[];
  to: number[];
  radius: number;
  push: number[];
  spin: number;
  pull: number;
  /** How firmly it takes hold of the fluid, from 0 to 1. */
  grip: number;
  color: number[];
};

/** The reach of a brush, in screen heights. */
export const getRadius = (size: number) => 0.012 + size * 0.0009;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Goes around the palette, blending from one color into the next. */
function getColor(colors: number[][], place: number) {
  const from = colors[Math.floor(place) % colors.length];
  const to = colors[Math.ceil(place) % colors.length];
  return from.map((value, i) => value + (to[i] - value) * (place % 1));
}

/** Taps leave a drop, and whatever was pulled in bursts out when let go. */
function getPull({ brush, seconds, releasedAt }: Stroke) {
  if (brush.pull === 0) return seconds < DROP_SECONDS ? DROP_PULL : 0;
  if (brush.pull < 0 || releasedAt === undefined) return brush.pull;
  const strength = Math.min(MAX_BURST, releasedAt * 2);
  const fade = 1 - (seconds - releasedAt) / BURST_SECONDS;
  return -brush.pull * strength * fade;
}

const isOver = ({ brush, seconds, releasedAt }: Stroke) =>
  releasedAt !== undefined &&
  seconds >=
    (brush.pull > 0
      ? releasedAt + BURST_SECONDS
      : Math.max(releasedAt, DROP_SECONDS));

const getGhostPlace = (index: number, time: number): Point => ({
  x: 0.5 + 0.4 * Math.sin(time * 0.47 + index * 2.4),
  y: 0.5 + 0.36 * Math.sin(time * 0.63 + index * 4.1),
});

/** Every finger on the fluid, and the ghosts that stir it in between. */
export class Strokes {
  private strokes: Stroke[] = [];
  private held = new Map<number, Stroke>();
  private count = 0;
  private time = 0;
  private idleSeconds = IDLE_SECONDS;
  private isFresh = true;

  press(id: number, at: Point, brush: Brush) {
    this.release(id);
    const stroke = {
      brush,
      from: at,
      to: at,
      color: this.count++,
      seconds: 0,
    };
    this.held.set(id, stroke);
    this.strokes.push(stroke);
  }

  move(id: number, to: Point) {
    const stroke = this.held.get(id);
    if (stroke) stroke.to = to;
  }

  release(id: number) {
    const stroke = this.held.get(id);
    if (stroke) stroke.releasedAt = stroke.seconds;
    this.held.delete(id);
  }

  reset() {
    this.isFresh = true;
  }

  /** Returns what to do this frame, then gets ready for the next one. */
  advance(
    seconds: number,
    settings: Settings,
    aspect: number,
    isFrozen: boolean,
  ): Mark[] {
    const { isSelfStirring } = settings;
    this.time += seconds;
    this.idleSeconds = this.strokes.length > 0 ? 0 : this.idleSeconds + seconds;

    const marks = this.strokes.flatMap((stroke) =>
      this.getMarks(stroke, seconds, settings, aspect),
    );
    const wake = clamp((this.idleSeconds - IDLE_SECONDS) / 2, 0, 1);
    if (isSelfStirring && !isFrozen && wake > 0) {
      for (let index = 0; index < GHOSTS; index++) {
        const ghost: Stroke = {
          brush: GHOST_BRUSH,
          from: getGhostPlace(index, this.time - seconds),
          to: getGhostPlace(index, this.time),
          color: index * 1.7 + this.time * 0.1,
          seconds: DROP_SECONDS,
        };
        const steady = { ...settings, symmetry: 1, force: 50 * wake };
        marks.push(...this.getMarks(ghost, seconds, steady, aspect));
      }
    }
    if (this.isFresh && isSelfStirring) {
      marks.push(...this.getFirstWhirls(settings, aspect));
    }
    this.isFresh = false;

    for (const stroke of this.strokes) {
      stroke.from = stroke.to;
      stroke.seconds += seconds;
    }
    this.strokes = this.strokes.filter((stroke) => !isOver(stroke));
    return marks;
  }

  /** One mark for each time the stroke repeats around the center. */
  private getMarks(
    stroke: Stroke,
    seconds: number,
    { palette, look, size, force, symmetry }: Settings,
    aspect: number,
  ): Mark[] {
    const { brush, from, to, color, releasedAt } = stroke;
    // The palest color would look like gray mud behind the particles.
    const colors = PALETTES[palette]
      .slice(0, look === "Ink" ? 5 : 4)
      .map(toRgb);
    const strength = force / 50;
    const isMoving = from !== to;
    const isSpinning = brush.spin > 0 && releasedAt === undefined;

    return Array.from({ length: symmetry }, (_, copy) => {
      const angle = (copy / symmetry) * 2 * Math.PI;
      const turn = ({ x, y }: Point) => {
        const dx = (x - 0.5) * aspect;
        const dy = y - 0.5;
        return [
          aspect / 2 + dx * Math.cos(angle) - dy * Math.sin(angle),
          0.5 + dx * Math.sin(angle) + dy * Math.cos(angle),
        ];
      };
      const start = turn(from);
      const end = turn(to);
      const [dx, dy] = [end[0] - start[0], end[1] - start[1]];
      const distance = Math.hypot(dx, dy) || 1;
      const speed = (distance / seconds) * brush.drag * strength;
      const push = Math.min(MAX_SPEED, speed) / distance;

      return {
        from: start,
        to: end,
        radius: getRadius(size),
        push: [dx * push, dy * push, 0],
        spin: isSpinning ? brush.spin * strength : 0,
        pull: getPull(stroke) * strength,
        grip: isMoving || isSpinning ? 0.9 : 0,
        color: getColor(colors, color + copy + stroke.seconds * 0.4),
      };
    });
  }

  private getFirstWhirls({ palette }: Settings, aspect: number): Mark[] {
    return FIRST_WHIRLS.map(({ at, radius, spin }, index) => {
      const place = [at.x * aspect, at.y];
      return {
        from: place,
        to: place,
        radius,
        push: [0, 0, 0],
        spin,
        pull: 0,
        grip: 0.9,
        color: toRgb(PALETTES[palette][index + 1]),
      };
    });
  }
}
