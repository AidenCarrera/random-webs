import { PATTERNS, type PatternId } from "../lib/patterns";
import styles from "../styles.module.css";

const LENGTHS = [
  { minutes: null, name: "Endless" },
  { minutes: 1, name: "1 min" },
  { minutes: 3, name: "3 min" },
  { minutes: 5, name: "5 min" },
];

const PALETTES = [
  { id: "dawn", name: "Dawn" },
  { id: "sun", name: "Sun" },
  { id: "ocean", name: "Ocean" },
] as const;

export type PaletteId = (typeof PALETTES)[number]["id"];

const EVEN_RANGE = { min: 2, max: 8, step: 0.5 };

type SettingsPanelProps = {
  pattern: PatternId;
  onPatternChange: (pattern: PatternId) => void;
  description: string;
  evenSeconds: number;
  onEvenSecondsChange: (seconds: number) => void;
  minutes: number | null;
  onMinutesChange: (minutes: number | null) => void;
  palette: PaletteId;
  onPaletteChange: (palette: PaletteId) => void;
  isDark: boolean;
  onDarkChange: (isDark: boolean) => void;
  hasMusic: boolean;
  onMusicChange: (hasMusic: boolean) => void;
};

export function SettingsPanel({
  pattern,
  onPatternChange,
  description,
  evenSeconds,
  onEvenSecondsChange,
  minutes,
  onMinutesChange,
  palette,
  onPaletteChange,
  isDark,
  onDarkChange,
  hasMusic,
  onMusicChange,
}: SettingsPanelProps) {
  const { min, max } = EVEN_RANGE;
  const fill = ((evenSeconds - min) / (max - min)) * 100;

  return (
    <section aria-label="Settings" className={styles.panel}>
      <div role="group" aria-label="Pattern" className={styles.choices}>
        {PATTERNS.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={pattern === id}
            onClick={() => onPatternChange(id)}
          >
            {name}
          </button>
        ))}
      </div>

      <div className={styles.detail}>
        {pattern === "even" && (
          <input
            type="range"
            aria-label="Breath length"
            aria-valuetext={`${evenSeconds} seconds`}
            {...EVEN_RANGE}
            value={evenSeconds}
            onChange={(event) =>
              onEvenSecondsChange(event.target.valueAsNumber)
            }
            className={styles.slider}
            style={{ "--fill": `${fill}%` } as React.CSSProperties}
          />
        )}
        <p>{description}</p>
      </div>

      <div role="group" aria-label="Length" className={styles.choices}>
        {LENGTHS.map((length) => (
          <button
            key={length.name}
            type="button"
            aria-pressed={minutes === length.minutes}
            onClick={() => onMinutesChange(length.minutes)}
          >
            {length.name}
          </button>
        ))}
      </div>

      <div className={styles.row}>
        <div role="group" aria-label="Colors" className={styles.swatches}>
          {PALETTES.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              title={name}
              aria-label={name}
              aria-pressed={palette === id}
              onClick={() => onPaletteChange(id)}
              data-palette={id}
              className={styles.palette}
            />
          ))}
        </div>
        <div className={styles.switches}>
          <label className={styles.switch}>
            Dark
            <input
              type="checkbox"
              checked={isDark}
              onChange={() => onDarkChange(!isDark)}
            />
          </label>
          <label className={styles.switch}>
            Music
            <input
              type="checkbox"
              checked={hasMusic}
              onChange={() => onMusicChange(!hasMusic)}
            />
          </label>
        </div>
      </div>
    </section>
  );
}
