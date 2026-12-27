import { isTouchDevice } from "@/lib/touch";

import { PARAMETERS, PRESETS, type Rules } from "./rules";

const STORAGE_KEY = "boids-simulator-settings";

export const COLORINGS = ["Mixed", "Direction", "Speed"] as const;
export type Coloring = (typeof COLORINGS)[number];

/** Phones can't move as many. */
export const TOUCH_MAX_COUNT = 1500;
const TOUCH_COUNT = 600;

export const DEFAULT_SETTINGS = {
  rules: PRESETS.Balanced,
  coloring: "Mixed" as Coloring,
  hasTrails: false,
  hasBounce: false,
  hasHawk: false,
  isSplitByColor: false,
  hasStats: false,
};

export type Settings = typeof DEFAULT_SETTINGS;

/** Null unless every rule is there and in range. */
function parseRules(saved: Partial<Rules>): Rules | null {
  const isUsable = PARAMETERS.every(({ key, min, max }) => {
    const value = saved?.[key];
    return typeof value === "number" && value >= min && value <= max;
  });
  if (!isUsable || saved.minSpeed! > saved.maxSpeed!) return null;
  return saved as Rules;
}

function load(): Settings {
  const defaults = isTouchDevice()
    ? {
        ...DEFAULT_SETTINGS,
        rules: { ...PRESETS.Balanced, count: TOUCH_COUNT },
      }
    : DEFAULT_SETTINGS;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    const switches = Object.entries(DEFAULT_SETTINGS)
      .filter(([, value]) => typeof value === "boolean")
      .map(([key]) => [key, saved[key] === true]);
    return {
      ...defaults,
      ...Object.fromEntries(switches),
      rules: parseRules(saved.rules) ?? defaults.rules,
      coloring: COLORINGS.includes(saved.coloring) ? saved.coloring : "Mixed",
    };
  } catch {
    // Blocked or damaged storage starts over with the defaults.
    return defaults;
  }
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
