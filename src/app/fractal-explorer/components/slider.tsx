import styles from "../styles.module.css";

type SliderProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
};

/** A percentage, set by a tiny Mandelbrot set. */
export function Slider({ label, value, onChange }: SliderProps) {
  return (
    <label className={styles.slider}>
      {label}
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        style={{ "--place": value / 100 } as React.CSSProperties}
      />
    </label>
  );
}
