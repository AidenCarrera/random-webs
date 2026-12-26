import {
  BOARD_SIZE,
  DIRECTIONS,
  DROPS,
  play,
  type Direction,
  type Tile,
} from "./game";

const CELLS = Array.from({ length: BOARD_SIZE ** 2 }, (_, cell) => ({
  row: Math.floor(cell / BOARD_SIZE),
  col: cell % BOARD_SIZE,
}));

const LINES = Array.from({ length: BOARD_SIZE }, (_, line) => [
  CELLS.flatMap(({ row }, cell) => (row === line ? cell : [])),
  CELLS.flatMap(({ col }, cell) => (col === line ? cell : [])),
]).flat();

/**
 * How much the computer likes a board: room to move, neighbors of about the
 * same size, and lines that only go up or only go down.
 */
function rate(tiles: Tile[]) {
  const levels = CELLS.map(() => 0);
  for (const { row, col, value } of tiles) {
    levels[row * BOARD_SIZE + col] = Math.log2(value);
  }

  let rating = 10.8 * Math.log(BOARD_SIZE ** 2 - tiles.length + 1);
  for (const line of LINES) {
    let rise = 0;
    let fall = 0;
    for (let i = 1; i < BOARD_SIZE; i++) {
      const before = levels[line[i - 1]];
      const step = levels[line[i]] - before;
      if (step > 0) rise += step;
      else fall -= step;
      if (before === 0 || before + step === 0) continue;
      rating += step === 0 ? 1 : -0.6 * Math.abs(step);
    }
    rating -= Math.min(rise, fall);
  }
  return rating;
}

const rateBestReply = (tiles: Tile[]) =>
  Math.max(
    ...DIRECTIONS.map((direction) => {
      const move = play(tiles, direction);
      return move ? rate(move.tiles) : -Infinity;
    }),
  );

/** The way to slide if you drop the meanest tile next, or null if stuck. */
export function think(tiles: Tile[]): Direction | null {
  let best: Direction | null = null;
  let bestRating = -Infinity;
  for (const direction of DIRECTIONS) {
    const move = play(tiles, direction);
    if (!move) continue;
    const taken = new Set(
      move.tiles.map(({ row, col }) => row * BOARD_SIZE + col),
    );
    let worst = Infinity;
    for (const [cell, place] of CELLS.entries()) {
      if (taken.has(cell)) continue;
      for (const value of DROPS) {
        const dropped = [...move.tiles, { ...place, id: 0, value }];
        worst = Math.min(worst, rateBestReply(dropped));
      }
      if (worst <= bestRating) break;
    }
    if (!best || worst > bestRating) {
      best = direction;
      bestRating = worst;
    }
  }
  return best;
}
