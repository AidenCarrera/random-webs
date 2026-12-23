import { execFileSync } from "node:child_process";
import path from "node:path";

import { WEBSITES } from "../../src/lib/websites.ts";

const repositoryRoot = path.resolve(import.meta.dirname, "../..");

/** Websites with staged, unstaged, or untracked changes. */
export function getChangedWebsites() {
  // With -z, entries look like `XY path`, NUL-separated and never quoted.
  const changedFiles = execFileSync(
    "git",
    ["status", "--porcelain", "-z", "--no-renames", "--untracked-files=all"],
    { cwd: repositoryRoot, encoding: "utf8" },
  )
    .split("\0")
    .map((entry) => entry.slice(3));

  return WEBSITES.filter((website) =>
    changedFiles.some(
      (file) =>
        file.startsWith(`src/app${website.path}/`) ||
        file.startsWith(`public${website.path}/`),
    ),
  );
}
