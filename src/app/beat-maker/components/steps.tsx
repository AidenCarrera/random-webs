import { STEPS_PER_BAR, STEPS_PER_BEAT } from "../engine/timing.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import type { Note, Track } from "../lib/beat.ts";
import { getStepNotes } from "../lib/edits.ts";
import { isPitched } from "../lib/sounds.ts";
import styles from "./steps.module.css";

export function StepNumbers() {
  const { pattern } = useStudio();
  const beats = (pattern.bars * STEPS_PER_BAR) / STEPS_PER_BEAT;

  return (
    <div className={styles.numbers} aria-hidden="true">
      {Array.from({ length: beats }, (_, beat) => (
        <span key={beat}>
          {beat % 4 === 0
            ? beat / 4 + 1
            : `${Math.floor(beat / 4) + 1}.${(beat % 4) + 1}`}
        </span>
      ))}
    </div>
  );
}

/** Where a note sits in its row: as tall as it is loud, or at its pitch. */
function getNoteStyle(note: Note, steps: number, pitches: number[] | null) {
  const style: React.CSSProperties & Record<`--${string}`, number> = {
    left: `${(note.at / steps) * 100}%`,
    width: `${(Math.min(note.length, steps - note.at) / steps) * 100}%`,
    "--velocity": note.velocity,
    "--roll": note.roll,
    "--chance": note.chance,
  };
  if (pitches) {
    const lowest = Math.min(...pitches);
    const range = Math.max(7, Math.max(...pitches) - lowest);
    style["--height"] = (note.pitch - lowest) / range;
  }
  return style;
}

export function StepCells({ track }: { track: Track }) {
  const { pattern, getSoundOf } = useStudio();
  const steps = pattern.bars * STEPS_PER_BAR;
  const notes = (pattern.clips[track.id] ?? []).filter(({ at }) => at < steps);
  const hasPitches = isPitched(getSoundOf(track)) || track.chops.length > 0;
  const pitches = hasPitches ? notes.map(({ pitch }) => pitch) : null;

  return (
    <div className={styles.cells}>
      {Array.from({ length: steps }, (_, step) => (
        <button
          key={step}
          type="button"
          // The arrow keys get to the rest.
          tabIndex={step === 0 ? 0 : -1}
          aria-label={`${track.name}, step ${step + 1}`}
          aria-pressed={getStepNotes(notes, step).length > 0}
          data-track={track.id}
          data-step={step}
        />
      ))}
      <div aria-hidden="true" className={styles.notes}>
        {notes.map((note) => (
          <span
            key={note.id}
            data-at={Math.round(note.at)}
            data-pitched={hasPitches || undefined}
            style={getNoteStyle(note, steps, pitches)}
          />
        ))}
      </div>
    </div>
  );
}
