import { useRef, useState } from "react";

import { STEPS_PER_BAR } from "../engine/timing.ts";
import type { Note } from "../lib/beat.ts";
import { changeClip, createNote } from "../lib/edits.ts";
import { isPitched } from "../lib/sounds.ts";
import { useStudio } from "./use-studio.tsx";

const MAX_KEPT = 64;

type Take = { trackId: string; note: Note };

/** Plays tracks live, and turns what was played into notes. */
export function useRecorder() {
  const studio = useStudio();
  const { beat, edit, isPlaying, isRecording, pattern, player, view } = studio;
  const held = useRef(new Map<string, { step: number; velocity: number }>());
  /** What was played without recording, in case it was good. */
  const [takes, setTakes] = useState<Take[]>([]);

  const addTakes = (added: Take[]) =>
    edit((old) =>
      added.reduce(
        (next, { trackId, note }) =>
          changeClip(next, pattern.id, trackId, (notes) => [...notes, note]),
        old,
      ),
    );

  const press = (trackId: string, pitch: number, velocity: number) => {
    player.press(trackId, pitch, velocity);
    if (!isPlaying || view === "Song") return;
    held.current.set(`${trackId} ${pitch}`, {
      step: player.getStep(),
      velocity,
    });
  };

  const release = (trackId: string, pitch: number) => {
    player.release(trackId, pitch);
    const start = held.current.get(`${trackId} ${pitch}`);
    held.current.delete(`${trackId} ${pitch}`);
    const track = beat.tracks.find(({ id }) => id === trackId);
    if (!start || !track) return;

    const steps = pattern.bars * STEPS_PER_BAR;
    const played = start.step - player.report.origin;
    const lasted = Math.round(player.getStep() - start.step);
    const at = ((Math.round(played) % steps) + steps) % steps;
    const length = isPitched(studio.getSoundOf(track))
      ? Math.max(1, lasted)
      : 1;
    const take = {
      trackId,
      note: createNote(at, { pitch, length, velocity: start.velocity }),
    };
    if (!isRecording) {
      setTakes((old) => [...old, take].slice(-MAX_KEPT));
      return;
    }
    // Rounding can put a note just ahead, where it would sound a second time.
    const stepMs = 60_000 / beat.bpm / 4;
    setTimeout(() => addTakes([take]), stepMs);
  };

  return {
    press,
    release,
    takes: isPlaying ? takes : [],
    keepTakes() {
      addTakes(takes);
      setTakes([]);
    },
    dropTakes: () => setTakes([]),
  };
}
