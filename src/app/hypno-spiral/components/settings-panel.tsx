import { Download, Pipette, Shuffle } from "lucide-react";

import { traceSpiral } from "../lib/outlines";
import {
  getColors,
  PALETTE_NAMES,
  RANGES,
  SHAPES,
  shuffleSettings,
  type PaletteName,
  type Settings,
} from "../lib/settings";
import styles from "../styles.module.css";
import { Rings } from "./rings";
import { Slider } from "./slider";

const BUTTON_SPIRAL = traceSpiral(14, 9);

type SettingsPanelProps = {
  settings: Settings;
  onChange: (settings: Settings) => void;
  onDownload: () => void;
};

export function SettingsPanel({
  settings,
  onChange,
  onDownload,
}: SettingsPanelProps) {
  const update = (change: Partial<Settings>) =>
    onChange({ ...settings, ...change });
  // Spectrum shows one color, which the styles move through the rainbow.
  const preview = (palette: PaletteName) =>
    palette === "Spectrum" ? ["#ff0000"] : getColors({ ...settings, palette });
  const colors = preview(settings.palette);

  return (
    <div
      id="hypno-settings"
      className={styles.panel}
      data-shifting={settings.palette === "Spectrum" || undefined}
      style={
        {
          "--gradient": `linear-gradient(90deg, ${[...colors, colors.at(-1)].join(", ")})`,
        } as React.CSSProperties
      }
    >
      <div role="group" aria-label="Shape" className={styles.shapes}>
        {SHAPES.map((shape) => (
          <button
            key={shape}
            type="button"
            aria-label={shape}
            title={shape}
            aria-pressed={settings.shape === shape}
            onClick={() => update({ shape })}
          >
            <Rings shape={shape} colors={colors} />
          </button>
        ))}
      </div>

      <div role="group" aria-label="Colors" className={styles.palettes}>
        {PALETTE_NAMES.map((palette) => (
          <button
            key={palette}
            type="button"
            aria-label={palette}
            title={palette}
            aria-pressed={settings.palette === palette}
            onClick={() => update({ palette })}
            data-shifting={palette === "Spectrum" || undefined}
          >
            <Rings shape={settings.shape} colors={preview(palette)} />
          </button>
        ))}
        <label
          title="Pick a color"
          data-selected={settings.palette === "Custom" || undefined}
        >
          <Rings shape={settings.shape} colors={preview("Custom")} />
          <Pipette
            aria-hidden="true"
            style={{ color: settings.customColor }}
            className={styles.pipette}
          />
          <input
            type="color"
            aria-label="Pick a color"
            value={settings.customColor}
            onClick={() => update({ palette: "Custom" })}
            onChange={(event) =>
              update({ palette: "Custom", customColor: event.target.value })
            }
          />
        </label>
      </div>

      <div>
        <Slider
          label="Rings"
          value={settings.rings}
          range={RANGES.rings}
          onChange={(rings) => update({ rings })}
        />
        <Slider
          label="Arms"
          value={settings.arms}
          range={RANGES.arms}
          onChange={(arms) => update({ arms })}
        />
        <Slider
          label="Spin"
          value={settings.spin}
          range={RANGES.spin}
          onChange={(spin) => update({ spin })}
          origin={0}
          discSpeed={settings.spin / 5}
        />
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          onClick={() => update(shuffleSettings())}
          className={styles.swirl}
        >
          <svg aria-hidden="true" viewBox="-126 -126 252 252">
            <path d={BUTTON_SPIRAL} />
          </svg>
          <span>
            <Shuffle aria-hidden="true" />
            Shuffle
          </span>
        </button>
        <button type="button" onClick={onDownload}>
          <Download aria-hidden="true" />
          Download PNG
        </button>
      </div>
    </div>
  );
}
