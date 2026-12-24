import styles from "../styles.module.css";

type SliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

export function Slider({ label, value, min, max, onChange }: SliderProps) {
  const fill = ((value - min) / (max - min)) * 100;

  return (
    <label className="flex h-10 flex-1 items-center gap-2.5 rounded-xl bg-white/5 px-3 text-xs font-medium text-white/60">
      {label}
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className={styles.slider}
        style={{ "--fill": `${fill}%` } as React.CSSProperties}
      />
      <span className="w-5 text-right text-sm text-white/90 tabular-nums">
        {value}
      </span>
    </label>
  );
}
