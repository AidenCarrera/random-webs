import { PALETTES, type PaletteName } from "./palettes";

const STORAGE_KEY = "fractal-explorer-settings";

export const DEFAULT_SETTINGS = {
  palette: "Neon" as PaletteName,
  // Percentages.
  relief: 60,
  darkness: 80,
  bands: 48,
  flow: 0,
  detail: 50,
  isHintOpen: true,
};

export type Settings = typeof DEFAULT_SETTINGS;

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    const settings: Settings = { ...DEFAULT_SETTINGS, ...saved };
    if (settings.palette in PALETTES) return settings;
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

/** What the renderer makes of the percentages. */
export const toStyle = (
  { palette, relief, darkness, bands, detail }: Settings,
  shift = 0,
) => ({
  palette,
  relief: relief / 100,
  darkness: darkness / 100,
  bands: 0.02 + (bands / 100) ** 2 * 0.3,
  detail: 0.4 + (detail / 100) * 1.4,
  shift,
});
