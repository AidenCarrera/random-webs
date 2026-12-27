import type { Drawing } from "./drawing";
import { EMPTY } from "./grid";

/** Clear paper has no color, so it stays see-through when it's saved. */
export const PAPERS = {
  Clear: EMPTY,
  White: "#ffffff",
  Cream: "#fff1e8",
  Night: "#1d2b53",
};

/** Where picking your own paper starts. */
export const SKY = "#b8e3ff";

export const isDark = (color: string) => {
  const [r, g, b] = [1, 3, 5].map((at) =>
    parseInt(color.slice(at, at + 2), 16),
  );
  return 0.299 * r + 0.587 * g + 0.114 * b < 110;
};

/** Papers used to be saved by name. */
const NAMED: Record<string, string> = { ...PAPERS, Sky: SKY };

/** The oldest drawings have no paper. Their empty pixels are cream instead. */
export const addPaper = (saved: Drawing): Drawing =>
  saved.paper === undefined
    ? {
        ...saved,
        frames: saved.frames.map((frame) =>
          frame.map((color) => (color === PAPERS.Cream ? EMPTY : color)),
        ),
        paper: PAPERS.Cream,
      }
    : { ...saved, paper: NAMED[saved.paper] ?? saved.paper };
