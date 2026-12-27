export const COLUMNS = 5;
/** Treats fall one row at a time, and the pet waits in the last one. */
export const ROWS = 6;
const LIVES = 3;
const SPIDER_CHANCE = 0.28;
const FIRST_SPIDER_SCORE = 4;

export type Falling = {
  id: number;
  column: number;
  row: number;
  /** Spiders are for dodging, everything else for catching. */
  isSpider: boolean;
};

export type CatchGame = {
  falling: Falling[];
  score: number;
  lives: number;
  ticks: number;
};

export const NEW_GAME: CatchGame = {
  falling: [],
  score: 0,
  lives: LIVES,
  ticks: 0,
};

/** Milliseconds until the next tick, which get shorter with every catch. */
export const getPace = ({ score }: CatchGame) =>
  Math.max(190, 460 - score * 11);

/** Moves everything down a row. The pet stands in the given column. */
export function tick(game: CatchGame, petColumn: number): CatchGame {
  let { score, lives } = game;
  const falling = game.falling
    .map((item) => ({ ...item, row: item.row + 1 }))
    .filter(({ row, column, isSpider }) => {
      if (row < ROWS - 1) return true;
      const isCaught = column === petColumn;
      if (isCaught && !isSpider) score++;
      if (isCaught === isSpider) lives--;
      return false;
    });

  // Every other tick, so there's always time to get to the next one.
  if (game.ticks % 2 === 0) {
    falling.push({
      id: game.ticks,
      column: Math.floor(Math.random() * COLUMNS),
      row: 0,
      isSpider: score >= FIRST_SPIDER_SCORE && Math.random() < SPIDER_CHANCE,
    });
  }
  return { falling, score, lives, ticks: game.ticks + 1 };
}
