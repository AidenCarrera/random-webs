import { STEPS_PER_BAR } from "../engine/timing.ts";
import type { Note } from "../lib/beat.ts";

const HEIGHT = 16;
const PITCHED_HEIGHT = 2.6;
/** An octave at least, so that small steps look small. */
const MIN_RANGE = 12;

type ClipPreviewProps = {
  notes: Note[];
  bars: number;
  /** Shows only this many bars of it, repeating if there are more. */
  length?: number;
  isPitched: boolean;
};

/** Draws bars as tall as they are loud, or thin notes at their pitch. */
function getPath(notes: Note[], isPitched: boolean, repeats: number[]) {
  const pitches = notes.map(({ pitch }) => pitch);
  const lowest = Math.min(...pitches);
  const range = Math.max(MIN_RANGE, Math.max(...pitches) - lowest);

  const drawNote = ({ at, length, pitch, velocity }: Note, start: number) => {
    const width = Math.max(0.6, length - 0.35);
    const height = isPitched ? PITCHED_HEIGHT : 2 + velocity * (HEIGHT - 2);
    const top = isPitched
      ? (HEIGHT - PITCHED_HEIGHT) * (1 - (pitch - lowest) / range)
      : HEIGHT - height;
    return `M${start + at} ${top}h${width}v${height}h-${width}z`;
  };
  return repeats
    .flatMap((start) => notes.map((note) => drawNote(note, start)))
    .join("");
}

/** A clip in miniature. */
export function ClipPreview({
  notes,
  bars,
  length = bars,
  isPitched,
}: ClipPreviewProps) {
  const steps = bars * STEPS_PER_BAR;
  const shown = notes.filter(({ at }) => at < steps);
  const repeats = Array.from(
    { length: Math.ceil(length / bars) },
    (_, index) => index * steps,
  );

  return (
    <svg
      viewBox={`0 0 ${length * STEPS_PER_BAR} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      fill="currentColor"
    >
      <path d={getPath(shown, isPitched, repeats)} />
    </svg>
  );
}
