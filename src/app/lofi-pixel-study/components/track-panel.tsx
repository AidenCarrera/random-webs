import styles from "../styles.module.css";
import type { Track } from "./radio";

type TrackPanelProps = {
  tracks: Track[];
  current: Track;
  onPick: (track: Track) => void;
};

export function TrackPanel({ tracks, current, onPick }: TrackPanelProps) {
  return (
    <ol className={styles.tracks}>
      {tracks.map((track) => (
        <li key={track.src}>
          <button
            type="button"
            aria-current={track === current || undefined}
            onClick={() => onPick(track)}
          >
            <span>{track.title}</span>
            <span>{track.artist}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
