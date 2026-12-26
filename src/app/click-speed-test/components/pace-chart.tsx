import { getHeat } from "../lib/run";
import styles from "../styles.module.css";

// Keeps the first bars from filling the chart.
const MIN_TOP = 10;
const MAX_LABELS = 12;

type PaceChartProps = {
  /** Clicks in each second. */
  pace: number[];
  /** Average speed of the best run, or 0 without one. */
  bestCps: number;
};

export function PaceChart({ pace, bestCps }: PaceChartProps) {
  const top = Math.max(MIN_TOP, bestCps, ...pace);

  return (
    <figure className="w-full max-w-md">
      <div
        role="img"
        aria-label={`Clicks each second: ${pace.join(", ")}`}
        className={styles.chart}
      >
        {pace.map((clicks, second) => (
          <span
            key={second}
            style={
              {
                "--heat": getHeat(clicks),
                height: `${(clicks / top) * 100}%`,
              } as React.CSSProperties
            }
          >
            {pace.length <= MAX_LABELS && clicks > 0 && clicks}
          </span>
        ))}
        {bestCps > 0 && (
          <div
            className={styles.best}
            style={{ bottom: `${(bestCps / top) * 100}%` }}
          />
        )}
      </div>
      <figcaption className="mt-2 text-sm text-slate-400 sm:text-center">
        Clicks each second
        {bestCps > 0 && (
          <span className="max-sm:hidden">, and your best pace</span>
        )}
      </figcaption>
    </figure>
  );
}
