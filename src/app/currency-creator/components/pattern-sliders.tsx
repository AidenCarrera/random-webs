import { TURN } from "../lib/guilloche";
import { PATTERN_LIMITS, type Pattern } from "../lib/note";
import styles from "../styles.module.css";

const WIDTH = 136;
const HEIGHT = 32;

/** Lines from left to right, each `y` units from the middle. */
function draw(lines: number, y: (along: number, line: number) => number) {
  return Array.from({ length: lines }, (_, line) =>
    Array.from({ length: WIDTH + 1 }, (_, x) => {
      const height = HEIGHT / 2 + y(x / WIDTH, line);
      return `${x === 0 ? "M" : "L"}${x} ${height.toFixed(2)}`;
    }).join(""),
  ).join("");
}

/** More and more waves towards the right. */
const quicken = (along: number) => (along + 6 * along * along) * TURN;

/** Each track has more to the right of what its slider adds. */
const SLIDERS: { name: keyof Pattern; label: string; track: string }[] = [
  {
    name: "petals",
    label: "Petals",
    track: draw(1, (along) => Math.sin(quicken(along)) * 6),
  },
  {
    name: "depth",
    label: "Depth",
    track: draw(1, (along) => Math.sin(along * 8 * TURN) * along * 11),
  },
  {
    name: "weave",
    label: "Weave",
    track: draw(3, (along, line) => {
      return Math.sin(quicken(along) + (line / 3) * TURN) * 6;
    }),
  },
  {
    name: "waves",
    label: "Waves",
    track: draw(4, (along, line) => {
      return (line - 1.5) * 5 + Math.sin(along * 4 * TURN) * along * 6;
    }),
  },
];

type PatternSlidersProps = {
  pattern: Pattern;
  onChange: (change: Partial<Pattern>) => void;
};

export function PatternSliders({ pattern, onChange }: PatternSlidersProps) {
  return (
    <div role="group" aria-label="Pattern" className={styles.pattern}>
      {SLIDERS.map(({ name, label, track }) => (
        <label key={name} className={styles.slider}>
          {label}
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d={track} />
          </svg>
          <input
            type="range"
            min={PATTERN_LIMITS[name][0]}
            max={PATTERN_LIMITS[name][1]}
            value={pattern[name]}
            onChange={(event) =>
              onChange({ [name]: event.target.valueAsNumber })
            }
          />
        </label>
      ))}
    </div>
  );
}
