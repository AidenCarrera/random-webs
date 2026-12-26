import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const outputPath = "public/repo-visualizer/demo-git-log.txt";

const log = execFileSync(
  "git",
  [
    "log",
    "--reverse",
    // Like Git's own format, but without anyone's email address.
    "--pretty=format:commit %h%nAuthor: %an%nDate: %aI%n%n    %s%n",
    "--numstat",
    "--summary",
    "--no-color",
  ],
  {
    cwd: repositoryRoot,
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  },
);

fs.writeFileSync(path.join(repositoryRoot, outputPath), log);
console.log(`Generated ${outputPath} from the current branch.`);
