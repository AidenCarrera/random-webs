"use client";

import { useRef, useState, useSyncExternalStore } from "react";

const PASSWORD = "olo";
const STORAGE_KEY = "developer-gate-unlocked";

function subscribeToOtherTabs(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readUnlock() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function saveUnlock() {
  try {
    localStorage.setItem(STORAGE_KEY, "true");
  } catch {
    // Storage is unavailable, so the unlock lasts for this visit only.
  }
}

/** Shows its children once the password has been entered in this browser. */
export function PasswordGate({ children }: { children: React.ReactNode }) {
  const lettersRef = useRef<HTMLSpanElement>(null);
  const [attempt, setAttempt] = useState("");
  const [hasFailed, setHasFailed] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  // null until the browser has been asked, so the server renders nothing.
  const wasUnlocked = useSyncExternalStore(
    subscribeToOtherTabs,
    readUnlock,
    () => null,
  );

  if (wasUnlocked === null) return null;
  if (isUnlocked || wasUnlocked) return children;

  const enter = (value: string) => {
    // Phones like to start with a capital letter.
    const letters = value.toLowerCase();
    setHasFailed(false);
    setAttempt(letters);
    if (letters.length < PASSWORD.length) return;

    if (letters === PASSWORD) {
      saveUnlock();
      setIsUnlocked(true);
      return;
    }

    setHasFailed(true);
    setAttempt("");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    lettersRef.current?.animate(
      { translate: ["0", "-0.75rem", "0.6rem", "-0.35rem", "0"] },
      350,
    );
  };

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-8 p-6">
      <label className="relative isolate cursor-text px-16 pt-10 pb-12">
        <span className="sr-only">Password</span>
        <input
          value={attempt}
          onChange={(event) => enter(event.target.value)}
          maxLength={PASSWORD.length}
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={hasFailed}
          aria-describedby="password-error"
          className="peer absolute inset-0 text-base opacity-0"
        />
        <span
          ref={lettersRef}
          aria-hidden="true"
          className="flex gap-6 font-mono text-7xl font-black sm:text-8xl"
        >
          {[...attempt.padEnd(PASSWORD.length, "?")].map((letter, index) => (
            <span
              key={index}
              className={`transition-colors duration-300 ${index < attempt.length ? "text-white" : "text-white/20"}`}
            >
              {letter}
            </span>
          ))}
        </span>
        {/* Light from under the door, brighter with every letter. */}
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 bottom-0 -z-10 h-28 transition-[opacity,color] duration-500 ${hasFailed ? "text-rose-400" : "text-white"}`}
          style={{ opacity: 0.45 + attempt.length * 0.25 }}
        >
          <span className="absolute inset-0 bg-[radial-gradient(50%_100%_at_bottom,currentColor,transparent)] opacity-20" />
          <span className="absolute inset-x-0 bottom-0 h-0.5 bg-linear-to-r from-transparent via-current to-transparent" />
        </span>
      </label>
      <p id="password-error" role="alert" className="h-5 text-sm text-rose-300">
        {hasFailed && "Incorrect password."}
      </p>
    </div>
  );
}
