import { Color, MathUtils, Vector3 } from "three";

const { lerp, inverseLerp, clamp, degToRad } = MathUtils;

export const SANDS = {
  white: { name: "White sand", color: "#e9e2d4", isDark: false },
  golden: { name: "Golden sand", color: "#e3bd7e", isDark: false },
  matcha: { name: "Matcha", color: "#8fa85c", isDark: false },
  clay: { name: "Red clay", color: "#bd7152", isDark: true },
  black: { name: "Black sand", color: "#4a4a53", isDark: true },
};

export type SandName = keyof typeof SANDS;

export const WEATHERS = ["Clear", "Petals", "Rain", "Snow"] as const;
export type Weather = (typeof WEATHERS)[number];

/** How the garden looks, apart from what was made in it. */
export type Look = {
  sand: SandName;
  weather: Weather;
  /** From sunrise at 0, through noon and sunset, to deep night at 1. */
  hour: number;
};

export const DEFAULT_LOOK: Look = {
  sand: "white",
  weather: "Clear",
  hour: 0.22,
};

/** The sun is down here, and the moon takes over. */
const SUNSET = 0.8;

export const isNight = (hour: number) => hour > SUNSET - 0.02;

const HOUR_NAMES: [until: number, name: string][] = [
  [0.1, "Sunrise"],
  [0.36, "Morning"],
  [0.56, "Midday"],
  [0.74, "Evening"],
  [0.86, "Dusk"],
];

export const getHourName = (hour: number) =>
  HOUR_NAMES.find(([until]) => hour < until)?.[1] ?? "Night";

type LightKey = {
  hour: number;
  sun: string;
  strength: number;
  sky: string;
  /** Light from the sky, which also fills the shadows. */
  fill: number;
  lamps: number;
};

const LIGHT_KEYS: LightKey[] = [
  {
    hour: 0,
    sun: "#ff9f7a",
    strength: 2,
    sky: "#c3b3dc",
    fill: 1.5,
    lamps: 0.5,
  },
  {
    hour: 0.2,
    sun: "#ffdcae",
    strength: 3.9,
    sky: "#c4d6ec",
    fill: 1.55,
    lamps: 0,
  },
  {
    hour: 0.45,
    sun: "#fff3de",
    strength: 4.2,
    sky: "#c9def2",
    fill: 1.7,
    lamps: 0,
  },
  {
    hour: 0.68,
    sun: "#ff9d58",
    strength: 3.7,
    sky: "#b9b1d8",
    fill: 1.35,
    lamps: 0.25,
  },
  {
    hour: SUNSET,
    sun: "#ff6f5a",
    strength: 0,
    sky: "#7f79bd",
    fill: 1.15,
    lamps: 0.9,
  },
  {
    hour: 0.9,
    sun: "#a9c2ff",
    strength: 1.1,
    sky: "#4a5c9e",
    fill: 0.85,
    lamps: 1,
  },
  {
    hour: 1,
    sun: "#a9c2ff",
    strength: 1.45,
    sky: "#33447f",
    fill: 0.72,
    lamps: 1,
  },
];

function getDirection(hour: number) {
  const isMoon = hour > SUNSET;
  const day = hour / SUNSET;
  const height = isMoon
    ? lerp(38, 52, (hour - SUNSET) / (1 - SUNSET))
    : 13 + Math.sin(day * Math.PI) * 45;
  const turn = isMoon ? -35 : lerp(-78, 66, day);
  // The light always comes from behind the garden, so things throw their
  // shadows and grooves catch the light toward the viewer.
  return new Vector3().setFromSphericalCoords(
    1,
    degToRad(90 - height),
    degToRad(180 - turn),
  );
}

export function getLight(hour: number) {
  const to =
    LIGHT_KEYS.find((key, index) => index > 0 && key.hour > hour) ??
    LIGHT_KEYS.at(-1)!;
  const from = LIGHT_KEYS[LIGHT_KEYS.indexOf(to) - 1];
  const part = clamp(inverseLerp(from.hour, to.hour, hour), 0, 1);
  return {
    direction: getDirection(hour),
    sun: new Color(from.sun).lerp(new Color(to.sun), part),
    strength: lerp(from.strength, to.strength, part),
    sky: new Color(from.sky).lerp(new Color(to.sky), part),
    fill: lerp(from.fill, to.fill, part),
    lamps: lerp(from.lamps, to.lamps, part),
  };
}
