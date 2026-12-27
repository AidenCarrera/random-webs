import styles from "../styles.module.css";

type SliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
};

/** A boid on its way along a line. */
export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: SliderProps) {
  const decimals = String(step).split(".")[1]?.length ?? 0;
  return (
    <label className={styles.slider}>
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        style={
          { "--place": (value - min) / (max - min) } as React.CSSProperties
        }
      />
      <output>
        {value.toLocaleString("en-US", {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })}
      </output>
    </label>
  );
}
