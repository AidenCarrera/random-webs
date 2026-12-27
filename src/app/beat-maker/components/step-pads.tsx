import { useRef, useState } from "react";

import { STEPS_PER_BAR } from "../engine/timing.ts";
import { useFrame } from "../hooks/use-frame.ts";
import { useStepGesture } from "../hooks/use-step-gesture.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import { getStepNotes } from "../lib/edits.ts";
import styles from "./pads.module.css";

/** Sixteen big steps of one track, one row for each beat. */
export function StepPads() {
  const { getPlace, isPlaying, pattern, track } = useStudio();
  const gesture = useStepGesture({ hasTouch: true });
  const [bar, setBar] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const first = Math.min(bar, pattern.bars - 1) * STEPS_PER_BAR;

  useFrame(() => {
    const step = isPlaying ? Math.floor(getPlace().step) : -1;
    const marks = [step, `bar ${Math.floor(step / STEPS_PER_BAR)}`].map(String);
    for (const element of rootRef.current?.querySelectorAll<HTMLElement>(
      "[data-moment]",
    ) ?? []) {
      element.toggleAttribute(
        "data-now",
        marks.includes(element.dataset.moment!),
      );
    }
  });

  if (!track) return null;
  const notes = pattern.clips[track.id] ?? [];

  return (
    <div
      ref={rootRef}
      className={styles.pads}
      style={{ "--color": track.color } as React.CSSProperties}
    >
      {pattern.bars > 1 && (
        <div role="group" aria-label="Bar" className={styles.bars}>
          {Array.from({ length: pattern.bars }, (_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Bar ${index + 1}`}
              data-moment={`bar ${index}`}
              aria-pressed={index * STEPS_PER_BAR === first}
              onClick={() => setBar(index)}
            >
              {index + 1}
            </button>
          ))}
        </div>
      )}
      <div {...gesture} className={styles.grid}>
        {Array.from({ length: STEPS_PER_BAR }, (_, index) => {
          const [note] = getStepNotes(notes, first + index);
          return (
            <button
              key={index}
              type="button"
              aria-label={`${track.name}, step ${first + index + 1}`}
              aria-pressed={Boolean(note)}
              data-track={track.id}
              data-step={first + index}
              data-moment={first + index}
              className={styles.step}
              style={{ "--velocity": note?.velocity } as React.CSSProperties}
              onContextMenu={(event) => event.preventDefault()}
            >
              <span>
                {index % 4 === 0 && index / 4 + 1}
                {note && note.roll > 1 && ` ×${note.roll}`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
