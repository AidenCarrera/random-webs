import { isNarrowScreen } from "../browser";
import {
  createDirectory,
  createFile,
  type Directory,
  type FileNode,
  getNode,
  getTimestamp,
  putNode,
  removeNode,
  resolvePath,
  splitPath,
} from "../files";
import { getUser, type Shell, ShellError } from "../shell";
import { type Commands, parseFlags } from "./command";

function find(shell: Shell, target: string) {
  const path = resolvePath(target, shell.cwd);
  return { path, node: getNode(shell.home, path) };
}

/** Reads the given files, or what was piped in when there are none. */
function readInput(
  command: string,
  targets: string[],
  shell: Shell,
  input: string | null,
) {
  if (targets.length === 0) {
    if (input !== null) return input;
    throw new ShellError(`${command}: missing file operand`);
  }

  return targets
    .map((target) => {
      const { node } = find(shell, target);
      if (!node) {
        throw new ShellError(
          `${command}: ${target}: No such file or directory`,
        );
      }
      if (node.type === "directory") {
        throw new ShellError(`${command}: ${target}: Is a directory`);
      }
      return node.content;
    })
    .join("\n");
}

const holdsCurrentDirectory = (shell: Shell, path: string) =>
  `${shell.cwd}/`.startsWith(`${path}/`);

const formatName = (name: string, node: FileNode) =>
  node.type === "directory" ? `${name}/` : name;

function formatLong(name: string, node: FileNode) {
  const isDirectory = node.type === "directory";
  const size = isDirectory ? 4096 : node.content.length;
  return [
    isDirectory ? "drwxr-xr-x" : "-rw-r--r--",
    // A phone has no room for the links, owner, and group.
    ...(isNarrowScreen() ? [] : [isDirectory ? 2 : 1, node.owner, node.owner]),
    String(size).padStart(5),
    node.modified,
    formatName(name, node),
  ].join(" ");
}

function drawTree(directory: Directory, indent = ""): string[] {
  const entries = Object.entries(directory.children);
  return entries.flatMap(([name, node], index) => {
    const isLast = index === entries.length - 1;
    const line = `${indent}${isLast ? "`--" : "|--"} ${formatName(name, node)}`;
    if (node.type === "file") return line;
    return [line, ...drawTree(node, `${indent}${isLast ? "    " : "|   "}`)];
  });
}

/** Copies for both cp and mv, and returns the path it copied from. */
function copy(command: "cp" | "mv", operands: string[], shell: Shell) {
  const [from, to] = operands;
  if (!from || !to) throw new ShellError(`${command}: missing file operand`);

  const source = find(shell, from);
  if (!source.node) {
    throw new ShellError(
      `${command}: cannot stat '${from}': No such file or directory`,
    );
  }

  let destination = find(shell, to);
  if (destination.node?.type === "directory") {
    destination = find(
      shell,
      `${destination.path}/${splitPath(source.path).name}`,
    );
  }
  if (`${destination.path}/`.startsWith(`${source.path}/`)) {
    throw new ShellError(`${command}: cannot put '${from}' into itself`);
  }
  if (destination.node?.type === "directory") {
    throw new ShellError(`${command}: cannot overwrite directory '${to}'`);
  }
  if (!putNode(shell.home, destination.path, structuredClone(source.node))) {
    throw new ShellError(
      `${command}: cannot create '${to}': No such file or directory`,
    );
  }
  return source.path;
}

export const fileCommands: Commands = {
  ls: {
    usage: "[-l] [-a] [path]",
    description: "List files and directories",
    run({ args, isRedirected, shell }) {
      const { flags, operands } = parseFlags(args);
      const target = operands[0] ?? ".";
      const { path, node } = find(shell, target);
      if (!node) {
        throw new ShellError(
          `ls: cannot access '${target}': No such file or directory`,
        );
      }

      let entries: [string, FileNode][] = [[target, node]];
      if (node.type === "directory") {
        const parent = find(shell, `${path}/..`).node ?? node;
        entries = flags.has("a")
          ? [[".", node], ["..", parent], ...Object.entries(node.children)]
          : Object.entries(node.children).filter(([name]) => name[0] !== ".");
      }

      return flags.has("l")
        ? entries.map((entry) => formatLong(...entry)).join("\n")
        : entries
            .map((entry) => formatName(...entry))
            .join(isRedirected ? "\n" : "  ");
    },
  },

  cd: {
    usage: "[path]",
    description: "Change directory",
    run({ args: [target = "~"], shell }) {
      const { path, node } = find(shell, target);
      if (!node) {
        throw new ShellError(`-bash: cd: ${target}: No such file or directory`);
      }
      if (node.type === "file") {
        throw new ShellError(`-bash: cd: ${target}: Not a directory`);
      }
      shell.cwd = path;
    },
  },

  pwd: {
    description: "Print the current directory",
    run: ({ shell }) => shell.cwd,
  },

  tree: {
    usage: "[path]",
    description: "Show folders as a tree",
    run({ args: [target = "."], shell }) {
      const { node } = find(shell, target);
      if (node?.type !== "directory") {
        throw new ShellError(`tree: ${target}: Not a directory`);
      }
      return [target, ...drawTree(node)].join("\n");
    },
  },

  cat: {
    usage: "[path...]",
    description: "Print what's in a file",
    run: ({ args, input, shell }) => readInput("cat", args, shell, input),
  },

  grep: {
    usage: "[-i] text [path...]",
    description: "Find lines with some text",
    run({ args, input, shell }) {
      const { flags, operands } = parseFlags(args);
      const [query, ...targets] = operands;
      if (query === undefined) {
        throw new ShellError("grep: search query required");
      }

      const normalize = (text: string) =>
        flags.has("i") ? text.toLowerCase() : text;
      const matches = readInput("grep", targets, shell, input)
        .split("\n")
        .filter((line) => normalize(line).includes(normalize(query)));
      // Finding nothing counts as a failure for && and ||, but prints nothing.
      if (matches.length === 0) throw new ShellError();
      return matches.join("\n");
    },
  },

  wc: {
    usage: "[path...]",
    description: "Count lines and words",
    run({ args, input, shell }) {
      const { flags, operands } = parseFlags(args);
      const text = readInput("wc", operands, shell, input);
      const counts = {
        l: text ? text.split("\n").length : 0,
        w: text.match(/\S+/g)?.length ?? 0,
        c: text.length,
      };
      return Object.entries(counts)
        .filter(([flag]) => flags.size === 0 || flags.has(flag))
        .map(([, count]) => count)
        .join(" ");
    },
  },

  mkdir: {
    usage: "[-p] [path...]",
    description: "Make a directory",
    run({ args, shell }) {
      const { flags, operands } = parseFlags(args);
      if (operands.length === 0) {
        throw new ShellError("mkdir: missing operand");
      }

      for (const target of operands) {
        const fail = (reason: string) =>
          new ShellError(
            `mkdir: cannot create directory '${target}': ${reason}`,
          );
        const { path, node } = find(shell, target);
        if (node && (node.type === "file" || !flags.has("p"))) {
          throw fail("File exists");
        }

        const names = path.split("/");
        const missingPaths = names
          .map((_, index) => names.slice(0, index + 1).join("/"))
          .filter((ancestor) => !getNode(shell.home, ancestor));
        if (missingPaths.length > 1 && !flags.has("p")) {
          throw fail("No such file or directory");
        }
        for (const missingPath of missingPaths) {
          const directory = createDirectory(getUser(shell));
          if (!putNode(shell.home, missingPath, directory)) {
            throw fail("Not a directory");
          }
        }
      }
    },
  },

  touch: {
    usage: "[path...]",
    description: "Create an empty file",
    run({ args, shell }) {
      if (args.length === 0) {
        throw new ShellError("touch: missing file operand");
      }

      for (const target of args) {
        const { path, node } = find(shell, target);
        if (node) {
          node.modified = getTimestamp();
        } else if (!putNode(shell.home, path, createFile("", getUser(shell)))) {
          throw new ShellError(
            `touch: cannot touch '${target}': No such file or directory`,
          );
        }
      }
    },
  },

  cp: {
    usage: "[-r] from to",
    description: "Copy a file or folder",
    run({ args, shell }) {
      const { flags, operands } = parseFlags(args);
      const isRecursive = flags.has("r") || flags.has("R");
      const [from] = operands;
      if (
        from &&
        !isRecursive &&
        find(shell, from).node?.type === "directory"
      ) {
        throw new ShellError(
          `cp: -r not specified; omitting directory '${from}'`,
        );
      }
      copy("cp", operands, shell);
    },
  },

  mv: {
    usage: "from to",
    description: "Move or rename",
    run({ args, shell }) {
      const { operands } = parseFlags(args);
      const [from] = operands;
      if (from && holdsCurrentDirectory(shell, find(shell, from).path)) {
        throw new ShellError(`mv: cannot move '${from}': You are inside it`);
      }
      removeNode(shell.home, copy("mv", operands, shell));
    },
  },

  rm: {
    usage: "[-r] [-f] [path...]",
    description: "Delete a file or folder",
    run({ args, shell }) {
      const { flags, operands } = parseFlags(args);
      if (operands.length === 0) throw new ShellError("rm: missing operand");

      for (const target of operands) {
        const fail = (reason: string) =>
          new ShellError(`rm: cannot remove '${target}': ${reason}`);
        const { path, node } = find(shell, target);

        if (path === "~") {
          if (!flags.has("no-preserve-root")) {
            throw new ShellError(
              "rm: it is dangerous to operate recursively on '/'\nrm: use --no-preserve-root to override this fail-safe",
            );
          }
          shell.power = "panic";
          return;
        }
        if (!node) {
          if (flags.has("f")) continue;
          throw fail("No such file or directory");
        }
        if (node.type === "directory" && !flags.has("r") && !flags.has("R")) {
          throw fail("Is a directory");
        }
        if (holdsCurrentDirectory(shell, path)) {
          throw fail("You are inside it");
        }
        removeNode(shell.home, path);
      }
    },
  },

  rmdir: {
    usage: "[path...]",
    description: "Delete an empty folder",
    run({ args, shell }) {
      if (args.length === 0) throw new ShellError("rmdir: missing operand");

      for (const target of args) {
        const fail = (reason: string) =>
          new ShellError(`rmdir: failed to remove '${target}': ${reason}`);
        const { path, node } = find(shell, target);
        if (!node) throw fail("No such file or directory");
        if (node.type === "file") throw fail("Not a directory");
        if (Object.keys(node.children).length > 0) {
          throw fail("Directory not empty");
        }
        if (holdsCurrentDirectory(shell, path)) {
          throw fail("You are inside it");
        }
        removeNode(shell.home, path);
      }
    },
  },
};
