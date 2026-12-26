import type { Orbit, Place } from "./orbit";
import {
  findOrbit,
  getDifference,
  getMaxSteps,
  getPixelSize,
  MAX_ZOOM,
  MIN_ZOOM,
  shiftPlace,
  surveyView,
  type Size,
  type View,
} from "./view";

/** Pixels from the middle of the screen, with y pointing up. */
export type Point = { x: number; y: number };

// Zoom speeds are in e-folds per second: 1 makes everything 2.7 times bigger.
const FLIGHT_SPEED = 5;
const LONGEST_FLIGHT = 3.5;
const DIVE_SPEED = 0.7;
const GAUGE_SPEED = 9;
const ZOOM_EASE = 11;
const GLIDE_EASE = 4.5;

/** A dive looks for something new each time it gets this much closer. */
const DIVE_STEP = 5;

const CENTER: Point = { x: 0, y: 0 };

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

type Flight = { target: Place; zoom: number; speed: number };

/** Moves the view, and keeps it moving smoothly in between. */
export class Camera {
  isDiving = false;
  /** Jumps to places instead of flying there. */
  isCalm = false;
  private zoomLeft = 0;
  private anchor = CENTER;
  private glide = CENTER;
  private flight: Flight | null = null;
  private pace = 0;
  private bottom = MAX_ZOOM;
  private diveSpeed = DIVE_SPEED;
  private lookAgainAt = 0;
  private orbit?: Orbit;

  constructor(public view: View) {}

  /** Whether it's on its way somewhere by itself. */
  get isFlying() {
    return this.flight !== null;
  }

  /** Jumps somewhere else at once. */
  show(view: View) {
    this.stop();
    this.view = view;
  }

  stop() {
    this.isDiving = false;
    this.flight = null;
    this.zoomLeft = 0;
    this.pace = 0;
    this.glide = CENTER;
  }

  move({ x, y }: Point, size: Size) {
    this.stop();
    this.pan(x, y, size);
  }

  /** Lets go of the view with some speed, in pixels per second. */
  throw(speed: Point) {
    this.stop();
    this.glide = speed;
  }

  /** Zooms while the spot under the anchor stays where it is. */
  zoomBy(factor: number, anchor: Point = CENTER) {
    const zoomLeft = this.zoomLeft;
    this.stop();
    this.zoomLeft = zoomLeft + Math.log(factor);
    this.anchor = anchor;
  }

  /** Like zoomBy, but keeps up with fingers instead of easing. */
  pinch(factor: number, anchor: Point, size: Size) {
    this.stop();
    this.scale(Math.log(factor), anchor, size);
  }

  flyTo(target: Place, zoom: number) {
    const way = Math.log(this.view.zoom) + Math.log(zoom);
    const { pace } = this;
    this.stop();
    if (this.isCalm) {
      this.view = { ...this.view, center: target, zoom };
      return;
    }
    // Keeps its speed when it only changes course.
    this.pace = pace;
    this.flight = {
      target,
      zoom,
      speed: Math.max(FLIGHT_SPEED, way / LONGEST_FLIGHT),
    };
  }

  /** Sinks past whatever is worth seeing on the way down. */
  dive(bottom = MAX_ZOOM, speed = DIVE_SPEED) {
    if (!this.isDiving) this.stop();
    this.isDiving = true;
    this.bottom = bottom;
    this.diveSpeed = speed;
    this.lookAgainAt = 0;
  }

  goToDepth(zoom: number) {
    if (zoom > this.view.zoom) this.dive(zoom, GAUGE_SPEED);
    else this.flyTo(this.view.center, zoom);
  }

  /** More detail lets a dive go for places that need more steps to draw. */
  update(seconds: number, size: Size, detail: number) {
    if (this.isDiving) this.steer(size, detail);
    if (this.flight) this.fly(this.flight, seconds, size);

    if (Math.abs(this.zoomLeft) > 1e-3) {
      const step = this.zoomLeft * (1 - Math.exp(-seconds * ZOOM_EASE));
      this.zoomLeft -= step;
      this.scale(step, this.anchor, size);
    }
    const { x, y } = this.glide;
    if (Math.hypot(x, y) > 5) {
      const ease = Math.exp(-seconds * GLIDE_EASE);
      this.glide = { x: x * ease, y: y * ease };
      this.pan(x * seconds, y * seconds, size);
    }
  }

  private pan(dx: number, dy: number, size: Size) {
    const pixel = getPixelSize(this.view.zoom, size);
    const center = shiftPlace(this.view.center, -dx * pixel, -dy * pixel);
    this.view = { ...this.view, center };
  }

  private scale(amount: number, { x, y }: Point, size: Size) {
    const { center, zoom } = this.view;
    const next = clamp(zoom * Math.exp(amount), MIN_ZOOM, MAX_ZOOM);
    const shrink = getPixelSize(zoom, size) - getPixelSize(next, size);
    this.view = {
      ...this.view,
      zoom: next,
      center: shiftPlace(center, x * shrink, y * shrink),
    };
  }

  /** Backs out until the target is in sight, then closes in on it. */
  private fly(flight: Flight, seconds: number, size: Size) {
    const { center, zoom } = this.view;
    const { target, speed } = flight;
    const pixel = getPixelSize(zoom, size);
    const { x, y } = getDifference(target, center);
    const distance = Math.hypot(x, y) / pixel;
    const isInSight =
      zoom <= MIN_ZOOM || distance < Math.hypot(size.width, size.height) / 2;

    const left = Math.log(flight.zoom / zoom);
    const pace = isInSight ? clamp(left * 3, -speed, speed) : -speed;
    this.pace += (pace - this.pace) * (1 - Math.exp(-seconds * 3));
    const next = clamp(
      zoom * Math.exp(this.pace * seconds),
      MIN_ZOOM,
      MAX_ZOOM,
    );
    // The target drifts to the middle of the screen on the way in.
    const drift = isInSight ? Math.exp(-seconds * Math.min(3, speed * 1.4)) : 1;
    const nextPixel = getPixelSize(next, size);
    const place = isInSight
      ? shiftPlace(
          target,
          (-x / pixel) * drift * nextPixel,
          (-y / pixel) * drift * nextPixel,
        )
      : center;
    this.view = { ...this.view, zoom: next, center: place };

    if (Math.abs(left) < 0.01 && distance < 0.5 && !this.isDiving) this.stop();
  }

  /** Heads for the edge of the set, where there is always more to see. */
  private steer(size: Size, detail: number) {
    const { zoom } = this.view;
    if (zoom < this.lookAgainAt) return;
    const steps = getMaxSteps(zoom, detail);
    const guess = this.flight ? this.orbit : undefined;
    this.orbit = findOrbit(this.view, size, steps, guess);
    const all = surveyView(this.view, size, this.orbit, steps);
    const spots = all
      .filter((spot) => spot.steps < steps)
      .sort((a, b) => b.steps - a.steps);
    // Gentler turns toward something near the middle, if there is anything.
    const reach = getPixelSize(zoom, size) * size.height * 0.4;
    const nearby = spots.filter(({ place }) => {
      const { x, y } = getDifference(place, this.view.center);
      return Math.hypot(x, y) < reach;
    });
    const best = (nearby.length > 0 ? nearby : spots).slice(0, 4);
    const spot = best[Math.floor(Math.random() * best.length)];

    if (all.every((other) => other.steps === all[0].steps)) {
      // Nothing to see in any direction, so back out until that changes.
      const { center } = this.view;
      this.flight = { target: center, zoom: MIN_ZOOM, speed: FLIGHT_SPEED };
      return;
    }
    this.flight = {
      target: spot.place,
      zoom: this.bottom,
      speed: this.diveSpeed,
    };
    this.lookAgainAt = zoom * DIVE_STEP;
    // The flight takes care of the last bit.
    if (this.lookAgainAt > this.bottom) this.isDiving = false;
  }
}
