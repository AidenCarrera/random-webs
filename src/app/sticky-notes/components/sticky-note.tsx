import { X } from "lucide-react";
import { useRef, useState } from "react";

import type { Note } from "../lib/notes";
import styles from "../styles.module.css";

type StickyNoteProps = {
  note: Note;
  zIndex: number;
  showId: boolean;
  onChange: (changes: Partial<Note>) => void;
  onRaise: () => void;
  onDelete: () => void;
};

export function StickyNote({
  note,
  zIndex,
  showId,
  onChange,
  onRaise,
  onDelete,
}: StickyNoteProps) {
  const paperRef = useRef<HTMLDivElement>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  // While dragging: where the note is, and where on it the pointer grabbed.
  const [drag, setDrag] = useState<{
    x: number;
    y: number;
    grabX: number;
    grabY: number;
  } | null>(null);

  const { x, y } = drag ?? note;

  const startDrag = (event: React.PointerEvent) => {
    const paper = paperRef.current;
    if (event.button !== 0 || !paper) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    // The stylesheet keeps notes on screen, so start from the visible spot.
    const { offsetLeft, offsetTop } = paper;
    setDrag({
      x: offsetLeft,
      y: offsetTop,
      grabX: event.clientX - offsetLeft,
      grabY: event.clientY - offsetTop,
    });
  };

  const moveDrag = (event: React.PointerEvent) => {
    if (!drag) return;
    setDrag({
      ...drag,
      x: event.clientX - drag.grabX,
      y: event.clientY - drag.grabY,
    });
  };

  const endDrag = () => {
    const paper = paperRef.current;
    if (!drag || !paper) return;
    onChange({ x: paper.offsetLeft, y: paper.offsetTop });
    setDrag(null);
  };

  return (
    <div
      ref={paperRef}
      onPointerDown={onRaise}
      data-color={note.color}
      data-dragging={drag !== null}
      className={styles.note}
      style={
        {
          "--x": `${x}px`,
          "--y": `${y}px`,
          "--rotation": `${note.rotation}deg`,
          zIndex,
        } as React.CSSProperties
      }
    >
      <div
        className={styles.handle}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onLostPointerCapture={endDrag}
      />

      <textarea
        aria-label="Note text"
        value={note.text}
        onChange={(event) => onChange({ text: event.target.value })}
        spellCheck={false}
        placeholder="Type something..."
        className={styles.text}
      />

      {showId && (
        <span className="absolute right-3 bottom-2 text-sm opacity-50">
          ID: {String(note.id).slice(-4)}
        </span>
      )}

      <button
        type="button"
        onClick={() => (note.text.trim() ? setIsConfirming(true) : onDelete())}
        className={styles.delete}
        aria-label="Delete note"
      >
        <X className="size-5" />
      </button>

      {isConfirming && (
        <div
          role="alertdialog"
          aria-label="Delete note"
          className={styles.confirm}
        >
          <p>Are you sure?</p>
          <div className="flex gap-3">
            <button type="button" onClick={onDelete}>
              Yes
            </button>
            <button
              type="button"
              onClick={() => setIsConfirming(false)}
              autoFocus
            >
              No
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
