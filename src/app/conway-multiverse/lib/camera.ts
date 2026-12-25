import { MAP_SIZE } from "./atlas";

/** The cell in the middle of the stage, and how many pixels each one gets. */
export type View = { x: number; y: number; zoom: number };

/** Pixels from the middle of the stage. */
export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

export const MAX_ZOOM = 24;
/** Room for the labels around the map, in pixels. */
const MARGIN = 34;

const ZOOM_EASE = 14;
const GLIDE_EASE = 4.5;
const FLIGHT_SECONDS = 0.6;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const ease = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;

export const fitMap = ({ width, height }: Size): View => ({
  x: MAP_SIZE / 2,
  y: MAP_SIZE / 2,
  zoom: Math.max(0.05, (Math.min(width, height) - 2 * MARGIN) / MAP_SIZE),
});

/** Between two views, with the closer one gliding straight to the middle. */
export function blend(from: View, to: View, t: number): View {
  const zoom = from.zoom * (to.zoom / from.zoom) ** t;
  const [near, far, share] =
    from.zoom > to.zoom ? [from, to, t] : [to, from, 1 - t];
  const scale = (far.zoom / zoom) * share;
  return {
    x: near.x + (far.x - near.x) * scale,
    y: near.y + (far.y - near.y) * scale,
    zoom,
  };
}

/** Moves around the map, smoothly. */
export class Camera {
  view: View = { x: 0, y: 0, zoom: 1 };
  private size: Size = { width: 0, height: 0 };
  /** Whether the whole map is in view, which it then stays. */
  private isFitted = true;
  private flight: { from: View; to: View; time: number } | null = null;
  private zoomLeft = 0;
  private anchor: Point = { x: 0, y: 0 };
  private glide: Point = { x: 0, y: 0 };

  resize(size: Size) {
    this.size = size;
    if (this.isFitted) this.view = fitMap(size);
    else this.show(this.view);
  }

  show({ x, y, zoom }: View) {
    this.view = {
      x: clamp(x, 0, MAP_SIZE),
      y: clamp(y, 0, MAP_SIZE),
      zoom: clamp(zoom, fitMap(this.size).zoom * 0.8, MAX_ZOOM),
    };
  }

  private stop() {
    this.isFitted = false;
    this.flight = null;
    this.zoomLeft = 0;
    this.glide = { x: 0, y: 0 };
  }

  move(by: Point) {
    this.stop();
    this.pan(by);
  }

  /** Lets go of the map with some speed, in pixels per second. */
  throw(speed: Point) {
    this.stop();
    this.glide = speed;
  }

  /** Zooms while the spot under the anchor stays where it is. */
  zoomBy(factor: number, anchor: Point = { x: 0, y: 0 }) {
    const { zoomLeft } = this;
    this.stop();
    this.zoomLeft = zoomLeft + Math.log(factor);
    this.anchor = anchor;
  }

  /** Like zoomBy, but keeps up with fingers instead of easing. */
  pinch(factor: number, anchor: Point) {
    this.stop();
    this.scale(factor, anchor);
  }

  flyTo(to: View) {
    this.stop();
    this.flight = { from: this.view, to, time: 0 };
  }

  fit() {
    this.flyTo(fitMap(this.size));
    this.isFitted = true;
  }

  /** Moves the map if something on it would be hard to see. */
  bringIntoView({ x, y }: Point, margin: number) {
    const { width, height } = this.size;
    const { view } = this;
    const isInView =
      Math.abs(x - view.x) < width / 2 / view.zoom - margin &&
      Math.abs(y - view.y) < height / 2 / view.zoom - margin;
    if (!isInView) this.show({ x, y, zoom: view.zoom });
  }

  update(seconds: number) {
    const { flight, glide, zoomLeft } = this;
    if (flight) {
      flight.time = Math.min(1, flight.time + seconds / FLIGHT_SECONDS);
      this.view = blend(flight.from, flight.to, ease(flight.time));
      if (flight.time === 1) this.flight = null;
    }
    if (Math.abs(zoomLeft) > 1e-3) {
      const step = zoomLeft * (1 - Math.exp(-seconds * ZOOM_EASE));
      this.zoomLeft -= step;
      this.scale(Math.exp(step), this.anchor);
    }
    if (Math.hypot(glide.x, glide.y) > 5) {
      const slowdown = Math.exp(-seconds * GLIDE_EASE);
      this.glide = { x: glide.x * slowdown, y: glide.y * slowdown };
      this.pan({ x: glide.x * seconds, y: glide.y * seconds });
    }
  }

  private pan(by: Point) {
    const { x, y, zoom } = this.view;
    this.show({ x: x - by.x / zoom, y: y - by.y / zoom, zoom });
  }

  private scale(factor: number, anchor: Point) {
    const { x, y, zoom } = this.view;
    this.show({ x, y, zoom: zoom * factor });
    const shift = 1 / zoom - 1 / this.view.zoom;
    this.show({
      x: x + anchor.x * shift,
      y: y + anchor.y * shift,
      zoom: this.view.zoom,
    });
  }
}
