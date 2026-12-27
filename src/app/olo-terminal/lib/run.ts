import { runCommand } from "./commands";
import { createFile, getNode, putNode, resolvePath } from "./files";
import {
  expandHistory,
  expandWord,
  parse,
  type Pipeline,
  type SimpleCommand,
} from "./parser";
import { getPrompt, getUser, type Shell, ShellError } from "./shell";

function print(shell: Shell, text: string) {
  if (text) shell.screen.push({ type: "output", text });
}

function printPrompt(shell: Shell, line: string) {
  shell.screen.push({ type: "prompt", text: `${getPrompt(shell)} ${line}` });
}

function writeFile(
  shell: Shell,
  target: string,
  text: string,
  isAppend: boolean,
) {
  const path = resolvePath(target, shell.cwd);
  const node = getNode(shell.home, path);
  if (node?.type === "directory") {
    throw new ShellError(`bash: ${target}: Is a directory`);
  }

  const content = isAppend && node?.content ? `${node.content}\n${text}` : text;
  if (!putNode(shell.home, path, createFile(content, getUser(shell)))) {
    throw new ShellError(`bash: ${target}: No such file or directory`);
  }
}

function runSimpleCommand(
  { words, redirect }: SimpleCommand,
  shell: Shell,
  input: string | null,
  isPiped: boolean,
) {
  const args = words.flatMap((word) => {
    const arg = expandWord(word, shell.env);
    // An unset variable disappears, but "" is still an argument.
    return arg || /["']/.test(word) ? [arg] : [];
  });
  const isRedirected = isPiped || redirect !== undefined;
  const output =
    args.length > 0 ? runCommand(args, { input, isRedirected, shell }) : "";
  if (!redirect) return output;

  const target = expandWord(redirect.target, shell.env);
  writeFile(shell, target, output, redirect.isAppend);
  return "";
}

/** Prints the result and returns whether the last command worked. */
function runPipeline({ commands }: Pipeline, shell: Shell) {
  let output: string | null = null;
  let isOk = true;

  for (const command of commands) {
    const isPiped = command !== commands.at(-1);
    try {
      output = runSimpleCommand(command, shell, output, isPiped);
      isOk = true;
    } catch (error) {
      if (!(error instanceof ShellError)) throw error;
      print(shell, error.message);
      output = "";
      isOk = false;
    }
  }
  print(shell, output ?? "");
  return isOk;
}

function runPipelines(pipelines: Pipeline[], shell: Shell) {
  let isOk = true;
  for (const pipeline of pipelines) {
    const { operator } = pipeline;
    if (operator === "&&" && !isOk) continue;
    if (operator === "||" && isOk) continue;
    isOk = runPipeline(pipeline, shell);
  }
}

const needsPassword = (pipelines: Pipeline[]) =>
  pipelines.some(({ commands }) =>
    commands.some(
      ({ words }) => words.length > 1 && words[0].toLowerCase() === "sudo",
    ),
  );

/** Handles Enter. Commands change a copy of the shell, which this returns. */
export function submit(oldShell: Shell, line: string): Shell {
  const shell = structuredClone(oldShell);

  if (shell.sudoLine !== null) {
    // Any password will do.
    const pipelines = parse(shell.sudoLine);
    shell.sudoLine = null;
    print(shell, "[sudo] password for user:");
    runPipelines(pipelines, shell);
    return shell;
  }

  if (!line.trim()) return oldShell;
  printPrompt(shell, line);

  try {
    const expandedLine = expandHistory(line, shell.history);
    shell.history.push(expandedLine);

    const pipelines = parse(expandedLine);
    if (needsPassword(pipelines)) shell.sudoLine = expandedLine;
    else runPipelines(pipelines, shell);
  } catch (error) {
    if (!(error instanceof ShellError)) throw error;
    print(shell, error.message);
  }
  return shell;
}

/** Handles Ctrl+C. */
export function interrupt(oldShell: Shell, line: string): Shell {
  const shell = structuredClone(oldShell);
  if (shell.sudoLine === null) {
    printPrompt(shell, `${line}^C`);
  } else {
    shell.sudoLine = null;
    print(shell, "^C\nsudo: password prompt cancelled");
  }
  return shell;
}
