import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eraser,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useRef } from "react";

import { useStudio } from "../hooks/use-studio.tsx";
import type { Track } from "../lib/beat.ts";
import { TRACK_COLORS } from "../lib/colors.ts";
import {
  changeClip,
  changeTrack,
  createId,
  duplicateTrack,
  MAX_TRACKS,
  moveTrack,
  removeTrack,
} from "../lib/edits.ts";
import styles from "./menu.module.css";

export function TrackMenu({ id, track }: { id: string; track: Track }) {
  const { beat, edit, pattern, selectTrack, setBrowsing } = useStudio();
  const menuRef = useRef<HTMLDivElement>(null);
  const index = beat.tracks.indexOf(track);

  const closeAfter = (action: () => void) => () => {
    menuRef.current?.hidePopover();
    action();
  };

  return (
    <div id={id} ref={menuRef} popover="auto" className={styles.menu}>
      <input
        aria-label="Track name"
        value={track.name}
        maxLength={24}
        onChange={(event) => {
          const name = event.target.value;
          edit(
            (old) => changeTrack(old, track.id, { name }),
            `name ${track.id}`,
          );
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") menuRef.current?.hidePopover();
        }}
      />
      <div role="group" aria-label="Color" className={styles.colors}>
        {TRACK_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Color ${TRACK_COLORS.indexOf(color) + 1}`}
            aria-pressed={color === track.color}
            style={{ background: color }}
            onClick={() => edit((old) => changeTrack(old, track.id, { color }))}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={closeAfter(() => {
          selectTrack(track.id);
          setBrowsing("swap");
        })}
      >
        <RefreshCw aria-hidden="true" />
        Swap sound
      </button>
      <button
        type="button"
        disabled={beat.tracks.length >= MAX_TRACKS}
        onClick={closeAfter(() => {
          const copyId = createId();
          edit((old) => duplicateTrack(old, track.id, copyId));
          selectTrack(copyId);
        })}
      >
        <Copy aria-hidden="true" />
        Duplicate
      </button>
      <button
        type="button"
        disabled={index === 0}
        onClick={() => edit((old) => moveTrack(old, track.id, index - 1))}
      >
        <ArrowUp aria-hidden="true" />
        Move up
      </button>
      <button
        type="button"
        disabled={index === beat.tracks.length - 1}
        onClick={() => edit((old) => moveTrack(old, track.id, index + 1))}
      >
        <ArrowDown aria-hidden="true" />
        Move down
      </button>
      <button
        type="button"
        onClick={closeAfter(() =>
          edit((old) => changeClip(old, pattern.id, track.id, () => [])),
        )}
      >
        <Eraser aria-hidden="true" />
        Clear steps
      </button>
      <button
        type="button"
        disabled={beat.tracks.length === 1}
        onClick={closeAfter(() => edit((old) => removeTrack(old, track.id)))}
      >
        <Trash2 aria-hidden="true" />
        Delete track
      </button>
    </div>
  );
}
