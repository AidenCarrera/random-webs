import { Dices, Ellipsis } from "lucide-react";
import { useId } from "react";

import { useStudio } from "../hooks/use-studio.tsx";
import type { Track } from "../lib/beat.ts";
import { rollClip } from "../lib/dice.ts";
import { changeClip, changeTrack, getHomePitch } from "../lib/edits.ts";
import { TrackMenu } from "./track-menu.tsx";
import styles from "./rack.module.css";

/** The left end of a row, which stays put while the rest changes. */
export function TrackHeader({ track }: { track: Track }) {
  const studio = useStudio();
  const { beat, edit, player, pattern, view } = studio;
  const menuId = useId();
  const sound = studio.getSoundOf(track);
  const isSelected = studio.track?.id === track.id;

  return (
    <div className={styles.header} data-muted={track.isMuted || undefined}>
      <button
        type="button"
        aria-label={`Play ${track.name}`}
        className={styles.hit}
        data-level={track.id}
        onPointerDown={() => {
          studio.selectTrack(track.id);
          player.press(track.id, getHomePitch(sound, beat), 1);
        }}
        onPointerUp={() => player.release(track.id, getHomePitch(sound, beat))}
        onClick={(event) => {
          if (event.detail > 0) return;
          player.press(track.id, getHomePitch(sound, beat), 1);
          player.release(track.id, getHomePitch(sound, beat));
        }}
      />
      <button
        type="button"
        aria-pressed={isSelected}
        className={styles.name}
        onClick={() => studio.selectTrack(track.id)}
      >
        <span>{track.name}</span>
        {sound.name !== track.name && <small>{sound.name}</small>}
      </button>
      <div className={styles.switches}>
        {view === "Steps" && (
          <button
            type="button"
            title="Roll the dice for a new idea"
            aria-label={`Roll the dice for ${track.name}`}
            className={styles.dice}
            onClick={() => {
              studio.selectTrack(track.id);
              edit((old) =>
                changeClip(old, pattern.id, track.id, () =>
                  rollClip({ beat: old, track, sound, bars: pattern.bars }),
                ),
              );
            }}
          >
            <Dices aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          title="Mute"
          aria-label={`Mute ${track.name}`}
          aria-pressed={track.isMuted}
          onClick={() =>
            edit((old) =>
              changeTrack(old, track.id, { isMuted: !track.isMuted }),
            )
          }
        >
          M
        </button>
        <button
          type="button"
          title="Solo"
          aria-label={`Solo ${track.name}`}
          aria-pressed={track.isSoloed}
          onClick={() =>
            edit((old) =>
              changeTrack(old, track.id, { isSoloed: !track.isSoloed }),
            )
          }
        >
          S
        </button>
        <button
          type="button"
          aria-label={`More for ${track.name}`}
          popoverTarget={menuId}
          className={styles.more}
        >
          <Ellipsis aria-hidden="true" />
        </button>
      </div>
      <TrackMenu id={menuId} track={track} />
    </div>
  );
}
