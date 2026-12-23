import {
  DEFAULT_SETTINGS,
  PALETTES,
  RANGES,
  type PaletteName,
  type Settings,
} from "../lib/settings";
import styles from "../styles.module.css";
import { ControlSlider } from "./control-slider";

const SLIDERS = [
  { key: "swirl", label: "SWIRL", unit: "%" },
  { key: "trails", label: "TRAILS", unit: "%" },
  { key: "size", label: "SIZE", unit: "%" },
  { key: "reach", label: "REACH", unit: "px" },
  { key: "friction", label: "FRICTION", unit: "%" },
] as const;

const SWITCHES = [
  { key: "changingColors", label: "CHANGING COLORS" },
  { key: "wrap", label: "WRAP EDGES" },
  { key: "experimentalForce", label: "UP TO 100000 FORCE (EXPERIMENTAL)" },
  { key: "experimentalCount", label: "UP TO 5000 PARTICLES (EXPERIMENTAL)" },
] as const;

const PALETTE_NAMES = Object.keys(PALETTES) as PaletteName[];

type SettingsPanelProps = {
  settings: Settings;
  onChange: (settings: Settings) => void;
};

export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  return (
    <section
      aria-label="Settings"
      className={`${styles.panel} ${styles.settings}`}
    >
      <div role="group" aria-label="Colors" className={styles.palettes}>
        {PALETTE_NAMES.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => onChange({ ...settings, palette: name })}
            aria-pressed={name === settings.palette}
          >
            <span
              className={styles.swatch}
              style={{
                background: `conic-gradient(${PALETTES[name].join(", ")}, ${PALETTES[name][0]})`,
              }}
            />
            {name}
          </button>
        ))}
      </div>

      {SLIDERS.map(({ key, label, unit }) => (
        <ControlSlider
          key={key}
          label={label}
          value={settings[key]}
          unit={unit}
          range={RANGES[key]}
          onChange={(value) => onChange({ ...settings, [key]: value })}
        />
      ))}

      {SWITCHES.map(({ key, label }) => (
        <label
          key={key}
          className="flex cursor-pointer items-center justify-between text-xs font-bold"
        >
          {label}
          <input
            type="checkbox"
            checked={settings[key]}
            onChange={(event) =>
              onChange({ ...settings, [key]: event.target.checked })
            }
            className="size-4 accent-(--accent)"
          />
        </label>
      ))}

      <button
        type="button"
        onClick={() => onChange(DEFAULT_SETTINGS)}
        className="cursor-pointer text-xs font-bold opacity-65 transition-opacity hover:opacity-100"
      >
        RESET
      </button>
    </section>
  );
}
