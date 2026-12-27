/** Sizes for pictures and films, in CSS pixels. */
export const FRAMES = {
  wide: { width: 1440, height: 810 },
  square: { width: 1080, height: 1080 },
  tall: { width: 810, height: 1440 },
} as const;
export type FrameName = keyof typeof FRAMES;
