import { describe, expect, it } from "vitest";

import {
  bounce,
  createGrid,
  EMPTY,
  fill,
  paintLine,
  resize,
} from "../../src/app/pixel-art/lib/grid";
import { addPaper } from "../../src/app/pixel-art/lib/papers";

const RED = "#ff0000";
const countRed = (grid: string[]) =>
  grid.filter((color) => color === RED).length;

describe("paintLine", () => {
  it("leaves no gaps, in any direction", () => {
    const grid = createGrid(8);
    expect(countRed(paintLine(grid, 8, 0, 63, RED, false))).toBe(8);
    expect(countRed(paintLine(grid, 8, 63, 0, RED, false))).toBe(8);
    expect(countRed(paintLine(grid, 8, 9, 9, RED, false))).toBe(1);
    expect(countRed(grid)).toBe(0);
  });

  it("repeats the stroke on the other side", () => {
    const grid = paintLine(createGrid(8), 8, 0, 16, RED, true);
    expect([0, 7, 8, 15, 16, 23].every((i) => grid[i] === RED)).toBe(true);
    expect(countRed(grid)).toBe(6);
  });
});

describe("fill", () => {
  it("stops at edges and other colors", () => {
    // A wall down the fourth column.
    const wall = paintLine(createGrid(8), 8, 3, 59, "#000000", false);
    const filled = fill(wall, 8, 0, RED);
    expect(countRed(filled)).toBe(24);
    expect(filled[4]).toBe(EMPTY);
    expect(fill(filled, 8, 0, RED)).toBe(filled);
  });
});

describe("resize", () => {
  it("loses nothing on the way up and back", () => {
    const grid = paintLine(createGrid(8), 8, 0, 63, RED, true);
    expect(resize(resize(grid, 8, 32), 32, 8)).toEqual(grid);
  });

  it("keeps thin lines when it shrinks", () => {
    const line = paintLine(createGrid(16), 16, 3, 243, RED, false);
    expect(countRed(resize(line, 16, 8))).toBe(8);
  });
});

describe("bounce", () => {
  it("doesn't repeat either end", () => {
    const [a, b, c] = ["#a", "#b", "#c"].map((color) => [color]);
    expect(bounce([a, b, c])).toEqual([a, b, c, b]);
    expect(bounce([a, b])).toEqual([a, b]);
    expect(bounce([a])).toEqual([a]);
  });
});

describe("addPaper", () => {
  it("empties the cream pixels of older drawings only", () => {
    const old = { size: 8, frames: [["#fff1e8", RED]], current: 0 };
    const upgraded = addPaper(old as Parameters<typeof addPaper>[0]);
    expect(upgraded).toMatchObject({
      paper: "#fff1e8",
      frames: [[EMPTY, RED]],
    });

    const painted = { ...upgraded, frames: [["#fff1e8", RED]] };
    expect(addPaper(painted)).toEqual(painted);
  });

  it("turns the names of papers into colors", () => {
    const paperOf = (paper: string) =>
      addPaper({ size: 8, frames: [], current: 0, paper }).paper;
    expect(["Clear", "Sky", "", "#123456"].map(paperOf)).toEqual([
      EMPTY,
      "#b8e3ff",
      EMPTY,
      "#123456",
    ]);
  });
});
