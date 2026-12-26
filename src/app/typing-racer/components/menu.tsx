import { CornerDownLeft } from "lucide-react";
import type { Ref } from "react";

import { getRivalSpeeds, MODES, type Mode } from "../lib/race";
import styles from "../styles.module.css";
import { Logo } from "./logo";

const MODE_NAMES = [...Object.keys(MODES), "RIVAL"] as Mode[];
export const LAPS = [1, 2, 3];

type MenuProps = {
  mode: Mode;
  onModeChange: (mode: Mode) => void;
  laps: number;
  onLapsChange: (laps: number) => void;
  best: number;
  onStart: () => void;
  viewRef: Ref<HTMLDivElement>;
};

export function Menu({
  mode,
  onModeChange,
  laps,
  onLapsChange,
  best,
  onStart,
  viewRef,
}: MenuProps) {
  return (
    <div className={styles.menu}>
      <Logo />
      <div ref={viewRef} />

      <div className={styles.keyboard}>
        <div role="group" aria-label="Mode" className={styles.modes}>
          {MODE_NAMES.map((name) => {
            const isLocked = name === "RIVAL" && best === 0;
            return (
              <button
                key={name}
                type="button"
                aria-pressed={mode === name}
                disabled={isLocked}
                onClick={() => onModeChange(name)}
                className={styles.key}
              >
                <b>{name}</b>
                <small>
                  {isLocked
                    ? "Set a record first"
                    : `${getRivalSpeeds(name, best).join(" & ")} WPM`}
                </small>
              </button>
            );
          })}
        </div>

        <div className={styles.lastRow}>
          <div role="group" aria-label="Laps" className={styles.laps}>
            {LAPS.map((count) => (
              <button
                key={count}
                type="button"
                aria-pressed={laps === count}
                onClick={() => onLapsChange(count)}
                className={styles.key}
              >
                <b>{count}</b>
                <small>{count === 1 ? "lap" : "laps"}</small>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onStart}
            className={`${styles.key} ${styles.enter}`}
          >
            <b>Launch race</b>
            <CornerDownLeft aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className={styles.best}>
        {best > 0 ? `Your record: ${best} WPM` : "Type the text to drive."}
      </p>
    </div>
  );
}
