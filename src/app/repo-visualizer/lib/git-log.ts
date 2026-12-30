import { isCode } from "./file-types";
import { limitFiles, type Change, type Commit } from "./history";

/** What to run for a log that `parseGitLog` can read. */
export const LOG_COMMAND =
  "git log --numstat --summary --date=iso-strict --output=my-repo.txt";

const NUMSTAT = /^(\d+|-)\t(\d+|-)\t(.+)$/;
const MODE = /^ (create|delete) mode \d+ (.+)$/;
const RENAME = /^(.*)\{(.*?) => (.*?)\}(.*)$/;

/** Git quotes unusual paths, and writes their UTF-8 bytes in octal. */
function unquote(path: string) {
  if (!path.startsWith('"')) return path;
  const encoded = path
    .slice(1, -1)
    .replaceAll("%", "%25")
    .replace(/\\([0-7]{3})/g, (_, octal: string) => {
      return `%${parseInt(octal, 8).toString(16).padStart(2, "0")}`;
    })
    .replace(/\\(.)/g, "$1");
  try {
    return decodeURIComponent(encoded);
  } catch {
    // Not UTF-8, so there is no telling.
    return path.slice(1, -1);
  }
}

/** Splits Git's `src/{old => new}/file.ts` into both paths. */
export function parseRename(path: string): { from: string; to: string } | null {
  const [, before, from, to, after] = RENAME.exec(path) ?? [];
  if (before !== undefined) {
    const join = (middle: string) =>
      `${before}${middle}${after}`.replace("//", "/").replace(/^\//, "");
    return { from: join(from), to: join(to) };
  }
  const [oldPath, newPath] = path.split(" => ");
  return newPath ? { from: unquote(oldPath), to: unquote(newPath) } : null;
}

function parseCommit(section: string): Commit | null {
  const lines = { added: 0, removed: 0 };
  const commit: Commit = {
    date: "",
    message: "",
    author: { id: "", name: "Unknown" },
    changes: [],
    lines,
  };
  const changes = new Map<string, Change>();

  for (const line of section.split(/\r?\n/)) {
    const stat = NUMSTAT.exec(line);
    const mode = MODE.exec(line);
    if (line.startsWith("Author:")) {
      const [, name, email] = /^Author:\s*(.*?)\s*(?:<(.*)>)?$/.exec(line)!;
      commit.author = { id: (email || name).toLowerCase(), name };
    } else if (line.startsWith("Date:")) {
      const date = new Date(line.slice(5).trim());
      if (Number.isNaN(date.getTime())) return null;
      commit.date = date.toISOString();
    } else if (line.startsWith("    ")) {
      commit.message ||= line.trim();
    } else if (stat) {
      const added = Number(stat[1]) || 0;
      const removed = Number(stat[2]) || 0;
      lines.added += added;
      lines.removed += removed;
      const rename = parseRename(stat[3]);
      const path = rename?.to ?? unquote(stat[3]);
      changes.set(path, {
        path,
        ...(isCode(path) && { lines: added - removed }),
        ...(rename
          ? { kind: "moved", from: rename.from }
          : { kind: "modified" }),
      });
    } else if (mode) {
      const path = unquote(mode[2]);
      const kind = mode[1] === "create" ? "added" : "removed";
      changes.set(path, { ...changes.get(path), kind, path });
    }
  }

  commit.changes = [...changes.values()];
  return commit.date && commit.changes.length > 0 ? commit : null;
}

/** Reads the output of `LOG_COMMAND`, oldest commit first. */
export function parseGitLog(text: string): Commit[] {
  const commits = text
    .split(/^commit /m)
    .slice(1)
    .map(parseCommit)
    .filter((commit) => commit !== null);

  // Keeps Git's own order, since the dates of rebased commits can disagree.
  if (commits.length > 0 && commits[0].date >= commits.at(-1)!.date) {
    commits.reverse();
  }
  return limitFiles(commits);
}
