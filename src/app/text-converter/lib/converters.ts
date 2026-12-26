import {
  fromBase64,
  fromBinary,
  fromEmoji,
  fromHex,
  fromText,
  toBase64,
  toBinary,
  toEmoji,
  toHex,
  toText,
} from "./bytes";
import { toAtbash, toCaesar, toRot47, toVigenere } from "./ciphers";

export type Settings = {
  isUpperCase: boolean;
  /** Can go past 26 or below 0, as far as the wheel has been turned. */
  shift: number;
  key: string;
  isReversed: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  isUpperCase: true,
  shift: 3,
  key: "NEON",
  isReversed: false,
};

/** Bytes are what they all share, because not all of them are text. */
type Converter = {
  encode: (bytes: number[], settings: Settings) => string;
  decode: (value: string, settings: Settings) => number[];
};

type Cipher = (text: string, settings: Settings) => string;

const createCipher = (encode: Cipher, decode: Cipher = encode): Converter => ({
  encode: (bytes, settings) => encode(toText(bytes), settings),
  decode: (value, settings) => fromText(decode(value, settings)),
});

export const applyCase = (hex: string, isUpperCase: boolean) =>
  isUpperCase ? hex.toUpperCase() : hex.toLowerCase();

export type ConverterId =
  | "text"
  | "binary"
  | "hex"
  | "base64"
  | "emoji"
  | "caesar"
  | "vigenere"
  | "atbash"
  | "rot47";

export const CONVERTERS: Record<ConverterId, Converter> = {
  text: { encode: toText, decode: fromText },
  binary: { encode: toBinary, decode: fromBinary },
  hex: {
    encode: (bytes, { isUpperCase }) => applyCase(toHex(bytes), isUpperCase),
    decode: fromHex,
  },
  base64: { encode: toBase64, decode: fromBase64 },
  emoji: { encode: toEmoji, decode: fromEmoji },
  caesar: createCipher(
    (text, { shift }) => toCaesar(text, shift),
    (value, { shift }) => toCaesar(value, -shift),
  ),
  vigenere: createCipher(
    (text, { key }) => toVigenere(text, key),
    (value, { key }) => toVigenere(value, key, -1),
  ),
  // These two undo themselves.
  atbash: createCipher((text, { isReversed }) => toAtbash(text, isReversed)),
  rot47: createCipher(toRot47),
};
