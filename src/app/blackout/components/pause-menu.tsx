import styles from "../styles.module.css";
import { Legend } from "./legend";

type PauseMenuProps = {
  volume: number;
  onVolumeChange: (volume: number) => void;
  lookSpeed: number;
  onLookSpeedChange: (speed: number) => void;
  onResume: () => void;
  onRestart: () => void;
  onLeave: () => void;
};

export function PauseMenu({
  volume,
  onVolumeChange,
  lookSpeed,
  onLookSpeedChange,
  onResume,
  onRestart,
  onLeave,
}: PauseMenuProps) {
  const settings = [
    { name: "Volume", value: volume, max: 1, onChange: onVolumeChange },
    {
      name: "Look speed",
      value: lookSpeed,
      min: 0.2,
      max: 2,
      onChange: onLookSpeedChange,
    },
  ];

  return (
    <section aria-label="Paused" className={styles.pause}>
      <h2>Paused</h2>
      <div className={styles.settings}>
        {settings.map(({ name, value, min = 0, max, onChange }) => (
          <label key={name}>
            {name}
            <input
              type="range"
              min={min}
              max={max}
              step={0.05}
              value={value}
              aria-valuetext={`${Math.round(value * 100)}%`}
              style={
                {
                  "--fill": (value - min) / (max - min),
                } as React.CSSProperties
              }
              onChange={(event) => onChange(event.target.valueAsNumber)}
            />
          </label>
        ))}
      </div>
      <Legend />
      <div className={styles.actions}>
        <button
          type="button"
          autoFocus
          onClick={onResume}
          className={styles.primary}
        >
          Resume
        </button>
        <button type="button" onClick={onRestart}>
          Start over
        </button>
        <button type="button" onClick={onLeave}>
          Return to menu
        </button>
      </div>
    </section>
  );
}
