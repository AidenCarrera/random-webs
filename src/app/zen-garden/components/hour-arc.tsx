import { getHourName, isNight } from "../lib/look";
import styles from "../styles.module.css";

const WIDTH = 240;
const HEIGHT = 84;
const MARGIN = 20;

/** Where the sun or moon stands above the horizon. */
function getSpot(hour: number) {
  return {
    x: MARGIN + hour * (WIDTH - MARGIN * 2),
    y: HEIGHT - 12 - Math.sin(hour * Math.PI) * (HEIGHT - 34),
  };
}

const PATH = Array.from({ length: 41 }, (_, step) => {
  const { x, y } = getSpot(step / 40);
  return `${step === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
}).join("");

type HourArcProps = { hour: number; onChange: (hour: number) => void };

/** Pulls the sun across the sky. The slider itself lies on top, unseen. */
export function HourArc({ hour, onChange }: HourArcProps) {
  const { x, y } = getSpot(hour);

  return (
    <label className={styles.hour} data-night={isNight(hour) || undefined}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
        <path d={PATH} />
        <g transform={`translate(${x} ${y})`}>
          <circle r="11" />
          {isNight(hour) && <circle r="9" cx="5" cy="-4" />}
        </g>
      </svg>
      <input
        type="range"
        aria-label="Time of day"
        aria-valuetext={getHourName(hour)}
        min={0}
        max={1}
        step={0.005}
        value={hour}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </label>
  );
}
