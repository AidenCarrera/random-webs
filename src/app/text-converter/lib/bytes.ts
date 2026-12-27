const BASE64 =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
/** One for every Base64 character, all of them a single code point. */
export const EMOJI = [
  ..."😀😂😍😎😭😡😱😴🤖👻👽💀🎃😈🤡💩🐶🐱🐭🐹🐰🐻🐼🐨🐯🦁🐮🐷🐸🐵🐔🐧",
  ..."🦄🐝🐙🐢🍎🍌🍇🍓🍑🍍🍕🍔🍟🍩🍪🍺⚽🏀🎲🎸🚗🚀🚲⛵🌈🔥⭐🌙⚡🍀🌵💎",
];

export const fromText = (text: string) => [...new TextEncoder().encode(text)];

export const toText = (bytes: number[]) =>
  new TextDecoder("utf-8", { ignoreBOM: true }).decode(new Uint8Array(bytes));

/** Reads as many whole groups of digits as there are. */
const readBytes = (digits: string, base: 2 | 16) => {
  const size = base === 2 ? 8 : 2;
  const groups = digits.match(new RegExp(`.{${size}}`, "g")) ?? [];
  return groups.map((group) => parseInt(group, base));
};

// Reading skips whatever doesn't belong and unfinished bytes at the end, so
// it keeps up with someone who is still typing.

export const toBinary = (bytes: number[]) =>
  bytes.map((byte) => byte.toString(2).padStart(8, "0")).join(" ");

export const fromBinary = (binary: string) =>
  readBytes(binary.replace(/0b|[^01]/gi, ""), 2);

export const toHex = (bytes: number[]) =>
  bytes.map((byte) => byte.toString(16).padStart(2, "0")).join(" ");

export const fromHex = (hex: string) =>
  readBytes(hex.replace(/0x|[^0-9a-f]/gi, ""), 16);

export const toBase64 = (bytes: number[]) =>
  btoa(bytes.map((byte) => String.fromCharCode(byte)).join(""));

export function fromBase64(base64: string) {
  const digits = base64
    // Links use these two instead.
    .replaceAll("-", "+")
    .replaceAll("_", "/")
    .replace(/[^a-z0-9+/]/gi, "");
  // A single leftover digit is less than a byte, and atob refuses it.
  const usable = digits.length % 4 === 1 ? digits.slice(0, -1) : digits;
  return [...atob(usable)].map((byte) => byte.charCodeAt(0));
}

export const toEmoji = (bytes: number[]) =>
  toBase64(bytes)
    .replaceAll("=", "")
    .replace(/./g, (digit) => EMOJI[BASE64.indexOf(digit)]);

export const fromEmoji = (emoji: string) =>
  fromBase64(
    [...emoji].map((one) => BASE64[EMOJI.indexOf(one)] ?? "").join(""),
  );
