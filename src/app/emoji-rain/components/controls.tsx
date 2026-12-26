import { ChevronDown } from "lucide-react";
import { useState } from "react";

import {
  CATEGORIES,
  CATEGORY_NAMES,
  getMood,
  type CategoryName,
} from "../lib/categories";
import type { Weather } from "../lib/rain";
import styles from "../styles.module.css";
import { Slider } from "./slider";

// The controls talk like a forecast.
const AMOUNTS = ["Dry", "Drizzle", "Showers", "Downpour", "Monsoon"];
const SPEEDS = ["Drifting", "Gentle", "Steady", "Fast", "Pelting"];
const WINDS = ["Calm", "Breezy", "Gale"];

type ControlsProps = {
  selected: CategoryName[];
  onSelect: (selected: CategoryName[]) => void;
  ownText: string;
  /** Whether that text is falling, instead of the selection. */
  isOwn: boolean;
  onOwnTextChange: (text: string) => void;
  weather: Weather;
  onWeatherChange: (weather: Weather) => void;
};

export function Controls({
  selected,
  onSelect,
  ownText,
  isOwn,
  onOwnTextChange,
  weather,
  onWeatherChange,
}: ControlsProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [isMixing, setIsMixing] = useState(false);
  const { amount, speed, wind, isPiling } = weather;
  const isEverything = !isOwn && selected.length === CATEGORY_NAMES.length;

  const update = (change: Partial<Weather>) =>
    onWeatherChange({ ...weather, ...change });

  const toggle = (name: CategoryName) => {
    if (!isMixing || isOwn) return onSelect([name]);
    const others = selected.filter((other) => other !== name);
    if (others.length === selected.length) onSelect([...others, name]);
    else if (others.length > 0) onSelect(others);
  };

  return (
    <section aria-label="Controls" className={styles.controls}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label={isOpen ? "Fewer controls" : "More controls"}
        onClick={() => setIsOpen(!isOpen)}
        className={styles.fold}
      >
        <ChevronDown aria-hidden="true" />
      </button>

      {isOpen && (
        <div className={styles.sliders}>
          <Slider
            label="Rain"
            emoji={getMood(selected).emojis[0]}
            word={AMOUNTS[Math.ceil(amount * (AMOUNTS.length - 1))]}
            value={amount}
            range={{ min: 0, max: 1, step: 0.01 }}
            onChange={(next) => update({ amount: next })}
          />
          <Slider
            label="Speed"
            emoji={speed < 1 ? "🐢" : "🐇"}
            word={SPEEDS[Math.round((speed / 2) * (SPEEDS.length - 1))]}
            value={speed}
            range={{ min: 0.1, max: 2, step: 0.05 }}
            onChange={(next) => update({ speed: next })}
          />
          <Slider
            label="Wind"
            emoji="🍃"
            word={WINDS[Math.ceil(Math.abs(wind) * (WINDS.length - 1))]}
            value={wind}
            range={{ min: -1, max: 1, step: 0.05 }}
            origin={0}
            onChange={(next) => update({ wind: next })}
          />
        </div>
      )}

      <div role="group" aria-label="Emojis" className={styles.dock}>
        {CATEGORY_NAMES.map((name) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={!isOwn && selected.includes(name)}
            onClick={() => toggle(name)}
          >
            {CATEGORIES[name].emojis[0]}
          </button>
        ))}
        <button
          type="button"
          title="everything"
          aria-label="everything"
          aria-pressed={isEverything}
          onClick={() => onSelect(isEverything ? ["money"] : CATEGORY_NAMES)}
        >
          🌈
        </button>
      </div>

      {isOpen && (
        <div className={styles.extras}>
          <input
            type="text"
            aria-label="Your own emojis or words"
            placeholder="or type your own"
            maxLength={24}
            value={ownText}
            onChange={(event) => onOwnTextChange(event.target.value)}
          />
          <label>
            Mix
            <input
              type="checkbox"
              checked={isMixing}
              onChange={() => setIsMixing(!isMixing)}
            />
          </label>
          <label>
            Pile up
            <input
              type="checkbox"
              checked={isPiling}
              onChange={() => update({ isPiling: !isPiling })}
            />
          </label>
        </div>
      )}
    </section>
  );
}
