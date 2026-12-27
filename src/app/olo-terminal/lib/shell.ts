import { createHome, type Directory } from "./files";
import { THEMES, type Theme } from "./themes";

export type Shell = {
  power: "booting" | "on" | "exiting" | "panic";
  startedAt: number;
  cwd: string;
  env: Record<string, string>;
  home: Directory;
  history: string[];
  screen: { type: "prompt" | "output"; text: string }[];
  /** The line that runs once the sudo password is in. */
  sudoLine: string | null;
  theme: Theme;
  isMatrixMode: boolean;
};

/** A command failed. The message is what the terminal prints. */
export class ShellError extends Error {}

export const createShell = (): Shell => ({
  power: "booting",
  startedAt: Date.now(),
  cwd: "~",
  env: { HOME: "~", PATH: "/usr/bin:/bin", USER: "user" },
  home: createHome(),
  history: [],
  screen: [
    {
      type: "output",
      text: [
        "Welcome to OloOS v2.0 browser terminal.",
        "Initializing OloOS environment...",
        "System loaded.",
        "Type 'help' for available commands.",
      ].join("\n"),
    },
  ],
  sudoLine: null,
  theme: THEMES[0],
  isMatrixMode: false,
});

export const getUser = (shell: Shell) => shell.env.USER || "user";

export function getPrompt(shell: Shell) {
  const user = getUser(shell);
  return `${user}@olo:${shell.cwd}${user === "root" ? "#" : "$"}`;
}
