import { traceSpiral } from "../lib/outlines";
import styles from "../styles.module.css";

const DISC_SPIRAL = traceSpiral(3, 4);

type SliderProps = {
  label: string;
  value: number;
  range: { min: number; max: number };
  onChange: (value: number) => void;
  /** Where the colored part starts. */
  origin?: number;
  /** Turns per second for the disc, which otherwise rolls as it's dragged. */
  discSpeed?: number;
};

export function Slider({
  label,
  value,
  range: { min, max },
  onChange,
  origin = min,
  discSpeed = 0,
}: SliderProps) {
  const toPlace = (point: number) => (point - min) / (max - min);

  return (
    <div
      className={styles.slider}
      style={
        {
          "--place": toPlace(value),
          "--start": toPlace(Math.min(origin, value)),
          "--end": toPlace(Math.max(origin, value)),
        } as React.CSSProperties
      }
    >
      <span aria-hidden="true">{label}</span>
      <div>
        <div aria-hidden="true" className={styles.fill} />
        <svg
          aria-hidden="true"
          viewBox="-14 -14 28 28"
          className={styles.disc}
          style={
            discSpeed === 0
              ? undefined
              : {
                  animationDuration: `${1 / Math.abs(discSpeed)}s`,
                  animationDirection: discSpeed > 0 ? "reverse" : "normal",
                }
          }
          data-spinning={discSpeed !== 0 || undefined}
        >
          <circle r="14" />
          <path d={DISC_SPIRAL} />
        </svg>
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          value={value}
          onChange={(event) => onChange(event.target.valueAsNumber)}
        />
      </div>
      <span aria-hidden="true">{Math.round(value)}</span>
    </div>
  );
}
