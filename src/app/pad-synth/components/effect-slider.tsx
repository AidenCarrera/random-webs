import styles from "../styles.module.css";

type EffectSliderProps = {
  label: string;
  value: number;
  range: { min: number; max: number; step: number };
  /** Defaults to how far along the slider is, as a percentage. */
  readout?: string;
  onChange: (value: number) => void;
  /** Extra controls beside the label. */
  children?: React.ReactNode;
};

export function EffectSlider({
  label,
  value,
  range,
  readout,
  onChange,
  children,
}: EffectSliderProps) {
  const fill = ((value - range.min) / (range.max - range.min)) * 100;
  const text = readout ?? `${Math.round(fill)}%`;

  return (
    <div className={styles.slider}>
      <span className="flex items-center gap-1.5 uppercase sm:gap-2">
        {label}
        {children}
      </span>
      <span className="tabular-nums">{text}</span>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={text}
        {...range}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        style={{ "--fill": `${fill}%` } as React.CSSProperties}
      />
    </div>
  );
}
