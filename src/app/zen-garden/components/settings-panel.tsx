import { Cloud, CloudRain, Flower2, Snowflake } from "lucide-react";
import { useState } from "react";

import { downloadBlob } from "@/lib/canvasExport";

import type { ItemKind } from "../lib/items";
import { SANDS, WEATHERS, type Look, type SandName } from "../lib/look";
import { PRESETS } from "../lib/presets";
import { formatGarden, gardenStore, parseGarden } from "../lib/store";
import styles from "../styles.module.css";
import { HourArc } from "./hour-arc";

const WEATHER_ICONS = {
  Clear: Cloud,
  Petals: Flower2,
  Rain: CloudRain,
  Snow: Snowflake,
};

type SettingsPanelProps = {
  id: string;
  look: Look;
  getPortrait: (kind: ItemKind) => string;
};

/** The light, weather, and sand, and other gardens to switch to. */
export function SettingsPanel({ id, look, getPortrait }: SettingsPanelProps) {
  const [error, setError] = useState("");

  const saveFile = () => {
    const file = new Blob([formatGarden(gardenStore.get())], {
      type: "application/json",
    });
    downloadBlob(file, "zen-garden.json");
  };

  const openFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      gardenStore.open(parseGarden(await file.text()));
      setError("");
    } catch {
      setError("That file isn't a saved garden.");
    }
  };

  return (
    <section
      id={id}
      popover="auto"
      aria-label="Settings"
      className={styles.settings}
    >
      <h2>Settings</h2>
      <fieldset>
        <legend>Light</legend>
        <HourArc
          hour={look.hour}
          onChange={(hour) => gardenStore.setLook({ hour })}
        />
      </fieldset>

      <fieldset className={styles.weather}>
        <legend>Weather</legend>
        {WEATHERS.map((weather) => {
          const Icon = WEATHER_ICONS[weather];
          return (
            <button
              key={weather}
              type="button"
              aria-pressed={weather === look.weather}
              onClick={() => gardenStore.setLook({ weather })}
            >
              <Icon />
              {weather}
            </button>
          );
        })}
      </fieldset>

      <fieldset className={styles.sands}>
        <legend>Sand</legend>
        {(Object.keys(SANDS) as SandName[]).map((sand) => (
          <button
            key={sand}
            type="button"
            aria-label={SANDS[sand].name}
            title={SANDS[sand].name}
            aria-pressed={sand === look.sand}
            onClick={() => gardenStore.setLook({ sand })}
            style={{ backgroundColor: SANDS[sand].color }}
          />
        ))}
      </fieldset>

      <fieldset className={styles.presets}>
        <legend>Presets</legend>
        {PRESETS.map(({ name, portrait, garden, look }) => (
          <button
            key={name}
            type="button"
            onClick={() => gardenStore.open({ garden, look })}
          >
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img src={getPortrait(portrait)} alt="" draggable={false} />
            {name}
          </button>
        ))}
      </fieldset>

      <div className={styles.files}>
        <button type="button" onClick={gardenStore.reset}>
          Reset plot
        </button>
        <button type="button" onClick={saveFile}>
          Save to a file
        </button>
        <label>
          Open a file
          <input
            type="file"
            accept=".json,application/json"
            onChange={(event) => {
              void openFile(event.target.files?.[0]);
              // Lets the same file be opened again.
              event.target.value = "";
            }}
          />
        </label>
      </div>
      <p role="status">{error}</p>
    </section>
  );
}
