import {
  getConnectionType,
  getCpuName,
  getDeviceMemory,
  isNarrowScreen,
} from "../browser";
import { getUser, type Shell, ShellError } from "../shell";
import { MATRIX_THEME, THEMES } from "../themes";
import { type Commands, parseFlags } from "./command";

const LOGO = String.raw`
       /\
      /  \
     / /\ \
    / /  \ \
   / /    \ \
  / /      \ \
 / /        \ \
/_/          \_\
`
  .split("\n")
  .slice(1, -1);

function formatUptime(startedAt: number) {
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

function showSystem({ shell }: { shell: Shell }) {
  const theme = shell.isMatrixMode ? MATRIX_THEME : shell.theme;
  const memory = getDeviceMemory();
  const connection = getConnectionType();
  const browser = navigator.userAgent.split(" ").slice(-2).join(" ");

  const info = [
    "OS: OloOS v2.0 x86_64",
    `Host: ${window.location.host}`,
    "Kernel: 5.15.0-olo-generic",
    `Uptime: ${formatUptime(shell.startedAt)}`,
    `Directory: ${shell.cwd}`,
    `Theme: ${theme.name}`,
    `Memory: ${memory ? `${memory} GB` : "Unknown / Sandbox Memory"}`,
    `Browser: ${browser}${connection ? ` (${connection})` : ""}`,
    "Shell: Olo-Shell v2.0",
    `Resolution: ${window.innerWidth}x${window.innerHeight}`,
    "Terminal: OloTerm (React Canvas)",
    `CPU: ${getCpuName()}`,
    "GPU: CSS-4D Accelerated Ray Tracing Quantum-Entangled Display",
  ];

  if (isNarrowScreen()) return [...LOGO, "", ...info].join("\n");
  return info
    .map((line, index) => `${(LOGO[index] ?? "").padEnd(25)} ${line}`)
    .join("\n");
}

export const systemCommands: Commands = {
  echo: {
    usage: "[text...]",
    description: "Repeat some text",
    run: ({ args }) => args.join(" "),
  },

  clear: {
    description: "Clear the screen",
    run({ shell }) {
      shell.screen = [];
    },
  },

  history: {
    description: "List what you've typed",
    run: ({ shell }) =>
      shell.history.map((line, i) => `  ${i + 1}  ${line}`).join("\n"),
  },

  whoami: {
    description: "Show the current user",
    run: ({ shell }) => getUser(shell),
  },

  date: {
    description: "Show the date and time",
    run: () => new Date().toString(),
  },

  export: {
    usage: "[name=value]",
    description: "Set a variable",
    run({ args, shell }) {
      if (args.length === 0) {
        return Object.entries(shell.env)
          .map(([name, value]) => `declare -x ${name}="${value}"`)
          .join("\n");
      }
      for (const arg of args) {
        const [, name, value] = arg.match(/^([a-z_]\w*)(?:=(.*))?$/is) ?? [];
        if (!name) {
          throw new ShellError(`export: '${arg}': not a valid identifier`);
        }
        shell.env[name] = value ?? shell.env[name] ?? "";
      }
    },
  },

  theme: {
    usage: "[name]",
    description: "List or change color themes",
    run({ args: [name], shell }) {
      if (!name) {
        return THEMES.map((theme) => {
          const isCurrent = theme.name === shell.theme.name;
          return `${isCurrent ? "*" : " "} ${theme.name.toLowerCase()}`;
        }).join("\n");
      }

      const theme = THEMES.find(
        (option) => option.name.toLowerCase() === name.toLowerCase(),
      );
      if (!theme) throw new ShellError(`theme: ${name}: No such theme`);
      shell.theme = theme;
      shell.isMatrixMode = false;
    },
  },

  matrix: {
    description: "Toggle Matrix digital rain",
    run({ shell }) {
      shell.isMatrixMode = !shell.isMatrixMode;
      return shell.isMatrixMode
        ? "Wake up, Neo..."
        : "Deactivating Matrix protocol...";
    },
  },

  fetch: { description: "Show the system card", run: showSystem },
  neofetch: { run: showSystem },

  exit: {
    description: "Log out and start over",
    run({ shell }) {
      shell.power = "exiting";
      return "logout\nClosing browser session...";
    },
  },

  uname: {
    run: ({ args }) =>
      parseFlags(args).flags.has("a")
        ? "OloOS browser-simulation 5.15.0-olo-generic #1 SMP Jul 4 x86_64 OloOS"
        : "OloOS",
  },

  ps: {
    run: ({ shell }) =>
      [
        "  PID TTY          TIME CMD",
        "    1 ?        00:00:02 init",
        "   10 ?        00:00:05 next-router-worker",
        "   15 ?        00:00:12 node-dev-server",
        "   20 ?        00:00:04 chromium-render-sandbox",
        "  102 tty1     00:00:01 bash",
        ...(shell.isMatrixMode ? ["  105 tty1     00:00:15 matrix-rain"] : []),
        "  108 tty1     00:00:00 ps",
      ].join("\n"),
  },

  free: {
    run({ args }) {
      const isHuman = parseFlags(args).flags.has("h");
      const format = (megabytes: number) => {
        if (!isHuman) return String(megabytes);
        return megabytes < 1024
          ? `${megabytes}Mi`
          : `${(megabytes / 1024).toFixed(1)}Gi`;
      };
      // Three columns are all a phone has room for.
      const columns = isNarrowScreen() ? 3 : 6;
      const formatRow = (label: string, cells: string[]) =>
        label.padEnd(7) +
        cells
          .slice(0, columns)
          .map((cell) => cell.padStart(12))
          .join("");

      const total = 16384;
      const used = Math.floor(4000 + Math.random() * 500);
      return [
        formatRow("", [
          "total",
          "used",
          "free",
          "shared",
          "buff/cache",
          "available",
        ]),
        formatRow(
          "Mem:",
          [total, used, total - used, 256, 4096, 12000].map(format),
        ),
        formatRow("Swap:", [4096, 512, 3584].map(format)),
      ].join("\n");
    },
  },

  df: {
    run: () =>
      [
        "Filesystem      Size  Used Avail Use% Mounted on",
        "/dev/sda1        50G   12G   38G  24% /",
        "tmpfs           8.0G     0  8.0G   0% /dev/shm",
      ].join("\n"),
  },
};
