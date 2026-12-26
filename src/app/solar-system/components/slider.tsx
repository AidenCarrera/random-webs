import styles from "../styles.module.css";

type SliderProps = {
  label: string;
  /** What the value means, for people and screen readers. */
  text?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  /** Drawn behind the thumb, along the length of the track. */
  track?: React.ReactNode;
  /** Drawn in place of the round thumb. */
  thumb?: React.ReactNode;
};

export function Slider({
  label,
  text,
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  track,
  thumb,
}: SliderProps) {
  const place = (value - min) / (max - min);
  return (
    <label className="block">
      <span className="flex justify-between gap-4 text-sm">
        {label}
        <span className="text-white/65 tabular-nums">{text}</span>
      </span>
      <span
        className={styles.slider}
        style={{ "--place": place } as React.CSSProperties}
      >
        <span className={styles.track}>{track}</span>
        <span className={thumb ? styles.customThumb : styles.thumb}>
          {thumb}
        </span>
        <input
          type="range"
          aria-label={label}
          aria-valuetext={text}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </span>
    </label>
  );
}
