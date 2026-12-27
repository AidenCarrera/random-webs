import { Download, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { Sample } from "../engine/voice.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import type { Beat } from "../lib/beat.ts";
import { renderBeat } from "../lib/render.ts";
import { encodeWav } from "../lib/wav.ts";
import styles from "./export-dialog.module.css";

const LOOP_REPEATS = 4;

function download(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Turns the beat into WAV files, as one mix or as a file for each track. */
export function ExportDialog({ onClose }: { onClose: () => void }) {
  const { beat, pattern, player } = useStudio();
  const [length, setLength] = useState<"song" | "loop">(
    beat.song.length > 0 ? "song" : "loop",
  );
  const [parts, setParts] = useState<"mix" | "stems">("mix");
  const [progress, setProgress] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isCanceled = useRef(false);

  useEffect(() => {
    isCanceled.current = false;
    dialogRef.current?.showModal();
    return () => {
      isCanceled.current = true;
    };
  }, []);

  const run = async () => {
    setProgress(0);
    const samples = new Map<string, Sample>();
    for (const { sound } of beat.tracks) {
      const sample = await player.load(sound);
      if (sample) samples.set(sound, sample);
    }
    const songBars = beat.song.reduce((sum, { bars }) => sum + bars, 0);
    const isSong = length === "song" && songBars > 0;
    const mixes: { name: string; beat: Beat }[] =
      parts === "mix"
        ? [{ name: beat.name || "Beat", beat }]
        : beat.tracks
            .filter(({ isMuted }) => !isMuted)
            .map((track, index) => ({
              name: `${String(index + 1).padStart(2, "0")} ${track.name}`,
              beat: {
                ...beat,
                tracks: beat.tracks.map((other) => ({
                  ...other,
                  isSoloed: other === track,
                })),
              },
            }));

    for (const [index, mix] of mixes.entries()) {
      const { left, right } = await renderBeat({
        beat: mix.beat,
        samples,
        sampleRate: player.sampleRate,
        target: isSong
          ? { section: 0 }
          : { scene: { pattern: pattern.id, swaps: {} } },
        bars: isSong ? songBars : pattern.bars * LOOP_REPEATS,
        onProgress: (part) => setProgress((index + part) / mixes.length),
      });
      if (isCanceled.current) return;
      download(encodeWav(left, right, player.sampleRate), `${mix.name}.wav`);
    }
    onClose();
  };

  const choice = <T extends string>(
    label: string,
    value: T,
    options: [T, string][],
    onChange: (value: T) => void,
  ) => (
    <fieldset>
      <legend>{label}</legend>
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          disabled={progress !== null}
          onClick={() => onChange(option)}
        >
          {text}
        </button>
      ))}
    </fieldset>
  );

  return (
    <dialog
      ref={dialogRef}
      aria-label="Export"
      className={styles.dialog}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div>
        <h2>Export</h2>
        <button type="button" aria-label="Close" onClick={onClose}>
          <X aria-hidden="true" />
        </button>
        {choice(
          "What",
          length,
          [
            ["song", "The whole song"],
            ["loop", `This pattern, ${LOOP_REPEATS} times`],
          ],
          setLength,
        )}
        {choice(
          "As",
          parts,
          [
            ["mix", "One file"],
            ["stems", "A file for each track"],
          ],
          setParts,
        )}
        <button
          type="button"
          className={styles.start}
          disabled={progress !== null}
          style={{ "--progress": progress ?? 0 } as React.CSSProperties}
          onClick={() => void run()}
        >
          <Download aria-hidden="true" />
          {progress === null ? "Save as WAV" : `${Math.round(progress * 100)}%`}
        </button>
      </div>
    </dialog>
  );
}
