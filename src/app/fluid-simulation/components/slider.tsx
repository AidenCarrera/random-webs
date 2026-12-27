import styles from "../styles.module.css";

type SliderProps = {
  label: string;
  value: number;
  min?: number;
  onChange: (value: number) => void;
};

/** A tube that fills up with the current colors. */
export function Slider({ label, value, min = 0, onChange }: SliderProps) {
  return (
    <label className={styles.slider}>
      {label}
      <input
        type="range"
        min={min}
        max={100}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        style={
          { "--place": (value - min) / (100 - min) } as React.CSSProperties
        }
      />
    </label>
  );
}
