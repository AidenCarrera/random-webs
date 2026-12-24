import {
  CHARACTER_SETS,
  COLUMN_RANGE,
  type CharacterSet,
  type Settings,
} from "../lib/ascii";
import styles from "../styles.module.css";

const COLORS = [
  { name: "Green", value: "#00ff00" },
  { name: "Amber", value: "#ffb000" },
  { name: "Blue", value: "#0088ff" },
  { name: "Red", value: "#ff3333" },
];

type SliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
};

function Slider({ label, onChange, ...range }: SliderProps) {
  const fill = (range.value - range.min) / (range.max - range.min);

  return (
    <label className={styles.slider}>
      {label}
      <input
        type="range"
        {...range}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        style={{ "--fill": `${fill * 100}%` } as React.CSSProperties}
      />
    </label>
  );
}

type ControlsProps = {
  settings: Settings;
  columns: number;
  onChange: (changes: Partial<Settings>) => void;
  onColumnsChange: (columns: number) => void;
};

export function Controls({
  settings,
  columns,
  onChange,
  onColumnsChange,
}: ControlsProps) {
  const { color, usesPhotoColors } = settings;
  const isCustomColor =
    !usesPhotoColors && COLORS.every(({ value }) => value !== color);

  return (
    <>
      <div className={styles.characters}>
        <div role="group" aria-label="Characters" className={styles.segments}>
          {(Object.keys(CHARACTER_SETS) as CharacterSet[]).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={settings.characters === name}
              onClick={() => onChange({ characters: name })}
            >
              {name}
            </button>
          ))}
        </div>
        {settings.characters === "Words" && (
          <input
            type="text"
            aria-label="Words to draw with"
            maxLength={80}
            value={settings.words}
            onChange={(event) => onChange({ words: event.target.value })}
            className={styles.words}
          />
        )}
      </div>

      <div role="group" aria-label="Color" className={styles.colors}>
        {COLORS.map(({ name, value }) => (
          <button
            key={value}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={!usesPhotoColors && color === value}
            onClick={() => onChange({ color: value, usesPhotoColors: false })}
            style={{ background: value }}
          />
        ))}
        <label
          title="Custom color"
          data-active={isCustomColor || undefined}
          style={{ background: isCustomColor ? color : undefined }}
        >
          <input
            type="color"
            aria-label="Custom color"
            value={color}
            onChange={(event) =>
              onChange({ color: event.target.value, usesPhotoColors: false })
            }
          />
        </label>
        <button
          type="button"
          aria-pressed={usesPhotoColors}
          onClick={() => onChange({ usesPhotoColors: !usesPhotoColors })}
          className={styles.toggle}
        >
          True color
        </button>
        <button
          type="button"
          aria-pressed={settings.isInverted}
          onClick={() => onChange({ isInverted: !settings.isInverted })}
          className={styles.toggle}
        >
          Invert
        </button>
      </div>

      <div className={styles.sliders}>
        <Slider
          label="Detail"
          value={columns}
          {...COLUMN_RANGE}
          onChange={onColumnsChange}
        />
        <Slider
          label="Brightness"
          value={settings.brightness}
          min={-0.5}
          max={0.5}
          step={0.05}
          onChange={(brightness) => onChange({ brightness })}
        />
        <Slider
          label="Contrast"
          value={settings.contrast}
          min={0.5}
          max={3}
          step={0.1}
          onChange={(contrast) => onChange({ contrast })}
        />
      </div>
    </>
  );
}
