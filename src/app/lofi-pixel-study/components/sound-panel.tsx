import { NO_ALARM, type Settings } from "../lib/settings";
import styles from "../styles.module.css";
import { Options } from "./options";
import { PixelSlider } from "./pixel-slider";

type SoundPanelProps = {
  settings: Settings;
  onChange: (change: Partial<Settings>) => void;
  alarms: string[];
  onAlarmPick: (alarm: string) => void;
};

export function SoundPanel({
  settings: { weather, rain, cafe, vinyl, alarm },
  onChange,
  alarms,
  onAlarmPick,
}: SoundPanelProps) {
  return (
    <>
      <div className={styles.row}>
        <span aria-hidden="true">Rain</span>
        <PixelSlider
          label="Rain"
          value={weather === "rain" ? rain : 0}
          // Turning up the rain also makes it rain outside.
          onChange={(next) => onChange({ rain: next, weather: "rain" })}
        />
      </div>
      <div className={styles.row}>
        <span aria-hidden="true">Café</span>
        <PixelSlider
          label="Café"
          value={cafe}
          onChange={(next) => onChange({ cafe: next })}
        />
      </div>
      <div className={styles.row}>
        <span aria-hidden="true">Vinyl</span>
        <PixelSlider
          label="Vinyl"
          value={vinyl}
          onChange={(next) => onChange({ vinyl: next })}
        />
      </div>
      <Options
        label="Alarm"
        options={[...alarms, NO_ALARM]}
        value={alarm}
        onChange={onAlarmPick}
      />
    </>
  );
}
