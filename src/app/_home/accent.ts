// Tailwind 400-shade hex values, for mixing registry accents in CSS.
const HUE_HEX: Record<string, string> = {
  amber: "#fbbf24",
  blue: "#60a5fa",
  cyan: "#22d3ee",
  emerald: "#34d399",
  fuchsia: "#e879f9",
  green: "#4ade80",
  indigo: "#818cf8",
  lime: "#a3e635",
  neutral: "#a3a3a3",
  orange: "#fb923c",
  pink: "#f472b6",
  purple: "#c084fc",
  red: "#f87171",
  rose: "#fb7185",
  sky: "#38bdf8",
  slate: "#94a3b8",
  stone: "#a8a29e",
  teal: "#2dd4bf",
  violet: "#a78bfa",
  yellow: "#facc15",
  zinc: "#a1a1aa",
};

/** Color of an accent's middle gradient stop, such as `via-orange-300/75`. */
export function getAccentColor(accent: string) {
  const hue = accent.match(/via-([a-z]+)/)?.[1] ?? "";
  return HUE_HEX[hue] ?? "#e4e4e7";
}
