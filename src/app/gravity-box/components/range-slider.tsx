import styles from "../styles.module.css";

type RangeSliderProps = {
  label: string;
  value: number;
  range: { min: number; max: number; step?: number };
  unit?: string;
  onChange: (value: number) => void;
};

export function RangeSlider({
  label,
  value,
  range,
  unit,
  onChange,
}: RangeSliderProps) {
  const span = Math.max(1, range.max - range.min);
  const fill = ((value - range.min) / span) * 100;

  return (
    <label className={styles.slider}>
      <span className="flex justify-between">
        {label}
        {unit && (
          <span className="tabular-nums">
            {value}
            {unit}
          </span>
        )}
      </span>
      <input
        type="range"
        aria-label={label}
        {...range}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        style={{ "--fill": `${fill}%` } as React.CSSProperties}
      />
    </label>
  );
}
