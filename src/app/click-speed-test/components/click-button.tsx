import { REST_MS } from "../hooks/use-run";
import styles from "../styles.module.css";

const PULSE_COUNT = 10;

type ClickButtonProps = {
  /** What the button starts. */
  label: string;
  count: number;
  /** How full the ring is, from 0 to 1. */
  ring: number;
  isLow: boolean;
  heat: number;
  isRunning: boolean;
  onPress: (time: number) => void;
};

export function ClickButton({
  label,
  count,
  ring,
  isLow,
  heat,
  isRunning,
  onPress,
}: ClickButtonProps) {
  // Keyed by click, so each pulse plays to the end while new ones start.
  const pulses = Array.from(
    { length: Math.min(count, PULSE_COUNT) },
    (_, i) => count - i,
  );

  return (
    <button
      type="button"
      className={styles.button}
      data-running={isRunning || undefined}
      data-low={isLow || undefined}
      style={
        {
          "--heat": heat,
          "--ring": ring,
          "--rest": `${count > 0 ? REST_MS : 0}ms`,
        } as React.CSSProperties
      }
      // Counts presses, not releases, so that two thumbs can overlap.
      onPointerDown={(event) => {
        if (event.button === 0) onPress(event.timeStamp);
      }}
      // Without focus, letting go of the space bar can't count a second time.
      onMouseDown={(event) => event.preventDefault()}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => {
        const isFromKeyboard = event.detail === 0;
        if (isFromKeyboard) onPress(event.timeStamp);
      }}
      onKeyDown={(event) => {
        // Holding Enter down would click by itself.
        if (event.repeat) event.preventDefault();
      }}
    >
      {isRunning &&
        pulses.map((pulse) => (
          <span key={pulse} aria-hidden="true" className={styles.pulse} />
        ))}
      <svg aria-hidden="true" viewBox="0 0 100 100" className={styles.ring}>
        <circle cx="50" cy="50" r="48" />
        <circle cx="50" cy="50" r="48" pathLength="1" />
      </svg>

      {count === 0 ? (
        <span className={styles.start}>
          START
          <small>{label}</small>
        </span>
      ) : (
        <span className={styles.count}>
          {count}
          <small>{isRunning ? "clicks" : "Go again"}</small>
        </span>
      )}
    </button>
  );
}
