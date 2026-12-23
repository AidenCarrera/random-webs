import { useEffect, useEffectEvent, useState } from "react";

export type CipherStatus = "encrypted" | "decrypting" | "decrypted";

type CipherTextProps = {
  text: string;
  className?: string;
  /** Applied to the letters that have not been decrypted yet. */
  cipherClassName?: string;
  hideSpaces?: boolean;
  onStatusChange?: (status: CipherStatus) => void;
};

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const TICK_MS = 30;

/** Looks random, but the server and the browser agree on every letter. */
function cipherLetter(charCode: number, index: number, seed: number) {
  const hash =
    Math.imul(index + 1, 0x9e3779b1) ^
    Math.imul(charCode + seed * 131, 0x85ebca6b);
  return LETTERS[((hash ^ (hash >>> 15)) >>> 0) % LETTERS.length];
}

/** Text that decrypts while hovered, or all the way after a tap or key press. */
export function CipherText({
  text,
  className = "",
  cipherClassName = "",
  hideSpaces = false,
  onStatusChange,
}: CipherTextProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [resolved, setResolved] = useState(0);

  const tick = useEffectEvent(() => {
    // Long passages move faster, so none takes more than about a minute.
    const next = resolved + Math.max(0.45, text.length / 2000);
    if (next < text.length) {
      setResolved(next);
      return;
    }

    // Infinity keeps the text readable even if it changes later.
    setResolved(Infinity);
    setIsRunning(false);
    onStatusChange?.("decrypted");
  });

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [isRunning]);

  if (resolved === Infinity) {
    return (
      <p data-revealed className={className}>
        {text}
      </p>
    );
  }

  const start = () => {
    setIsRunning(true);
    if (resolved === 0) onStatusChange?.("decrypting");
  };

  const seed = Math.floor(resolved * 10);
  const cipher = Array.from(text, (char, index) =>
    char === " " && !hideSpaces
      ? " "
      : cipherLetter(char.charCodeAt(0), index, seed),
  ).join("");

  return (
    <button
      type="button"
      aria-label="Encrypted text. Press to decrypt."
      onClick={start}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") start();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setIsRunning(false);
      }}
      data-decrypting={isRunning || undefined}
      className={`mx-auto block cursor-default transition-[text-shadow] duration-500 data-decrypting:[text-shadow:0_0_10px_color-mix(in_srgb,currentColor_40%,transparent)] ${className}`}
    >
      {text.slice(0, resolved)}
      <span className={`break-all ${cipherClassName}`}>
        {cipher.slice(resolved)}
      </span>
    </button>
  );
}
