import { INKS } from "./inks.ts";

export const FACES = ["owl", "fox", "cow", "cat", "duck"] as const;

export type Face = (typeof FACES)[number];

/** What shapes the pattern, and how far each can go. */
export const PATTERN_LIMITS = {
  petals: [3, 24],
  /** How deep the petals cut, in hundredths of their distance to the middle. */
  depth: [0, 30],
  /** How tightly the strands of the rosettes cross. */
  weave: [1, 10],
  /** How high the lines of the background swing. */
  waves: [0, 90],
} as const;

export type Pattern = Record<keyof typeof PATTERN_LIMITS, number>;

export type Note = Pattern & {
  /** The whole name, such as "Bank of Olo". */
  bank: string;
  value: number;
  unit: string;
  /** Only shows under the UV lamp. */
  secret: string;
  face: Face;
  ink: number;
  /** Seeds the smaller differences between patterns. */
  plate: number;
};

export const FIRST_NOTE: Note = {
  bank: "Bank of Olo",
  value: 50,
  unit: "dolos",
  secret: "olo was here",
  face: "owl",
  ink: 0,
  petals: 9,
  depth: 12,
  weave: 5,
  waves: 34,
  plate: 3341366090,
};

export const MAX_VALUE = 999_999;
export const MAX_LENGTHS = { bank: 32, unit: 20, secret: 40 };
const MAX_PLATE = 2 ** 32 - 1;

const SMALL =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

export function toWords(value: number): string {
  const split = (size: number, name: string) => {
    const rest = value % size;
    const words = `${toWords(Math.floor(value / size))} ${name}`;
    return rest ? `${words} ${toWords(rest)}` : words;
  };
  if (value >= 1000) return split(1000, "thousand");
  if (value >= 100) return split(100, "hundred");
  if (value < 20) return SMALL[value];
  const tens = TENS[Math.floor(value / 10) - 2];
  return value % 10 ? `${tens}-${SMALL[value % 10]}` : tens;
}

/** "fifty dolos", or "one dolo". */
export function getAmount({ value, unit }: Note) {
  const name = value === 1 ? unit.replace(/(?<=[^s])s$/i, "") : unit;
  return `${toWords(value)} ${name}`.trim();
}

export const getBank = ({ bank }: Note) => bank.trim() || "Nobody";

export const getFigures = ({ value }: Note) => value.toLocaleString("en-US");

/** Anything goes, short of the extremes that come out as a solid blot. */
export function createPattern(): Pick<Note, keyof Pattern | "plate"> {
  const pick = (least: number, most: number) =>
    least + Math.floor(Math.random() * (most - least + 1));
  return {
    petals: pick(4, 18),
    depth: pick(3, 24),
    weave: pick(3, 7),
    waves: pick(8, 70),
    plate: pick(0, MAX_PLATE),
  };
}

export function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mix = Math.imul(state ^ (state >>> 15), 1 | state);
    mix = (mix + Math.imul(mix ^ (mix >>> 7), 61 | mix)) ^ mix;
    return ((mix ^ (mix >>> 14)) >>> 0) / 4294967296;
  };
}

/** The same bank and plate always get the same number. */
export function getSerial({ bank, plate }: Note) {
  let seed = 2166136261;
  for (const letter of `${bank.trim().toLowerCase()}#${plate}`) {
    seed = Math.imul(seed ^ letter.codePointAt(0)!, 16777619);
  }
  const random = createRandom(seed);
  const letter = () => String.fromCharCode(65 + Math.floor(random() * 26));
  const digits = () => String(Math.floor(random() * 1000)).padStart(3, "0");
  return `${letter()}${letter()} ${digits()} ${digits()} ${digits()}`;
}

/** Only what differs from the first note, so links stay short. */
export function encodeNote(note: Note) {
  const entries = Object.entries(note).filter(
    ([key, value]) => value !== FIRST_NOTE[key as keyof Note],
  );
  return new URLSearchParams(
    entries.map(([key, value]) => [key, String(value)]),
  ).toString();
}

function readNumber(
  text: string | null,
  [min, max]: readonly [number, number],
  fallback: number,
) {
  return text && /^\d{1,10}$/.test(text)
    ? Math.min(max, Math.max(min, Number(text)))
    : fallback;
}

export function decodeNote(text: string): Note {
  const params = new URLSearchParams(text);
  const readText = (key: keyof typeof MAX_LENGTHS) =>
    (params.get(key) ?? FIRST_NOTE[key]).slice(0, MAX_LENGTHS[key]);
  const readShape = (key: keyof Pattern) =>
    readNumber(params.get(key), PATTERN_LIMITS[key], FIRST_NOTE[key]);
  return {
    bank: readText("bank"),
    value: readNumber(params.get("value"), [0, MAX_VALUE], FIRST_NOTE.value),
    unit: readText("unit"),
    secret: readText("secret"),
    face: FACES.find((face) => face === params.get("face")) ?? FIRST_NOTE.face,
    ink: readNumber(params.get("ink"), [0, INKS.length - 1], FIRST_NOTE.ink),
    petals: readShape("petals"),
    depth: readShape("depth"),
    weave: readShape("weave"),
    waves: readShape("waves"),
    plate: readNumber(params.get("plate"), [0, MAX_PLATE], FIRST_NOTE.plate),
  };
}
