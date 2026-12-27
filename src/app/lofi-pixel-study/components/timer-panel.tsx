import type { Timer, TimerMode } from "../hooks/use-timer";
import { formatTime } from "../lib/format-time";
import styles from "../styles.module.css";
import { PixelIcon } from "./pixel-icon";

const MODES: { mode: TimerMode; label: string }[] = [
  { mode: "focus", label: "Focus" },
  { mode: "break", label: "Break" },
];
const MINUTES_STEP = 5;
const MAX_MINUTES = 180;

type TimerPanelProps = {
  timer: Timer;
  minutes: number;
  onMinutesChange: (minutes: number) => void;
};

export function TimerPanel({
  timer,
  minutes,
  onMinutesChange,
}: TimerPanelProps) {
  const { mode, isRunning, hasStarted, finishedSessions } = timer;

  return (
    <section
      aria-label="Study timer"
      className={`${styles.box} ${styles.timer}`}
      data-in-use={hasStarted || finishedSessions > 0 || undefined}
    >
      <div role="group" aria-label="Timer mode" className={styles.modes}>
        {MODES.map((option) => (
          <button
            key={option.mode}
            type="button"
            aria-pressed={mode === option.mode}
            onClick={() => timer.reset(option.mode)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <p role="timer" className={styles.time}>
        {formatTime(timer.secondsLeft)}
      </p>

      <div className={styles.timerButtons}>
        <button type="button" onClick={timer.toggle} className={styles.primary}>
          {isRunning ? "Pause" : hasStarted ? "Resume" : "Start"}
        </button>
        {hasStarted ? (
          <button type="button" onClick={() => timer.reset()}>
            Reset
          </button>
        ) : (
          <>
            <button
              type="button"
              aria-label="Shorter"
              disabled={minutes <= MINUTES_STEP}
              onClick={() => onMinutesChange(minutes - MINUTES_STEP)}
            >
              -
            </button>
            <button
              type="button"
              aria-label="Longer"
              disabled={minutes >= MAX_MINUTES}
              onClick={() => onMinutesChange(minutes + MINUTES_STEP)}
            >
              +
            </button>
          </>
        )}
      </div>

      {finishedSessions > 0 && (
        <p
          role="img"
          aria-label={`Focus sessions finished: ${finishedSessions}`}
          className={styles.cups}
        >
          {Array.from({ length: finishedSessions }, (_, index) => (
            <PixelIcon key={index} name="cup" />
          ))}
        </p>
      )}
    </section>
  );
}
