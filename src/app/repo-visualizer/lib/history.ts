export type Author = {
  id: string;
  name: string;
  avatarUrl?: string;
};

export const getInitials = (name: string) =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(([letter]) => letter.toUpperCase())
    .join("");

export type Change = {
  path: string;
  /** How many lines of code the file gained, or lost if negative. */
  lines?: number;
} & (
  { kind: "added" | "modified" | "removed" } | { kind: "moved"; from: string }
);

export type Commit = {
  date: string;
  message: string;
  author: Author;
  changes: Change[];
  /** In any kind of file. Only git logs know. */
  lines?: { added: number; removed: number };
};

export type History = {
  name: string;
  /** Only for GitHub, where lines of code are an estimate. */
  url?: string;
  /** Oldest first. */
  commits: Commit[];
  /** Which files belong to which commit is partly a guess. */
  isSampled?: boolean;
};

const MAX_FILES = 12_000;

/** Drops the least touched files of an enormous repository. */
export function limitFiles(commits: Commit[], maxFiles = MAX_FILES): Commit[] {
  const touches = new Map<string, number>();
  for (const { changes } of commits) {
    for (const { path } of changes) {
      touches.set(path, (touches.get(path) ?? 0) + 1);
    }
  }
  if (touches.size <= maxFiles) return commits;

  const kept = new Set(
    [...touches.keys()]
      .toSorted((a, b) => touches.get(b)! - touches.get(a)!)
      .slice(0, maxFiles),
  );
  return commits
    .map((commit) => ({
      ...commit,
      changes: commit.changes.flatMap((change): Change[] => {
        if (kept.has(change.path)) return [change];
        // It moved out of sight.
        const hasLeft = change.kind === "moved" && kept.has(change.from);
        return hasLeft ? [{ kind: "removed", path: change.from }] : [];
      }),
    }))
    .filter(({ changes }) => changes.length > 0);
}
