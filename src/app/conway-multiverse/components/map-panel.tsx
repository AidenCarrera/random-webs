import { Dices, Snowflake } from "lucide-react";

import { LANDMARKS } from "../lib/landmarks";
import { createSnowflake, createSoup, SEEDS, toSeed } from "../lib/patterns";
import { ruleString, type Rule } from "../lib/rules";
import type { Census } from "../lib/multiverse";
import styles from "../styles.module.css";
import { CensusBar } from "./census-bar";
import { PatternIcon } from "./pattern-icon";
import { SeedPad } from "./seed-pad";

type MapPanelProps = {
  seed: Uint8Array;
  onSeedChange: (seed: Uint8Array) => void;
  onSeedHold: (isHeld: boolean) => void;
  census: Census | undefined;
  highlighted: number | null;
  onHighlight: (state: number | null) => void;
  onPointOut: (rule: Rule | null) => void;
  onOpen: (rule: Rule) => void;
};

export function MapPanel({
  seed,
  onSeedChange,
  onSeedHold,
  census,
  highlighted,
  onHighlight,
  onPointOut,
  onOpen,
}: MapPanelProps) {
  return (
    <aside aria-label="The map" className={styles.panel}>
      <p className={styles.note}>
        2,116 universes that begin the same way. Each has its own rule for which
        cells are born and which survive. Pick one to step inside.
      </p>

      <section>
        <h2>They all start with</h2>
        <div className={styles.seed}>
          <SeedPad seed={seed} onChange={onSeedChange} onHold={onSeedHold} />
          <div role="group" aria-label="Patterns" className={styles.patterns}>
            <button
              type="button"
              title="New snowflake"
              aria-label="New snowflake"
              onClick={() => onSeedChange(createSnowflake())}
            >
              <Snowflake aria-hidden="true" />
            </button>
            <button
              type="button"
              title="New soup (X)"
              aria-label="New soup"
              onClick={() => onSeedChange(createSoup())}
            >
              <Dices aria-hidden="true" />
            </button>
            {SEEDS.map((pattern) => (
              <button
                key={pattern.name}
                type="button"
                title={pattern.name}
                aria-label={pattern.name}
                onClick={() => onSeedChange(toSeed(pattern))}
              >
                <PatternIcon {...pattern} />
              </button>
            ))}
          </div>
        </div>
        <p className={styles.note}>
          Draw on the pad to change it in all 2,116 at once.
        </p>
      </section>

      <section>
        <h2>How they&apos;re doing</h2>
        <CensusBar
          census={census}
          highlighted={highlighted}
          onHighlight={onHighlight}
        />
      </section>

      <section>
        <h2>Famous ones</h2>
        <ul className={styles.landmarks}>
          {LANDMARKS.map(({ name, rule }) => (
            <li key={name}>
              <button
                type="button"
                onPointerEnter={() => onPointOut(rule)}
                onPointerLeave={() => onPointOut(null)}
                onFocus={() => onPointOut(rule)}
                onBlur={() => onPointOut(null)}
                onClick={() => {
                  onPointOut(null);
                  onOpen(rule);
                }}
              >
                {name}
                <span>{ruleString(rule)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <details className={styles.about}>
        <summary>How to read the map</summary>
        <p>
          A rule like <code>B3/S23</code> says that a dead cell is born with 3
          live neighbors, and that a live one survives with 2 or 3. The map
          holds every rule whose counts are an unbroken range. Birth ranges grow
          upward, and survival ranges grow to the right.
        </p>
        <p>
          Cells change color as they age, from white newborns through pink, red,
          yellow, green, and blue to violet. Rules with B0 would flash, so every
          other generation is shown inverted.
        </p>
        <p>
          Based on{" "}
          <a
            href="https://www.youtube.com/watch?v=QK_KZv-YyOc"
            target="_blank"
            rel="noreferrer"
          >
            The Conway Multiverse
          </a>{" "}
          by carykh.
        </p>
      </details>
    </aside>
  );
}
