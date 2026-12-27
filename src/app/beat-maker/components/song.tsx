import { getClipPattern } from "../engine/timing.ts";
import { useReport } from "../hooks/use-report.ts";
import { useSectionDrag } from "../hooks/use-section-drag.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import type { Track } from "../lib/beat.ts";
import {
  changeSection,
  getClip,
  getPatternName,
  toggleSwap,
} from "../lib/edits.ts";
import { isPitched } from "../lib/sounds.ts";
import { ClipPreview } from "./clip-preview.tsx";
import styles from "./song.module.css";

export function SongHeads() {
  const { beat, isPlaying, live, player, section: selected } = useStudio();
  const drag = useSectionDrag();
  const playing = useReport(player, (report) => report.section);
  const next = live.next && "section" in live.next ? live.next.section : null;

  return (
    <div {...drag} className={styles.grid}>
      {beat.song.map((section, index) => (
        <button
          key={section.id}
          type="button"
          aria-label={`Section ${index + 1}, pattern ${getPatternName(beat, section.pattern)}, ${section.bars} bars`}
          aria-pressed={section === selected}
          data-section={section.id}
          data-playing={(isPlaying && playing === index) || undefined}
          data-next={next === index || undefined}
          className={styles.head}
          style={{ gridColumn: `span ${section.bars}` }}
        >
          <b>{getPatternName(beat, section.pattern)}</b>
          <span>{section.bars}</span>
          <i data-edge aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

export function SongCells({ track }: { track: Track }) {
  const { beat, edit, getSoundOf, section: selected } = useStudio();

  return (
    <div className={styles.grid}>
      {beat.song.map((section, index) => {
        const clip = getClip(beat, section, track.id);
        const isOn = getClipPattern(section, track.id) !== null;
        return (
          <button
            key={section.id}
            type="button"
            aria-label={`${track.name} in section ${index + 1}`}
            aria-pressed={isOn}
            data-selected={section === selected || undefined}
            className={styles.cell}
            style={{ gridColumn: `span ${section.bars}` }}
            onClick={() =>
              edit((old) =>
                changeSection(old, section.id, toggleSwap(section, track.id)),
              )
            }
          >
            {clip && (
              <ClipPreview
                notes={clip.notes}
                bars={clip.pattern.bars}
                length={section.bars}
                isPitched={isPitched(getSoundOf(track))}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
