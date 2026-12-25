import { Download, Shuffle } from "lucide-react";

import { PALETTE_NAMES, PALETTES } from "../lib/palettes";
import {
  getRandomSettings,
  LOOKS,
  type Look,
  type Settings,
} from "../lib/settings";
import styles from "../styles.module.css";
import { Slider } from "./slider";

const LOOK_PICTURES: Record<Look, string> = {
  Dust: "M6 9h0M13 5h0M21 8h0M29 5h0M37 9h0M9 16h0M17 13h0M25 15h0M33 14h0M41 17h0M6 23h0M14 21h0M22 23h0M30 21h0M38 24h0",
  Silk: "M3 9c10-8 16 4 24 0s10-4 18-2M3 14c10-8 16 4 24 0s10-4 18-2M3 19c10-8 16 4 24 0s10-4 18-2M3 24c10-8 16 4 24 0s10-4 18-2",
  Ink: "M7 19c7-15 13 9 21-3 4-6 9-6 13-3",
};

type SettingsPanelProps = {
  settings: Settings;
  onChange: (change: Partial<Settings>) => void;
  onDownload: () => void;
};

export function SettingsPanel({
  settings,
  onChange,
  onDownload,
}: SettingsPanelProps) {
  return (
    <aside id="fluid-settings" aria-label="Settings" className={styles.panel}>
      <div role="group" aria-label="Colors" className={styles.palettes}>
        {PALETTE_NAMES.map((palette) => (
          <button
            key={palette}
            type="button"
            aria-label={palette}
            title={palette}
            aria-pressed={settings.palette === palette}
            onClick={() => onChange({ palette })}
            style={{
              background: `conic-gradient(from 210deg, ${[...PALETTES[palette], PALETTES[palette][0]].join(", ")})`,
            }}
          />
        ))}
      </div>

      <div
        role="group"
        aria-label="Look"
        className={styles.looks}
        style={
          { "--look": LOOKS.indexOf(settings.look) } as React.CSSProperties
        }
      >
        {LOOKS.map((look) => (
          <button
            key={look}
            type="button"
            aria-pressed={settings.look === look}
            onClick={() => onChange({ look })}
          >
            <svg aria-hidden="true" viewBox="0 0 48 30" data-look={look}>
              <path d={LOOK_PICTURES[look]} />
            </svg>
            {look}
          </button>
        ))}
      </div>

      <div className={styles.sliders}>
        <Slider
          label="Brush size"
          value={settings.size}
          min={1}
          onChange={(size) => onChange({ size })}
        />
        <Slider
          label="Force"
          value={settings.force}
          min={10}
          onChange={(force) => onChange({ force })}
        />
        <Slider
          label="Swirl"
          value={settings.swirl}
          onChange={(swirl) => onChange({ swirl })}
        />
        <Slider
          label="Particles"
          value={settings.particles}
          min={5}
          onChange={(particles) => onChange({ particles })}
        />
      </div>

      <label className={styles.toggle}>
        Auto-stir
        <input
          type="checkbox"
          checked={settings.isSelfStirring}
          onChange={(event) =>
            onChange({ isSelfStirring: event.target.checked })
          }
        />
      </label>

      <div className={styles.actions}>
        <button type="button" onClick={() => onChange(getRandomSettings())}>
          <Shuffle aria-hidden="true" />
          Randomize
        </button>
        <button type="button" onClick={onDownload} className={styles.download}>
          <Download aria-hidden="true" />
          Download PNG
        </button>
      </div>
    </aside>
  );
}
