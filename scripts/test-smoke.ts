import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { parseBaseUrl, runScript } from "./lib/cli.ts";

runScript(() => {
  let baseUrl = process.env.SMOKE_BASE_URL;
  let serverCommand = process.env.SMOKE_SERVER_COMMAND;
  let changedOnly = false;
  let production = false;
  const playwrightArgs: string[] = [];

  const args = process.argv.slice(2);
  while (args.length > 0) {
    const argument = args.shift()!;

    if (argument === "--changed") changedOnly = true;
    else if (argument === "--production") production = true;
    else if (argument === "--base-url") baseUrl = parseBaseUrl(args.shift());
    else playwrightArgs.push(argument);
  }

  if (production) {
    if (baseUrl) {
      throw new Error(
        "--production starts a local server, so it cannot be combined with a base URL.",
      );
    }

    const port = process.env.SMOKE_PORT ?? "3100";
    serverCommand = `pnpm start --hostname 127.0.0.1 --port ${port}`;
  }

  const playwrightCli = fileURLToPath(
    import.meta.resolve("@playwright/test/cli"),
  );
  const { error, status } = spawnSync(
    process.execPath,
    [playwrightCli, "test", ...playwrightArgs],
    {
      env: {
        ...process.env,
        SMOKE_BASE_URL: baseUrl,
        SMOKE_CHANGED_ONLY: String(changedOnly),
        SMOKE_SERVER_COMMAND: serverCommand,
      },
      stdio: "inherit",
      windowsHide: true,
    },
  );

  if (error) throw error;
  process.exitCode = status ?? 1;
});
