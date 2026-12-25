import { describe, expect, it } from "vitest";

import { PULL, STIR } from "../../src/app/fluid-simulation/lib/brushes";
import { DEFAULT_SETTINGS } from "../../src/app/fluid-simulation/lib/settings";
import { Strokes } from "../../src/app/fluid-simulation/lib/strokes";

const FRAME = 1 / 60;
const ASPECT = 1.6;
const CORNER = { x: 0.2, y: 0.3 };

const advance = (strokes: Strokes, change = {}, isFrozen = false) =>
  strokes.advance(FRAME, { ...DEFAULT_SETTINGS, ...change }, ASPECT, isFrozen);

function countFrames(strokes: Strokes, isActive: () => boolean) {
  let frames = 0;
  while (isActive() && frames < 600) frames++;
  return { frames, isDone: advance(strokes).length === 0 };
}

describe("Strokes", () => {
  it("leave a drop even when a tap ends before the next frame", () => {
    const strokes = new Strokes();
    strokes.press(1, CORNER, STIR);
    strokes.release(1);

    const { frames, isDone } = countFrames(
      strokes,
      () => (advance(strokes)[0]?.pull ?? 0) < 0,
    );
    expect(frames).toBeGreaterThan(5);
    expect(isDone).toBe(true);
  });

  it("burst out after pulling, the harder the longer they were held", () => {
    const getBurst = (heldFrames: number) => {
      const strokes = new Strokes();
      strokes.press(1, CORNER, PULL);
      for (let i = 0; i < heldFrames; i++) {
        expect(advance(strokes)[0].pull).toBeGreaterThan(0);
      }
      strokes.release(1);
      return advance(strokes)[0].pull;
    };
    expect(getBurst(20)).toBeLessThan(0);
    expect(getBurst(60)).toBeLessThan(getBurst(20));
  });

  it("repeat evenly around the center", () => {
    const strokes = new Strokes();
    strokes.press(1, CORNER, STIR);
    strokes.move(1, { x: 0.25, y: 0.32 });
    const marks = advance(strokes, { symmetry: 5 });

    expect(marks).toHaveLength(5);
    for (const axis of [0, 1]) {
      const center = marks.reduce((sum, { to }) => sum + to[axis], 0) / 5;
      const drift = marks.reduce((sum, { push }) => sum + push[axis], 0);
      expect(center).toBeCloseTo([ASPECT / 2, 0.5][axis]);
      expect(drift).toBeCloseTo(0);
    }
  });

  it("push along the stroke, but never too hard", () => {
    const strokes = new Strokes();
    strokes.press(1, CORNER, STIR);
    strokes.move(1, { x: 0.9, y: 0.3 });
    const [{ push }] = advance(strokes, { force: 100 });
    expect(push[0]).toBeCloseTo(3);
    expect(push[1]).toBeCloseTo(0);

    const [{ push: still, grip }] = advance(strokes);
    expect(still).toEqual([0, 0, 0]);
    expect(grip).toBe(0);
  });

  it("let go of a stroke whose release went unnoticed", () => {
    const strokes = new Strokes();
    strokes.press(1, CORNER, PULL);
    strokes.press(1, CORNER, PULL);
    strokes.release(1);
    for (let i = 0; i < 60; i++) advance(strokes);
    expect(advance(strokes)).toHaveLength(0);
  });

  it("leave the fluid alone until someone touches it", () => {
    const strokes = new Strokes();
    for (let i = 0; i < 600; i++) expect(advance(strokes)).toHaveLength(0);
  });

  it("let ghosts stir, if asked to, while nobody touches the fluid", () => {
    const strokes = new Strokes();
    const alone = { isSelfStirring: true };
    // Every fluid that stirs itself starts with a few whirls.
    expect(advance(strokes, alone)).toHaveLength(6);
    expect(advance(strokes, alone)).toHaveLength(3);
    expect(advance(strokes, alone, true)).toHaveLength(0);
    expect(advance(strokes)).toHaveLength(0);

    strokes.press(1, CORNER, STIR);
    expect(advance(strokes, alone)).toHaveLength(1);
  });
});
