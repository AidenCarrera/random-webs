import { useRef } from "react";

import styles from "../styles.module.css";

/** How far to drag for the whole range. */
const DRAG_PIXELS = 160;
const SWEEP_DEGREES = 270;

type KnobProps = {
  label: string;
  value: number;
  unit: string;
  range: { min: number; max: number; step: number };
  onChange: (value: number) => void;
  className: string;
};

export function Knob({
  label,
  value,
  unit,
  range,
  onChange,
  className,
}: KnobProps) {
  const drag = useRef<{ position: number; value: number }>(null);
  const { min, max, step } = range;
  const angle = ((value - min) / (max - min) - 0.5) * SWEEP_DEGREES;

  // Up and right both turn it up.
  const getPosition = (event: React.PointerEvent) =>
    event.clientX - event.clientY;

  return (
    <label className={`${styles.knob} ${className}`}>
      <span
        className={styles.dial}
        style={{ rotate: `${angle}deg` }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { position: getPosition(event), value };
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const moved = getPosition(event) - drag.current.position;
          const next = drag.current.value + (moved / DRAG_PIXELS) * (max - min);
          const rounded = Math.round(next / step) * step;
          onChange(Math.min(max, Math.max(min, rounded)));
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      />
      <input
        type="range"
        {...range}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        aria-label={label}
        aria-valuetext={`${value} ${unit}`}
        className="sr-only"
      />
      <span className={styles.reading}>
        {label}
        <br />
        {value} {unit}
      </span>
    </label>
  );
}
