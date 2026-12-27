import { describe, expect, it } from "vitest";

import {
  FACE_HEIGHT,
  FACE_WIDTH,
  toFaceMap,
} from "../../src/app/currency-creator/lib/face";
import {
  createPattern,
  decodeNote,
  encodeNote,
  FIRST_NOTE,
  getAmount,
  getBank,
  getSerial,
  MAX_VALUE,
  toWords,
  type Note,
} from "../../src/app/currency-creator/lib/note";

describe("amounts", () => {
  it.each([
    [0, "zero"],
    [13, "thirteen"],
    [40, "forty"],
    [99, "ninety-nine"],
    [100, "one hundred"],
    [805, "eight hundred five"],
    [12_000, "twelve thousand"],
    [MAX_VALUE, "nine hundred ninety-nine thousand nine hundred ninety-nine"],
  ])("spells out %i", (value, words) => {
    expect(toWords(value)).toBe(words);
  });

  it.each([
    [1, "naps", "one nap"],
    [2, "naps", "two naps"],
    [1, "kiss", "one kiss"],
    [3, "", "three"],
  ])("counts %i %s", (value, unit, amount) => {
    expect(getAmount({ ...FIRST_NOTE, value, unit })).toBe(amount);
  });
});

describe("links", () => {
  it("brings back the same note", () => {
    const note: Note = {
      bank: "Mum & Dad = ♥",
      value: 0,
      unit: "",
      secret: "look #behind you",
      face: "duck",
      ink: 3,
      ...createPattern(),
    };
    expect(decodeNote(encodeNote(note))).toEqual(note);
    expect(encodeNote(FIRST_NOTE)).toBe("");
  });

  it("makes the best of a broken link", () => {
    const note = decodeNote(
      `value=1e99&ink=77&face=constructor&plate=-4&petals=0&waves=500&bank=${"x".repeat(500)}`,
    );
    expect(note).toMatchObject({
      value: 50,
      ink: 4,
      face: "owl",
      petals: 3,
      waves: 90,
      plate: FIRST_NOTE.plate,
    });
    expect(note.bank).toHaveLength(32);
    expect(decodeNote("value=99999999").value).toBe(MAX_VALUE);
  });
});

it("prints the whole name of the bank, or nobody's", () => {
  expect(getBank({ ...FIRST_NOTE, bank: " localhost " })).toBe("localhost");
  expect(getBank({ ...FIRST_NOTE, bank: " " })).toBe("Nobody");
});

it("gives each bank and plate its own serial number", () => {
  const serial = getSerial(FIRST_NOTE);
  expect(serial).toMatch(/^[A-Z]{2} \d{3} \d{3} \d{3}$/);
  expect(getSerial({ ...FIRST_NOTE, value: 7 })).toBe(serial);
  expect(getSerial({ ...FIRST_NOTE, bank: "Mum" })).not.toBe(serial);
  expect(getSerial({ ...FIRST_NOTE, plate: 2 })).not.toBe(serial);
});

it("stretches a dull photo without losing which side is dark", () => {
  const pixels = new Uint8ClampedArray(FACE_WIDTH * FACE_HEIGHT * 4);
  for (let index = 0; index < pixels.length; index += 4) {
    const isLeft = (index / 4) % FACE_WIDTH < FACE_WIDTH / 2;
    pixels.fill(isLeft ? 110 : 140, index, index + 3);
    pixels[index + 3] = 255;
  }
  const map = toFaceMap(pixels);
  const row = Math.floor(FACE_HEIGHT / 2) * FACE_WIDTH * 4;
  expect(map[row + 20 * 4]).toBe(0);
  expect(map[row + (FACE_WIDTH - 20) * 4]).toBe(255);
  // Right at the edge, where contrast is strongest, nothing may wrap around.
  expect(map[row + (FACE_WIDTH / 2 - 1) * 4]).toBe(0);
  expect(map[row + (FACE_WIDTH / 2) * 4]).toBe(255);
});
