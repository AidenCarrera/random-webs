import { isNarrowScreen } from "../browser";
import { ShellError } from "../shell";
import type { CommandContext, Commands } from "./command";
import { fileCommands } from "./files";
import { funCommands } from "./fun";
import { systemCommands } from "./system";

/**
 * Every command, in the order help lists them. To add one, add an entry to
 * files.ts, system.ts, or fun.ts. Help and tab completion pick it up.
 */
export const COMMANDS: Commands = {
  help: {
    description: "Show this list",
    run() {
      const isNarrow = isNarrowScreen();
      const rows = Object.entries(COMMANDS).flatMap(
        ([name, { usage = "", description }]) => {
          if (!description) return [];
          const start = isNarrow
            ? name.padEnd(9)
            : `${name} ${usage}`.padEnd(22);
          return `${start} - ${description}`;
        },
      );
      return [
        "OLO Shell v2.0 - Core Commands",
        "================================",
        ...rows,
        "",
        "Supports: pipes, chaining, variables, tab completion",
      ].join("\n");
    },
  },
  ...fileCommands,
  ...systemCommands,
  ...funCommands,
  sudo: {
    usage: "[cmd...]",
    description: "Run a command as superuser",
    run({ args, ...context }) {
      if (args.length === 0) return "usage: sudo [command]";
      if (args.join(" ") === "rm -rf /") {
        throw new ShellError("Permission denied.  Nice try.");
      }

      const { env } = context.shell;
      const { USER } = env;
      env.USER = "root";
      try {
        return runCommand(args, context);
      } finally {
        env.USER = USER;
      }
    },
  },
};

export function runCommand(
  [name, ...args]: string[],
  context: Omit<CommandContext, "args">,
) {
  // Phones like to capitalize the first letter.
  const key = name.toLowerCase();
  if (!Object.hasOwn(COMMANDS, key)) {
    throw new ShellError(`bash: ${name}: command not found`);
  }
  return COMMANDS[key].run({ args, ...context }) ?? "";
}
