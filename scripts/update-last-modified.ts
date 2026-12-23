import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const websitesPath = path.join(repositoryRoot, "src/lib/websites.ts");
const today = Temporal.Now.plainDateISO().toString();

// Builds must also work where Git is missing, so failures return nothing.
function runGit(...args: string[]) {
  const result = spawnSync("git", args, {
    cwd: repositoryRoot,
    encoding: "utf8",
  });

  return result.status === 0 ? result.stdout.trim() : "";
}

function getLastModified(relativePath: string, currentDate: string) {
  if (
    runGit("status", "--porcelain", "--untracked-files=all", "--", relativePath)
  ) {
    return today;
  }

  const [date, parents] = runGit(
    "log",
    "-1",
    "--format=%cs|%P",
    "--",
    relativePath,
  ).split("|");

  // A shallow clone seems to add every older file in its oldest commit, which
  // has no parents. That date says nothing about the file.
  return parents ? date : currentDate;
}

const source = fs.readFileSync(websitesPath, "utf8");
let websiteCount = 0;

const updatedSource = source
  .replace(
    /(path: "(\/[^"]+)",\s+lastModified: ")([^"]+)/g,
    (_, prefix: string, websitePath: string, currentDate: string) => {
      websiteCount += 1;
      return prefix + getLastModified(`src/app${websitePath}`, currentDate);
    },
  )
  .replace(
    /(SITE_LAST_MODIFIED = ")([^"]+)/,
    (_, prefix: string, currentDate: string) =>
      prefix + getLastModified("src/app/page.tsx", currentDate),
  );

if (websiteCount === 0) {
  throw new Error("No website lastModified fields were found to update.");
}

if (updatedSource === source) {
  console.log(`All ${websiteCount} lastModified dates are already current.`);
} else {
  fs.writeFileSync(websitesPath, updatedSource);
  console.log("Updated lastModified dates in src/lib/websites.ts.");
}
