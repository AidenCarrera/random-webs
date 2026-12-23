import { Plus, Settings } from "lucide-react";
import { useState } from "react";

import {
  loadBackground,
  saveBackground,
  type Background,
} from "../lib/background";
import {
  createNote,
  DEFAULT_NOTES,
  loadNotes,
  saveNotes,
  type Note,
} from "../lib/notes";
import styles from "../styles.module.css";
import { SettingsCard } from "./settings-card";
import { StickyNote } from "./sticky-note";

// Matches --size in the stylesheet.
const getNoteSize = () => (window.innerWidth < 768 ? 192 : 256);

export function Board() {
  // Ordered bottom to top, so the last note is the one in front.
  const [notes, setNotes] = useState(loadNotes);
  const [background, setBackground] = useState(loadBackground);
  const [isSaved, setIsSaved] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showIds, setShowIds] = useState(false);

  const update = (next: Note[]) => {
    setNotes(next);
    setIsSaved(saveNotes(next));
  };

  const updateBackground = (next: Background) => {
    setBackground(next);
    setIsSaved(saveBackground(next));
  };

  // Rendering in a fixed order keeps focus and drags alive while restacking.
  const notesByAge = notes.toSorted((a, b) => a.id - b.id);

  const addNote = (x: number, y: number) =>
    update([...notes, createNote(x, y)]);

  const addNoteAnywhere = () => {
    const size = getNoteSize();
    addNote(
      Math.random() * (window.innerWidth - size),
      Math.random() * (window.innerHeight - size),
    );
  };

  const editNote = (edited: Note, changes: Partial<Note>) =>
    update(
      notes.map((note) => (note === edited ? { ...note, ...changes } : note)),
    );

  const raiseNote = (raised: Note) => {
    if (raised === notes.at(-1)) return;
    update([...notes.filter((note) => note !== raised), raised]);
  };

  return (
    <>
      <div
        data-texture={background.texture}
        className={styles.board}
        style={{ backgroundColor: background.color }}
        onDoubleClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const half = getNoteSize() / 2;
          addNote(event.clientX - half, event.clientY - half);
        }}
      >
        {notesByAge.map((note) => (
          <StickyNote
            key={note.id}
            note={note}
            zIndex={notes.indexOf(note)}
            showId={showIds}
            onChange={(changes) => editNote(note, changes)}
            onRaise={() => raiseNote(note)}
            onDelete={() => update(notes.filter((other) => other !== note))}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={() => setIsSettingsOpen((open) => !open)}
        className={styles.settingsButton}
        aria-label="Settings"
        aria-expanded={isSettingsOpen}
      >
        <Settings className="size-6" />
      </button>

      {isSettingsOpen && (
        <SettingsCard
          notes={notesByAge}
          background={background}
          onBackgroundChange={updateBackground}
          showIds={showIds}
          onShowIdsChange={setShowIds}
          onReset={() => update(DEFAULT_NOTES)}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}

      <button
        type="button"
        onClick={addNoteAnywhere}
        className={styles.pad}
        aria-label="Add note"
      >
        <Plus className="size-8" />
      </button>

      {!isSaved && (
        <p role="status" className={styles.saveWarning}>
          This browser isn’t saving your notes. Export them from Settings to
          keep a copy.
        </p>
      )}
    </>
  );
}
