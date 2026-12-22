import { describe, expect, test } from "vitest";

import {
  encodeMorse,
  MORSE_CODE,
  REVERSE_MORSE_CODE,
} from "../../src/app/morse-code/lib/morse";
import {
  toAtbash,
  toBase64,
  toBinary,
  toCaesar,
  toHex,
  toRot,
} from "../../src/app/text-converter/lib/transforms";

const PRINTABLE = String.fromCharCode(
  ...Array.from({ length: 95 }, (_, i) => 32 + i),
);

describe("Morse", () => {
  test("encodes words, digits, and either case", () => {
    expect(encodeMorse("SOS 2day")).toBe("... --- ... / ..--- -.. .- -.--");
  });

  test("marks characters it has no code for", () => {
    expect(encodeMorse("a&b")).toBe(".- ? -...");
    expect(encodeMorse("")).toBe("");
  });

  test("decodes every code back to its own character", () => {
    for (const [character, code] of Object.entries(MORSE_CODE)) {
      expect(REVERSE_MORSE_CODE[code]).toBe(character);
    }
  });
});

describe("encodings", () => {
  test("writes UTF-8 bytes in binary and hex", () => {
    expect(toBinary("Aé", true)).toBe("01000001 11000011 10101001");
    expect(toBinary("Aé", false)).toBe("010000011100001110101001");
    expect(toHex("\n€", "upper")).toBe("0A E2 82 AC");
    expect(toHex("\n€", "lower")).toBe("0a e2 82 ac");
  });

  test.each(["", "f", "fo", "foo", "foob", "héllo ✓ 🎉", PRINTABLE])(
    "matches Node's Base64 for %j",
    (text) => {
      const once = Buffer.from(text).toString("base64");
      expect(toBase64(text, 1)).toBe(once);
      expect(toBase64(text, 2)).toBe(Buffer.from(once).toString("base64"));
    },
  );
});

describe("ciphers", () => {
  test("shifts letters around the alphabet and leaves the rest alone", () => {
    expect(toCaesar("xyz XYZ 1é!", 3)).toBe("abc ABC 1é!");
    expect(toCaesar("abc ABC", -3)).toBe("xyz XYZ");
    expect(toCaesar(PRINTABLE, 26)).toBe(PRINTABLE);
    expect(toCaesar(PRINTABLE, -26)).toBe(PRINTABLE);
  });

  test("rotates letters with ROT13 and all visible ASCII with ROT47", () => {
    expect(toRot("Hello, 1!", "rot13")).toBe("Uryyb, 1!");
    expect(toRot("Hello, 1!", "rot47")).toBe("w6==@[ `P");
    expect(toRot(toRot(PRINTABLE, "rot47"), "rot47")).toBe(PRINTABLE);
    expect(toRot("é 🎉", "rot47")).toBe("é 🎉");
  });

  test("mirrors the alphabet with Atbash", () => {
    expect(toAtbash("AZ az Hello 1", false)).toBe("ZA za Svool 1");
  });

  test("reverses Atbash without splitting emoji or accents", () => {
    expect(toAtbash("a👩‍👩‍👧e\u0301!", true)).toBe("!v\u0301👩‍👩‍👧z");
  });
});
