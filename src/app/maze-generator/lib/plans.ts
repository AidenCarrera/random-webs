export type Point = { x: number; y: number };

/**
 * The outline of every room, about one unit wide. Rooms with an edge in common
 * are neighbors. The first one is the entrance, and the last one has the exit.
 */
export type Plan = {
  outlines: Point[][];
  /** Its edges bend around the middle, which is at zero. */
  isRound?: boolean;
};

const HALF_ROOT_3 = Math.sqrt(3) / 2;

const createBlock = (x: number, y: number): Point[] => [
  { x, y },
  { x: x + 1, y },
  { x: x + 1, y: y + 1 },
  { x, y: y + 1 },
];

const createSquare = (size: number): Plan => ({
  outlines: Array.from({ length: size * size }, (_, index) =>
    createBlock(index % size, Math.floor(index / size)),
  ),
});

function createHeart(size: number): Plan {
  const side = Math.round(size * 1.15);
  const outlines: Point[][] = [];
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const u = ((x + 0.5) / side) * 2.36 - 1.18;
      const v = 1.24 - ((y + 0.5) / side) * 2.36;
      const isInside = (u * u + v * v - 1) ** 3 <= u * u * v ** 3;
      if (isInside) outlines.push(createBlock(x, y));
    }
  }
  return { outlines };
}

/** Rings of rooms around the exit. */
function createRound(size: number): Plan {
  const rings = Math.max(4, Math.round(size / 2));
  const counts = [1, 6];
  for (let ring = 2; ring < rings; ring++) {
    const width = (2 * Math.PI * ring) / counts[ring - 1];
    counts.push(width > 1.9 ? counts[ring - 1] * 2 : counts[ring - 1]);
  }

  /** Turns count from the top. */
  const at = (radius: number, turn: number): Point => ({
    x: radius * Math.sin(turn * 2 * Math.PI),
    y: -radius * Math.cos(turn * 2 * Math.PI),
  });
  const outlines: Point[][] = [];
  for (let ring = rings - 1; ring > 0; ring--) {
    const count = counts[ring];
    for (let index = 0; index < count; index++) {
      const [left, right] = [index / count, (index + 1) / count];
      const outline = [at(ring, left), at(ring, right), at(ring + 1, right)];
      // Two rooms of the next ring can share this side.
      if (counts[ring + 1] > count) {
        outline.push(at(ring + 1, (left + right) / 2));
      }
      outline.push(at(ring + 1, left));
      outlines.push(outline);
    }
  }
  outlines.push(
    Array.from({ length: counts[1] }, (_, index) => at(1, index / counts[1])),
  );
  return { outlines, isRound: true };
}

function createHexagon(size: number): Plan {
  const side = Math.max(4, Math.round(size / 2));
  const outlines: Point[][] = [];
  for (let row = 1 - side; row < side; row++) {
    const width = 2 * side - 1 - Math.abs(row);
    for (let column = 0; column < width; column++) {
      outlines.push(
        Array.from({ length: 6 }, (_, corner) => {
          const angle = ((corner + 0.5) / 6) * 2 * Math.PI;
          return {
            x: column - (width - 1) / 2 + Math.cos(angle) / Math.sqrt(3),
            y: row * HALF_ROOT_3 + Math.sin(angle) / Math.sqrt(3),
          };
        }),
      );
    }
  }
  return { outlines };
}

function createTriangle(size: number): Plan {
  const rows = Math.max(6, Math.round(size * 0.85));
  const side = 1.55;
  const at = (row: number, column: number): Point => ({
    x: (column - row / 2) * side,
    y: row * side * HALF_ROOT_3,
  });
  const outlines: Point[][] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column <= row; column++) {
      const corner = at(row, column);
      outlines.push([corner, at(row + 1, column + 1), at(row + 1, column)]);
      if (column === row) continue;
      outlines.push([corner, at(row, column + 1), at(row + 1, column + 1)]);
    }
  }
  return { outlines };
}

const PLANS = {
  Square: createSquare,
  Round: createRound,
  Hexagon: createHexagon,
  Triangle: createTriangle,
  Heart: createHeart,
};

export type Shape = keyof typeof PLANS;
export const SHAPES = Object.keys(PLANS) as Shape[];

/** Size is about how many rooms fit across. */
export const createPlan = (shape: Shape, size: number): Plan =>
  PLANS[shape](size);
