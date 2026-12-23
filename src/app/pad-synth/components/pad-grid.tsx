import styles from "../styles.module.css";

type PadGridProps = {
  columns: number;
  /** The note on each pad. */
  notes: string[];
  /** The key that plays each pad. */
  keys: string[];
  heldPads: readonly number[];
  soundingNotes: string[];
  onPress: (pointerId: number, pad: number) => void;
  onRelease: (pointerId: number) => void;
};

function padAt({ clientX, clientY }: React.PointerEvent) {
  const pad = document
    .elementFromPoint(clientX, clientY)
    ?.closest<HTMLElement>("[data-pad]")?.dataset.pad;
  return pad === undefined ? null : Number(pad);
}

export function PadGrid({
  columns,
  notes,
  keys,
  heldPads,
  soundingNotes,
  onPress,
  onRelease,
}: PadGridProps) {
  const press = (event: React.PointerEvent) => {
    const pad = padAt(event);
    if (pad !== null) onPress(event.pointerId, pad);
  };
  const release = (event: React.PointerEvent) => onRelease(event.pointerId);

  return (
    <div className={styles.padArea}>
      <div
        className={styles.padGrid}
        style={{ "--columns": columns } as React.CSSProperties}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          // Keeps a glide going when it leaves the grid.
          event.currentTarget.setPointerCapture(event.pointerId);
          press(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            press(event);
          }
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onContextMenu={(event) => event.preventDefault()}
      >
        {notes.map((note, pad) => (
          <button
            key={pad}
            type="button"
            data-pad={pad}
            data-sounding={soundingNotes.includes(note)}
            aria-label={note}
            aria-pressed={heldPads.includes(pad)}
            className={styles.pad}
          >
            <span aria-hidden="true">
              {note.slice(0, -1)}
              <sub>{note.slice(-1)}</sub>
            </span>
            <kbd aria-hidden="true">{keys[pad]}</kbd>
          </button>
        ))}
      </div>
    </div>
  );
}
