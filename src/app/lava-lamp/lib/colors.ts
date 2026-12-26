export type Colors = { wax: string; liquid: string };

export const PRESETS: Record<string, Colors> = {
  Ember: { wax: "#ff5a30", liquid: "#6b1430" },
  Lagoon: { wax: "#2ff0c4", liquid: "#0a4a86" },
  Orchid: { wax: "#d470ff", liquid: "#3c1896" },
  Honey: { wax: "#ffb52e", liquid: "#7a3a08" },
  Nebula: { wax: "#ff4fa0", liquid: "#1c2cc0" },
  Reactor: { wax: "#9dff3c", liquid: "#5a1ea0" },
};

/** Light adds up properly only in linear color. */
export const toLinear = (hex: string) =>
  [1, 3, 5].map(
    (start) => (parseInt(hex.slice(start, start + 2), 16) / 255) ** 2.2,
  );

export function getLuminance(hex: string) {
  const [red, green, blue] = toLinear(hex);
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

/** Hue in degrees, the rest from 0 to 1. Color inputs only take hex. */
function hslToHex(hue: number, saturation: number, lightness: number) {
  const reach = saturation * Math.min(lightness, 1 - lightness);
  const channels = [0, 8, 4].map((offset) => {
    const k = (offset + hue / 30) % 12;
    const value = lightness - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

/** Bright wax in a deep liquid of another hue. */
export function mixColors(): Colors {
  const hue = Math.random() * 360;
  const wax = hslToHex(hue, 1, 0.55 + Math.random() * 0.15);
  const liquid = hslToHex(
    hue + 40 + Math.random() * 280,
    0.6 + Math.random() * 0.3,
    0.2 + Math.random() * 0.15,
  );
  // Some pairs, like blue in olive, are too close in brightness to tell apart.
  const isClear = getLuminance(wax) > getLuminance(liquid) * 4;
  return isClear ? { wax, liquid } : mixColors();
}
