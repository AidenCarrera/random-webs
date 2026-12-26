import { FALL_SECONDS } from "./shaders";

/** How brightly the hole burns while it swallows something. */
export function getFlare(seconds: number) {
  const peak = FALL_SECONDS * 0.72;
  if (seconds < 1) return 0;
  return seconds < peak
    ? ((seconds - 1) / (peak - 1)) ** 2
    : Math.exp(-(seconds - peak) * 1.3);
}
