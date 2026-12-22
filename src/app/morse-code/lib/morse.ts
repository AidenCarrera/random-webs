// src/lib/morse.ts
export const MORSE_CODE: Record<string, string> = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  "1": ".----",
  "2": "..---",
  "3": "...--",
  "4": "....-",
  "5": ".....",
  "6": "-....",
  "7": "--...",
  "8": "---..",
  "9": "----.",
  "0": "-----",
  " ": "/",
} as const;

export const REVERSE_MORSE_CODE: Record<string, string> = Object.entries(
  MORSE_CODE,
).reduce((acc, [char, code]) => ({ ...acc, [code]: char }), {});

export const encodeMorse = (text: string) =>
  text
    .toUpperCase()
    .split("")
    .map((char) => MORSE_CODE[char] || "?")
    .join(" ");
