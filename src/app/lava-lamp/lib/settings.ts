import { mixColors, PRESETS } from "./colors";
import { SHAPES } from "./shapes";

const STORAGE_KEY = "lava-lamp-settings";
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export const DEFAULT_SETTINGS = {
  shape: SHAPES[0].name,
  ...PRESETS.Ember,
  /** A percentage. */
  heat: 50,
  isHintOpen: true,
};

export type Settings = typeof DEFAULT_SETTINGS;

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    const isUsable =
      SHAPES.some(({ name }) => name === saved?.shape) &&
      [saved.wax, saved.liquid].every((color) => HEX_COLOR.test(color)) &&
      saved.heat >= 0 &&
      saved.heat <= 100;
    if (isUsable) return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    // Blocked or damaged storage starts over with the defaults.
  }
  return DEFAULT_SETTINGS;
}

export const createRandomLamp = () => ({
  ...mixColors(),
  // With less heat than this, the wax hardly leaves the bottom.
  heat: 25 + Math.round(Math.random() * 75),
});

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
