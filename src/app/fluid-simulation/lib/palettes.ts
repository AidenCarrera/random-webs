/** Five colors each, from still to fast. */
export const PALETTES = {
  Aurora: ["#8a0f7c", "#5a1ee0", "#1257f0", "#22b8f5", "#e8f4ff"],
  Rainbow: ["#f5123c", "#ff7a0a", "#f5dc1e", "#14dca0", "#b45aff"],
  Ocean: ["#0b2f8f", "#0a62dc", "#0aa8ff", "#2ceede", "#e6ffff"],
  Fire: ["#8c0a24", "#dc1e14", "#ff5a0a", "#ffaa1e", "#fff5c8"],
  Acid: ["#2c5a08", "#0a961e", "#14e650", "#28fad2", "#ebffd2"],
  Lavender: ["#96148a", "#7a24f0", "#4c3cff", "#6e96ff", "#f5e6ff"],
  Monochrome: ["#2c3448", "#505f7d", "#8296b4", "#bed2e6", "#ffffff"],
};

export type PaletteName = keyof typeof PALETTES;

export const PALETTE_NAMES = Object.keys(PALETTES) as PaletteName[];

export const toRgb = (hex: string) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
