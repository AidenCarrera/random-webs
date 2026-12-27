import { beforeEach, describe, expect, test, vi } from "vitest";

import { complete } from "../../src/app/olo-terminal/lib/completion";
import { interrupt, submit } from "../../src/app/olo-terminal/lib/run";
import { createShell, type Shell } from "../../src/app/olo-terminal/lib/shell";

const run = (...lines: string[]) => lines.reduce(submit, createShell());

/** Everything the last line printed. */
const getOutput = ({ screen }: Shell) =>
  screen
    .slice(screen.findLastIndex(({ type }) => type === "prompt") + 1)
    .map(({ text }) => text)
    .join("\n");

const outputOf = (...lines: string[]) => getOutput(run(...lines));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});

describe("chaining", () => {
  test("prints every command and passes changes along", () => {
    expect(outputOf("echo a; echo b")).toBe("a\nb");
    expect(outputOf("mkdir x && cd x && pwd")).toBe("~/x");
    expect(outputOf("export A=1; echo $A")).toBe("1");
  });

  test("&& and || skip only the next command", () => {
    expect(outputOf("nope && echo no; echo yes")).toBe(
      "bash: nope: command not found\nyes",
    );
    expect(outputOf("echo a || echo b && echo c")).toBe("a\nc");
    expect(outputOf("nope && echo a | cat")).not.toContain("a\n");
  });

  test("pipes keep lines whole", () => {
    expect(outputOf("cat projects/notes.txt | grep -i RUST")).toBe(
      "3. Learn Rust",
    );
    expect(outputOf("ls | grep txt")).toBe("readme.txt");
    expect(outputOf("ls | wc -l")).toBe("3");
    expect(outputOf("echo Moooo | cowsay")).toContain("< Moooo >");
  });

  test.each(["| ls", "ls |", "ls &&", "ls ;; ls", "ls >", "ls > | cat"])(
    "%s is a syntax error",
    (line) => expect(outputOf(line)).toContain("syntax error"),
  );

  test("a semicolon can end the line", () => {
    expect(outputOf("echo a;")).toBe("a");
  });
});

describe("quotes and variables", () => {
  test.each([
    ['echo "a > b; c"  d', "a > b; c d"],
    [
      "echo $USER ${USER}s \"$USER\" '$USER' \\$USER",
      "user users user $USER $USER",
    ],
    ["echo $constructor.", "."],
    ["echo it's fine", "it's fine"],
    ["echo -n hi", "-n hi"],
    ["ECHO a&b", "a&b"],
  ])("%s", (line, output) => expect(outputOf(line)).toBe(output));
});

describe("files", () => {
  test("redirects write and append", () => {
    expect(outputOf("echo a > f", "echo b>>f", "cat f")).toBe("a\nb");
    expect(outputOf("echo a > config")).toBe("bash: config: Is a directory");
    expect(outputOf("echo a > x/y")).toContain("No such file or directory");
  });

  test("a failed command leaves the file alone", () => {
    expect(outputOf("echo a > f", "nope > f", "cat f")).toBe("a");
  });

  test("ls hides dotfiles and lines up new files with old ones", () => {
    expect(outputOf("touch .x", "ls")).toBe("projects/  readme.txt  config/");
    const rows = outputOf("touch .x", "ls -la").split("\n");
    expect(rows).toHaveLength(6);
    expect(new Set(rows.map((row) => row.search(/\S+$/))).size).toBe(1);
  });

  test("mkdir only makes parents with -p", () => {
    expect(outputOf("mkdir a/b/c")).toContain("No such file or directory");
    expect(outputOf("mkdir -p a/b/c", "tree a")).toBe("a\n`-- b/\n    `-- c/");
    expect(outputOf("mkdir -p readme.txt/x")).toContain("Not a directory");
  });

  test("rm takes several files and guards folders", () => {
    expect(outputOf("rm readme.txt config/settings.json", "ls . config")).toBe(
      "projects/  config/",
    );
    expect(outputOf("rm config")).toContain("Is a directory");
    expect(outputOf("cd projects", "rm -r ../projects")).toContain("inside");
  });

  test("cp and mv", () => {
    expect(
      outputOf("cp readme.txt projects", "mv readme.txt hi", "ls . "),
    ).toBe("projects/  config/  hi");
    expect(
      outputOf("cp -r projects p2", "rm p2/notes.txt", "ls projects"),
    ).toBe("secret_project.txt  notes.txt");
    for (const line of ["mv projects projects/x", "mv ~ config", "cp hi"]) {
      const shell = run(line);
      expect(getOutput(shell)).toMatch(/^(mv|cp): /);
      expect(Object.keys(shell.home.children)).toHaveLength(3);
    }
  });

  test("names of built-in object properties are just names", () => {
    expect(outputOf("constructor")).toContain("command not found");
    expect(outputOf("cat constructor")).toContain("No such file");
  });
});

describe("sudo", () => {
  test("asks for a password, then runs the whole line as root", () => {
    const waiting = run("echo a && sudo whoami");
    expect(waiting.sudoLine).not.toBeNull();
    expect(getOutput(waiting)).toBe("");

    const done = submit(waiting, "hunter2");
    expect(getOutput(done)).toBe("[sudo] password for user:\na\nroot");
    expect(done.env.USER).toBe("user");
    expect(JSON.stringify(done)).not.toContain("hunter2");
  });

  test("keeps flags", () => {
    expect(outputOf("sudo ls -l", "x")).toContain("drwxr-xr-x");
    expect(outputOf("sudo rm -rf /", "x")).toContain("Nice try");
  });

  test("Ctrl+C cancels it", () => {
    const shell = interrupt(run("sudo whoami"), "");
    expect(shell.sudoLine).toBeNull();
    expect(getOutput(shell)).toContain("cancelled");
  });
});

test("history expansion stores the expanded line", () => {
  expect(outputOf("echo hi", "!!", "!!")).toBe("hi");
  expect(outputOf("echo hi", "pwd", "!echo there")).toBe("hi there");
  expect(run("echo hi", "!1").history).toEqual(["echo hi", "echo hi"]);
  expect(outputOf("!9")).toBe("bash: !9: event not found");
});

test("commands don't change the shell they were given", () => {
  const shell = createShell();
  const before = structuredClone(shell);
  submit(shell, "touch readme.txt a; cd config; export A=1; matrix");
  expect(shell).toEqual(before);
});

test("commands that change the terminal", () => {
  expect(run("echo a", "clear").screen).toEqual([]);
  expect(run("matrix", "theme Amber")).toMatchObject({
    theme: { name: "Amber" },
    isMatrixMode: false,
  });
  expect(run("rm -rf /").power).toBe("booting");
  expect(run("rm -rf / --no-preserve-root").power).toBe("panic");
  expect(run("exit").power).toBe("exiting");
});

test("help lists commands with a description, and fits a phone", () => {
  expect(outputOf("help")).toMatch(/^ls \[-l\] \[-a\] \[path\] +- List/m);
  expect(outputOf("help")).not.toContain("vim");

  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const rows = outputOf("help").split("\n").slice(0, -1);
  expect(Math.max(...rows.map((row) => row.length))).toBeLessThanOrEqual(40);
});

test("speech bubbles wrap long text", () => {
  const rows = outputOf(`cowsay ${"moo ".repeat(20)}${"o".repeat(40)}`)
    .split("\n")
    .filter((row) => row.includes("<"));
  expect(rows.length).toBeGreaterThan(3);
  expect(new Set(rows.map((row) => row.length)).size).toBe(1);
});

describe("tab completion", () => {
  test.each([
    ["neo", "neofetch "],
    ["sudo neo", "sudo neofetch "],
    ["ls; neo", "ls; neofetch "],
    ["cat re", "cat readme.txt "],
    ["cd pro", "cd projects/"],
    ["cat projects/n", "cat projects/notes.txt "],
    ["cat ~/projects/n", "cat ~/projects/notes.txt "],
    ["cat xyz", "cat xyz"],
  ])("%s", (line, completed) => {
    expect(complete(createShell(), line)).toEqual({
      line: completed,
      options: [],
    });
  });

  test("lists options when several match", () => {
    expect(complete(createShell(), "cat projects/")).toEqual({
      line: "cat projects/",
      options: ["secret_project.txt", "notes.txt"],
    });
    expect(complete(createShell(), "gho").line).toBe("ghostsay ");
    expect(complete(run("touch abc1 abc2"), "cat a")).toEqual({
      line: "cat abc",
      options: [],
    });
  });
});
