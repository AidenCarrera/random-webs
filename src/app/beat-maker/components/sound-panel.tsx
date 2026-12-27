import {
  ArrowLeftToLine,
  ChevronLeft,
  ChevronRight,
  Scissors,
} from "lucide-react";
import { Suspense } from "react";

import { FIRST_CHOP } from "../engine/voice.ts";
import { useLibrary } from "../hooks/use-library.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import type { Track } from "../lib/beat.ts";
import { findAttacks, guessSteps, splitEvenly } from "../lib/chops.ts";
import {
  changeClip,
  changeTrack,
  createNote,
  getHomePitch,
  setBars,
  changePattern,
} from "../lib/edits.ts";
import { STEPS_PER_BAR } from "../engine/timing.ts";
import { isPitched } from "../lib/sounds.ts";
import { Knob } from "./knob.tsx";
import styles from "./sound-panel.module.css";
import { Waveform } from "./waveform.tsx";

const CHOPS = ["Off", "4", "8", "16", "Auto"];
const CHOKE_GROUPS = [0, 1, 2, 3];

const formatSeconds = (seconds: number) =>
  seconds < 1 ? `${Math.round(seconds * 1000)} ms` : `${seconds.toFixed(1)} s`;

const formatTune = (semitones: number) =>
  `${semitones > 0 ? "+" : ""}${semitones} st`;

function formatTone(tone: number) {
  if (Math.abs(tone) < 0.01) return "Open";
  return `${tone < 0 ? "Dark" : "Thin"} ${Math.round(Math.abs(tone) * 100)}`;
}

/** Everything about how one track sounds. */
export function SoundPanel({ track }: { track: Track }) {
  const studio = useStudio();
  const { beat, edit, pattern, player, setBrowsing } = studio;
  const { swapBy } = useLibrary();
  const sound = studio.getSoundOf(track);

  const change = (changes: Partial<Track>, group?: string) =>
    edit(
      (old) => changeTrack(old, track.id, changes),
      group && `${group} ${track.id}`,
    );

  const chop = async (kind: string) => {
    const sample = await player.load(track.sound);
    if (!sample) return;
    if (kind === "Off") {
      // Without chops their notes would only play it at odd pitches.
      const note = createNote(0, {
        pitch: getHomePitch(sound, beat),
        length: STEPS_PER_BAR,
      });
      edit((old) => {
        const changes = { chops: [], isGated: isPitched(sound) };
        const whole = changeTrack(old, track.id, changes);
        return old.patterns.reduce(
          (next, { id }) =>
            changeClip(next, id, track.id, (notes) =>
              notes.length > 0 ? [note] : notes,
            ),
          whole,
        );
      });
      return;
    }
    const chops =
      kind === "Auto"
        ? findAttacks(sample, player.sampleRate)
        : splitEvenly(Number(kind));
    const seconds = sample.channels[0].length / player.sampleRate;
    const steps = guessSteps(seconds, beat.bpm);
    const bars = Math.max(pattern.bars, Math.ceil(steps / STEPS_PER_BAR));
    // Laid out in order, the chops play the loop at the speed of the beat.
    const notes = chops.map((position, index) =>
      createNote(position * steps, {
        pitch: FIRST_CHOP + index,
        length: ((chops[index + 1] ?? 1) - position) * steps,
        velocity: 1,
      }),
    );
    edit((old) => {
      const changes = { chops, isGated: true, isMono: true, glide: 0 };
      const chopped = changeTrack(old, track.id, changes);
      const longer = changePattern(chopped, pattern.id, (it) =>
        bars > it.bars ? setBars(it, bars) : it,
      );
      return changeClip(longer, pattern.id, track.id, () => notes);
    });
  };

  const knob = (
    label: string,
    key: keyof Track,
    options: Partial<React.ComponentProps<typeof Knob>> = {},
  ) => (
    <Knob
      label={label}
      value={track[key] as number}
      onChange={(value) => change({ [key]: value }, key)}
      {...options}
    />
  );

  return (
    <div
      className={styles.panel}
      style={{ "--color": track.color } as React.CSSProperties}
    >
      <div className={styles.top}>
        <div className={styles.picker}>
          <button
            type="button"
            title="Previous sound"
            aria-label="Previous sound"
            onClick={() => swapBy(track, -1)}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <button
            type="button"
            title="Choose another sound"
            className={styles.sound}
            onClick={() => setBrowsing("swap")}
          >
            {sound.name}
          </button>
          <button
            type="button"
            title="Next sound"
            aria-label="Next sound"
            onClick={() => swapBy(track, 1)}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
        <div role="group" aria-label="Chop" className={styles.options}>
          <Scissors aria-hidden="true" />
          {CHOPS.map((kind) => (
            <button
              key={kind}
              type="button"
              title={
                kind === "Off"
                  ? "Play the whole sound"
                  : "Cut it up, and lay the pieces out in time"
              }
              aria-pressed={
                kind === "Off"
                  ? track.chops.length === 0
                  : kind === "Auto"
                    ? track.chops.length > 0 &&
                      !CHOPS.includes(`${track.chops.length}`)
                    : track.chops.length === Number(kind)
              }
              onClick={() => void chop(kind)}
            >
              {kind}
            </button>
          ))}
        </div>
        <div className={styles.options}>
          <button
            type="button"
            title="Play it backward"
            aria-pressed={track.isReversed}
            onClick={() => change({ isReversed: !track.isReversed })}
          >
            <ArrowLeftToLine aria-hidden="true" />
            Reverse
          </button>
          <button
            type="button"
            title="Stop when the note ends"
            aria-pressed={track.isGated}
            onClick={() => change({ isGated: !track.isGated })}
          >
            Gate
          </button>
          <button
            type="button"
            title="One note at a time. Overlapping notes slide."
            aria-pressed={track.isMono}
            onClick={() => change({ isMono: !track.isMono })}
          >
            Mono
          </button>
          <label title="Tracks in one group cut each other off, like hats do">
            Choke
            <select
              value={track.choke}
              onChange={(event) =>
                change({ choke: Number(event.target.value) })
              }
            >
              {CHOKE_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {group || "Off"}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <Suspense fallback={<div className={styles.waveform} />}>
        <Waveform track={track} />
      </Suspense>

      <div className={styles.knobs}>
        <div role="group" aria-label="Shape">
          {knob("Tune", "tune", {
            min: -24,
            max: 24,
            step: 1,
            format: formatTune,
          })}
          {knob("Attack", "attack", { max: 0.5, format: formatSeconds })}
          {knob("Length", "hold", { min: 0.02, initial: 1 })}
          {track.isMono &&
            knob("Glide", "glide", { max: 0.4, format: formatSeconds })}
        </div>
        <div role="group" aria-label="Color">
          {knob("Drive", "drive")}
          {knob("Tone", "tone", { min: -1, format: formatTone })}
        </div>
        <div role="group" aria-label="Space">
          {knob("Echo", "echo")}
          {knob("Reverb", "reverb")}
          {knob("Pump", "pump")}
        </div>
        <div role="group" aria-label="Mix">
          {knob("Pan", "pan", { min: -1, format: formatPan })}
          {knob("Level", "level", { max: 1.25, initial: 0.8 })}
        </div>
      </div>
    </div>
  );
}

export function formatPan(pan: number) {
  if (Math.abs(pan) < 0.01) return "Center";
  return `${pan < 0 ? "L" : "R"} ${Math.round(Math.abs(pan) * 100)}`;
}
