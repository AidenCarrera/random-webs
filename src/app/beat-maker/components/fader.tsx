import { useDragValue } from "../hooks/use-drag-value.ts";
import styles from "./fader.module.css";

const MAX_LEVEL = 1.25;

type FaderProps = {
  label: string;
  value: number;
  /** Whose meter runs inside the fader. */
  meter: string;
  onChange: (value: number) => void;
};

/** In decibels, the way mixers count. */
function formatLevel(value: number) {
  if (value < 0.001) return "-∞";
  return (20 * Math.log10(value)).toFixed(1).replace("-0.0", "0.0");
}

/** A level with its own meter in the slot. */
export function Fader({ label, value, meter, onChange }: FaderProps) {
  // Squared, so the loud half gets most of the travel.
  const position = Math.sqrt(value / MAX_LEVEL);
  const drag = useDragValue({
    value: position,
    min: 0,
    max: 1,
    initial: Math.sqrt(0.8 / MAX_LEVEL),
    pixels: 130,
    onChange: (next) => onChange(next ** 2 * MAX_LEVEL),
  });

  return (
    <div
      {...drag}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={position}
      aria-valuetext={`${formatLevel(value)} decibels`}
      className={styles.fader}
      style={{ "--position": position } as React.CSSProperties}
    >
      <div className={styles.slot}>
        <div className={styles.meter} data-level={meter} />
      </div>
      <div className={styles.handle} />
      <output aria-hidden="true">{formatLevel(value)}</output>
    </div>
  );
}
