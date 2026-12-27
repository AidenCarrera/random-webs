export function formatDuration(ms: number) {
  if (ms >= 1) return `${ms.toFixed(2)} ms`;
  if (ms >= 0.001) return `${(ms * 1000).toFixed(2)} µs`;
  return `${Math.round(ms * 1_000_000)} ns`;
}

export const formatFactor = (factor: number) =>
  factor < 10 ? factor.toFixed(1) : String(Math.round(factor));

/** Such as "16 million". */
export const formatRough = (value: number) =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    compactDisplay: "long",
    maximumSignificantDigits: 2,
  }).format(value);

export const formatPlace = (place: number) =>
  `${place}${["th", "st", "nd", "rd"][place] ?? "th"}`;
