import { Dices, Ghost } from "lucide-react";
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";

import { STEPS_PER_BAR } from "../engine/timing.ts";
import { FIRST_CHOP } from "../engine/voice.ts";
import { useNoteGesture } from "../hooks/use-note-gesture.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import type { Beat, Note, Track } from "../lib/beat.ts";
import { rollClip } from "../lib/dice.ts";
import { changeClip, getHomePitch } from "../lib/edits.ts";
import { getNoteName, isInScale } from "../lib/scales.ts";
import { isPitched, type Sound } from "../lib/sounds.ts";
import { NoteLane } from "./note-lane.tsx";
import { Playhead } from "./playhead.tsx";
import styles from "./notes.module.css";

const SNAPS = { "1/16": 1, "1/32": 0.5, Triplet: 2 / 3, Free: 0.125 };
const CHORDS = { Single: 1, Triad: 3, Seventh: 4, Ninth: 5 };
const PITCHED_RANGE = 24;
const DRUM_RANGE = 12;

function getPitches(
  track: Track,
  sound: Sound,
  beat: Beat,
  notes: Note[],
  isFolded: boolean,
) {
  if (track.chops.length > 0) {
    return track.chops.map((_, index) => FIRST_CHOP + index).toReversed();
  }
  const range = isPitched(sound) ? PITCHED_RANGE : DRUM_RANGE;
  const home = getHomePitch(sound, beat);
  const used = new Set(notes.map(({ pitch }) => pitch));
  return Array.from(
    { length: range * 2 + 1 },
    (_, index) => home + range - index,
  ).filter(
    (pitch) =>
      !isFolded ||
      !isPitched(sound) ||
      used.has(pitch) ||
      isInScale(pitch, beat),
  );
}

function getLabel(track: Track, sound: Sound, pitch: number) {
  if (track.chops.length > 0) return `Chop ${pitch - FIRST_CHOP + 1}`;
  if (isPitched(sound)) return getNoteName(pitch);
  const semitones = pitch - 60;
  return semitones > 0 ? `+${semitones}` : `${semitones}`;
}

/** The notes of one track, by pitch and in full detail. */
export function Notes({ track }: { track: Track }) {
  const { beat, edit, getSoundOf, pattern, player } = useStudio();
  const [snap, setSnap] = useState<keyof typeof SNAPS>("1/16");
  const [chord, setChord] = useState<keyof typeof CHORDS>("Single");
  const [isFolded, setIsFolded] = useState(true);
  const [hasGhosts, setHasGhosts] = useState(true);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const sound = getSoundOf(track);
  const hasKeys = isPitched(sound) && track.chops.length === 0;
  const steps = pattern.bars * STEPS_PER_BAR;
  const notes = (pattern.clips[track.id] ?? []).filter(({ at }) => at < steps);
  const pitches = getPitches(track, sound, beat, notes, isFolded);
  const { box, handlers, selected } = useNoteGesture({
    track,
    pitches,
    steps,
    snap: SNAPS[snap],
    chordSize: hasKeys ? CHORDS[chord] : 1,
  });

  const ghosts = beat.tracks
    .filter((other) => other !== track && isPitched(getSoundOf(other)))
    .flatMap(({ id, color }) =>
      (pattern.clips[id] ?? []).map((note) => ({ ...note, color })),
    )
    .filter(({ at, pitch }) => at < steps && pitches.includes(pitch));

  // Opens with the notes in view, and stays put while they're edited.
  const middle = notes.length
    ? notes.reduce((sum, { pitch }) => sum + pitch, 0) / notes.length
    : getHomePitch(sound, beat);
  const middleRow = pitches.findIndex((pitch) => pitch <= middle);
  const showNotes = useEffectEvent(() => {
    const scroller = scrollerRef.current!;
    const row = scroller.scrollHeight / pitches.length;
    scroller.scrollTop = middleRow * row - scroller.clientHeight / 2;
  });
  useLayoutEffect(() => showNotes(), [track.id, pattern.id, isFolded]);

  const place = ({ at, length, pitch }: Note): React.CSSProperties => ({
    left: `${(at / steps) * 100}%`,
    width: `${(Math.min(length, steps - at) / steps) * 100}%`,
    top: `${(pitches.indexOf(pitch) / pitches.length) * 100}%`,
  });

  return (
    <div
      className={styles.notes}
      style={
        {
          "--color": track.color,
          "--steps": steps,
          "--rows": pitches.length,
        } as React.CSSProperties
      }
    >
      <div className={styles.tools}>
        <label>
          Snap
          <select
            value={snap}
            onChange={(event) =>
              setSnap(event.target.value as keyof typeof SNAPS)
            }
          >
            {Object.keys(SNAPS).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        {hasKeys && (
          <>
            <label>
              Draw
              <select
                value={chord}
                onChange={(event) =>
                  setChord(event.target.value as keyof typeof CHORDS)
                }
              >
                {Object.keys(CHORDS).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              title="Show only the notes that fit the key"
              aria-pressed={isFolded}
              onClick={() => setIsFolded(!isFolded)}
            >
              In key
            </button>
            <button
              type="button"
              title="Show the notes of other tracks"
              aria-label="Show other tracks"
              aria-pressed={hasGhosts}
              onClick={() => setHasGhosts(!hasGhosts)}
            >
              <Ghost aria-hidden="true" />
            </button>
          </>
        )}
        <button
          type="button"
          title="Roll the dice for a new idea"
          onClick={() =>
            edit((old) =>
              changeClip(old, pattern.id, track.id, () =>
                rollClip({ beat: old, track, sound, bars: pattern.bars }),
              ),
            )
          }
        >
          <Dices aria-hidden="true" />
          New idea
        </button>
      </div>

      <div ref={scrollerRef} data-scroller className={styles.scroller}>
        <div className={styles.keys}>
          {pitches.map((pitch) => (
            <button
              key={pitch}
              type="button"
              tabIndex={-1}
              data-black={
                (hasKeys && getNoteName(pitch)[1] === "#") || undefined
              }
              data-root={(hasKeys && pitch % 12 === beat.key) || undefined}
              onPointerDown={() => player.press(track.id, pitch, 0.9)}
              onPointerUp={() => player.release(track.id, pitch)}
              onPointerLeave={() => player.release(track.id, pitch)}
            >
              {getLabel(track, sound, pitch)}
            </button>
          ))}
        </div>
        <div
          {...handlers}
          role="application"
          aria-label={`Notes of ${track.name}. ${notes.length} notes.`}
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className={styles.grid}
        >
          {hasKeys &&
            pitches.map((pitch, row) =>
              pitch % 12 === beat.key ? (
                <i
                  key={pitch}
                  className={styles.root}
                  style={{ top: `${(row / pitches.length) * 100}%` }}
                />
              ) : null,
            )}
          {hasKeys &&
            hasGhosts &&
            ghosts.map((note) => (
              <i
                key={note.id}
                className={styles.ghost}
                style={{ ...place(note), background: note.color }}
              />
            ))}
          {notes.map((note) => (
            <div
              key={note.id}
              data-note={note.id}
              data-selected={selected.includes(note.id) || undefined}
              className={styles.note}
              style={
                {
                  ...place(note),
                  "--velocity": note.velocity,
                  "--roll": note.roll,
                } as React.CSSProperties
              }
            >
              <i data-edge />
            </div>
          ))}
          {box && (
            <div
              className={styles.box}
              style={{
                left: `${(Math.min(box.from.x, box.to.x) / steps) * 100}%`,
                width: `${(Math.abs(box.to.x - box.from.x) / steps) * 100}%`,
                top: `${(Math.min(box.from.y, box.to.y) / pitches.length) * 100}%`,
                height: `${(Math.abs(box.to.y - box.from.y) / pitches.length) * 100}%`,
              }}
            />
          )}
          <Playhead isPatternOnly />
        </div>
        <NoteLane key={track.id} track={track} notes={notes} steps={steps} />
      </div>
    </div>
  );
}
