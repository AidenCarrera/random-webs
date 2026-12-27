import type { Commit } from "./history";

const MAX_BARS = 160;

/** How much each part of a history added and removed, from 0 to 1. */
export type Pulse = { added: number; removed: number }[];

/** Lines when we know them, otherwise files. */
function measure({ changes, lines }: Commit) {
  if (lines) return lines;
  const removed = changes.filter(({ kind }) => kind === "removed").length;
  return { added: changes.length - removed, removed };
}

/** Sums up a history into bars that each cover about as many commits. */
export function getPulse(commits: Commit[]): Pulse {
  const count = Math.min(MAX_BARS, commits.length);
  const bars = Array.from({ length: count }, () => ({ added: 0, removed: 0 }));
  commits.forEach((commit, index) => {
    const bar = bars[Math.floor((index * count) / commits.length)];
    const { added, removed } = measure(commit);
    bar.added += added;
    bar.removed += removed;
  });
  const top = Math.max(1, ...bars.flatMap((bar) => [bar.added, bar.removed]));
  // Roots tame the giant commits that every history has.
  const scale = (amount: number) => (amount / top) ** 0.35;
  return bars.map(({ added, removed }) => ({
    added: scale(added),
    removed: scale(removed),
  }));
}
