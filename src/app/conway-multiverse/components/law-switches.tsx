import { NEIGHBOR_COUNTS, type Rule } from "../lib/rules";
import styles from "../styles.module.css";

/** Where neighbors go in the picture as there get to be more of them. */
const NEIGHBORS = [
  [1, 0],
  [1, 2],
  [2, 1],
  [0, 1],
  [0, 0],
  [2, 2],
  [2, 0],
  [0, 2],
];

type LawSwitchesProps = {
  legend: string;
  /** Birth or Survival. */
  name: string;
  toBit: (count: number) => number;
  rule: Rule;
  onChange: (rule: Rule) => void;
};

/** One half of a rule, with a picture for every number of neighbors. */
export function LawSwitches({
  legend,
  name,
  toBit,
  rule,
  onChange,
}: LawSwitchesProps) {
  return (
    <fieldset className={styles.laws} data-law={name}>
      <legend>{legend}</legend>
      {NEIGHBOR_COUNTS.map((count) => (
        <button
          key={count}
          type="button"
          aria-pressed={(rule & toBit(count)) !== 0}
          aria-label={`${name} with ${count} neighbors`}
          onClick={() => onChange(rule ^ toBit(count))}
        >
          <svg aria-hidden="true" viewBox="0 0 3 3">
            {NEIGHBORS.slice(0, count).map(([x, y]) => (
              <rect
                key={`${x}${y}`}
                x={x + 0.08}
                y={y + 0.08}
                width={0.84}
                height={0.84}
              />
            ))}
            <rect x={1.12} y={1.12} width={0.76} height={0.76} />
          </svg>
          {count}
        </button>
      ))}
    </fieldset>
  );
}
