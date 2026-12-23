import { Download, RotateCcw, X } from "lucide-react";
import { useState } from "react";

import { downloadBlob } from "@/lib/canvasExport";

import { SWATCHES, TEXTURES, type Background } from "../lib/background";
import { notesToMarkdown, type Note } from "../lib/notes";
import styles from "../styles.module.css";

type SettingsCardProps = {
  notes: Note[];
  background: Background;
  onBackgroundChange: (background: Background) => void;
  showIds: boolean;
  onShowIdsChange: (showIds: boolean) => void;
  onReset: () => void;
  onClose: () => void;
};

export function SettingsCard({
  notes,
  background,
  onBackgroundChange,
  showIds,
  onShowIdsChange,
  onReset,
  onClose,
}: SettingsCardProps) {
  const [isConfirming, setIsConfirming] = useState(false);

  const exportMarkdown = () =>
    downloadBlob(
      new Blob([notesToMarkdown(notes)], {
        type: "text/markdown;charset=utf-8",
      }),
      "sticky-notes.md",
    );

  const reset = () => {
    if (isConfirming) onReset();
    setIsConfirming(!isConfirming);
  };

  return (
    <section aria-label="Settings" className={styles.settingsCard}>
      <header>
        <h2>Settings</h2>
        <button type="button" onClick={onClose} aria-label="Close settings">
          <X className="size-5" />
        </button>
      </header>
      <div role="group" aria-label="Background color">
        {SWATCHES.map(({ name, color }) => (
          <button
            key={color}
            type="button"
            onClick={() => onBackgroundChange({ ...background, color })}
            aria-label={name}
            aria-pressed={color === background.color}
            className={styles.swatch}
            style={{ backgroundColor: color }}
          />
        ))}
        <input
          type="color"
          value={background.color}
          onChange={(event) =>
            onBackgroundChange({ ...background, color: event.target.value })
          }
          aria-label="Custom color"
          title="Custom color"
          className={styles.swatch}
        />
      </div>
      <div role="group" aria-label="Background texture">
        Texture
        <span className="flex gap-4">
          {TEXTURES.map((texture) => (
            <button
              key={texture}
              type="button"
              onClick={() => onBackgroundChange({ ...background, texture })}
              aria-pressed={texture === background.texture}
              className={styles.texture}
            >
              {texture}
            </button>
          ))}
        </span>
      </div>
      <label>
        Show note IDs
        <input
          type="checkbox"
          checked={showIds}
          onChange={(event) => onShowIdsChange(event.target.checked)}
        />
      </label>
      <button type="button" onClick={exportMarkdown}>
        Export Markdown
        <Download className="size-5" />
      </button>
      <button type="button" onClick={reset}>
        {isConfirming ? "Throw every note away?" : "Reset Notes"}
        <RotateCcw className="size-5" />
      </button>
    </section>
  );
}
