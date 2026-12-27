import type { Weather } from "./rooms";

const STORAGE_KEY = "lofi-pixel-study-preferences";

export const NO_ALARM = "None";

export const DEFAULT_SETTINGS = {
  roomId: "day-1",
  weather: "clear" as Weather,
  hasScanlines: true,
  volume: 0.5,
  isMuted: false,
  isRepeating: false,
  rain: 0.4,
  cafe: 0,
  vinyl: 0,
  alarm: "Beep Alarm",
  focusMinutes: 25,
  breakMinutes: 5,
};

export type Settings = typeof DEFAULT_SETTINGS;

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    const usable = Object.entries(DEFAULT_SETTINGS)
      .filter(([key, value]) => typeof saved[key] === typeof value)
      .map(([key]) => [key, saved[key]]);
    return { ...DEFAULT_SETTINGS, ...Object.fromEntries(usable) };
  } catch {
    // Blocked or damaged storage starts over with the defaults.
    return DEFAULT_SETTINGS;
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
