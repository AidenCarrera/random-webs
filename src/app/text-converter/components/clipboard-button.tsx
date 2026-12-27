import { useState } from "react";

const RESULT_MS = 1600;

type ClipboardButtonProps = {
  label: string;
  doneLabel: string;
  onClick: () => Promise<void>;
  disabled?: boolean;
};

/** Says for a moment whether it worked, since browsers can block it. */
export function ClipboardButton({
  label,
  doneLabel,
  onClick,
  disabled,
}: ClipboardButtonProps) {
  const [result, setResult] = useState<string | null>(null);

  const handleClick = async () => {
    try {
      await onClick();
      setResult(doneLabel);
    } catch {
      setResult("Blocked");
    }
    setTimeout(setResult, RESULT_MS, null);
  };

  return (
    <button type="button" disabled={disabled} onClick={handleClick}>
      <span aria-live="polite">{result ?? label}</span>
    </button>
  );
}
