import { Plus } from "lucide-react";
import { useState } from "react";

import { PALETTE_NAMES, PALETTES, type PaletteName } from "../lib/palettes";
import styles from "../styles.module.css";

type PalettePanelProps = {
  color: string;
  onChange: (color: string) => void;
};

export function PalettePanel({ color, onChange }: PalettePanelProps) {
  const [name, setName] = useState<PaletteName>("Classic");

  return (
    <section
      aria-label="Palette"
      className={`${styles.panel} ${styles.palette}`}
    >
      <div role="group" aria-label="Palettes" className={styles.tabs}>
        {PALETTE_NAMES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === name}
            onClick={() => setName(option)}
          >
            {option}
          </button>
        ))}
      </div>

      <div className={styles.swatches}>
        {PALETTES[name].map((swatch) => (
          <button
            key={swatch}
            type="button"
            aria-label={swatch}
            aria-pressed={swatch === color}
            onClick={() => onChange(swatch)}
            style={{ background: swatch }}
          />
        ))}
      </div>

      <label className={styles.color}>
        <span style={{ background: color }} />
        {color}
        <Plus aria-hidden="true" />
        <input
          type="color"
          aria-label="Mix your own color"
          value={color}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    </section>
  );
}
