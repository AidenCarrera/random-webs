import { EMOJI } from "./bytes";
import {
  CONVERTERS,
  DEFAULT_SETTINGS,
  type ConverterId,
  type Settings,
} from "./converters";
import { WORDS } from "./words";

// Every reading of a secret is rated in bits: how likely it is as English,
// less what it takes to say which cipher and key it was. That second part is
// what stops a long key from turning anything into a few lucky words.

const LETTERS = 26;
const SYMBOLS = LETTERS + 1;
/** Stands for the space between words. */
const GAP = LETTERS;

/** Bits for a letter or gap after any two others, learned from the words. */
const MODEL = (() => {
  const single = new Float64Array(SYMBOLS);
  const double = new Float64Array(SYMBOLS ** 2);
  const triple = new Float64Array(SYMBOLS ** 3);
  const pairTotals = new Float64Array(SYMBOLS ** 2);
  const singleTotals = new Float64Array(SYMBOLS);
  let total = 0;

  WORDS.forEach((word, rank) => {
    const weight = (rank + 5) ** -0.7;
    let before = GAP;
    let last = GAP;
    for (const symbol of [...toSymbols(word), GAP]) {
      single[symbol] += weight;
      double[last * SYMBOLS + symbol] += weight;
      triple[(before * SYMBOLS + last) * SYMBOLS + symbol] += weight;
      singleTotals[last] += weight;
      pairTotals[before * SYMBOLS + last] += weight;
      total += weight;
      before = last;
      last = symbol;
    }
  });

  return triple.map((amount, index) => {
    const symbol = index % SYMBOLS;
    const pair = Math.floor(index / SYMBOLS);
    const last = pair % SYMBOLS;
    return Math.log2(
      0.55 * (amount / (pairTotals[pair] || 1)) +
        0.25 * (double[last * SYMBOLS + symbol] / (singleTotals[last] || 1)) +
        0.17 * (single[symbol] / total) +
        0.03 / SYMBOLS,
    );
  });
})();

/** Letters as 0 to 25, and anything else as a gap. */
function toSymbols(text: string) {
  return Array.from(text.toLowerCase(), (character) =>
    character >= "a" && character <= "z" ? character.charCodeAt(0) - 97 : GAP,
  );
}

/** Rates the symbols, each letter moved back by the next shift in turn. */
function rate(symbols: number[], shifts: number[] = [0]) {
  let bits = 0;
  let before = GAP;
  let last = GAP;
  let letters = 0;
  for (const symbol of symbols) {
    if (symbol === GAP) {
      if (last !== GAP)
        bits += MODEL[(before * SYMBOLS + last) * SYMBOLS + GAP];
      before = last = GAP;
      continue;
    }
    const shift = shifts[letters++ % shifts.length];
    const letter = (symbol - shift + LETTERS) % LETTERS;
    bits += MODEL[(before * SYMBOLS + last) * SYMBOLS + letter];
    before = last;
    last = letter;
  }
  return bits;
}

const getSymbolBits = (character: string) => {
  if (/[a-z ]/i.test(character)) return 0;
  if (/[\d\n.,'"!?:;()-]/.test(character)) return -7;
  return /[!-~]/.test(character) ? -11 : -12;
};

const getBits = (text: string) =>
  [...text].reduce(
    (bits, character) => bits + getSymbolBits(character),
    rate(toSymbols(text)),
  );

const getBest = <T>(options: T[], getRating: (option: T) => number) => {
  const ratings = options.map(getRating);
  return options[ratings.indexOf(Math.max(...ratings))];
};

const SHIFTS = Array.from({ length: LETTERS }, (_, shift) => shift);
const KEYS = [...new Set(WORDS)]
  .filter((word) => word.length > 1)
  .map(toSymbols);
/** How common each letter is by itself. */
const LETTER_RATES = SHIFTS.map((letter) => {
  const letters = WORDS.flatMap(toSymbols);
  const amount = letters.filter((other) => other === letter).length;
  return Math.log2(amount / letters.length);
});
const LETTER_BITS = Math.log2(LETTERS);
const WORD_KEY_BITS = Math.log2(KEYS.length);
const MAX_KEY_LENGTH = 12;
/** Plenty to find a key with, and quick enough to do while typing. */
const MAX_SAMPLE = 500;

/** Improves one letter of the key at a time until nothing helps. */
function findKey(symbols: number[], length: number) {
  const letters = symbols.filter((symbol) => symbol !== GAP);
  // A first guess for each letter of the key, from how common letters are.
  let key = Array.from({ length }, (_, place) => {
    const column = letters.filter((_, index) => index % length === place);
    return getBest(SHIFTS, (shift) =>
      column.reduce(
        (bits, letter) =>
          bits + LETTER_RATES[(letter - shift + LETTERS) % LETTERS],
        0,
      ),
    );
  });
  let rating = rate(symbols, key);
  for (;;) {
    for (let place = 0; place < length; place++) {
      key = key.with(
        place,
        getBest(SHIFTS, (shift) => rate(symbols, key.with(place, shift))),
      );
    }
    const next = rate(symbols, key);
    if (next <= rating) return key;
    rating = next;
  }
}

function crackVigenere(symbols: number[]) {
  const letterCount = symbols.filter((symbol) => symbol !== GAP).length;
  const longest = Math.min(MAX_KEY_LENGTH, Math.floor(letterCount / 2));
  const options = KEYS.map((key) => ({ key, cost: WORD_KEY_BITS }));
  for (let length = 2; length <= longest; length++) {
    options.push({
      key: findKey(symbols, length),
      cost: length * LETTER_BITS + 3,
    });
  }
  return getBest(options, ({ key, cost }) => rate(symbols, key) - cost);
}

/** The settings that make the most sense of the text, and their cost. */
function crackSettings(text: string) {
  const sample = text.slice(0, MAX_SAMPLE);
  const symbols = toSymbols(sample);
  const { key, cost } = crackVigenere(symbols);
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    shift: getBest(SHIFTS, (shift) => rate(symbols, [shift])),
    key: String.fromCharCode(...key.map((letter) => 65 + letter)),
    isReversed: getBest([false, true], (isReversed) =>
      getBits(decode("atbash", sample, { ...DEFAULT_SETTINGS, isReversed })),
    ),
  };
  return { settings, keyBits: cost };
}

const decode = (id: ConverterId, text: string, settings: Settings) =>
  new TextDecoder().decode(
    new Uint8Array(CONVERTERS[id].decode(text, settings)),
  );

const ENCODINGS = {
  binary: /^[01b\s,]+$/i,
  hex: /^[\da-fx\s\\,:-]+$/i,
  // Spaces would let any sentence in, but long ones do get split into lines.
  base64: /^[\w+/\r\n-]+={0,2}$/,
  emoji: new RegExp(`^[${EMOJI.join("")}\\s]+$`, "u"),
} satisfies Partial<Record<ConverterId, RegExp>>;

const isEncoding = (id: ConverterId): id is keyof typeof ENCODINGS =>
  id in ENCODINGS;

/** What the text says if it was made this way, or null if it can't have been. */
export function read(id: ConverterId, text: string, settings: Settings) {
  if (!text.trim()) return null;
  if (!isEncoding(id)) return decode(id, text, settings);
  if (!ENCODINGS[id].test(text.trim())) return null;
  const result = decode(id, text, settings);
  // Bytes that aren't text come out as one of these.
  return /^[^\p{Cc}\ufffd]+$/u.test(result.replace(/[\t\r\n]/g, " "))
    ? result
    : null;
}

export type Step = { id: ConverterId; settings: Settings };

type Solution = {
  text: string;
  bits: number;
  /** How it was undone, in order. */
  steps: Step[];
};

const ENCODING_BITS = 2;
const CIPHER_BITS = 4;

function solve(text: string, { settings, keyBits } = crackSettings(text)) {
  let best: Solution = { text, bits: getBits(text), steps: [] };
  const consider = (solution: Solution) => {
    if (solution.bits > best.bits) best = solution;
  };

  for (const id of Object.keys(ENCODINGS) as ConverterId[]) {
    const result = read(id, text, settings);
    if (result === null) continue;
    // There can be another one inside. They only get shorter, so this ends.
    const inner = solve(result);
    consider({
      text: inner.text,
      bits: inner.bits - ENCODING_BITS,
      steps: [{ id, settings }, ...inner.steps],
    });
  }

  const ciphers = {
    caesar: LETTER_BITS,
    vigenere: keyBits,
    atbash: 1,
    rot47: 0,
  };
  for (const [id, cost] of Object.entries(ciphers)) {
    const result = decode(id as ConverterId, text, settings);
    consider({
      text: result,
      bits: getBits(result) - CIPHER_BITS - cost,
      steps: [{ id: id as ConverterId, settings }],
    });
  }
  return best;
}

/** Bits per character. Nonsense is around -6 and English around -3. */
const READABLE_BITS = -4.6;

/** Finds the most likely settings for each cipher, and the best way overall. */
export function crack(secret: string) {
  if (!secret.trim()) {
    return { settings: DEFAULT_SETTINGS, text: "", steps: [], isLikely: false };
  }
  const cracked = crackSettings(secret);
  const { text, bits, steps } = solve(secret, cracked);
  const isLikely = bits / [...text].length > READABLE_BITS;
  return { settings: cracked.settings, text, steps, isLikely };
}
