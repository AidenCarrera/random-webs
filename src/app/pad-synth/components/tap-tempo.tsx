import { Activity } from "lucide-react";
import { useState } from "react";

import { RANGES } from "../lib/sound";
import styles from "../styles.module.css";

// A longer pause starts a new count.
const MAX_GAP_MS = 2000;
// Averaging a few taps evens out shaky timing, while still following changes.
const MAX_TAPS = 6;

type TapTempoProps = {
  tempo: number;
  onChange: (tempo: number) => void;
};

/** Sets the tempo from how fast it is tapped, and shows it for a moment. */
export function TapTempo({ tempo, onChange }: TapTempoProps) {
  const [taps, setTaps] = useState<number[]>([]);
  const lastTap = taps.at(-1);

  const tap = ({ timeStamp }: React.SyntheticEvent) => {
    const isNewCount =
      lastTap === undefined || timeStamp - lastTap > MAX_GAP_MS;
    const next = isNewCount
      ? [timeStamp]
      : [...taps, timeStamp].slice(-MAX_TAPS);
    setTaps(next);
    if (next.length === 1) return;

    const beatMs = (timeStamp - next[0]) / (next.length - 1);
    const { min, max } = RANGES.tempo;
    onChange(Math.min(max, Math.max(min, Math.round(60_000 / beatMs))));
  };

  return (
    <button
      type="button"
      aria-label="Tap tempo"
      title={`Tap tempo (${tempo} BPM)`}
      className={`${styles.round} ${styles.tapTempo}`}
      onPointerDown={(event) => {
        if (event.button === 0) tap(event);
      }}
      onClick={(event) => {
        // Pointers were already counted, so this is the keyboard.
        if (event.detail === 0) tap(event);
      }}
    >
      {lastTap === undefined ? (
        <Activity className="size-5" />
      ) : (
        // A new key restarts the animations on every tap.
        <span key={lastTap}>
          <Activity className="size-5" />
          <output>{tempo}</output>
        </span>
      )}
    </button>
  );
}
