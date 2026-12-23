import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";

import { WEBSITES } from "../src/lib/websites.ts";
import { getChangedWebsites } from "./lib/changed-websites.ts";
import { parseBaseUrl, runScript } from "./lib/cli.ts";

const HELP = `Usage: pnpm open:websites [options]

Open registered Random Webs routes in alphabetical order.

Options:
  --changed          Open only websites changed since the latest commit
  --dry-run          Print URLs without opening a browser
  --base-url <url>   Override the default http://localhost:3000 URL
  -h, --help         Show this help message`;

function openUrl(url: string) {
  const options = { stdio: "ignore", windowsHide: true } as const;

  if (process.platform === "win32") {
    // The empty argument is the window title that `start` expects first.
    execFileSync("cmd.exe", ["/d", "/s", "/c", "start", "", url], options);
  } else {
    const command = process.platform === "darwin" ? "open" : "xdg-open";
    execFileSync(command, [url], options);
  }
}

runScript(() => {
  const { values } = parseArgs({
    options: {
      "base-url": {
        type: "string",
        default: process.env.WEBSITES_BASE_URL ?? "http://localhost:3000",
      },
      changed: { type: "boolean" },
      "dry-run": { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });

  if (values.help) {
    console.log(HELP);
    return;
  }

  const baseUrl = parseBaseUrl(values["base-url"]);
  const websites = values.changed ? getChangedWebsites() : [...WEBSITES];

  if (websites.length === 0) {
    console.log("No modified websites found since the latest commit.");
    return;
  }

  websites.sort((a, b) => a.path.localeCompare(b.path, "en"));
  console.log(
    `Found ${websites.length}${values.changed ? " modified" : ""} website(s):`,
  );

  for (const website of websites) {
    const url = new URL(website.path, baseUrl).href;

    if (values["dry-run"]) {
      console.log(`Would open ${url}`);
    } else {
      console.log(`Opening ${url}`);
      openUrl(url);
    }
  }
});
