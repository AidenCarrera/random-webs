import { DEFAULT_SETTINGS, RANGES, type Settings } from "../lib/settings";
import { SHAPE_KINDS, toPath, type ShapeKind } from "../lib/shapes";
import styles from "../styles.module.css";
import { RangeSlider } from "./range-slider";

const SLIDERS = [
  { key: "bounce", label: "Bounce", unit: "%" },
  { key: "speed", label: "Speed", unit: "%" },
  { key: "size", label: "Shape size", unit: "px" },
  { key: "variety", label: "Size variety", unit: "%" },
] as const;

const ICONS = SHAPE_KINDS.map((kind) => ({ kind, path: toPath(kind, 12) }));

type SettingsPanelProps = {
  settings: Settings;
  onChange: (settings: Settings) => void;
  onReset: () => void;
  /** Extra controls, shown above Reset. */
  children: React.ReactNode;
};

export function SettingsPanel({
  settings,
  onChange,
  onReset,
  children,
}: SettingsPanelProps) {
  const { kinds } = settings;
  const hasEveryKind = kinds.length === SHAPE_KINDS.length;

  const setKinds = (next: ShapeKind[]) => {
    // Add always needs something to drop in.
    if (next.length > 0) onChange({ ...settings, kinds: next });
  };

  return (
    <section
      aria-label="Settings"
      className={`${styles.settings} animate-in fade-in slide-in-from-top-4`}
    >
      <div className={styles.row}>
        New shapes
        <button
          type="button"
          onClick={() =>
            setKinds(hasEveryKind ? DEFAULT_SETTINGS.kinds : SHAPE_KINDS)
          }
        >
          {hasEveryKind ? "Fewer" : "All"}
        </button>
      </div>
      <div role="group" aria-label="New shapes" className={styles.kinds}>
        {ICONS.map(({ kind, path }) => {
          const isOn = kinds.includes(kind);
          return (
            <button
              key={kind}
              type="button"
              onClick={() =>
                setKinds(
                  isOn
                    ? kinds.filter((other) => other !== kind)
                    : [...kinds, kind],
                )
              }
              aria-label={kind}
              aria-pressed={isOn}
              title={kind}
            >
              <svg viewBox="-12 -12 24 24" aria-hidden="true">
                <path d={path} />
              </svg>
            </button>
          );
        })}
      </div>

      {SLIDERS.map(({ key, label, unit }) => (
        <RangeSlider
          key={key}
          label={label}
          value={settings[key]}
          range={RANGES[key]}
          unit={unit}
          onChange={(value) => onChange({ ...settings, [key]: value })}
        />
      ))}
      {children}
      <button type="button" onClick={onReset} className={styles.reset}>
        Reset
      </button>
    </section>
  );
}
