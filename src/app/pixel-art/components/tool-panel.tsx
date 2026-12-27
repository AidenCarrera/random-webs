import { FlipHorizontal2, Grid3X3, Redo, Trash2, Undo } from "lucide-react";

import { useDrawing } from "../hooks/use-drawing";
import { drawingStore } from "../lib/drawing";
import { TOOLS, type Tool } from "../lib/tools";
import styles from "../styles.module.css";

type ToolPanelProps = {
  tool: Tool;
  onToolChange: (tool: Tool) => void;
  isMirrored: boolean;
  onMirror: () => void;
  hasLines: boolean;
  onToggleLines: () => void;
  onClear: () => void;
  children: React.ReactNode;
};

export function ToolPanel({
  tool,
  onToolChange,
  isMirrored,
  onMirror,
  hasLines,
  onToggleLines,
  onClear,
  children,
}: ToolPanelProps) {
  const { past, future } = useDrawing();

  return (
    <section aria-label="Tools" className={`${styles.panel} ${styles.tools}`}>
      <h2>Tools</h2>
      {TOOLS.map(({ id, Icon }) => (
        <button
          key={id}
          type="button"
          title={`${id} (${id[0].toUpperCase()})`}
          aria-pressed={tool === id}
          onClick={() => onToolChange(id)}
        >
          <Icon aria-hidden="true" />
          {id}
        </button>
      ))}
      <button
        type="button"
        title="mirror (M)"
        aria-pressed={isMirrored}
        onClick={onMirror}
      >
        <FlipHorizontal2 aria-hidden="true" />
        mirror
      </button>
      <button
        type="button"
        title="grid (G)"
        aria-pressed={hasLines}
        onClick={onToggleLines}
      >
        <Grid3X3 aria-hidden="true" />
        grid
      </button>
      <hr />
      <button
        type="button"
        title="undo (Ctrl+Z)"
        disabled={past.length === 0}
        onClick={drawingStore.undo}
      >
        <Undo aria-hidden="true" />
        undo
      </button>
      <button
        type="button"
        title="redo (Ctrl+Y)"
        disabled={future.length === 0}
        onClick={drawingStore.redo}
      >
        <Redo aria-hidden="true" />
        redo
      </button>
      <button type="button" onClick={onClear} className={styles.clear}>
        <Trash2 aria-hidden="true" />
        clear
      </button>
      <hr />
      {children}
    </section>
  );
}
