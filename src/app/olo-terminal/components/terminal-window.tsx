import { Terminal } from "lucide-react";
import {
  type CSSProperties,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import type { Shell } from "../lib/shell";
import { MATRIX_THEME, type Theme } from "../lib/themes";
import styles from "../styles.module.css";
import { CommandLine } from "./command-line";
import { MatrixRain } from "./matrix-rain";
import { Settings } from "./settings";

const EXIT_DELAY_MS = 1500;
const LIGHTS = ["#e0af68", "#9ece6a", "#f7768e"];

type TerminalWindowProps = {
  shell: Shell;
  onChange: (shell: Shell) => void;
  onReboot: () => void;
};

export function TerminalWindow({
  shell,
  onChange,
  onReboot,
}: TerminalWindowProps) {
  const { isMatrixMode, power, screen } = shell;
  const [previewTheme, setPreviewTheme] = useState<Theme | null>(null);
  const theme = previewTheme ?? (isMatrixMode ? MATRIX_THEME : shell.theme);

  const screenRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const reboot = useEffectEvent(onReboot);

  useEffect(() => {
    // The screen is a reversed column, so 0 is the bottom.
    if (screenRef.current) screenRef.current.scrollTop = 0;
  }, [screen]);

  useEffect(() => {
    if (power !== "exiting") return;
    const timer = setTimeout(() => reboot(), EXIT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [power]);

  const focusInput = () => {
    // Leaves selected text alone so it can be copied.
    if (window.getSelection()?.isCollapsed) inputRef.current?.focus();
  };

  return (
    <div
      className="flex h-dvh items-center justify-center px-3 pt-13 pb-3 font-mono transition-colors duration-200 ease-out sm:px-4 sm:py-12"
      style={
        {
          "--border": theme.border,
          "--panel": theme.panel,
          backgroundColor: theme.bg,
          color: theme.text,
        } as CSSProperties
      }
    >
      <div aria-hidden="true" className={styles.ambient} />
      {isMatrixMode && <MatrixRain />}

      <div
        className="group/window relative flex animate-in fade-in zoom-in-95 selection:bg-(--border)/50 max-h-full min-h-[min(80dvh,100%)] w-full max-w-5xl flex-col rounded-xl border-2 border-(--border)/60 bg-(--panel) p-4 transition-[background-color,border-color,box-shadow] duration-200 ease-out sm:p-6"
        style={{
          boxShadow: `${theme.shadow}, 0 30px 80px -30px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.04)`,
        }}
      >
        <header className="flex items-center gap-4 border-b border-(--border)/45 pb-2">
          <div className="mr-auto flex items-center gap-2 text-sm font-bold tracking-wider">
            <Terminal aria-hidden="true" className="size-5" />
            {isMatrixMode ? "@@@@@@@@@@" : "OLO_SHELL_V2.0"}
          </div>
          <Settings
            theme={shell.theme}
            onChange={(newTheme) =>
              onChange({ ...shell, theme: newTheme, isMatrixMode: false })
            }
            onPreview={setPreviewTheme}
          />
          <div aria-hidden="true" className="flex gap-[0.45rem]">
            {LIGHTS.map((color) => (
              <span
                key={color}
                className="size-[0.7rem] rounded-full opacity-75 shadow-[inset_0_-1px_1px_rgba(0,0,0,0.35)] group-hover/window:opacity-100"
                style={{ background: color }}
              />
            ))}
          </div>
        </header>

        {/* A reversed column stays at the bottom when a phone keyboard opens. */}
        <div
          ref={screenRef}
          role="log"
          className={`${styles.screen} flex min-h-0 flex-1 flex-col-reverse overflow-y-auto py-4 pr-2 font-bold`}
          onClick={focusInput}
        >
          <div className="mb-auto whitespace-pre-wrap wrap-anywhere">
            {screen.map(({ type, text }, index) => (
              <div
                key={index}
                className={
                  type === "prompt"
                    ? "mt-3 mb-1 text-[13px] first:mt-0 sm:text-base"
                    : "text-xs leading-normal opacity-80 sm:text-sm sm:leading-relaxed"
                }
              >
                {text}
              </div>
            ))}
          </div>
        </div>

        <CommandLine shell={shell} inputRef={inputRef} onChange={onChange} />
      </div>
    </div>
  );
}
