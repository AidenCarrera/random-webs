import { COMMANDS } from "./commands";
import { getNode, resolvePath } from "./files";
import type { Shell } from "./shell";

function listFileNames(shell: Shell, directory: string) {
  const node = getNode(shell.home, resolvePath(directory, shell.cwd));
  if (node?.type !== "directory") return [];
  return Object.entries(node.children).map(([name, { type }]) =>
    type === "directory" ? `${name}/` : name,
  );
}

/** Handles Tab. Returns options when it can't tell which one was meant. */
export function complete(shell: Shell, line: string) {
  const word = line.match(/[^\s;|>&]*$/)![0];
  const start = line.slice(0, line.length - word.length);
  const isCommand = /(^|[;|&])\s*(sudo\s+)?$/.test(start);

  const directory = isCommand ? "" : word.slice(0, word.lastIndexOf("/") + 1);
  const typed = word.slice(directory.length);
  const names = isCommand
    ? Object.keys(COMMANDS)
    : listFileNames(shell, directory);
  const matches = names.filter((name) => name.startsWith(typed));
  if (matches.length === 0) return { line, options: [] };

  let shared = matches[0];
  while (!matches.every((name) => name.startsWith(shared))) {
    shared = shared.slice(0, -1);
  }
  const isFinished = matches.length === 1 && !shared.endsWith("/");

  return {
    line: start + directory + shared + (isFinished ? " " : ""),
    options: matches.length > 1 && shared === typed ? matches : [],
  };
}
