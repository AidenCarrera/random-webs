export const SHAPES = ["Circle", "Square", "Star", "Flower"] as const;

export const PALETTES = {
  Rainbow: ["#ff0000", "#ffff00", "#00ff00", "#00ffff", "#0000ff", "#ff00ff"],
  Neon: ["#5c2692", "#9e34d8", "#f00078", "#00f0ff"],
  Solar: ["#be3012", "#fc7e22", "#ffc800", "#ffffdc"],
  Ocean: ["#002864", "#0080a0", "#46dca0", "#c8fff0"],
  Forest: ["#38763c", "#ccb048", "#8c23a0", "#dcb4ff"],
  Candy: ["#ff5c9e", "#ffe3b8", "#5fe0cf", "#a98bff"],
  // Every line shares one color, which moves through the rainbow.
  Spectrum: ["#ff0000", "#ffff00", "#00ff00", "#00ffff", "#0000ff", "#ff00ff"],
};

export type Shape = (typeof SHAPES)[number];
export type PaletteName = keyof typeof PALETTES | "Custom";

export type Settings = {
  shape: Shape;
  palette: PaletteName;
  customColor: string;
  rings: number;
  /** With no arms the rings close up instead of spiraling. */
  arms: number;
  /** Negative numbers pull the lines inward. */
  spin: number;
};

export const RANGES = {
  rings: { min: 12, max: 180 },
  arms: { min: 0, max: 12 },
  spin: { min: -5, max: 5 },
};

export const DEFAULT_SETTINGS: Settings = {
  shape: "Circle",
  palette: "Rainbow",
  customColor: "#ffffff",
  rings: 90,
  arms: 1,
  spin: 2,
};

export const PALETTE_NAMES = Object.keys(PALETTES) as (keyof typeof PALETTES)[];

export const getColors = ({
  palette,
  customColor,
}: Pick<Settings, "palette" | "customColor">) =>
  palette === "Custom" ? [customColor] : PALETTES[palette];

const pick = <T>(items: readonly T[]) =>
  items[Math.floor(Math.random() * items.length)];

const pickBetween = (min: number, max: number) =>
  min + Math.floor(Math.random() * (max - min + 1));

/** Skips the extremes, which are fun to find but not to land on. */
export const shuffleSettings = () => ({
  shape: pick(SHAPES),
  palette: pick(PALETTE_NAMES),
  rings: pickBetween(24, 110),
  arms: pickBetween(0, 8),
  spin: pick([-5, -3, -2, 2, 3, 5]),
});
