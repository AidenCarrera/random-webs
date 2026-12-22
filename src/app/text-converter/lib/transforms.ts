export type HexCase = "upper" | "lower";
export type RotVariant = "rot13" | "rot47";

const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export const encodeUtf8 = (value: string) => new TextEncoder().encode(value);

export const toBinary = (value: string, separated: boolean) =>
  Array.from(encodeUtf8(value), (byte) =>
    byte.toString(2).padStart(8, "0"),
  ).join(separated ? " " : "");

export const toHex = (value: string, casing: HexCase) => {
  const output = Array.from(encodeUtf8(value), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join(" ");

  return casing === "upper" ? output.toUpperCase() : output;
};

const bytesToBase64 = (bytes: Uint8Array) => {
  let output = "";

  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const hasSecond = index + 1 < bytes.length;
    const hasThird = index + 2 < bytes.length;
    const second = hasSecond ? bytes[index + 1] : 0;
    const third = hasThird ? bytes[index + 2] : 0;

    output += BASE64_ALPHABET[first >> 2];
    output += BASE64_ALPHABET[((first & 0b11) << 4) | (second >> 4)];
    output += hasSecond
      ? BASE64_ALPHABET[((second & 0b1111) << 2) | (third >> 6)]
      : "=";
    output += hasThird ? BASE64_ALPHABET[third & 0b111111] : "=";
  }

  return output;
};

export const toBase64 = (value: string, passes: number) => {
  let output = value;

  for (let pass = 0; pass < passes; pass += 1) {
    output = bytesToBase64(encodeUtf8(output));
  }

  return output;
};

export const toCaesar = (value: string, shift: number) =>
  value.replace(/[a-zA-Z]/g, (character) => {
    const base = character <= "Z" ? 65 : 97;
    const offset = character.charCodeAt(0) - base;
    return String.fromCharCode(base + ((((offset + shift) % 26) + 26) % 26));
  });

export const toRot = (value: string, variant: RotVariant) => {
  if (variant === "rot13") {
    return toCaesar(value, 13);
  }

  return Array.from(value, (character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint >= 33 && codePoint <= 126
      ? String.fromCodePoint(33 + ((codePoint - 33 + 47) % 94))
      : character;
  }).join("");
};

const reverseGraphemes = (value: string) =>
  Array.from(
    new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value),
    ({ segment }) => segment,
  )
    .reverse()
    .join("");

export const toAtbash = (value: string, reverseResult: boolean) => {
  const substituted = value.replace(/[a-zA-Z]/g, (character) => {
    const base = character <= "Z" ? 65 : 97;
    return String.fromCharCode(base + 25 - (character.charCodeAt(0) - base));
  });

  return reverseResult ? reverseGraphemes(substituted) : substituted;
};
