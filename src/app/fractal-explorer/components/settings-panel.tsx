import { Download } from "lucide-react";

import { PALETTE_NAMES, PALETTES } from "../lib/palettes";
import type { Settings } from "../lib/settings";
import styles from "../styles.module.css";
import { Slider } from "./slider";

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
    <aside id="fractal-settings" aria-label="Settings" className={styles.panel}>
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
              backgroundImage: `radial-gradient(circle, #000 32%, ${PALETTES[palette].toReversed().join(", ")} 72%)`,
            }}
          />
        ))}
      </div>
      <Slider
        label="Bands"
        value={settings.bands}
        onChange={(bands) => onChange({ bands })}
      />
      <Slider
        label="Relief"
        value={settings.relief}
        onChange={(relief) => onChange({ relief })}
      />
      <Slider
        label="Darkness"
        value={settings.darkness}
        onChange={(darkness) => onChange({ darkness })}
      />
      <Slider
        label="Flow"
        value={settings.flow}
        onChange={(flow) => onChange({ flow })}
      />
      <Slider
        label="Detail"
        value={settings.detail}
        onChange={(detail) => onChange({ detail })}
      />
      <button type="button" onClick={onDownload} className={styles.download}>
        <Download aria-hidden="true" />
        Download PNG
      </button>
    </aside>
  );
}
