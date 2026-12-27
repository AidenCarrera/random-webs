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
  ".": ".-.-.-",
  ",": "--..--",
  "?": "..--..",
  " ": "/",
};

export const REVERSE_MORSE_CODE = Object.fromEntries(
  Object.entries(MORSE_CODE).map(([character, code]) => [code, character]),
);

export const encodeMorse = (text: string) =>
  [...text.toUpperCase()]
    .map((character) => MORSE_CODE[character] ?? "?")
    .join(" ");

/** Seconds in one unit, counting 50 units to a standard word. */
export const getUnitSeconds = (wordsPerMinute: number) => 1.2 / wordsPerMinute;

export type Tone = {
  /** Positions of the character in the text and the mark in its code. */
  character: number;
  mark: number;
  start: number;
  length: number;
};

/**
 * When each tone sounds, in units: a dash lasts 3, with gaps of 1 between
 * marks, 3 between letters, and 7 between words.
 */
export function getTones(text: string) {
  const tones: Tone[] = [];
  let time = 0;

  [...text.toUpperCase()].forEach((letter, character) => {
    if (letter === " ") {
      time += 4;
      return;
    }
    const code = MORSE_CODE[letter];
    if (!code) return;

    [...code].forEach((symbol, mark) => {
      const length = symbol === "-" ? 3 : 1;
      tones.push({ character, mark, start: time, length });
      time += length + 1;
    });
    time += 2;
  });
  return tones;
}
