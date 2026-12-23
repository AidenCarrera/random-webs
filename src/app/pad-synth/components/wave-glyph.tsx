import type { Waveform } from "../lib/sound";

/** One cycle of each waveform. */
const PATHS: Record<Waveform, string> = {
  sine: "M0 10 Q10 -6 20 10 T40 10",
  triangle: "M0 10 L10 2 L30 18 L40 10",
  square: "M0 10 V2 H20 V18 H40 V10",
  sawtooth: "M0 10 L20 2 V18 L40 10",
};

export function WaveGlyph({ waveform }: { waveform: Waveform }) {
  return (
    <svg
      viewBox="-2 0 44 20"
      aria-hidden="true"
      className="hidden h-2.5 w-5 shrink-0 sm:block"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[waveform]} />
    </svg>
  );
}
