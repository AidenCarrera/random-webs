import { describe, expect, test } from "vitest";

import {
  encodeMorse,
  MORSE_CODE,
  REVERSE_MORSE_CODE,
} from "../../src/app/morse-code/lib/morse";
import {
  fromBase64,
  fromBinary,
  fromHex,
  fromText,
  toBase64,
  toBinary,
  toHex,
  toText,
} from "../../src/app/text-converter/lib/bytes";
import {
  toAtbash,
  toCaesar,
  toRot47,
  toVigenere,
} from "../../src/app/text-converter/lib/ciphers";
import {
  CONVERTERS,
  DEFAULT_SETTINGS,
  type ConverterId,
} from "../../src/app/text-converter/lib/converters";
import { crack, read } from "../../src/app/text-converter/lib/crack";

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

const SAMPLES = ["", "f", "fo", "foo", "foob", "héllo ✓ 🎉\n", PRINTABLE];

describe.each(Object.entries(CONVERTERS))(
  "the %s converter",
  (_, { encode, decode }) => {
    test.each(SAMPLES)("gets %j back out", (text) => {
      const bytes = fromText(text);
      for (const isReversed of [true, false]) {
        const key = "Nç2n";
        const settings = { isUpperCase: true, shift: -30, key, isReversed };
        expect(decode(encode(bytes, settings), settings)).toEqual(bytes);
      }
    });
  },
);

describe("encodings", () => {
  test("write UTF-8 bytes in binary and hex", () => {
    expect(toBinary(fromText("Aé"))).toBe("01000001 11000011 10101001");
    expect(toHex(fromText("\n€"))).toBe("0a e2 82 ac");
  });

  test.each(SAMPLES)("match Node's Base64 for %j", (text) => {
    const expected = Buffer.from(text).toString("base64");
    expect(toBase64(fromText(text))).toBe(expected);
  });

  test("keep bytes that aren't text", () => {
    const start = "ff d8 ff e0 ef bb bf 48";
    for (const id of ["binary", "hex", "base64", "emoji"] as const) {
      const { encode, decode } = CONVERTERS[id];
      const settings = {
        isUpperCase: false,
        shift: 0,
        key: "",
        isReversed: false,
      };
      expect(toHex(decode(encode(fromHex(start), settings), settings))).toBe(
        start,
      );
    }
    expect(toText(fromHex("ef bb bf 48"))).toBe("\ufeffH");
  });

  test("put up with how other people write them", () => {
    expect(toText(fromBinary("0b01001000,0b01101001"))).toBe("Hi");
    expect(toText(fromHex("0x48:0X69"))).toBe("Hi");
    expect(toText(fromBase64("  SGk\n"))).toBe("Hi");
    expect(toText(fromBase64("8J-OiQ"))).toBe("🎉");
  });

  test("ignore a byte that isn't finished yet", () => {
    expect(toText(fromBinary("01001000 0110"))).toBe("H");
    expect(toText(fromHex("48 6"))).toBe("H");
    expect(toText(fromBase64("SGkhS"))).toBe("Hi!");
  });
});

describe("ciphers", () => {
  test("shift letters around the alphabet and leave the rest alone", () => {
    expect(toCaesar("xyz XYZ 1é!", 3)).toBe("abc ABC 1é!");
    expect(toCaesar("abc ABC", -3)).toBe("xyz XYZ");
    expect(toCaesar("Hello", 13)).toBe("Uryyb");
    expect(toCaesar(PRINTABLE, 26)).toBe(PRINTABLE);
  });

  test("shift by each letter of a key, which only letters use up", () => {
    expect(toVigenere("Attack at dawn!", "lemon")).toBe("Lxfopv ef rnhr!");
    expect(toVigenere("Attack", " 1!")).toBe("Attack");
  });

  test("rotate all visible ASCII with ROT47", () => {
    expect(toRot47("Hello, 1!")).toBe("w6==@[ `P");
    expect(toRot47("é 🎉")).toBe("é 🎉");
  });

  test("mirror the alphabet with Atbash", () => {
    expect(toAtbash("AZ az Hello 1", false)).toBe("ZA za Svool 1");
  });

  test("reverse Atbash without splitting emoji or accents", () => {
    expect(toAtbash("a👩‍👩‍👧e\u0301!", true)).toBe("!v\u0301👩‍👩‍👧z");
  });
});

describe("cracking a secret", () => {
  const LONG =
    "We found the old map behind the painting. Bring a shovel and a flashlight, and don't be late or the others will leave without you.";
  const settings = { ...DEFAULT_SETTINGS, shift: 19 };
  const hide = (id: ConverterId, text: string, key = "NEON") =>
    CONVERTERS[id].encode(fromText(text), { ...settings, key });

  test.each(Object.keys(CONVERTERS) as ConverterId[])("undoes %s", (id) => {
    const text = "Nothing to see here.";
    const { steps, ...guess } = crack(hide(id, text));
    expect(guess).toMatchObject({ text, isLikely: true });
    expect(steps.map((step) => step.id)).toEqual(id === "text" ? [] : [id]);
  });

  test("finds a key that isn't a word", () => {
    const { text, settings } = crack(hide("vigenere", LONG, "QXJZK"));
    expect(text).toBe(LONG);
    expect(settings.key).toBe("QXJZK");
  });

  test("gets through several layers", () => {
    const { text, steps } = crack(
      hide("hex", hide("base64", hide("caesar", LONG))),
    );
    expect(text).toBe(LONG);
    expect(steps.map((step) => step.id)).toEqual(["hex", "base64", "caesar"]);
  });

  test.each(["", " ", "xqzv kjwq pzxv", "9e107d9d372bb6826bd81d3542a419d6"])(
    "isn't sure about %j",
    (secret) => {
      expect(crack(secret).isLikely).toBe(false);
    },
  );

  test("tells which encodings don't fit", () => {
    expect(read("base64", "Meet me", settings)).toBeNull();
    expect(read("hex", "ff d8", settings)).toBeNull();
    expect(read("hex", "0x48, 0x69", settings)).toBe("Hi");
  });
});
