import type { Point } from "./rooms";

const COLORS: Record<string, [number, number, number]> = {
  o: [38, 17, 26],
  a: [222, 122, 48],
  b: [168, 78, 34],
  h: [247, 166, 84],
  c: [250, 222, 184],
  p: [232, 128, 128],
  e: [170, 224, 96],
};

const ASLEEP = [
  "............ooooooo......",
  ".........oooabbahbaoo....",
  "..o...ooohhaabaaabbaaoo..",
  ".oaooaohhhaaaabaaabaaabo.",
  ".oahhaoahhaaaaaaaaaaaaaao",
  "oahhhhaoaaaaaaaaaaaaabaao",
  "oooaaooaoaaaaaaaaaaaaabao",
  "oaapcaaaobaaaaaooooooaaao",
  "oacccccaobaaaoohhbhhbooao",
  ".oacccaocccaaohbhhbhhhao.",
  "..oooooooooooooooooooooo.",
];

const AWAKE = [
  "..o.....o......",
  ".oao...oao.....",
  ".oaaoooaao.....",
  ".oahbababao....",
  "oaahaaaaaao....",
  "oaeoaaaoeao..o.",
  "oaeoaapoeao.oao",
  "obacccccabo.oao",
  ".oacooccao..oao",
  "..oacccaoo...oao",
  "..oaaccaaao..oao",
  ".oahacccaao.oao.",
  ".oahacccabo.oao.",
  ".oahhccaaaooabo.",
  ".obahccaabaoao..",
  ".oaahccaaaaoo...",
  ".oaoaccaoaao....",
  ".occooooccoo....",
  "..oo....oo......",
];
/** Replaces the rows with the eyes. */
const EYES_SHUT: Record<number, string> = {
  5: "oaaaaaaaaao..o.",
  6: "oaooaapooao.oao",
};
const TAIL_COLUMN = 11;
const TAIL_ROWS = 12;

const HEART = ["p.p", "ppp", ".p."];

type CatState = {
  isAsleep: boolean;
  isPurring: boolean;
  /** How much of the lamps' light reaches the cat. */
  light: number;
};

export function drawCat(
  context: CanvasRenderingContext2D,
  { x, y }: Point,
  { isAsleep, isPurring, light }: CatState,
  time: number,
) {
  const rows = isAsleep ? ASLEEP : AWAKE;
  const left = x - Math.floor(rows[0].length / 2);
  const top = y - rows.length + 1;
  const isBreathingIn = isAsleep && time % 3.2 < 1.6;
  const isBlinking = isPurring || time % 4.3 > 4.13;
  const tailSway = !isAsleep && time % 2 < 1 ? 1 : 0;

  const paint = (color: string, column: number, row: number, height = 1) => {
    if (color === ".") return;
    const [red, green, blue] = COLORS[color].map((part) => part * light);
    context.fillStyle = `rgb(${red} ${green} ${blue})`;
    context.fillRect(column, row, 1, height);
  };

  rows.forEach((openRow, rowIndex) => {
    const row = (!isAsleep && isBlinking && EYES_SHUT[rowIndex]) || openRow;
    const isTail = !isAsleep && rowIndex < TAIL_ROWS;
    // The back rises by a pixel, and stretches the row below to fill the gap.
    const rise = isBreathingIn && rowIndex < 2 ? 1 : 0;
    const stretch = isBreathingIn && rowIndex === 1 ? 2 : 1;

    [...row].forEach((color, columnIndex) => {
      const sway = isTail && columnIndex >= TAIL_COLUMN ? tailSway : 0;
      paint(color, left + columnIndex - sway, top + rowIndex - rise, stretch);
    });
  });

  if (!isPurring) return;
  for (const start of [0, 0.5]) {
    const age = (time * 0.6 + start) % 1;
    context.globalAlpha = 1 - age;
    HEART.forEach((row, rowIndex) =>
      [...row].forEach((color, columnIndex) =>
        paint(
          color,
          left + 3 + Math.round(start * 10) + columnIndex,
          top - 4 - Math.round(age * 12) + rowIndex,
        ),
      ),
    );
    context.globalAlpha = 1;
  }
}
