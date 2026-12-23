import { readStorage, writeStorage } from "./storage";

export const TEXTURES = ["pattern", "linen"] as const;
export const SWATCHES = [
  { name: "Tan", color: "#dccbb4" },
  { name: "Sage", color: "#bccab0" },
  { name: "Sky", color: "#b4cad8" },
  { name: "Rose", color: "#e2c3bf" },
  { name: "Slate", color: "#48525c" },
];

export type Background = {
  color: string;
  texture: (typeof TEXTURES)[number];
};

const STORAGE_KEY = "random-webs:sticky-notes:background:v1";

export function loadBackground(): Background {
  const saved = readStorage(STORAGE_KEY) as Partial<Background> | undefined;
  const color = String(saved?.color);

  return {
    color: /^#[0-9a-f]{6}$/i.test(color) ? color : SWATCHES[0].color,
    texture: TEXTURES.find((name) => name === saved?.texture) ?? "pattern",
  };
}

export const saveBackground = (background: Background) =>
  writeStorage(STORAGE_KEY, background);
