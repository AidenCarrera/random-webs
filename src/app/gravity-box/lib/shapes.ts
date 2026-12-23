import type { Point } from "./settings";

type Outline = Point[];

/** `parts` are the convex pieces that physics needs for shapes with dents. */
type RawShape = { outline: Outline; parts?: Outline[] };
type Shape = Required<RawShape>;

const polygon = (...points: [number, number][]): Outline =>
  points.map(([x, y]) => ({ x, y }));

const rect = (x: number, y: number, width: number, height: number) =>
  polygon([x, y], [x + width, y], [x + width, y + height], [x, y + height]);

/** Points along a circle. Angles are in turns, clockwise from the right. */
function arc(
  center: Point,
  radius: number,
  from: number,
  to: number,
  steps: number,
): Outline {
  return Array.from({ length: steps + 1 }, (_, step) => {
    const angle = (from + ((to - from) * step) / steps) * Math.PI * 2;
    return {
      x: center.x + Math.cos(angle) * radius,
      y: center.y + Math.sin(angle) * radius,
    };
  });
}

/** A regular polygon standing on a flat side or, for odd counts, pointing up. */
function regular(sides: number): Outline {
  const start = -0.25 + (sides % 2 === 0 ? 0.5 / sides : 0);
  return arc({ x: 0, y: 0 }, 1, start, start + 1, sides).slice(0, -1);
}

const CENTER = { x: 0, y: 0 };

function star(): RawShape {
  const tips = regular(5);
  const dents = arc(CENTER, 0.52, -0.15, 0.85, 5).slice(0, -1);
  return {
    outline: tips.flatMap((tip, i) => [tip, dents[i]]),
    parts: [
      dents,
      ...tips.map((tip, i) => [tip, dents[i], dents[(i + 4) % 5]]),
    ],
  };
}

function heart(): RawShape {
  const right = [
    ...arc({ x: 0.5, y: 0 }, 0.56, -0.43, 0.1, 10),
    { x: 0, y: 1.05 },
  ];
  const left = right.map(({ x, y }) => ({ x: -x, y })).reverse();
  return { outline: [...right, ...left.slice(1)], parts: [right, left] };
}

function moon(): RawShape {
  const steps = 8;
  const outer = arc(CENTER, 1, 0.11, 0.89, steps);
  const inner = arc({ x: 0.62, y: 0 }, 0.64, 0.25, 0.75, steps);
  inner[0] = outer[0];
  inner[steps] = outer[steps];
  return {
    outline: [...outer, ...inner.slice(1, -1).reverse()],
    parts: Array.from({ length: steps }, (_, i) =>
      [outer[i], outer[i + 1], inner[i + 1], inner[i]].filter(
        (point, index, all) => all.indexOf(point) === index,
      ),
    ),
  };
}

const RAW_SHAPES = {
  square: { outline: rect(0, 0, 1, 1) },
  circle: { outline: regular(24) },
  triangle: { outline: regular(3) },
  wedge: { outline: polygon([0, 0], [1.2, 1], [0, 1]) },
  diamond: { outline: polygon([0, -1], [0.68, 0], [0, 1], [-0.68, 0]) },
  pentagon: { outline: regular(5) },
  hexagon: { outline: regular(6) },
  half: { outline: arc(CENTER, 1, 0.5, 1, 14) },
  pill: {
    outline: [
      ...arc({ x: 0.6, y: 0 }, 0.5, -0.25, 0.25, 8),
      ...arc({ x: -0.6, y: 0 }, 0.5, 0.25, 0.75, 8),
    ],
  },
  plank: { outline: rect(0, 0, 3, 1) },
  star: star(),
  heart: heart(),
  moon: moon(),
  plus: {
    outline: polygon(
      [1, 0],
      [2, 0],
      [2, 1],
      [3, 1],
      [3, 2],
      [2, 2],
      [2, 3],
      [1, 3],
      [1, 2],
      [0, 2],
      [0, 1],
      [1, 1],
    ),
    parts: [rect(1, 0, 1, 3), rect(0, 1, 1, 1), rect(2, 1, 1, 1)],
  },
  corner: {
    outline: polygon(
      [0, 0],
      [1, 0],
      [1, 1.2],
      [2.2, 1.2],
      [2.2, 2.2],
      [0, 2.2],
    ),
    parts: [rect(0, 0, 1, 2.2), rect(1, 1.2, 1.2, 1)],
  },
  tee: {
    outline: polygon(
      [0, 0],
      [3, 0],
      [3, 1],
      [2, 1],
      [2, 2.2],
      [1, 2.2],
      [1, 1],
      [0, 1],
    ),
    parts: [rect(0, 0, 3, 1), rect(1, 1, 1, 1.2)],
  },
} satisfies Record<string, RawShape>;

export type ShapeKind = keyof typeof RAW_SHAPES;

/** Area and center of mass, by the shoelace formula. */
function measure(outline: Outline) {
  let area = 0;
  let x = 0;
  let y = 0;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const cross = a.x * b.y - b.x * a.y;
    area += cross / 2;
    x += ((a.x + b.x) * cross) / 6;
    y += ((a.y + b.y) * cross) / 6;
  });
  return { area: Math.abs(area), x: x / area, y: y / area };
}

/** Centers a shape on its center of mass, with an area of 1. */
function normalize({ outline, parts = [outline] }: RawShape): Shape {
  const { area, x, y } = measure(outline);
  const scale = 1 / Math.sqrt(area);
  const place = (points: Outline) =>
    points.map((point) => ({
      x: (point.x - x) * scale,
      y: (point.y - y) * scale,
    }));
  return { outline: place(outline), parts: parts.map(place) };
}

export const SHAPES = Object.fromEntries(
  Object.entries(RAW_SHAPES).map(([kind, shape]) => [kind, normalize(shape)]),
) as Record<ShapeKind, Shape>;

export const SHAPE_KINDS = Object.keys(SHAPES) as ShapeKind[];

export const scalePoints = (points: Point[], size: number) =>
  points.map(({ x, y }) => ({ x: x * size, y: y * size }));

/** An SVG path with softened corners, which canvases can draw too. */
export function toPath(kind: ShapeKind, size: number) {
  const points = scalePoints(SHAPES[kind].outline, size);
  const softness = size * 0.14;

  /** The spot where the edge from `a` starts curving into the corner at `b`. */
  const beforeCorner = (a: Point, b: Point) => {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const cut = Math.min(softness, length / 2) / length;
    return `${(b.x + (a.x - b.x) * cut).toFixed(2)} ${(b.y + (a.y - b.y) * cut).toFixed(2)}`;
  };

  const corners = points.map((corner, i) => {
    const previous = points.at(i - 1)!;
    const next = points[(i + 1) % points.length];
    const command = i === 0 ? "M" : "L";
    return `${command}${beforeCorner(previous, corner)}Q${corner.x.toFixed(2)} ${corner.y.toFixed(2)} ${beforeCorner(next, corner)}`;
  });
  return `${corners.join("")}Z`;
}
