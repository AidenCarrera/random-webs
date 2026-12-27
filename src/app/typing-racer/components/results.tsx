import { CornerDownLeft } from "lucide-react";

import type { Race } from "../hooks/use-race";
import { getAccuracy, getFinishTime, getWpm } from "../lib/race";
import styles from "../styles.module.css";
import { RIVALS } from "./track";

const PLACES = ["1st", "2nd", "3rd"];

type ResultsProps = {
  race: Race;
  best: number;
  onRaceAgain: () => void;
  onLeave: () => void;
};

export function Results({ race, best, onRaceAgain, onLeave }: ResultsProps) {
  const { text, rivals, seconds, mistakes, isRecord } = race;
  const runners = [
    { name: "YOU", wpm: getWpm(text.length, seconds), seconds },
    ...rivals.map((wpm, index) => ({
      name: RIVALS[index].name,
      wpm,
      seconds: getFinishTime(wpm, text.length),
    })),
  ].toSorted((a, b) => a.seconds - b.seconds);
  const place = runners.findIndex(({ name }) => name === "YOU");

  return (
    <section aria-label="Results" className={styles.results}>
      {/* Not the button, which a last stray key would press. */}
      <h2 ref={(heading) => heading?.focus()} tabIndex={-1}>
        {PLACES[place]} place
        <small>{isRecord ? "New record!" : `Your record: ${best} WPM`}</small>
      </h2>

      <ol>
        {runners.map((runner) => (
          <li key={runner.name} data-you={runner.name === "YOU" || undefined}>
            <span>{runner.name}</span>
            <span>{runner.wpm} WPM</span>
            <span>{runner.seconds.toFixed(1)}s</span>
          </li>
        ))}
      </ol>
      <p>
        {getAccuracy(text.length, mistakes)}% accurate, with {mistakes}{" "}
        {mistakes === 1 ? "mistake" : "mistakes"}
      </p>

      <div>
        <button type="button" onClick={onLeave} className={styles.key}>
          <small aria-hidden="true">Esc</small>
          <b>Menu</b>
        </button>
        <button
          type="button"
          onClick={onRaceAgain}
          className={`${styles.key} ${styles.enter}`}
        >
          <b>Race again</b>
          <CornerDownLeft aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
