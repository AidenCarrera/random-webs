import { Pause, Play, StepForward } from "lucide-react";

import styles from "../styles.module.css";

/** Generations per second. */
export const RATES = [1, 2, 4, 8, 15, 30, 60];

type TransportProps = {
  isPlaying: boolean;
  onPlayingChange: (isPlaying: boolean) => void;
  onStep: () => void;
  /** An index into RATES. */
  speed: number;
  onSpeedChange: (speed: number) => void;
  /** More buttons. */
  children: React.ReactNode;
};

export function Transport({
  isPlaying,
  onPlayingChange,
  onStep,
  speed,
  onSpeedChange,
  children,
}: TransportProps) {
  return (
    <div role="toolbar" aria-label="Time" className={styles.dock}>
      <button
        type="button"
        title={isPlaying ? "Pause (Space)" : "Play (Space)"}
        aria-label={isPlaying ? "Pause" : "Play"}
        onClick={() => onPlayingChange(!isPlaying)}
        className={styles.play}
      >
        {isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      </button>
      <button type="button" title="Step (N)" aria-label="Step" onClick={onStep}>
        <StepForward aria-hidden="true" />
      </button>
      <input
        type="range"
        aria-label="Speed"
        aria-valuetext={`${RATES[speed]} generations per second`}
        title={`${RATES[speed]} generations per second`}
        min={0}
        max={RATES.length - 1}
        value={speed}
        onChange={(event) => onSpeedChange(event.target.valueAsNumber)}
        style={
          {
            "--cells": RATES.length,
            "--filled": speed + 1,
          } as React.CSSProperties
        }
      />
      {children}
    </div>
  );
}
