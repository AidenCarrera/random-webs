import { Plus } from "lucide-react";
import { useRef } from "react";

import { STEPS_PER_BAR } from "../engine/timing.ts";
import { useStepGesture } from "../hooks/use-step-gesture.ts";
import { useStruckNotes } from "../hooks/use-struck-notes.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import { MAX_TRACKS } from "../lib/edits.ts";
import { JamCells, JamHeads } from "./jam.tsx";
import { Playhead } from "./playhead.tsx";
import { RackBar } from "./rack-bar.tsx";
import styles from "./rack.module.css";
import { SongCells, SongHeads } from "./song.tsx";
import { StepCells, StepNumbers } from "./steps.tsx";
import { TrackHeader } from "./track-header.tsx";

const CONTENT = {
  Steps: { Heads: StepNumbers, Cells: StepCells },
  Jam: { Heads: JamHeads, Cells: JamCells },
  Song: { Heads: SongHeads, Cells: SongCells },
};

/** One row for each track. The view decides what is in it. */
export function Rack({ dropPlace }: { dropPlace: string | null }) {
  const { beat, view, pattern, track: selected, setBrowsing } = useStudio();
  const gesture = useStepGesture({ hasTouch: false });
  const lanesRef = useRef<HTMLDivElement>(null);
  useStruckNotes(lanesRef);
  const { Heads, Cells } = CONTENT[view];
  const columns = {
    Steps: pattern.bars * STEPS_PER_BAR,
    Jam: beat.patterns.length,
    Song: beat.song.reduce((bars, section) => bars + section.bars, 0),
  }[view];

  return (
    <section aria-label="Tracks" data-rack className={styles.rack}>
      <RackBar />
      <div data-scroller className={styles.scroller}>
        <div
          {...(view === "Steps" && gesture)}
          ref={lanesRef}
          className={styles.lanes}
          data-view={view}
          style={
            {
              "--columns": columns,
              "--tracks": beat.tracks.length,
            } as React.CSSProperties
          }
        >
          <div className={styles.heads}>
            <div className={styles.corner} />
            <Heads />
          </div>
          {beat.tracks.map((track) => (
            <div
              key={track.id}
              className={styles.row}
              data-row={track.id}
              data-drop={dropPlace === track.id || undefined}
              data-selected={track === selected || undefined}
              data-muted={track.isMuted || undefined}
              style={{ "--color": track.color } as React.CSSProperties}
            >
              <TrackHeader track={track} />
              <Cells track={track} />
            </div>
          ))}
          {view !== "Jam" && <Playhead />}
        </div>
        {view === "Song" && beat.song.length === 0 && (
          <p className={styles.empty}>
            Your song is empty. Add a pattern from the bar above.
          </p>
        )}
        {beat.tracks.length < MAX_TRACKS && (
          <button
            type="button"
            className={styles.add}
            data-drop={dropPlace === "new" || undefined}
            onClick={() => setBrowsing("add")}
          >
            <Plus aria-hidden="true" />
            Add a sound
          </button>
        )}
      </div>
    </section>
  );
}
