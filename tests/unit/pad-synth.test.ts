import { describe, expect, test } from "vitest";

import {
  getColumns,
  getHeldPads,
  getKeyLabel,
  getPadKeys,
  GRID_SIZES,
  NO_PADS,
  padsReducer,
  type PadsAction,
} from "../../src/app/pad-synth/lib/pads";
import {
  getOctaves,
  KEYS,
  noteAt,
  SCALES,
  type ScaleName,
} from "../../src/app/pad-synth/lib/scales";

const SCALE_NAMES = Object.keys(SCALES) as ScaleName[];

const run = (...actions: PadsAction[]) => actions.reduce(padsReducer, NO_PADS);
const press = (source: number | string, pad: number): PadsAction => ({
  type: "press",
  source,
  pad,
});
const release = (source: number | string): PadsAction => ({
  type: "release",
  source,
});
const HOLD: PadsAction = { type: "toggle-hold" };

const notesOf = (
  scale: ScaleName,
  key: number,
  octave: number,
  count: number,
) =>
  Array.from({ length: count }, (_, step) => noteAt(scale, key, octave, step));

/** Semitones above C0, worked out from the name alone. */
function toPitch(note: string) {
  const [, letter, accidental, octave] = /^([A-G])([b#]?)(\d+)$/.exec(note)!;
  const natural = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter]!;
  const shift = { "": 0, b: -1, "#": 1 }[accidental]!;
  return Number(octave) * 12 + natural + shift;
}

describe("pad keys", () => {
  test.each(GRID_SIZES)("gives every pad of a %s grid its own key", (size) => {
    const columns = getColumns(size);
    expect(new Set(getPadKeys(columns)).size).toBe(columns ** 2);
  });

  test("lays the keys out like the keyboard", () => {
    expect(getPadKeys(4).join("")).toBe("1234QWERASDFZXCV");
  });

  test.each([
    ["KeyQ", "Q"],
    ["Digit7", "7"],
    ["BracketLeft", "["],
    ["Equal", "="],
  ])("labels %s as %s", (code, label) => {
    expect(getKeyLabel(code)).toBe(label);
  });

  test("doesn't mistake other keys for pads", () => {
    const labels = ["Numpad1", "Space", "ShiftLeft", "F1"].map(getKeyLabel);
    for (const label of labels) expect(getPadKeys(6)).not.toContain(label);
  });
});

describe("padsReducer", () => {
  test("holds a pad only while it is touched", () => {
    expect(getHeldPads(run(press(1, 3)))).toEqual([3]);
    expect(getHeldPads(run(press(1, 3), release(1)))).toEqual([]);
  });

  test("moves a gliding finger from pad to pad", () => {
    expect(getHeldPads(run(press(1, 3), press(1, 4)))).toEqual([4]);
  });

  test("keeps a pad held until every finger on it lifts", () => {
    const both = [press(1, 3), press("KeyA", 3)];
    expect(getHeldPads(run(...both))).toEqual([3]);
    expect(getHeldPads(run(...both, release(1)))).toEqual([3]);
    expect(getHeldPads(run(...both, release(1), release("KeyA")))).toEqual([]);
  });

  test("changes nothing for repeated presses or unknown releases", () => {
    const pads = run(HOLD, press(1, 3));
    expect(padsReducer(pads, press(1, 3))).toBe(pads);
    expect(padsReducer(pads, release(2))).toBe(pads);
  });

  test("latches pads on Hold until they are pressed again", () => {
    const latched = [HOLD, press(1, 3), release(1), press(1, 5), release(1)];
    expect(getHeldPads(run(...latched))).toEqual([3, 5]);
    expect(getHeldPads(run(...latched, press(1, 3)))).toEqual([5]);
  });

  test("keeps pads that were already down when Hold turns on", () => {
    expect(getHeldPads(run(press(1, 3), HOLD, release(1)))).toEqual([3]);
  });

  test("lets go of latched pads when Hold turns off", () => {
    expect(getHeldPads(run(HOLD, press(1, 3), release(1), HOLD))).toEqual([]);
  });

  test("clears every pad without turning Hold off", () => {
    expect(run(HOLD, press(1, 3), { type: "clear" })).toEqual({
      touched: new Map(),
      latched: [],
    });
    expect(run(press(1, 3), { type: "clear" })).toEqual(NO_PADS);
  });
});

describe("scales", () => {
  test.each([
    { scale: "Major", key: 0, notes: "C4 D4 E4 F4 G4 A4 B4 C5" },
    { scale: "Major", key: 2, notes: "D4 E4 F#4 G4 A4 B4 C#5 D5" },
    { scale: "Minor", key: 0, notes: "C4 D4 Eb4 F4 G4 Ab4 Bb4 C5" },
    { scale: "Pentatonic", key: 5, notes: "F4 G4 A4 C5 D5 F5" },
    // Keys from G up start below C.
    { scale: "Major", key: 7, notes: "G3 A3 B3 C4 D4 E4 F#4 G4" },
    { scale: "Blues", key: 9, notes: "A3 C4 D4 Eb4 E4 G4 A4" },
  ] as const)("spells $scale in key $key", ({ scale, key, notes }) => {
    const expected = notes.split(" ");
    expect(notesOf(scale, key, 4, expected.length)).toEqual(expected);
  });

  test("uses each letter once in seven note scales", () => {
    for (const scale of ["Major", "Minor"] as const) {
      // Gb major and Eb minor would need a Cb.
      const awkward = scale === "Major" ? 6 : 3;
      for (const key of KEYS.filter((other) => other !== awkward)) {
        const letters = notesOf(scale, key, 4, 7).map((note) => note[0]);
        expect(new Set(letters).size, letters.join(" ")).toBe(7);
      }
    }
  });

  test.each(SCALE_NAMES)("%s climbs the scale on every grid", (scale) => {
    for (const size of GRID_SIZES) {
      const count = getColumns(size) ** 2;
      const { min, usual, max } = getOctaves(scale, count);
      expect(usual).toBeGreaterThanOrEqual(min);
      expect(usual).toBeLessThanOrEqual(max);

      for (const key of KEYS) {
        for (const octave of [min, usual, max]) {
          const pitches = notesOf(scale, key, octave, count).map(toPitch);
          pitches.forEach((pitch, step) => {
            if (step > 0) expect(pitch).toBeGreaterThan(pitches[step - 1]);
            expect(SCALES[scale]).toContain((pitch - key + 12) % 12);
          });
        }
      }
    }
  });
});
