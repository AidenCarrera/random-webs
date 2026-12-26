/** The color of every pixel, row by row. */
export type Grid = string[];

export const SIZES = [8, 16, 32, 64, 128];
/** Lets the paper show. */
export const EMPTY = "";

export const createGrid = (size: number): Grid =>
  Array<string>(size * size).fill(EMPTY);

/** Plays the frames back again too, without repeating either end. */
export const bounce = (frames: Grid[]) => [
  ...frames,
  ...frames.slice(1, -1).reverse(),
];

export const isSameGrid = (a: Grid, b: Grid) =>
  a.every((color, index) => color === b[index]);

export const getMirrored = (index: number, size: number) => {
  const x = index % size;
  return index - x + (size - 1 - x);
};

/** Paints from one pixel to another, so quick strokes don't leave gaps. */
export function paintLine(
  grid: Grid,
  size: number,
  from: number,
  to: number,
  color: string,
  isMirrored: boolean,
): Grid {
  const [startX, startY] = [from % size, Math.floor(from / size)];
  const [endX, endY] = [to % size, Math.floor(to / size)];
  const steps = Math.max(Math.abs(endX - startX), Math.abs(endY - startY), 1);
  const next = [...grid];

  for (let step = 0; step <= steps; step++) {
    const x = Math.round(startX + ((endX - startX) * step) / steps);
    const y = Math.round(startY + ((endY - startY) * step) / steps);
    const index = y * size + x;
    next[index] = color;
    if (isMirrored) next[getMirrored(index, size)] = color;
  }
  return next;
}

/** Recolors the area of connected pixels that share a color. */
export function fill(
  grid: Grid,
  size: number,
  start: number,
  color: string,
): Grid {
  const target = grid[start];
  if (target === color) return grid;

  const next = [...grid];
  const waiting = [start];
  while (waiting.length > 0) {
    const index = waiting.pop()!;
    if (next[index] !== target) continue;
    next[index] = color;
    const x = index % size;
    if (x > 0) waiting.push(index - 1);
    if (x < size - 1) waiting.push(index + 1);
    if (index >= size) waiting.push(index - size);
    if (index < size * (size - 1)) waiting.push(index + size);
  }
  return next;
}

const mostCommon = (colors: string[]) =>
  Object.entries(Object.groupBy(colors, (color) => color)).reduce((a, b) =>
    b[1]!.length > a[1]!.length ? b : a,
  )[0];

/** Paint wins over paper when pixels merge, or thin lines would disappear. */
export function resize(grid: Grid, from: number, to: number): Grid {
  const block = Math.max(1, from / to);
  return createGrid(to).map((_, index) => {
    const x = Math.floor(((index % to) * from) / to);
    const y = Math.floor((Math.floor(index / to) * from) / to);
    const rows = Array.from({ length: block }, (_, row) => {
      const start = (y + row) * from + x;
      return grid.slice(start, start + block);
    });
    const painted = rows.flat().filter((color) => color !== EMPTY);
    return painted.length > 0 ? mostCommon(painted) : EMPTY;
  });
}
