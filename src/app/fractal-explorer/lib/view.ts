import { fromNumber, toNumber } from "./fixed";
import {
  countSteps,
  createOrbit,
  createPlace,
  type Orbit,
  type Place,
} from "./orbit";

/** How much of the plane fits across the short side of the screen at first. */
export const SPAN = 2.8;

export const MIN_ZOOM = 0.5;
// Past this, the differences between pixels get too small for the GPU.
export const MAX_ZOOM = 1e30;

export type Size = { width: number; height: number };

export type View = {
  center: Place;
  zoom: number;
  /** The Julia set for this seed, or the Mandelbrot set without one. */
  seed: Place | null;
};

export const MANDELBROT_VIEW: View = {
  center: createPlace(-0.65, 0),
  zoom: 1,
  seed: null,
};

export const JULIA_VIEW: View = {
  center: createPlace(0, 0),
  zoom: 0.8,
  seed: null,
};

export const getPixelSize = (zoom: number, { width, height }: Size) =>
  SPAN / (Math.min(width, height) * zoom);

export const getMaxSteps = (zoom: number, detail: number) =>
  Math.round((200 + 55 * Math.log2(Math.max(1, zoom))) * detail);

/** Moves a place by an ordinary number, such as a distance on the screen. */
export const shiftPlace = ({ x, y }: Place, dx: number, dy: number): Place => ({
  x: x + fromNumber(dx),
  y: y + fromNumber(dy),
});

export const getDifference = (to: Place, from: Place) => ({
  x: toNumber(to.x - from.x),
  y: toNumber(to.y - from.y),
});

const COLUMNS = 16;
const ROWS = 10;

/** Counts the steps at evenly spread places on the screen. */
export function surveyView(
  { center, zoom, seed }: View,
  size: Size,
  orbit: Orbit,
  maxSteps: number,
) {
  const pixel = getPixelSize(zoom, size);
  return Array.from({ length: COLUMNS * ROWS }, (_, index) => {
    const column = (index % COLUMNS) + 0.5;
    const row = Math.floor(index / COLUMNS) + 0.5;
    const place = shiftPlace(
      center,
      (column / COLUMNS - 0.5) * size.width * pixel,
      (row / ROWS - 0.5) * size.height * pixel,
    );
    const offset = getDifference(place, orbit.origin);
    return {
      place,
      steps: countSteps(orbit, offset, seed !== null, maxSteps),
    };
  });
}

/** The longest path in view makes the most accurate guide for the others. */
export function findOrbit(
  view: View,
  size: Size,
  maxSteps: number,
  guess?: Orbit,
): Orbit {
  const orbit = guess ?? createOrbit(view.center, view.seed, maxSteps);
  const deepest = surveyView(view, size, orbit, maxSteps).reduce((a, b) =>
    b.steps > a.steps ? b : a,
  );
  return createOrbit(deepest.place, view.seed, maxSteps);
}
