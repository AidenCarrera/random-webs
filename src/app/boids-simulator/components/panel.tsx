import {
  ChevronRight,
  Dices,
  Download,
  Pause,
  Play,
  RefreshCw,
  Shuffle,
} from "lucide-react";

import { changeRule, PARAMETERS, PRESETS } from "../lib/rules";
import { COLORINGS, TOUCH_MAX_COUNT, type Settings } from "../lib/settings";
import styles from "../styles.module.css";
import { Slider } from "./slider";

const SWITCHES = [
  { key: "hasTrails", label: "Trails" },
  { key: "hasHawk", label: "Hawk" },
  { key: "isSplitByColor", label: "Flock by color" },
  { key: "hasBounce", label: "Solid edges" },
  { key: "hasStats", label: "Stats" },
] as const;

type PanelProps = {
  settings: Settings;
  onChange: (change: Partial<Settings>) => void;
  onPreset: (name: string) => void;
  onRandomize: () => void;
  isPaused: boolean;
  onPausedChange: (isPaused: boolean) => void;
  onScatter: () => void;
  onRestart: () => void;
  onDownload: () => void;
  isTouch: boolean;
  isOpen: boolean;
  /** Undefined until the panel is opened or closed by hand. */
  openChoice?: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export function Panel({
  settings,
  onChange,
  onPreset,
  onRandomize,
  isPaused,
  onPausedChange,
  onScatter,
  onRestart,
  onDownload,
  isTouch,
  isOpen,
  openChoice,
  onOpenChange,
}: PanelProps) {
  const { rules, coloring } = settings;

  return (
    <aside
      aria-label="Controls"
      className={styles.panel}
      data-open={openChoice ?? "auto"}
    >
      <header>
        <svg aria-hidden="true" viewBox="0 0 32 32" className={styles.mark}>
          <path d="M16 4 22 16 16 13 10 16Z" />
          <path d="M7 15 11.5 24 7 21.8 2.5 24Z" opacity="0.65" />
          <path d="M25 15 29.5 24 25 21.8 20.5 24Z" opacity="0.4" />
        </svg>
        <h1>Boids Simulator</h1>
        <button
          type="button"
          aria-label={isOpen ? "Close controls" : "Open controls"}
          aria-expanded={isOpen}
          aria-controls="boids-controls"
          onClick={() => onOpenChange(!isOpen)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </header>

      <div id="boids-controls" className={styles.body}>
        <div className={styles.actions}>
          <button type="button" onClick={() => onPausedChange(!isPaused)}>
            {isPaused ? (
              <Play aria-hidden="true" fill="currentColor" />
            ) : (
              <Pause aria-hidden="true" fill="currentColor" />
            )}
            {isPaused ? "Resume" : "Pause"}
          </button>
          <button type="button" onClick={onScatter}>
            <Shuffle aria-hidden="true" />
            Scatter
          </button>
          <button type="button" onClick={onRestart}>
            <RefreshCw aria-hidden="true" />
            Restart
          </button>
          <button type="button" onClick={onRandomize}>
            <Dices aria-hidden="true" />
            Randomize
          </button>
          <button
            type="button"
            onClick={onDownload}
            className={styles.download}
          >
            <Download aria-hidden="true" />
            Download PNG
          </button>
        </div>

        <section>
          <h2>Presets</h2>
          <div role="group" aria-label="Presets" className={styles.options}>
            {Object.entries(PRESETS).map(([name, preset]) => (
              <button
                key={name}
                type="button"
                aria-pressed={PARAMETERS.every(
                  ({ key }) => key === "count" || preset[key] === rules[key],
                )}
                onClick={() => onPreset(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h2>Colors</h2>
          <div role="group" aria-label="Colors" className={styles.options}>
            {COLORINGS.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === coloring}
                onClick={() => onChange({ coloring: name })}
              >
                {name}
              </button>
            ))}
          </div>
          <div className={styles.switches}>
            {SWITCHES.map(({ key, label }) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={settings[key]}
                  onChange={(event) =>
                    onChange({ [key]: event.target.checked })
                  }
                />
                {label}
              </label>
            ))}
          </div>
        </section>

        <section>
          <h2>Rules</h2>
          {PARAMETERS.map(({ key, ...parameter }) => (
            <Slider
              key={key}
              {...parameter}
              max={key === "count" && isTouch ? TOUCH_MAX_COUNT : parameter.max}
              value={rules[key]}
              onChange={(value) =>
                onChange({ rules: changeRule(rules, key, value) })
              }
            />
          ))}
        </section>
      </div>
    </aside>
  );
}
