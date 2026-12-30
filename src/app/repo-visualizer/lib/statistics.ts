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

/** What a history has achieved. Needs at least one commit. */
export function getRecords(commits: Commit[]) {
  const commitsByDay = new Map<number, number>();
  const written = { added: 0, removed: 0 };
  let busiest = { date: "", commits: 0 };
  for (const { date, lines } of commits) {
    const day = getDay(date);
    const count = (commitsByDay.get(day) ?? 0) + 1;
    commitsByDay.set(day, count);
    if (count > busiest.commits) busiest = { date, commits: count };
    written.added += lines?.added ?? 0;
    written.removed += lines?.removed ?? 0;
  }

  // The dates of rebased commits can be out of order.
  const days = [...commitsByDay.keys()].toSorted((a, b) => a - b);
  let streak = 0;
  let longestStreak = 0;
  days.forEach((day, index) => {
    streak = days[index - 1] === day - 1 ? streak + 1 : 1;
    longestStreak = Math.max(longestStreak, streak);
  });
  return { written, busiest, longestStreak, age: days.at(-1)! - days[0] + 1 };
}
