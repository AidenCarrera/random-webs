import { beforeEach, describe, expect, it } from "vitest";

import { PASSAGES } from "../../src/app/typing-racer/lib/passages";
import {
  createText,
  getAccuracy,
  getFinishTime,
  getRivalProgress,
  getWordStart,
  getWpm,
  readWord,
} from "../../src/app/typing-racer/lib/race";
import { seedRandom } from "./seeded-random";

beforeEach(() => seedRandom(1));

describe("PASSAGES", () => {
  it("only use characters that every phone types the same way", () => {
    for (const passage of PASSAGES) expect(passage).toMatch(/^[A-Za-z ,.]+$/);
  });
});

describe("createText", () => {
  it("never repeats a passage within a race", () => {
    for (let i = 0; i < 50; i++) {
      const text = createText(3);
      const used = PASSAGES.filter((passage) => text.includes(passage));
      expect(used).toHaveLength(3);
    }
  });
});

describe("readWord", () => {
  const TEXT = "The sky glows";

  it("moves on with every right letter, or a whole word at once", () => {
    expect(readWord(TEXT, 0, "T")).toEqual({ position: 1, isMistake: false });
    expect(readWord(TEXT, 4, "sky ")).toEqual({
      position: 8,
      isMistake: false,
    });
  });

  it("stays where it is after a wrong letter", () => {
    expect(readWord(TEXT, 5, "sx")).toEqual({ position: 5, isMistake: true });
  });

  it("ignores backspace", () => {
    expect(readWord(TEXT, 6, "s")).toEqual({ position: 6, isMistake: false });
  });

  it("can be finished", () => {
    let position = 0;
    for (const letter of TEXT) {
      const start = getWordStart(TEXT, position);
      const typed = TEXT.slice(start, position) + letter;
      position = readWord(TEXT, position, typed).position;
    }
    expect(position).toBe(TEXT.length);
  });
});

describe("rivals", () => {
  it("finish exactly as fast as they promise, without driving backwards", () => {
    for (const wpm of [35, 68, 92]) {
      const end = getFinishTime(wpm, 300);
      expect(getWpm(300, end)).toBe(wpm);
      expect(getRivalProgress(wpm, 300, end)).toBe(1);

      let last = 0;
      for (let time = 0; time <= end; time += 0.1) {
        const progress = getRivalProgress(wpm, 300, time);
        expect(progress).toBeGreaterThan(last - 0.004);
        expect(progress).toBeLessThanOrEqual(1);
        last = progress;
      }
    }
  });
});

describe("getAccuracy", () => {
  it("counts mistakes that were corrected, and rounds down", () => {
    expect(getAccuracy(0, 0)).toBe(100);
    expect(getAccuracy(300, 1)).toBe(99);
    expect(getAccuracy(50, 50)).toBe(50);
  });
});
