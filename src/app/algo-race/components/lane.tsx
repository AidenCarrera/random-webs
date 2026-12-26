import { Flag } from "lucide-react";
import type { RefCallback } from "react";

import type { Algorithm } from "../lib/algorithms";
import { formatDuration, formatFactor, formatPlace } from "../lib/format";
import styles from "../styles.module.css";

type Result = {
  place: number;
  realMs: number;
  /** Times as long as the winner took. */
  factor: number;
};

type LaneProps = {
  algorithm: Algorithm;
  canvasRef: RefCallback<HTMLCanvasElement>;
  result: Result | null;
  isPicked: boolean;
  canPick: boolean;
  onPick: () => void;
};

export function Lane({
  algorithm: { name, color, growth, idea },
  canvasRef,
  result,
  isPicked,
  canPick,
  onPick,
}: LaneProps) {
  return (
    <section
      className={styles.lane}
      style={{ "--color": color } as React.CSSProperties}
      data-picked={isPicked || undefined}
      data-place={result?.place}
    >
      <header>
        <h2>{name}</h2>
        {result ? (
          <p className={styles.result}>
            <span>
              {formatDuration(result.realMs)}
              {result.place > 1 && ` · ${formatFactor(result.factor)}×`}
            </span>
            <strong>{formatPlace(result.place)}</strong>
          </p>
        ) : (
          (canPick || isPicked) && (
            <button
              type="button"
              aria-label={`Pick ${name} to win`}
              aria-pressed={isPicked}
              disabled={!canPick}
              onClick={onPick}
            >
              <Flag aria-hidden="true" />
              {isPicked ? "Your pick" : "Pick"}
            </button>
          )
        )}
        <p className={styles.idea}>
          {idea} <span>Grows like {growth}.</span>
        </p>
      </header>
      <canvas ref={canvasRef} role="img" aria-label={`${name}'s bars`} />
    </section>
  );
}
