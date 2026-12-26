import type { Status } from "../lib/labyrinth";
import { SOLVERS } from "../lib/solvers";
import styles from "../styles.module.css";

/** How far each solver got, by its place in SOLVERS. */
export type Tally = Record<number, NonNullable<Status["search"]>>;

type SolveSectionProps = {
  tally: Tally;
  /** The one whose solution is showing. */
  current: number | null;
  isDisabled: boolean;
  onSolve: (solver: number) => void;
  /** Left out when there is nothing to clear. */
  onClear?: () => void;
};

function describe({ searched, steps }: Tally[number]) {
  const share = `${Math.round(searched * 100)}% searched`;
  if (steps === null) return share;
  return steps === 0 ? "No way out" : `${steps} steps, ${share}`;
}

/** Runs the solvers, and keeps their results next to each other. */
export function SolveSection({
  tally,
  current,
  isDisabled,
  onSolve,
  onClear,
}: SolveSectionProps) {
  return (
    <section>
      <h2>Find the way out</h2>
      <div className={styles.rows}>
        {SOLVERS.map(({ name, note }, solver) => {
          const result = tally[solver];
          const share = result?.searched ?? 0;
          return (
            <button
              key={name}
              type="button"
              disabled={isDisabled}
              aria-pressed={current === solver}
              onClick={() => onSolve(solver)}
            >
              {name}
              <span>{result ? describe(result) : note}</span>
              <i
                className={styles.path}
                style={{ "--share": share } as React.CSSProperties}
              />
            </button>
          );
        })}
      </div>
      <div className={styles.buttons}>
        <button
          type="button"
          disabled={!onClear}
          onClick={onClear}
          className={styles.clear}
        >
          Clear path
        </button>
      </div>
    </section>
  );
}
