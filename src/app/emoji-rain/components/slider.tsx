import styles from "../styles.module.css";

type SliderProps = {
  label: string;
  /** Slides along the track. */
  emoji: string;
  /** What the value feels like. */
  word: string;
  value: number;
  range: { min: number; max: number; step: number };
  /** Where the colored part starts. */
  origin?: number;
  onChange: (value: number) => void;
};

export function Slider({
  label,
  emoji,
  word,
  value,
  range,
  origin = range.min,
  onChange,
}: SliderProps) {
  const toPlace = (point: number) =>
    (point - range.min) / (range.max - range.min);

  return (
    <label
      className={styles.slider}
      style={
        {
          "--place": toPlace(value),
          "--start": toPlace(Math.min(origin, value)),
          "--end": toPlace(Math.max(origin, value)),
        } as React.CSSProperties
      }
    >
      <span>
        {label}
        <span aria-hidden="true">{word}</span>
      </span>
      <span className={styles.track}>
        <span aria-hidden="true" className={styles.thumb}>
          {emoji}
        </span>
        <input
          type="range"
          aria-valuetext={word}
          {...range}
          value={value}
          onChange={(event) => onChange(event.target.valueAsNumber)}
        />
      </span>
    </label>
  );
}
