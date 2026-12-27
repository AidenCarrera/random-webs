import { BPM } from "../lib/rhythms";
import styles from "../styles.module.css";

type TempoProps = {
  bpm: number;
  onChange: (bpm: number) => void;
  onTap: () => void;
};

export function Tempo({ bpm, onChange, onTap }: TempoProps) {
  return (
    <div className={styles.tempo}>
      <label>
        <input
          // Starts over whenever the real tempo changes.
          key={bpm}
          defaultValue={bpm}
          inputMode="numeric"
          aria-label="Beats per minute"
          onFocus={(event) => event.currentTarget.select()}
          onKeyDown={(event) => {
            const field = event.currentTarget;
            if (event.key === "Escape") field.value = String(bpm);
            if (event.key === "Escape" || event.key === "Enter") field.blur();
          }}
          onBlur={(event) => {
            const typed = parseInt(event.target.value, 10) || bpm;
            event.target.value = String(bpm);
            onChange(typed);
          }}
        />
        BPM
      </label>
      <input
        type="range"
        aria-label="Tempo"
        {...BPM}
        value={bpm}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        style={
          {
            "--place": (bpm - BPM.min) / (BPM.max - BPM.min),
            // The dots on the track sit as close together as the beats.
            "--gap": `${1400 / bpm}px`,
          } as React.CSSProperties
        }
      />
      <button
        type="button"
        title="Tap along to set the tempo (T)"
        onPointerDown={onTap}
        onClick={(event) => {
          const isFromKeyboard = event.detail === 0;
          if (isFromKeyboard) onTap();
        }}
      >
        Tap
      </button>
    </div>
  );
}
