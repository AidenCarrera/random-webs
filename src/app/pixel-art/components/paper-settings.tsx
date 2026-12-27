import { Image as ImageIcon, Plus, X } from "lucide-react";
import { useRef, useState } from "react";

import { drawingStore } from "../lib/drawing";
import { isDark, PAPERS, SKY } from "../lib/papers";
import styles from "../styles.module.css";

/** A picture under the drawing, to trace. It never leaves the browser. */
export type Reference = { src: string; strength: number };

type PaperSettingsProps = {
  paper: string;
  reference: Reference | null;
  onReferenceChange: (reference: Reference | null) => void;
};

export function PaperSettings({
  paper,
  reference,
  onReferenceChange,
}: PaperSettingsProps) {
  const input = useRef<HTMLInputElement>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [lastMixed, setLastMixed] = useState(SKY);
  const isMixed = !Object.values(PAPERS).includes(paper);
  const mixed = isMixed ? paper : lastMixed;

  const choose = (next: string) => {
    setLastMixed(mixed);
    if (next !== paper) drawingStore.setPaper(next);
  };

  const open = async (file: File) => {
    const image = new Image();
    image.src = URL.createObjectURL(file);
    try {
      await image.decode();
      setHasFailed(false);
      onReferenceChange({ src: image.src, strength: 0.5 });
    } catch {
      URL.revokeObjectURL(image.src);
      setHasFailed(true);
    }
  };

  return (
    <div className={styles.paper}>
      <h2>Paper</h2>
      <div role="group" aria-label="Paper" className={styles.papers}>
        {Object.entries(PAPERS).map(([name, color]) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={`${name} paper`}
            aria-pressed={color === paper}
            onClick={() => choose(color)}
            style={{ "--paper": color || "initial" } as React.CSSProperties}
          />
        ))}
        <label
          title="Your own color"
          data-chosen={isMixed || undefined}
          style={{
            background: mixed,
            color: isDark(mixed) ? "var(--cream)" : "var(--navy)",
          }}
        >
          <Plus aria-hidden="true" />
          <input
            type="color"
            aria-label="Your own paper color"
            value={mixed}
            // Picks the color it shows, even if the picker closes without a change.
            onClick={() => choose(mixed)}
            onChange={(event) => choose(event.target.value)}
          />
        </label>
      </div>

      {reference ? (
        <div className={styles.reference}>
          <ImageIcon aria-hidden="true" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={reference.strength}
            onChange={(event) =>
              onReferenceChange({
                ...reference,
                strength: event.target.valueAsNumber,
              })
            }
            // Keeps the keyboard shortcuts working.
            onPointerUp={(event) => event.currentTarget.blur()}
            aria-label="Picture strength"
            aria-valuetext={`${Math.round(reference.strength * 100)}%`}
            title="Picture strength"
            className={styles.slider}
          />
          <button
            type="button"
            title="Remove the picture"
            aria-label="Remove the picture"
            onClick={() => {
              URL.revokeObjectURL(reference.src);
              onReferenceChange(null);
            }}
          >
            <X aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          title="Put a picture under your drawing. It isn't saved with it."
          onClick={() => input.current!.click()}
          className={styles.trace}
        >
          <ImageIcon aria-hidden="true" />
          Trace a picture
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="Picture to trace"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void open(file);
          // Picking the same one again should work too.
          event.target.value = "";
        }}
      />
      {hasFailed && <p role="alert">That picture won&apos;t open.</p>}
    </div>
  );
}
