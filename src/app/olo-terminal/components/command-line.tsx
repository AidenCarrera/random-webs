import { type KeyboardEvent, type RefObject, useState } from "react";

import { complete } from "../lib/completion";
import { interrupt, submit } from "../lib/run";
import { getPrompt, type Shell } from "../lib/shell";

// Phone keyboards don't have these.
const TOUCH_KEYS = [
  { key: "Tab", label: "tab", name: "Complete" },
  { key: "ArrowUp", label: "↑", name: "Previous command" },
  { key: "ArrowDown", label: "↓", name: "Next command" },
  { key: "Ctrl+c", label: "^C", name: "Cancel" },
];

type CommandLineProps = {
  shell: Shell;
  inputRef: RefObject<HTMLInputElement | null>;
  onChange: (shell: Shell) => void;
};

export function CommandLine({ shell, inputRef, onChange }: CommandLineProps) {
  const [input, setInput] = useState("");
  /** How many commands back the arrow keys went. */
  const [historyOffset, setHistoryOffset] = useState(0);
  const isPassword = shell.sudoLine !== null;

  const finishLine = (newShell: Shell) => {
    onChange(newShell);
    setInput("");
    setHistoryOffset(0);
  };

  const completeInput = () => {
    if (isPassword) return;
    const { line, options } = complete(shell, input);
    setInput(line);
    if (options.length === 0) return;
    onChange({
      ...shell,
      screen: [
        ...shell.screen,
        { type: "prompt", text: `${getPrompt(shell)} ${input}` },
        { type: "output", text: options.join("   ") },
      ],
    });
  };

  const browseHistory = (step: number) => {
    const offset = historyOffset + step;
    if (isPassword || offset < 0 || offset > shell.history.length) return;
    setHistoryOffset(offset);
    setInput(offset === 0 ? "" : shell.history.at(-offset)!);
  };

  const actions: Record<string, () => void> = {
    Enter: () => finishLine(submit(shell, input)),
    Tab: completeInput,
    ArrowUp: () => browseHistory(1),
    ArrowDown: () => browseHistory(-1),
    "Ctrl+c": () => finishLine(interrupt(shell, input)),
    "Ctrl+l": () => onChange({ ...shell, screen: [] }),
    "Ctrl+d": () => {
      if (!input && !isPassword) finishLine(submit(shell, "exit"));
    },
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Shift+Tab leaves the terminal, Shift+arrows select text.
    if (event.nativeEvent.isComposing) return;
    if (event.shiftKey && event.key !== "Enter") return;

    const key = event.ctrlKey ? `Ctrl+${event.key.toLowerCase()}` : event.key;
    const { selectionStart, selectionEnd } = event.currentTarget;
    if (key === "Ctrl+c" && selectionStart !== selectionEnd) return;

    if (!Object.hasOwn(actions, key)) return;
    event.preventDefault();
    actions[key]();
  };

  return (
    <div className="border-t border-(--border)/25 pt-3 font-bold">
      <div className="flex flex-wrap items-center gap-x-2 text-[13px] sm:text-lg">
        <span className="wrap-anywhere">
          {isPassword ? "[sudo] password for user:" : getPrompt(shell)}
        </span>
        <input
          ref={inputRef}
          aria-label={isPassword ? "Password" : "Terminal command"}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          // Under 16px, iPhones zoom in on the field.
          className={`min-w-40 flex-1 bg-transparent text-base outline-none sm:text-lg ${
            isPassword ? "text-transparent caret-transparent" : ""
          }`}
          autoFocus
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          enterKeyHint="send"
          spellCheck={false}
        />
      </div>
      <div
        role="group"
        aria-label="Terminal keys"
        className="mt-3 hidden gap-2 pointer-coarse:flex"
      >
        {TOUCH_KEYS.map(({ key, label, name }) => (
          <button
            key={key}
            type="button"
            aria-label={name}
            // Keeps the focus in the field, so the keyboard stays open.
            onMouseDown={(event) => event.preventDefault()}
            onClick={actions[key]}
            className="h-10 flex-1 rounded-md border border-(--border)/60 text-sm active:bg-white/10"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
