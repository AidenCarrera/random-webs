import styles from "../styles.module.css";

type PathSliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** What the value looks like next to the label. */
  text: string;
  onChange: (value: number) => void;
};

/** A slider that walks the explorer down a path. */
export function PathSlider({
  label,
  text,
  onChange,
  ...input
}: PathSliderProps) {
  const share = (input.value - input.min) / (input.max - input.min);
  return (
    <label>
      <span className={styles.label}>
        {label}
        <span>{text}</span>
      </span>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={text}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className={`${styles.path} ${styles.slider}`}
        style={{ "--share": share } as React.CSSProperties}
        {...input}
      />
    </label>
  );
}
