/** Character sets run from dark to light. Words repeats the visitor's text. */
export const CHARACTER_SETS = {
  Classic: " _.,-=+:;cba!?0123456789$W#@Ñ",
  Blocks: " ░▒▓█",
  Dots: " ·•●",
  Words: null,
} as const;

export type CharacterSet = keyof typeof CHARACTER_SETS;

export type Settings = {
  characters: CharacterSet;
  words: string;
  color: string;
  usesPhotoColors: boolean;
  isInverted: boolean;
  brightness: number;
  contrast: number;
};

export const DEFAULT_WORDS = "ASCII VISION ";

export const DEFAULT_SETTINGS: Settings = {
  characters: "Classic",
  words: DEFAULT_WORDS,
  color: "#00ff00",
  usesPhotoColors: false,
  isInverted: false,
  brightness: 0,
  contrast: 1,
};

export const COLUMN_RANGE = { min: 40, max: 240 };

/** Width of a character cell relative to its height. */
const CELL_ASPECT = 0.6;
const DEFAULT_CELL_WIDTH = 7;
/** Darker cells stay blank, so Words keeps the outline of the picture. */
const BLANK_BELOW = 0.06;

export type Size = { width: number; height: number };

/** Fits a picture into the stage and divides it into character cells. */
export function getGrid(
  stage: Size,
  aspect: number,
  chosenColumns: number | null,
) {
  const width = Math.min(stage.width, stage.height * aspect);
  const height = width / aspect;
  const { min, max } = COLUMN_RANGE;
  const columns =
    chosenColumns ??
    Math.min(max, Math.max(min, Math.round(width / DEFAULT_CELL_WIDTH)));
  const rows = Math.max(1, Math.round((columns / aspect) * CELL_ASPECT));
  return { width, height, columns, rows };
}

/** Brightness from 0 to 1 of an RGB color, after the picture controls. */
export function getLight(
  red: number,
  green: number,
  blue: number,
  { brightness, contrast, isInverted }: Settings,
) {
  const luma = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  const light = (luma - 0.5) * contrast + 0.5 + brightness;
  const clamped = Math.min(1, Math.max(0, light));
  return isInverted ? 1 - clamped : clamped;
}

export function getCharacters({ characters, words }: Settings) {
  return [
    ...(CHARACTER_SETS[characters] ?? (words.trim() ? words : DEFAULT_WORDS)),
  ];
}

export function pickCharacter(
  light: number,
  cell: number,
  characters: string[],
  isRepeating: boolean,
) {
  if (light < BLANK_BELOW) return " ";
  if (isRepeating) return characters[cell % characters.length];
  return characters[
    Math.min(characters.length - 1, Math.floor(light * characters.length))
  ];
}

export function parseHex(color: string) {
  const value = Number.parseInt(color.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255] as const;
}
