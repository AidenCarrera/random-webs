type ControlSliderProps = {
  label: string;
  value: number;
  unit?: string;
  range: { min: number; max: number; step: number };
  onChange: (value: number) => void;
};

export function ControlSlider({
  label,
  value,
  unit = "",
  range,
  onChange,
}: ControlSliderProps) {
  const fill = ((value - range.min) / (range.max - range.min)) * 100;

  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="w-20 font-bold">{label}</span>
      <input
        type="range"
        aria-label={label}
        {...range}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        style={{ "--fill": `${fill}%` } as React.CSSProperties}
        className="min-w-0 flex-1"
      />
      <span className="w-12 text-right tabular-nums">
        {value}
        {unit}
      </span>
    </div>
  );
}
