/** Five colors each, which repeat outward from the edge of the set. */
export const PALETTES = {
  Neon: ["#03030f", "#290a50", "#6a0dad", "#f00078", "#00f0ff"],
  Solar: ["#020004", "#780000", "#f03c00", "#ffc800", "#ffffdc"],
  Forest: ["#020a08", "#0f3c19", "#a08c28", "#8c23a0", "#dcb4ff"],
  Ocean: ["#000514", "#002864", "#0080a0", "#46dca0", "#c8fff0"],
  Spectrum: ["#ff1a1a", "#ffd500", "#12e04c", "#0a8cff", "#b414ff"],
  Monochrome: ["#000000", "#1e1e1e", "#6e6e6e", "#e6e6e6", "#ffffff"],
};

export type PaletteName = keyof typeof PALETTES;

export const PALETTE_NAMES = Object.keys(PALETTES) as PaletteName[];

export const toRgb = (hex: string) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
