/** Height and radius, as parts of the lamp's height. */
type Point = [height: number, radius: number];

export type LampShape = {
  name: string;
  /** Straight between points. */
  base: Point[];
  glass: (height: number) => number;
  cap: Point[];
};

const lerp = (from: number, to: number, amount: number) =>
  from + (to - from) * amount;

/** From one radius to another, bulging out in between. */
const bulge = (from: Point, to: Point, amount: number) => (height: number) => {
  const progress = (height - from[0]) / (to[0] - from[0]);
  return lerp(from[1], to[1], progress) + amount * Math.sin(progress * Math.PI);
};

const GLOBE = { height: 0.62, radius: 0.245 };

export const SHAPES = [
  {
    name: "Classic",
    base: [
      [0, 0.142],
      [0.2, 0.098],
      [0.39, 0.146],
    ],
    glass: bulge([0.39, 0.14], [0.87, 0.066], 0),
    cap: [
      [0.87, 0.07],
      [0.985, 0.043],
      [1, 0.036],
    ],
  },
  {
    name: "Rocket",
    base: [
      [0, 0.15],
      [0.02, 0.15],
      [0.17, 0.08],
      [0.29, 0.106],
    ],
    glass: bulge([0.29, 0.1], [0.85, 0.058], 0.062),
    cap: [
      [0.85, 0.062],
      [0.9, 0.045],
      [0.96, 0.022],
      [1, 0.006],
    ],
  },
  {
    name: "Globe",
    base: [
      [0, 0.17],
      [0.03, 0.17],
      [0.24, 0.115],
      [0.41, 0.135],
    ],
    glass: (height) =>
      Math.sqrt(GLOBE.radius ** 2 - (height - GLOBE.height) ** 2),
    cap: [
      [0.845, 0.103],
      [0.875, 0.1],
      [0.89, 0.05],
      [0.91, 0.04],
    ],
  },
] satisfies LampShape[] as LampShape[];

const interpolate = (points: Point[], height: number) => {
  const next = points.findIndex(([y]) => y >= height);
  if (next === -1) return 0;
  if (next === 0) return points[0][1];
  const [from, to] = [points[next - 1], points[next]];
  return lerp(from[1], to[1], (height - from[0]) / (to[0] - from[0]));
};

export const getGlassSpan = ({ base, cap }: LampShape) => ({
  bottom: base.at(-1)![0],
  top: cap[0][0],
});

export const getHeight = ({ cap }: LampShape) => cap.at(-1)![0];

export function getRadius(shape: LampShape, height: number) {
  const { bottom, top } = getGlassSpan(shape);
  if (height <= bottom) return interpolate(shape.base, height);
  return height < top ? shape.glass(height) : interpolate(shape.cap, height);
}
