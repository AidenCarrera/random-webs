import type { RefObject } from "react";

import { COLUMNS, ROWS, ruleAt } from "../lib/atlas";
import { findLandmark } from "../lib/landmarks";
import { ruleString, type Rule } from "../lib/rules";
import styles from "../styles.module.css";

const toStyle = (values: Record<string, number>) =>
  values as React.CSSProperties;

/** Long rules can go on a new line after the slash. */
export const toBreakable = (rule: Rule) =>
  ruleString(rule).replace("/", "/\u200b");

type LabelsProps = {
  /** Gets the view as custom properties, on every frame. */
  ref: RefObject<HTMLDivElement | null>;
  /** The first and last column and row that are close enough to name. */
  range: number[] | null;
};

/** Names the families along the edges of the map, and universes up close. */
export function Labels({ ref, range }: LabelsProps) {
  const names = [];
  if (range) {
    const [firstColumn, lastColumn, firstRow, lastRow] = range;
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        const rule = ruleAt({ column, row });
        names.push(
          <span
            key={rule}
            className={styles.universeName}
            style={toStyle({
              "--left": COLUMNS.starts[column],
              "--top": ROWS.starts[row],
            })}
          >
            {findLandmark(rule)?.name ?? toBreakable(rule)}
          </span>,
        );
      }
    }
  }

  return (
    <div ref={ref} aria-hidden="true" className={styles.labels}>
      {names}
      {COLUMNS.families.map(({ label, start, end }) => (
        <span
          key={label}
          className={styles.survivalFamily}
          style={toStyle({ "--start": start, "--end": end })}
        >
          <span>{label}</span>
        </span>
      ))}
      {ROWS.families.map(({ label, start, end }) => (
        <span
          key={label}
          className={styles.birthFamily}
          style={toStyle({ "--start": start, "--end": end })}
        >
          <span>{label}</span>
        </span>
      ))}
    </div>
  );
}
