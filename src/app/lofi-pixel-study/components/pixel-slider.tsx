import styles from "../styles.module.css";

type PixelSliderProps = {
  label: string;
  value: number;
  max?: number;
  step?: number;
  /** What a screen reader says instead of the number. */
  valueText?: string;
  onChange: (value: number) => void;
};

export function PixelSlider({
  label,
  value,
  max = 1,
  step = 0.05,
  valueText = `${Math.round((value / max) * 100)}%`,
  onChange,
}: PixelSliderProps) {
  return (
    <input
      type="range"
      aria-label={label}
      aria-valuetext={valueText}
      min={0}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(event.target.valueAsNumber)}
      className={styles.slider}
      style={{ "--fill": max ? value / max : 0 } as React.CSSProperties}
    />
  );
}
