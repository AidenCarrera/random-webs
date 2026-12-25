import { STATES, type Census } from "../lib/multiverse";
import styles from "../styles.module.css";

const formatCount = new Intl.NumberFormat("en-US").format;

type CensusBarProps = {
  census: Census | undefined;
  highlighted: number | null;
  onHighlight: (state: number | null) => void;
};

/** How many universes are in each state, each of which can be picked out. */
export function CensusBar({
  census,
  highlighted,
  onHighlight,
}: CensusBarProps) {
  const counts = STATES.map(
    (_, state) =>
      census?.states.reduce((sum, at) => sum + (at === state ? 1 : 0), 0) ?? 0,
  );

  return (
    <div className={styles.census}>
      <div aria-hidden="true">
        {STATES.map((name, state) => (
          <span
            key={name}
            data-state={name}
            style={{ flexGrow: counts[state] }}
          />
        ))}
      </div>
      {STATES.map((name, state) => (
        <button
          key={name}
          type="button"
          data-state={name}
          aria-pressed={highlighted === state}
          onClick={() => onHighlight(highlighted === state ? null : state)}
        >
          {name}
          <span>{formatCount(counts[state])}</span>
        </button>
      ))}
    </div>
  );
}
