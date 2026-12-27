export type Colors = {
  walls: string;
  /** The floor near the start. */
  start: string;
  /** The floor furthest from it. */
  end: string;
};

export const SCHEMES: Record<string, Colors> = {
  Lagoon: { walls: "#264a2e", start: "#e8f0a4", end: "#5b8fd4" },
  Sunset: { walls: "#264a2e", start: "#ffe28c", end: "#8b5cf6" },
  Clay: { walls: "#6e3325", start: "#ffe3b0", end: "#e0685a" },
  Dusk: { walls: "#24406e", start: "#ffdbe0", end: "#6f92f0" },
  Night: { walls: "#a9b8ff", start: "#33428c", end: "#b8428f" },
};

const SHADES = 64;

/** Walls this light need a dark floor and page to stand out from. */
export function isLight(color: string) {
  const [red, green, blue] = [1, 3, 5].map(
    (start) => (parseInt(color.slice(start, start + 2), 16) / 255) ** 2.2,
  );
  return 0.21 * red + 0.72 * green + 0.07 * blue > 0.25;
}

export const getFloor = (walls: string) =>
  `oklch(from ${walls} ${isLight(walls) ? 0.23 : 0.99} min(c, 0.02) h)`;

/** The floor at a depth from 0 to 1, going around the color wheel. */
export function tintFloor(
  { walls, start, end }: Colors,
  depth: number,
  strength: number,
) {
  const share = (Math.round(depth * SHADES) / SHADES) * 100;
  const color = `color-mix(in oklch, ${start}, ${end} ${share}%)`;
  return `color-mix(in srgb, ${getFloor(walls)}, ${color} ${strength * 100}%)`;
}

export const toStyle = ({ walls, start, end }: Colors) =>
  ({
    "--hedge": walls,
    "--floor": getFloor(walls),
    "--start": start,
    "--end-color": end,
    "--depths": `linear-gradient(90deg in oklch, ${start}, ${end})`,
  }) as React.CSSProperties;

const STORAGE_KEY = "labyrinth-colors";
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function load(): Colors {
  try {
    const { walls, start, end } = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "{}",
    );
    if ([walls, start, end].every((color) => HEX_COLOR.test(color))) {
      return { walls, start, end };
    }
  } catch {
    // Blocked or damaged storage starts over with the defaults.
  }
  return SCHEMES.Lagoon;
}

const listeners = new Set<() => void>();
let current: Colors | undefined;

/** Kept outside React, so the server can render without the saved colors. */
export const colorStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  get: () => (current ??= load()),
  update(change: Partial<Colors>) {
    current = { ...colorStore.get(), ...change };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Storage can be full or blocked. The colors still work until a reload.
    }
    listeners.forEach((listener) => listener());
  },
};
