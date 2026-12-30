import type { Commit, History } from "./history";

const DAY = 86_400_000;
const MINUTE = 60_000;

/** GitHub's are an estimate, so they don't pretend to be precise. */
export const formatLines = (lines: number, { url }: History) =>
  url
    ? `~${lines.toLocaleString("en", { maximumSignificantDigits: 2 })}`
    : lines.toLocaleString("en");

/** Counts days where the visitor is, like the dates on the page. */
function getDay(date: string) {
  const time = new Date(date);
  return Math.floor((time.getTime() - time.getTimezoneOffset() * MINUTE) / DAY);
}

/** What a history has achieved after each of its commits. */
export function getRecords(commits: Commit[]) {
  const commitsByDay = new Map<number, number>();
  /** The length of each streak, by its first and last day. */
  const streaks = new Map<number, number>();
  let written = { added: 0, removed: 0 };
  let busiest = { date: "", commits: 0 };
  let longestStreak = 0;
  let firstDay = Infinity;
  let lastDay = -Infinity;

  return commits.map(({ date, lines }) => {
    const day = getDay(date);
    const count = (commitsByDay.get(day) ?? 0) + 1;
    commitsByDay.set(day, count);
    if (count > busiest.commits) busiest = { date, commits: count };
    if (lines) {
      written = {
        added: written.added + lines.added,
        removed: written.removed + lines.removed,
      };
    }
    // The dates of rebased commits can be out of order, so a new day can also
    // extend a later streak, or join two.
    if (count === 1) {
      const before = streaks.get(day - 1) ?? 0;
      const after = streaks.get(day + 1) ?? 0;
      const streak = before + 1 + after;
      streaks.set(day - before, streak);
      streaks.set(day + after, streak);
      longestStreak = Math.max(longestStreak, streak);
      firstDay = Math.min(firstDay, day);
      lastDay = Math.max(lastDay, day);
    }
    return { written, busiest, longestStreak, age: lastDay - firstDay + 1 };
  });
}
