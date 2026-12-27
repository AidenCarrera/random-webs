import { ArrowLeft, Pencil } from "lucide-react";

import { COLUMNS, locate, ROWS } from "../lib/atlas";
import { findLandmark } from "../lib/landmarks";
import { rotate, STAMPS, type Pattern } from "../lib/patterns";
import { birthBit, ruleString, survivalBit, type Rule } from "../lib/rules";
import styles from "../styles.module.css";
import { LawSwitches } from "./law-switches";
import { Minimap } from "./minimap";
import { PatternIcon } from "./pattern-icon";

function describe(rule: Rule) {
  const landmark = findLandmark(rule);
  if (landmark) return landmark;
  const tile = locate(rule);
  if (!tile) {
    return {
      name: "Off the map",
      note: "Its birth or survival counts have a gap, so it isn't one of the 2,116 on the map.",
    };
  }
  const find = ({ starts, families }: typeof ROWS, index: number) =>
    families.find(({ end }) => starts[index] < end)!.label;
  return {
    name: "Uncharted universe",
    note: `Nobody has named this one. It's in the ${find(ROWS, tile.row)} · ${find(COLUMNS, tile.column)} family.`,
  };
}

type UniversePanelProps = {
  rule: Rule;
  onRuleChange: (rule: Rule) => void;
  /** What a click leaves behind, or null for the pencil. */
  stamp: Pattern | null;
  onStampChange: (stamp: Pattern | null) => void;
  onClose: () => void;
};

export function UniversePanel({
  rule,
  onRuleChange,
  stamp,
  onStampChange,
  onClose,
}: UniversePanelProps) {
  const { name, note } = describe(rule);

  return (
    <aside aria-label="Universe" className={styles.panel}>
      <section>
        <button
          type="button"
          title="Back to the map (Esc)"
          onClick={onClose}
          className={styles.back}
        >
          <ArrowLeft aria-hidden="true" />
          Back to the map
        </button>
        <output aria-label="Rule" className={styles.rule}>
          {ruleString(rule)}
        </output>
        <h2 className={styles.name}>{name}</h2>
        <p className={styles.note}>{note}</p>
      </section>

      <section>
        <LawSwitches
          legend="Cells are born next to"
          name="Birth"
          toBit={birthBit}
          rule={rule}
          onChange={onRuleChange}
        />
        <LawSwitches
          legend="And survive next to"
          name="Survival"
          toBit={survivalBit}
          rule={rule}
          onChange={onRuleChange}
        />
      </section>

      <section>
        <h2>Bend the laws</h2>
        <Minimap rule={rule} onChange={onRuleChange} />
      </section>

      <section>
        <h2>Draw with</h2>
        <div role="group" aria-label="Draw with" className={styles.patterns}>
          <button
            type="button"
            title="Pencil"
            aria-label="Pencil"
            aria-pressed={stamp === null}
            onClick={() => onStampChange(null)}
          >
            <Pencil aria-hidden="true" />
          </button>
          {STAMPS.slice(1).map((pattern) => {
            const isPicked = stamp?.name === pattern.name;
            return (
              <button
                key={pattern.name}
                type="button"
                title={isPicked ? "Turn (R)" : pattern.name}
                aria-label={pattern.name}
                aria-pressed={isPicked}
                data-wide={pattern.rows[0].length > 20 || undefined}
                onClick={() =>
                  onStampChange(isPicked ? rotate(stamp) : pattern)
                }
              >
                <PatternIcon {...(isPicked ? stamp : pattern)} />
              </button>
            );
          })}
        </div>
      </section>
    </aside>
  );
}
