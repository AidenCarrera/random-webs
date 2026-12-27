import { useEffect, useRef } from "react";

import type { Race } from "../hooks/use-race";
import { getWordStart } from "../lib/race";
import styles from "../styles.module.css";

type TextPanelProps = { race: Race; onType: (typed: string) => void };

/** Typed on directly, with the real text field hidden on top. */
export function TextPanel({ race, onType }: TextPanelProps) {
  const { text, position, mistakes, countdown } = race;
  const boxRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const box = boxRef.current!;
    // Keeps one line above the current one, and never shows half a line.
    const line = parseFloat(getComputedStyle(box).lineHeight);
    const above = Math.floor(caretRef.current!.offsetTop / line) - 1;
    box.scrollTo({ top: above * line, behavior: "smooth" });
  }, [position]);

  return (
    <div className={styles.textPanel} data-waiting={countdown > 0 || undefined}>
      <div ref={boxRef} className={styles.text}>
        <span>{text.slice(0, position)}</span>
        <span
          key={mistakes}
          ref={caretRef}
          data-wrong={mistakes > 0 || undefined}
        >
          {text[position]}
        </span>
        <span>{text.slice(position + 1)}</span>
      </div>
      <input
        type="text"
        aria-label={`Type: ${text}`}
        autoFocus
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={text.slice(getWordStart(text, position), position)}
        onChange={(event) => onType(event.target.value)}
        // The next letter always goes at the end.
        onSelect={({ currentTarget: field }) => {
          const end = field.value.length;
          if (field.selectionStart !== end) field.setSelectionRange(end, end);
        }}
        onPaste={(event) => event.preventDefault()}
      />
    </div>
  );
}
