import { useRef } from "react";

import { getClipPattern, STEPS_PER_BAR } from "../engine/timing.ts";
import { useFrame } from "../hooks/use-frame.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import type { Track } from "../lib/beat.ts";
import { getPatternName } from "../lib/edits.ts";
import { isPitched } from "../lib/sounds.ts";
import { ClipPreview } from "./clip-preview.tsx";
import styles from "./jam.module.css";

export function JamHeads() {
  const { beat, live, pattern, selectPattern } = useStudio();

  const next = live.next && "scene" in live.next && live.next.scene.pattern;
  return (
    <div className={styles.grid}>
      {beat.patterns.map(({ id }) => (
        <button
          key={id}
          type="button"
          title="Play all of it"
          aria-label={`Play pattern ${getPatternName(beat, id)}`}
          aria-pressed={id === pattern.id}
          data-next={(next === id && next !== pattern.id) || undefined}
          className={styles.head}
          onClick={() => selectPattern(id)}
        >
          {getPatternName(beat, id)}
        </button>
      ))}
    </div>
  );
}

export function JamCells({ track }: { track: Track }) {
  const { beat, isPlaying, live, pattern, player, swaps, ...studio } =
    useStudio();
  const rowRef = useRef<HTMLDivElement>(null);
  const chosen = getClipPattern({ pattern: pattern.id, swaps }, track.id);
  const now =
    live.now && "scene" in live.now
      ? getClipPattern(live.now.scene, track.id)
      : null;

  // Clips of different lengths each go around at their own pace.
  useFrame(() => {
    const cell = rowRef.current?.querySelector<HTMLElement>("[data-loop]");
    if (!cell) return;
    const step = Math.max(0, player.getStep() - player.report.origin);
    const steps = Number(cell.dataset.loop) * STEPS_PER_BAR;
    cell.style.setProperty("--progress", String((step % steps) / steps));
  });

  return (
    <div ref={rowRef} className={styles.grid}>
      {beat.patterns.map(({ id, bars, clips }) => {
        const notes = clips[track.id] ?? [];
        const isWaiting = isPlaying && (chosen === id) !== (now === id);
        return (
          <button
            key={id}
            type="button"
            aria-label={`${track.name}, pattern ${getPatternName(beat, id)}`}
            aria-pressed={chosen === id}
            data-empty={notes.length === 0 || undefined}
            data-waiting={isWaiting || undefined}
            data-loop={now === id && isPlaying ? bars : undefined}
            className={styles.cell}
            onClick={() => studio.toggleClip(track.id, id)}
          >
            <ClipPreview
              notes={notes}
              bars={bars}
              isPitched={isPitched(studio.getSoundOf(track))}
            />
          </button>
        );
      })}
    </div>
  );
}
