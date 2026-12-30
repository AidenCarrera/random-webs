import { useState } from "react";

import { FILE_TYPES } from "../lib/file-types";
import type { History } from "../lib/history";
import { AGE_GRADIENT, PAINTS, type PaintBy } from "../lib/paint";
import { SHAPES, type Shape } from "../lib/physics";
import type { Runner } from "../lib/runner";
import type { Show, Summary } from "../lib/show";
import type { Look } from "../lib/viewer";
import { Face } from "./face";
import { ShapeIcon } from "./shape-icon";
import { SHEET } from "./sheet";
import { Statistics } from "./statistics";

const MAX_ROWS = 9;
const CHOICE =
  "cursor-pointer text-(--muted) transition-colors hover:text-white has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-white/70";
const ICON_CHOICE = `${CHOICE} flex flex-col items-center gap-1.5 text-xs font-medium capitalize`;
const TAB = `${CHOICE} border-b-2 border-transparent pb-1 has-checked:border-[#8fb2ff]`;
const PAINT_NAMES: Record<PaintBy, string> = {
  type: "Type",
  age: "Age",
  person: "People",
};

type Row = {
  id: number | string;
  name: string;
  color: string;
  count: number;
  runner?: Runner;
};

/** What each color stands for right now, most common first. */
function getRows(
  by: PaintBy,
  { typeCounts, authorCounts }: Summary,
  runners: Show["runners"],
  spotlight: Look["spotlight"],
): Row[] {
  if (by === "type") {
    return (
      FILE_TYPES.map(({ name, color }, id) => ({
        id,
        name,
        color,
        count: typeCounts[id],
      }))
        // The one in the spotlight stays, or there'd be no way to turn it off.
        .filter(({ id, count }) => count > 0 || id === spotlight)
        .toSorted((a, b) => b.count - a.count)
    );
  }

  return [...runners.values()]
    .map((runner) => ({
      id: runner.author.id,
      name: runner.author.name,
      color: runner.color.getStyle(),
      count: authorCounts.get(runner.author.id) ?? 0,
      runner,
    }))
    .toSorted((a, b) => b.count - a.count);
}

type ViewPanelProps = {
  id: string;
  history: History;
  summary: Summary;
  runners: Show["runners"];
  shape: Shape;
  onShapeChange: (shape: Shape) => void;
  look: Look;
  onLookChange: (change: Partial<Look>) => void;
  onFollow: (runner: Runner) => void;
};

/** Always open on big screens, and a popover on small ones. */
export function ViewPanel({
  id,
  history,
  summary,
  runners,
  shape,
  onShapeChange,
  look,
  onLookChange,
  onFollow,
}: ViewPanelProps) {
  const { by, spotlight, areNamesShown } = look;
  const [areStatsShown, setAreStatsShown] = useState(false);
  const rows = by === "age" ? [] : getRows(by, summary, runners, spotlight);
  const shownRows = rows.filter(
    ({ id: rowId }, index) => index < MAX_ROWS || rowId === spotlight,
  );
  const top = Math.max(1, rows[0]?.count);

  return (
    <aside
      id={id}
      popover="auto"
      aria-label="View"
      className={`${SHEET} pointer-events-auto max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain lg:static lg:-mx-2 lg:my-auto lg:max-h-full lg:min-h-[min(29rem,100%)] lg:w-56 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-2 lg:block lg:backdrop-blur-none`}
    >
      <fieldset className="flex justify-between lg:justify-start lg:gap-5">
        <legend className="sr-only">Shape</legend>
        {SHAPES.map((name) => (
          <label key={name} className={ICON_CHOICE}>
            <input
              type="radio"
              name="shape"
              checked={shape === name}
              onChange={() => onShapeChange(name)}
              className="sr-only"
            />
            <ShapeIcon shape={name} />
            {name}
          </label>
        ))}
        <label className={`${ICON_CHOICE} lg:ml-auto`}>
          <input
            type="checkbox"
            checked={areNamesShown}
            onChange={() => onLookChange({ areNamesShown: !areNamesShown })}
            className="sr-only"
          />
          <span
            aria-hidden="true"
            className={`grid size-6 place-items-center text-[0.95rem] font-bold ${areNamesShown ? "" : "line-through"}`}
          >
            Aa
          </span>
          Names
        </label>
      </fieldset>

      <fieldset className="mt-7 flex gap-4 text-sm font-semibold lg:text-[0.8rem]">
        <legend className="sr-only">Details</legend>
        {PAINTS.map((name) => (
          <label key={name} className={TAB}>
            <input
              type="radio"
              name="details"
              checked={!areStatsShown && by === name}
              onChange={() => {
                setAreStatsShown(false);
                onLookChange({ by: name, spotlight: null });
              }}
              className="sr-only"
            />
            {PAINT_NAMES[name]}
          </label>
        ))}
        <label className={TAB}>
          <input
            type="radio"
            name="details"
            checked={areStatsShown}
            onChange={() => {
              setAreStatsShown(true);
              // The languages in there have the same colors.
              onLookChange({ by: "type", spotlight: null });
            }}
            className="sr-only"
          />
          Stats
        </label>
      </fieldset>

      {areStatsShown ? (
        <Statistics history={history} summary={summary} />
      ) : by === "age" ? (
        <div className="mt-4 text-xs text-(--muted)">
          <div
            className="h-1.5 rounded-full"
            style={{
              background: `linear-gradient(to right, ${AGE_GRADIENT.join(", ")})`,
            }}
          />
          <p className="mt-2 flex justify-between">
            <span>Untouched</span>
            <span>Just changed</span>
          </p>
        </div>
      ) : (
        <ul className="mt-3">
          {shownRows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                aria-pressed={spotlight === row.id}
                onClick={() => {
                  onLookChange({
                    spotlight: spotlight === row.id ? null : row.id,
                  });
                  if (row.runner && spotlight !== row.id) onFollow(row.runner);
                }}
                className={`relative flex w-full items-center gap-2.5 py-1.5 text-left text-sm transition-opacity lg:text-[0.8rem] ${spotlight === null || spotlight === row.id ? "" : "opacity-40 hover:opacity-80"}`}
              >
                {row.runner ? (
                  <Face runner={row.runner} className="size-5.5" />
                ) : (
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: row.color }}
                  />
                )}
                <span className="truncate">{row.name}</span>
                <span className="ml-auto text-(--muted) tabular-nums">
                  {row.count.toLocaleString("en")}
                </span>
                <span
                  className="absolute inset-x-0 bottom-0 h-px origin-left opacity-50 transition-transform duration-500"
                  style={{
                    backgroundColor: row.color,
                    transform: `scaleX(${row.count / top})`,
                  }}
                />
              </button>
            </li>
          ))}
          {rows.length > shownRows.length && (
            <li className="pt-2 text-xs text-(--muted)">
              and {(rows.length - shownRows.length).toLocaleString("en")} more
            </li>
          )}
        </ul>
      )}
    </aside>
  );
}
