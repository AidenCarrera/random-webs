import { fitText } from "./die";

const CELL = 512;
export const ATLAS_COLUMNS = 5;
export const ATLAS_ROWS = 4;

function createContext(width: number, height: number, fontFamily: string) {
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  // White on black, because see-through edges would get lost on the way.
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.font = `700 100px ${fontFamily}`;
  return context;
}

/** All twenty answers in a grid, each in the middle of its own square. */
export function drawAnswers(answers: string[], fontFamily: string) {
  const context = createContext(
    CELL * ATLAS_COLUMNS,
    CELL * ATLAS_ROWS,
    fontFamily,
  );
  const measure = (text: string) => context.measureText(text).width / 100;
  const fitted = answers.map((answer) => fitText(answer, measure));

  fitted.forEach(({ size, lines }, index) => {
    const x = ((index % ATLAS_COLUMNS) + 0.5) * CELL;
    const y = (Math.floor(index / ATLAS_COLUMNS) + 0.5) * CELL;
    context.font = `700 ${(size * CELL) / 2}px ${fontFamily}`;
    for (const line of lines) {
      // Letters stand a bit above the bottom of their line.
      const baseline = line.y + size * 0.2;
      context.fillText(line.text, x, y - (baseline * CELL) / 2);
    }
  });
  return context.canvas;
}

/** Next to each other. */
export function drawNumbers(numbers: number[], fontFamily: string) {
  const context = createContext(CELL * numbers.length, CELL, fontFamily);
  context.font = `800 ${CELL * 0.78}px ${fontFamily}`;
  numbers.forEach((number, index) => {
    const text = String(number);
    const { actualBoundingBoxAscent: ascent } = context.measureText(text);
    context.fillText(text, (index + 0.5) * CELL, (CELL + ascent) / 2);
  });
  return context.canvas;
}
