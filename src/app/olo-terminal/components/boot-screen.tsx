import { useEffect, useEffectEvent, useState } from "react";

import { getCpuName, getDeviceMemory } from "../lib/browser";
import styles from "../styles.module.css";

const LINE_DELAY_MS = 120;

const getBootLines = () => [
  "OLO-BIOS v2.04 (C) 2026 Olo Technologies, Inc.",
  `CPU: ${getCpuName()}`,
  `Memory Test: ${(getDeviceMemory() ?? 16) * 1024}MB RAM OK`,
  "Detecting storage devices... /dev/sda1 (50GB SSD) detected.",
  "Loading kernel olo-kernel-5.15.0-olo-generic... done.",
  "Mounting root filesystem (type ext4) on /dev/sda1...",
  "Initializing OloOS system services...",
  "[  OK  ] Started LVM Metadata Daemon.",
  "[  OK  ] Started Network Time Service.",
  "[  OK  ] Started D-Bus System Message Bus.",
  "[  OK  ] Started Logger Service.",
  "[  OK  ] Reached target Multi-User System.",
  "[  OK  ] Started Olo Shell Environment.",
  "",
  "Welcome to OloOS v2.0 browser terminal.",
  "Type 'help' to see available commands.",
];

export function BootScreen({ onDone }: { onDone: () => void }) {
  const [lines] = useState(getBootLines);
  const [lineCount, setLineCount] = useState(0);

  const showNextLine = useEffectEvent(() => {
    if (lineCount < lines.length) setLineCount(lineCount + 1);
    else onDone();
  });

  const skip = useEffectEvent((event: KeyboardEvent) => {
    const isShortcut = event.ctrlKey || event.metaKey || event.altKey;
    // Tab still reaches the home link.
    if (event.repeat || isShortcut || event.key === "Tab") return;
    // Keeps the key from being typed into the prompt that appears.
    if (event.key.length === 1) event.preventDefault();
    onDone();
  });

  useEffect(() => {
    const timer = setInterval(() => showNextLine(), LINE_DELAY_MS);
    const handleKeyDown = (event: KeyboardEvent) => skip(event);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div
      role="presentation"
      className="flex min-h-dvh items-center justify-center bg-[#1a1b26] p-4 font-mono font-bold text-[#a9b1d6] select-none"
      onClick={onDone}
    >
      <div className="flex h-[60dvh] w-full max-w-3xl flex-col rounded-xl border border-[#414868] bg-[#16161e] p-4 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8),0_0_40px_rgba(169,177,214,0.06)] sm:p-6">
        {/* A reversed column stays scrolled to the newest line. */}
        <div className="flex min-h-0 flex-1 scrollbar-none flex-col-reverse overflow-y-auto text-xs sm:text-sm">
          <div className="mb-auto space-y-1 whitespace-pre-wrap wrap-anywhere">
            {lines.slice(0, lineCount).map((line, index) => (
              <div key={index}>{line}</div>
            ))}
            <span
              aria-hidden="true"
              className={`${styles.bootCursor} ml-1 inline-block h-4 w-2 bg-current align-[-0.15rem]`}
            />
          </div>
        </div>
        <div
          aria-hidden="true"
          className="mt-4 h-[3px] shrink-0 overflow-hidden rounded-full bg-current/12"
        >
          <div
            className="h-full origin-left bg-current transition-transform duration-250 ease-out"
            style={{ transform: `scaleX(${lineCount / lines.length})` }}
          />
        </div>
        <div className="mt-4 text-center text-xs text-balance opacity-50 motion-safe:animate-pulse">
          [ Press any key or click to skip boot sequence ]
        </div>
      </div>
    </div>
  );
}
