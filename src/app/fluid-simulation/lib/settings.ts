import { PALETTE_NAMES, PALETTES, type PaletteName } from "./palettes";

const STORAGE_KEY = "fluid-simulation-settings-v2";

export const LOOKS = ["Dust", "Silk", "Ink"] as const;
export type Look = (typeof LOOKS)[number];

/** How many times each stroke repeats around the center. */
export const SYMMETRIES = [1, 2, 3, 5, 8];

export const DEFAULT_SETTINGS = {
  palette: "Aurora" as PaletteName,
  look: "Dust" as Look,
  // Percentages.
  size: 35,
  force: 50,
  swirl: 40,
  particles: 67,
  symmetry: 1,
  isSelfStirring: false,
  isMusicOn: true,
  isHintOpen: true,
};

export type Settings = typeof DEFAULT_SETTINGS;

const pick = <T>(options: readonly T[]) =>
  options[Math.floor(Math.random() * options.length)];

/** Stays off the bottom, where a setting barely shows. */
const pickPercentage = () => 10 + Math.floor(Math.random() * 91);

/** Everything in the panel. The symmetry belongs to the tools, so it stays. */
export const getRandomSettings = (): Partial<Settings> => ({
  palette: pick(PALETTE_NAMES),
  look: pick(LOOKS),
  size: pickPercentage(),
  force: pickPercentage(),
  swirl: pickPercentage(),
  particles: pickPercentage(),
  isSelfStirring: pick([false, true]),
});

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    const usable = Object.entries(DEFAULT_SETTINGS)
      .filter(([key, value]) => typeof saved[key] === typeof value)
      .map(([key]) => [key, saved[key]]);
    const settings: Settings = {
      ...DEFAULT_SETTINGS,
      ...Object.fromEntries(usable),
    };
    const isKnown =
      settings.palette in PALETTES && LOOKS.includes(settings.look);
    if (isKnown) return settings;
  } catch {
    // Blocked or damaged storage starts over with the defaults.
  }
  return DEFAULT_SETTINGS;
}

const listeners = new Set<() => void>();
let current: Settings | undefined;

/** Kept outside React, so the server can render without the saved settings. */
export const settingsStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  get: () => (current ??= load()),
  update(change: Partial<Settings>) {
    current = { ...settingsStore.get(), ...change };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Storage can be full or blocked. The settings still work until a reload.
    }
    listeners.forEach((listener) => listener());
  },
};
