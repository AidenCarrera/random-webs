import {
  Circle,
  Download,
  FolderOpen,
  Library,
  Metronome,
  Play,
  Redo2,
  Square,
  Undo2,
} from "lucide-react";
import { useRef, useState } from "react";

import { STEPS_PER_BAR, STEPS_PER_BEAT } from "../engine/timing.ts";
import { useFrame } from "../hooks/use-frame.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import { setKey } from "../lib/edits.ts";
import { KEY_NAMES, SCALES, type ScaleName } from "../lib/scales.ts";
import { isPitched } from "../lib/sounds.ts";
import { Knob } from "./knob.tsx";
import { Tempo } from "./tempo.tsx";
import styles from "./transport.module.css";

const SWING = { straight: 50, max: 72 };

type TransportProps = {
  isBrowserOpen: boolean;
  onBrowse: () => void;
  onOpenBeats: () => void;
  onExport: () => void;
};

/** Counts bars and beats along with what you hear. */
function Counter() {
  const { getPlace, view } = useStudio();
  const ref = useRef<HTMLSpanElement>(null);

  useFrame(() => {
    if (!ref.current) return;
    const place = getPlace();
    const step = view === "Song" ? place.songStep : place.step;
    const bar = Math.floor(step / STEPS_PER_BAR) + 1;
    const beat = Math.floor((step % STEPS_PER_BAR) / STEPS_PER_BEAT) + 1;
    const text = `${bar}.${beat}`;
    if (ref.current.textContent !== text) ref.current.textContent = text;
  });

  return (
    <span
      ref={ref}
      role="timer"
      aria-label="Position"
      className={styles.counter}
    />
  );
}

export function Transport({
  isBrowserOpen,
  onBrowse,
  onOpenBeats,
  onExport,
}: TransportProps) {
  const studio = useStudio();
  const { beat, edit, isPlaying, isRecording, player, togglePlaying } = studio;
  const [hasMetronome, setHasMetronome] = useState(false);

  return (
    <header className={styles.transport}>
      <div className={styles.beat}>
        <button
          type="button"
          title="New beat, or open another one"
          aria-label="Beats"
          onClick={onOpenBeats}
        >
          <FolderOpen aria-hidden="true" />
        </button>
        <input
          aria-label="Name of the beat"
          value={beat.name}
          maxLength={40}
          onChange={(event) => {
            const name = event.target.value;
            edit((old) => ({ ...old, name }), "name");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
        <button
          type="button"
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          disabled={!studio.canUndo}
          onClick={studio.undo}
        >
          <Undo2 aria-hidden="true" />
        </button>
        <button
          type="button"
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
          disabled={!studio.canRedo}
          onClick={studio.redo}
        >
          <Redo2 aria-hidden="true" />
        </button>
      </div>

      <div className={styles.play}>
        <button
          type="button"
          title="Record what you play on the pads (Enter)"
          aria-label="Record"
          aria-pressed={isRecording}
          // A song has no single pattern to record into.
          disabled={studio.view === "Song"}
          className={styles.record}
          onClick={studio.toggleRecording}
        >
          <Circle aria-hidden="true" />
        </button>
        <button
          type="button"
          title={isPlaying ? "Stop (Space)" : "Play (Space)"}
          aria-label={isPlaying ? "Stop" : "Play"}
          className={styles.main}
          onClick={togglePlaying}
        >
          {isPlaying ? (
            <Square aria-hidden="true" />
          ) : (
            <Play aria-hidden="true" />
          )}
        </button>
        <Counter />
      </div>

      <div className={styles.feel}>
        <Tempo />
        <Knob
          label="Swing"
          value={beat.swing}
          min={SWING.straight}
          max={SWING.max}
          step={1}
          initial={SWING.straight}
          format={(value) => `${value}%`}
          onChange={(swing) => edit((old) => ({ ...old, swing }), "swing")}
        />
        <button
          type="button"
          title="Metronome"
          aria-label="Metronome"
          aria-pressed={hasMetronome}
          onClick={() => {
            setHasMetronome(!hasMetronome);
            player.setMetronome(!hasMetronome);
          }}
        >
          <Metronome aria-hidden="true" />
        </button>
        <div role="group" aria-label="Key" className={styles.key}>
          <select
            aria-label="Key"
            title="Moves the bass and keys along"
            value={beat.key}
            onChange={(event) => {
              const key = Number(event.target.value);
              const pitched = beat.tracks.filter(
                (track) =>
                  track.chops.length === 0 &&
                  isPitched(studio.getSoundOf(track)),
              );
              edit((old) =>
                setKey(
                  old,
                  key,
                  pitched.map(({ id }) => id),
                ),
              );
            }}
          >
            {KEY_NAMES.map((name, key) => (
              <option key={name} value={key}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Scale"
            value={beat.scale}
            onChange={(event) => {
              const scale = event.target.value as ScaleName;
              edit((old) => ({ ...old, scale }));
            }}
          >
            {Object.keys(SCALES).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className={styles.end}>
        <button
          type="button"
          aria-label="Sounds"
          title="Sounds"
          aria-pressed={isBrowserOpen}
          onClick={onBrowse}
        >
          <Library aria-hidden="true" />
        </button>
        <button type="button" className={styles.export} onClick={onExport}>
          <Download aria-hidden="true" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
}
