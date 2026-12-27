import type { Shell } from "../shell";

export type CommandContext = {
  args: string[];
  /** What was piped in, or null without a pipe. */
  input: string | null;
  /** The output goes to a pipe or a file instead of the screen. */
  isRedirected: boolean;
  /** Yours to change: run() gets a copy that becomes the new state. */
  shell: Shell;
};

export type Command = {
  /** The arguments, as help shows them. */
  usage?: string;
  /** Leave it out to keep the command out of help. */
  description?: string;
  /** Returns what to print. Throw a ShellError when it fails. */
  run: (context: CommandContext) => string | void;
};

export type Commands = Record<string, Command>;

/** Splits ["-la", "projects"] into the flags l and a, and the rest. */
export function parseFlags(args: string[]) {
  const flags = new Set<string>();
  const operands: string[] = [];

  for (const arg of args) {
    if (arg.startsWith("--")) flags.add(arg.slice(2));
    else if (/^-./.test(arg)) for (const flag of arg.slice(1)) flags.add(flag);
    else operands.push(arg);
  }
  return { flags, operands };
}
