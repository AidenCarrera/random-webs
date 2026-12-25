import { RotateCcw, Snowflake } from "lucide-react";

import { BRUSHES, type Brush } from "../lib/brushes";
import { SYMMETRIES } from "../lib/settings";
import styles from "../styles.module.css";

type DockProps = {
  brush: Brush;
  onBrushChange: (brush: Brush) => void;
  symmetry: number;
  onSymmetryChange: (symmetry: number) => void;
  isFrozen: boolean;
  onFrozenChange: (isFrozen: boolean) => void;
  onReset: () => void;
};

export function Dock({
  brush,
  onBrushChange,
  symmetry,
  onSymmetryChange,
  isFrozen,
  onFrozenChange,
  onReset,
}: DockProps) {
  return (
    <div role="toolbar" aria-label="Tools" className={styles.dock}>
      <div role="group" aria-label="Symmetry">
        {SYMMETRIES.map((count) => (
          <button
            key={count}
            type="button"
            title={
              count === 1 ? "No symmetry" : `Repeat strokes ${count} times`
            }
            aria-pressed={count === symmetry}
            onClick={() => onSymmetryChange(count)}
          >
            <svg
              aria-hidden="true"
              viewBox="-12 -12 24 24"
              className={styles.symmetryIcon}
            >
              {Array.from({ length: count }, (_, index) => (
                <path
                  key={index}
                  d="M0 0C6-2 5-9 0-10"
                  transform={`rotate(${(index / count) * 360})`}
                />
              ))}
            </svg>
            {count}×
          </button>
        ))}
      </div>
      <div role="group" aria-label="Brush">
        {BRUSHES.map((option, index) => (
          <button
            key={option.name}
            type="button"
            title={`${option.name} (${index + 1})`}
            aria-pressed={option === brush}
            onClick={() => onBrushChange(option)}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className={styles.brushIcon}
            >
              <path d={option.icon} />
              <path d={option.icon} pathLength={12} />
            </svg>
            {option.name}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Time">
        <button
          type="button"
          title="Freeze (Space)"
          aria-pressed={isFrozen}
          className={styles.freeze}
          onClick={() => onFrozenChange(!isFrozen)}
        >
          <Snowflake aria-hidden="true" />
          Freeze
        </button>
        <button type="button" title="Reset (R)" onClick={onReset}>
          <RotateCcw aria-hidden="true" />
          Reset
        </button>
      </div>
    </div>
  );
}
