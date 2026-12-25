/** Cells along each side of the pattern that every universe starts with. */
export const SEED_SIZE = 16;

export type Pattern = { name: string; rows: string[] };

export const SEEDS: Pattern[] = [
  { name: "Dot", rows: ["#"] },
  { name: "Glider", rows: [".#.", "..#", "###"] },
  { name: "R-pentomino", rows: [".##", "##.", ".#."] },
  { name: "Acorn", rows: [".#.....", "...#...", "##..###"] },
  { name: "Row", rows: ["##########"] },
  {
    name: "Ring",
    rows: [
      "..####..",
      ".######.",
      "##....##",
      "##....##",
      "##....##",
      "##....##",
      ".######.",
      "..####..",
    ],
  },
];

/** What can be placed in an open universe, which has more room. */
export const STAMPS: Pattern[] = [
  ...SEEDS,
  { name: "Spaceship", rows: [".#..#", "#....", "#...#", "####."] },
  {
    name: "Glider gun",
    rows: [
      "........................#...........",
      "......................#.#...........",
      "............##......##............##",
      "...........#...#....##............##",
      "##........#.....#...##..............",
      "##........#...#.##....#.#...........",
      "..........#.....#.......#...........",
      "...........#...#....................",
      "............##......................",
    ],
  },
];

/** A quarter turn to the right. */
export const rotate = ({ name, rows }: Pattern): Pattern => ({
  name,
  rows: Array.from(rows[0], (_, column) =>
    rows
      .map((row) => row[column])
      .toReversed()
      .join(""),
  ),
});

/** The pattern in the middle of a square that is as big as a seed. */
export function toSeed({ rows }: Pattern) {
  const seed = new Uint8Array(SEED_SIZE ** 2);
  const top = Math.floor((SEED_SIZE - rows.length) / 2);
  const left = Math.floor((SEED_SIZE - rows[0].length) / 2);
  rows.forEach((row, y) => {
    for (const [x, cell] of [...row].entries()) {
      if (cell === "#") seed[(top + y) * SEED_SIZE + left + x] = 1;
    }
  });
  return seed;
}

const createRandom = (state: number) => () =>
  (state = (state * 16807) % 2147483647) / 2147483647;

export const createSoup = (random = Math.random) =>
  Uint8Array.from({ length: SEED_SIZE ** 2 }, () => (random() < 0.5 ? 1 : 0));

/** Soup with the symmetry of a snowflake, which no rule ever breaks. */
export function createSnowflake(random?: () => number) {
  const soup = createSoup(random);
  const fold = (place: number) => Math.min(place, SEED_SIZE - 1 - place);
  return soup.map((_, index) => {
    const x = fold(index % SEED_SIZE);
    const y = fold(Math.floor(index / SEED_SIZE));
    return soup[Math.min(x, y) * SEED_SIZE + Math.max(x, y)];
  });
}

/** One that every landmark survives for a while. */
export const FIRST_SEED = createSnowflake(createRandom(1019));
