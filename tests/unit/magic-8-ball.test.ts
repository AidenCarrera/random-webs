import { describe, expect, it } from "vitest";

import { BALLS } from "../../src/app/magic-8-ball/lib/balls";
import {
  AT_WINDOW,
  DIE_RADIUS,
  fitText,
  keepBehindWindow,
  SIDES,
  WINDOW_Z,
} from "../../src/app/magic-8-ball/lib/die";
import {
  cross,
  dot,
  normalize,
  rotate,
} from "../../src/app/magic-8-ball/lib/vectors";

// About as wide as bold capitals get.
const measure = (text: string) => text.length * 0.7;

describe("SIDES", () => {
  it("are the twenty sides of a regular die", () => {
    expect(SIDES).toHaveLength(20);
    SIDES.forEach(({ normal, up, right }, index) => {
      expect(Math.hypot(...normal)).toBeCloseTo(1);
      expect(dot(normal, up)).toBeCloseTo(0);
      cross(right, up).forEach((part, i) =>
        expect(part).toBeCloseTo(normal[i]),
      );

      const neighbors = SIDES.filter(
        (side, i) => i !== index && dot(side.normal, normal) > 0.74,
      );
      expect(neighbors).toHaveLength(3);
    });
  });
});

describe("keepBehindWindow", () => {
  it("never lets the die through, however it's turned", () => {
    const toCorner = DIE_RADIUS / 0.794654;
    for (let angle = 0; angle < 7; angle += 0.05) {
      const turn = rotate(normalize([1, 2, 3]), angle);
      const z = keepBehindWindow(-10, turn);
      const lowest = Math.min(
        ...SIDES.flatMap(({ normal, up, right }) =>
          [0, 1, 2].map((corner) => {
            const around = -Math.PI / 2 + (corner * 2 * Math.PI) / 3;
            const point = normal.map(
              (part, i) =>
                part * DIE_RADIUS +
                (right[i] * Math.cos(around) + up[i] * Math.sin(around)) *
                  Math.sqrt(toCorner ** 2 - DIE_RADIUS ** 2),
            ) as [number, number, number];
            return z + dot(turn[2], point);
          }),
        ),
      );
      expect(lowest).toBeGreaterThan(WINDOW_Z);
      expect(lowest).toBeLessThan(WINDOW_Z + 0.02);
    }
  });

  it("leaves a die alone that's flat against the window", () => {
    const { normal, up, right } = SIDES[0];
    const flat = [right, up, normal] as Parameters<typeof keepBehindWindow>[1];
    expect(keepBehindWindow(AT_WINDOW, flat)).toBeCloseTo(AT_WINDOW);
    expect(keepBehindWindow(0, flat)).toBe(0);
  });
});

describe("fitText", () => {
  it.each(BALLS.flatMap(({ answers }) => answers))("fits %j", (answer) => {
    const { size, lines } = fitText(answer, measure);
    expect(lines.map(({ text }) => text).join(" ")).toBe(answer.toUpperCase());
    // Any smaller and it's hard to read on a phone.
    expect(size).toBeGreaterThan(0.12);
    for (const { text, y } of lines) {
      const roomBelow = (2 * (y + 1)) / Math.sqrt(3);
      expect(measure(text) * size).toBeLessThan(roomBelow);
    }
  });

  it("refuses a text that can't fit", () => {
    expect(() =>
      fitText("supercalifragilisticexpialidocious", measure),
    ).toThrow("doesn't fit");
  });
});

describe("BALLS", () => {
  it("have a different answer for every side", () => {
    for (const { answers } of BALLS) expect(new Set(answers).size).toBe(20);
  });
});
