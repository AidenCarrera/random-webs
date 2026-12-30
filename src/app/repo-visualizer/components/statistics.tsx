import type { ReactNode } from "react";

import { FILE_TYPES } from "../lib/file-types";
import type { History } from "../lib/history";
import type { Summary } from "../lib/show";
import type { TopFile } from "../lib/tree";
import { formatLines, getRecords } from "../lib/statistics";

const MAX_LANGUAGES = 4;
/** Less than this would round to 0%. */
const MIN_SHARE = 0.005;

const count = (amount: number, one: string, many = `${one}s`) =>
  `${amount.toLocaleString("en")} ${amount === 1 ? one : many}`;

type RowProps = { name: string; note?: string; children: ReactNode };

function Row({ name, note, children }: RowProps) {
  return (
    <div className="border-b border-white/10 py-1.5">
      <div className="flex justify-between gap-3">
        <dt>{name}</dt>
        <dd className="text-(--muted)">{children}</dd>
      </div>
      {note && (
        <dd title={note} className="truncate text-xs text-(--muted)">
          {note}
        </dd>
      )}
    </div>
  );
}

type StatisticsProps = { history: History; summary: Summary };

/** Everything there is to count, up to the current commit. */
export function Statistics({ history, summary }: StatisticsProps) {
  const { lines, lineCounts, typeCounts, longest, mostEdited } = summary;
  const { url, isSampled } = history;
  const languages = FILE_TYPES.map(({ name, color }, index) => ({
    name,
    color,
    lines: lineCounts[index],
    files: typeCounts[index],
  }))
    .filter((language) => language.lines > 0)
    .toSorted((a, b) => b.lines - a.lines);
  const named = languages
    .filter((language) => language.lines / lines >= MIN_SHARE)
    .slice(0, MAX_LANGUAGES);
  const codeFiles = languages.reduce((total, { files }) => total + files, 0);

  // ponytail: starts over for every commit. Keep running totals if logs with
  // hundreds of thousands of commits stutter while this is shown.
  const commits = history.commits.slice(0, summary.cursor);
  const records = commits.length > 0 ? getRecords(commits) : null;

  /** Half the files out there are called index, so the folder helps. */
  const shorten = ({ path }: TopFile) => path.split("/").slice(-2).join("/");

  return (
    <div className="mt-4 tabular-nums">
      {languages.length > 0 && (
        <>
          <div
            aria-hidden="true"
            className="flex h-1.5 gap-0.5 overflow-hidden rounded-full"
          >
            {languages.map(({ name, color, lines: share }) => (
              <span
                key={name}
                style={{ backgroundColor: color, flexGrow: share }}
              />
            ))}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {named.map((language) => (
              <li key={language.name} className="flex items-center gap-1.5">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: language.color }}
                />
                {language.name}
                <span className="text-(--muted)">
                  {(language.lines / lines).toLocaleString("en", {
                    style: "percent",
                  })}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {records && (
        <dl className="mt-3 text-sm lg:text-[0.8rem]">
          {longest && (
            <Row name="Longest file" note={shorten(longest)}>
              {formatLines(longest.count, history)} lines
            </Row>
          )}
          {codeFiles > 0 && (
            <Row name="Average code file">
              {formatLines(Math.round(lines / codeFiles), history)} lines
            </Row>
          )}
          {!url && (
            <Row name="All changes">
              <span className="text-[#4ade80]">
                +{records.written.added.toLocaleString("en")}
              </span>{" "}
              <span className="text-[#fb7185]">
                −{records.written.removed.toLocaleString("en")}
              </span>
            </Row>
          )}
          {/* A sample knows too few of the commits for these. */}
          {!isSampled && (
            <>
              {mostEdited && (
                <Row name="Most edited" note={shorten(mostEdited)}>
                  {count(mostEdited.count, "commit")}
                </Row>
              )}
              <Row
                name="Busiest day"
                note={new Date(records.busiest.date).toLocaleDateString("en", {
                  dateStyle: "medium",
                })}
              >
                {count(records.busiest.commits, "commit")}
              </Row>
              <Row name="Longest streak">
                {count(records.longestStreak, "day")}
              </Row>
            </>
          )}
          <Row name="Age">{count(records.age, "day")}</Row>
        </dl>
      )}

      {url && (
        <p className="mt-3 text-xs leading-relaxed text-(--muted)">
          Lines are estimated from file sizes. A git log has the exact count.
        </p>
      )}
    </div>
  );
}
