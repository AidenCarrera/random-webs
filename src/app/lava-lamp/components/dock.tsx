import {
  Dices,
  Lightbulb,
  LightbulbOff,
  Maximize,
  Minimize,
} from "lucide-react";

import { PRESETS } from "../lib/colors";
import { createRandomLamp, type Settings } from "../lib/settings";
import { getHeight, getRadius, SHAPES, type LampShape } from "../lib/shapes";
import styles from "../styles.module.css";

function traceLamp(shape: LampShape) {
  const steps = 40;
  const side = Array.from({ length: steps + 1 }, (_, step) => {
    const height = (step / steps) * getHeight(shape);
    return [getRadius(shape, height) * 24, 12 - height * 24];
  });
  const outline = [...side, ...side.toReversed().map(([x, y]) => [-x, y])];
  return `M${outline.map((point) => point.map((n) => n.toFixed(1)).join(" ")).join("L")}z`;
}

const SHAPE_ICONS = SHAPES.map((shape) => ({
  name: shape.name,
  path: traceLamp(shape),
}));

type ColorInputProps = {
  label: string;
  value: string;
  onChange: (color: string) => void;
};

function ColorInput({ label, value, onChange }: ColorInputProps) {
  return (
    <label title={label}>
      <input
        // Browsers send this event once the picker closes. Without it the
        // space bar would open the picker again instead of working the lamp.
        ref={(input) => {
          const blur = () => input?.blur();
          input?.addEventListener("change", blur);
          return () => input?.removeEventListener("change", blur);
        }}
        type="color"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

type DockProps = {
  settings: Settings;
  onChange: (change: Partial<Settings>) => void;
  isOn: boolean;
  onSwitch: () => void;
  isFullscreen: boolean;
  /** Left out where the browser can't do it. */
  onFullscreenToggle?: () => void;
};

export function Dock({
  settings,
  onChange,
  isOn,
  onSwitch,
  isFullscreen,
  onFullscreenToggle,
}: DockProps) {
  const { wax, liquid, heat } = settings;

  return (
    <div className={styles.dock}>
      <div role="group" aria-label="Colors" className={styles.colors}>
        {Object.entries(PRESETS).map(([name, colors]) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={colors.wax === wax && colors.liquid === liquid}
            onClick={() => onChange(colors)}
            style={
              {
                "--wax": colors.wax,
                "--liquid": colors.liquid,
              } as React.CSSProperties
            }
          />
        ))}
        <ColorInput
          label="Wax color"
          value={wax}
          onChange={(color) => onChange({ wax: color })}
        />
        <ColorInput
          label="Liquid color"
          value={liquid}
          onChange={(color) => onChange({ liquid: color })}
        />
      </div>

      <label className={styles.heat}>
        Heat
        <input
          type="range"
          min={0}
          max={100}
          value={heat}
          onChange={(event) => onChange({ heat: event.target.valueAsNumber })}
          style={{ "--place": heat / 100 } as React.CSSProperties}
        />
      </label>

      <div role="group" aria-label="Lamp" className={styles.shapes}>
        {SHAPE_ICONS.map(({ name, path }) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={name === settings.shape}
            onClick={() => onChange({ shape: name })}
          >
            <svg aria-hidden="true" viewBox="-12 -13 24 26">
              <path d={path} />
            </svg>
          </button>
        ))}
        <button
          type="button"
          title="Randomize"
          aria-label="Randomize"
          onClick={() => onChange(createRandomLamp())}
        >
          <Dices aria-hidden="true" />
        </button>
        <button
          type="button"
          title={isOn ? "Switch off (Space)" : "Switch on (Space)"}
          aria-label={isOn ? "Switch off" : "Switch on"}
          onClick={onSwitch}
        >
          {isOn ? (
            <Lightbulb aria-hidden="true" />
          ) : (
            <LightbulbOff aria-hidden="true" />
          )}
        </button>
        {onFullscreenToggle && (
          <button
            type="button"
            title={isFullscreen ? "Exit full screen" : "Full screen"}
            aria-label={isFullscreen ? "Exit full screen" : "Full screen"}
            onClick={onFullscreenToggle}
          >
            {isFullscreen ? (
              <Minimize aria-hidden="true" />
            ) : (
              <Maximize aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
