import { useState } from "react";

import { useDragValue } from "../hooks/use-drag-value.ts";
import styles from "./knob.module.css";

const TURN_DEGREES = 270;

type KnobProps = {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  initial?: number;
  format?: (value: number) => string;
  onChange: (value: number) => void;
};

const toPercent = (value: number) => `${Math.round(value * 100)}%`;

export function Knob({
  label,
  value,
  min = 0,
  max = 1,
  step,
  initial = 0,
  format = toPercent,
  onChange,
}: KnobProps) {
  const drag = useDragValue({
    value,
    min,
    max,
    step,
    initial,
    pixels: 150,
    onChange,
  });
  const [isActive, setIsActive] = useState(false);
  const toTurn = (amount: number) => (amount - min) / (max - min);
  // A knob with a middle fills up from there.
  const rest = min < 0 ? toTurn(0) : 0;
  const turn = toTurn(value);

  return (
    <div
      {...drag}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={format(value)}
      title="Drag up or down. Double-click to reset."
      className={styles.knob}
      onPointerEnter={() => setIsActive(true)}
      onPointerLeave={() => setIsActive(false)}
    >
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle
          cx="20"
          cy="20"
          r="17"
          pathLength="360"
          className={styles.track}
        />
        <circle
          cx="20"
          cy="20"
          r="17"
          pathLength="360"
          className={styles.fill}
          strokeDasharray={`${Math.abs(turn - rest) * TURN_DEGREES} 360`}
          strokeDashoffset={-Math.min(turn, rest) * TURN_DEGREES}
        />
        <circle cx="20" cy="20" r="12" className={styles.cap} />
        <line
          x1="20"
          y1="10"
          x2="20"
          y2="15"
          className={styles.mark}
          transform={`rotate(${(turn - 0.5) * TURN_DEGREES} 20 20)`}
        />
      </svg>
      <span aria-hidden="true">{isActive ? format(value) : label}</span>
    </div>
  );
}
