export const BRUSHES = ["Line", "Ink", "Neon", "Dots"] as const;
export type Brush = (typeof BRUSHES)[number];

export type Style = {
  brush: Brush;
  /** One color, or several to cycle through along the stroke. */
  colors: string[];
  size: number;
  segments: number;
  isMirrored: boolean;
};

/** Measured from the center, so strokes survive any change of canvas size. */
export type Point = {
  x: number;
  y: number;
  width: number;
  /** Length drawn so far, which decides the color. */
  distance: number;
};

export type Stroke = Style & { points: Point[] };

type Context = CanvasRenderingContext2D;

const COLOR_DISTANCE = 220;
const GLOW_STEPS = 7;

/** Blends between the colors, looping back to the first. */
export function getColor(colors: string[], distance: number) {
  const position = distance / COLOR_DISTANCE;
  const from = parseHex(colors[Math.floor(position) % colors.length]);
  const to = parseHex(colors[Math.ceil(position) % colors.length]);
  return from.map((channel, i) => channel + (to[i] - channel) * (position % 1));
}

function parseHex(color: string) {
  const value = Number.parseInt(color.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

const toCss = (color: number[]) => `rgb(${color.map(Math.round).join(" ")})`;

/** Adds every copy to one path, so they can be painted with a single call. */
function traceCopies(ctx: Context, stroke: Stroke, trace: () => void) {
  ctx.beginPath();
  ctx.save();
  for (let i = 0; i < stroke.segments; i++) {
    ctx.rotate((Math.PI * 2) / stroke.segments);
    trace();
    if (!stroke.isMirrored) continue;
    ctx.scale(1, -1);
    trace();
    ctx.scale(1, -1);
  }
  ctx.restore();
}

function paint(ctx: Context, { brush, colors }: Stroke, point: Point) {
  const color = getColor(colors, point.distance);
  ctx.lineCap = "round";

  if (brush === "Neon") {
    // Keeping the lightest color stops overlapping pieces from building up.
    ctx.globalCompositeOperation = "lighten";
    const spread = 14 + point.width * 2;
    for (let step = GLOW_STEPS; step > 0; step--) {
      const strength = 0.5 * (1 - step / (GLOW_STEPS + 1)) ** 2;
      ctx.lineWidth = point.width + (spread * step) / GLOW_STEPS;
      ctx.strokeStyle = toCss(color.map((channel) => channel * strength));
      ctx.stroke();
    }
    ctx.strokeStyle = toCss(color.map((channel) => channel * 0.45 + 140));
  } else {
    ctx.strokeStyle = toCss(color);
  }

  ctx.lineWidth = point.width;
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
}

const middle = (a: Point, b: Point) =>
  [(a.x + b.x) / 2, (a.y + b.y) / 2] as const;

/** Paints the part of a stroke that a new point completes. */
export function drawPiece(ctx: Context, stroke: Stroke, index: number) {
  const { points, brush } = stroke;
  const point = points[index];

  if (index === 0 || brush === "Dots") {
    traceCopies(ctx, stroke, () => {
      ctx.moveTo(point.x, point.y);
      // Some browsers skip lines without any length.
      ctx.lineTo(point.x + 0.01, point.y);
    });
  } else {
    // Curves run between midpoints, which rounds off the corners.
    const corner = points[index - 1];
    const start =
      index === 1
        ? ([corner.x, corner.y] as const)
        : middle(points[index - 2], corner);
    const end = middle(corner, point);
    traceCopies(ctx, stroke, () => {
      ctx.moveTo(...start);
      ctx.quadraticCurveTo(corner.x, corner.y, ...end);
    });
  }
  paint(ctx, stroke, point);
}

/** Joins the last midpoint to where the pointer was lifted. */
export function drawEnd(ctx: Context, stroke: Stroke) {
  const [corner, point] = stroke.points.slice(-2);
  if (!point || stroke.brush === "Dots") return;

  traceCopies(ctx, stroke, () => {
    ctx.moveTo(...middle(corner, point));
    ctx.lineTo(point.x, point.y);
  });
  paint(ctx, stroke, point);
}

/** Paints strokes from the start, pausing after every piece. */
export function* drawStrokes(ctx: Context, strokes: Stroke[]) {
  for (const stroke of strokes) {
    for (const index of stroke.points.keys()) {
      drawPiece(ctx, stroke, index);
      yield;
    }
    drawEnd(ctx, stroke);
  }
}
