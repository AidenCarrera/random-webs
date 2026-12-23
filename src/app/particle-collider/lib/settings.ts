export const PALETTES = {
  Neon: [
    "#00ffff",
    "#ff00ff",
    "#ffff00",
    "#ffffff",
    "#00ff6a",
    "#ff8a00",
    "#ff2d55",
    "#3d7bff",
    "#a45bff",
  ],
  Ember: ["#ff2d00", "#ff6a00", "#ffa200", "#ffd166", "#ff4d6d", "#fff1d6"],
  Ocean: ["#00e5ff", "#00b3ff", "#2979ff", "#5b6cff", "#7af5e0", "#e6fbff"],
  Aurora: ["#00ff9d", "#00ffd5", "#8a5bff", "#d16bff", "#b6ff5c", "#e9ffe6"],
  Mono: ["#ffffff", "#c9c9d6", "#8f8fa3"],
};

export type PaletteName = keyof typeof PALETTES;

export const RANGES = {
  force: { min: 100, max: 10_000, step: 50 },
  count: { min: 50, max: 1000, step: 50 },
  swirl: { min: 0, max: 100, step: 5 },
  trails: { min: 0, max: 100, step: 5 },
  size: { min: 50, max: 300, step: 10 },
  reach: { min: 100, max: 1000, step: 50 },
  friction: { min: 0, max: 10, step: 0.5 },
};

const EXPERIMENTAL_MAX = { force: 100_000, count: 5000 };

/** Swirl, trails, size, and friction are percentages; reach is in pixels. */
export type Settings = {
  palette: PaletteName;
  swirl: number;
  trails: number;
  size: number;
  reach: number;
  friction: number;
  wrap: boolean;
  changingColors: boolean;
  experimentalForce: boolean;
  experimentalCount: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  palette: "Neon",
  swirl: 0,
  trails: 0,
  size: 100,
  reach: 400,
  friction: 2,
  wrap: false,
  changingColors: false,
  experimentalForce: false,
  experimentalCount: false,
};

/** The force and particle limits, which the experimental switches raise. */
export const getLimits = (settings: Settings) => ({
  force: settings.experimentalForce
    ? { ...RANGES.force, max: EXPERIMENTAL_MAX.force }
    : RANGES.force,
  count: settings.experimentalCount
    ? { ...RANGES.count, max: EXPERIMENTAL_MAX.count }
    : RANGES.count,
});
