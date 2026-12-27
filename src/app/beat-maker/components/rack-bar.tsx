import {
  ChevronLeft,
  ChevronRight,
  CopyPlus,
  Dices,
  ListPlus,
  Plus,
  Trash2,
} from "lucide-react";

import { STEPS_PER_BEAT, STEPS_PER_BAR } from "../engine/timing.ts";
import { useStudio, VIEWS } from "../hooks/use-studio.tsx";
import { rollClip } from "../lib/dice.ts";
import {
  addPattern,
  addSection,
  BAR_COUNTS,
  changeClip,
  changePattern,
  changeSection,
  createId,
  createSection,
  getPatternName,
  MAX_PATTERNS,
  moveSection,
  removePattern,
  removeSection,
  setBars,
} from "../lib/edits.ts";
import styles from "./rack-bar.module.css";

const HINTS = {
  Steps: "Tap to add a hit. Drag up or down for level.",
  Jam: "Tap clips to mix patterns. They switch on the next bar.",
  Song: "Tap a block to drop a track out. Drag sections around.",
};

function formatSeconds(seconds: number) {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Copies the pattern on screen into a new one, to change from there. */
function usePatternCopy() {
  const { beat, edit, pattern, selectPattern } = useStudio();
  return () => {
    const id = createId();
    edit((old) => addPattern(old, { ...pattern, id }));
    if (beat.patterns.length < MAX_PATTERNS) selectPattern(id);
  };
}

function PatternPicker() {
  const { beat, edit, live, pattern, selectPattern } = useStudio();
  const copyPattern = usePatternCopy();
  const next = live.next && "scene" in live.next && live.next.scene.pattern;

  return (
    <div role="group" aria-label="Pattern" className={styles.group}>
      {beat.patterns.map(({ id }) => (
        <button
          key={id}
          type="button"
          aria-label={`Pattern ${getPatternName(beat, id)}`}
          aria-pressed={id === pattern.id}
          data-next={next === id || undefined}
          className={styles.letter}
          onClick={() => selectPattern(id)}
        >
          {getPatternName(beat, id)}
        </button>
      ))}
      {beat.patterns.length < MAX_PATTERNS && (
        <button
          type="button"
          title="Copy this pattern into a new one"
          aria-label="New pattern"
          onClick={copyPattern}
        >
          <Plus aria-hidden="true" />
        </button>
      )}
      {beat.patterns.length > 1 && (
        <button
          type="button"
          title="Delete this pattern"
          aria-label={`Delete pattern ${getPatternName(beat, pattern.id)}`}
          onClick={() => {
            const others = beat.patterns.filter(({ id }) => id !== pattern.id);
            edit((old) => removePattern(old, pattern.id));
            selectPattern(others.at(-1)!.id);
          }}
        >
          <Trash2 aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function StepTools() {
  const { edit, getSoundOf, pattern } = useStudio();

  return (
    <>
      <PatternPicker />
      <div role="group" aria-label="Bars" className={styles.group}>
        {BAR_COUNTS.map((bars) => (
          <button
            key={bars}
            type="button"
            aria-label={`${bars} ${bars === 1 ? "bar" : "bars"}`}
            aria-pressed={bars === pattern.bars}
            onClick={() =>
              edit((old) =>
                changePattern(old, pattern.id, (it) => setBars(it, bars)),
              )
            }
          >
            {bars}
          </button>
        ))}
        <span>{pattern.bars === 1 ? "bar" : "bars"}</span>
      </div>
      <button
        type="button"
        title="A new idea for every track"
        className={styles.action}
        onClick={() =>
          edit((old) =>
            old.tracks.reduce(
              (next, track) =>
                changeClip(next, pattern.id, track.id, () =>
                  rollClip({
                    beat: next,
                    track,
                    sound: getSoundOf(track),
                    bars: pattern.bars,
                  }),
                ),
              old,
            ),
          )
        }
      >
        <Dices aria-hidden="true" />
        Surprise me
      </button>
    </>
  );
}

function JamTools() {
  const { beat, edit, pattern, setNotice, swaps } = useStudio();
  const copyPattern = usePatternCopy();

  return (
    <>
      <button
        type="button"
        className={styles.action}
        onClick={() => {
          edit((old) =>
            addSection(old, {
              ...createSection(pattern.id, Math.max(4, pattern.bars)),
              swaps,
            }),
          );
          setNotice("Added this mix to the end of your song.");
        }}
      >
        <ListPlus aria-hidden="true" />
        Add to song
      </button>
      {beat.patterns.length < MAX_PATTERNS && (
        <button type="button" className={styles.action} onClick={copyPattern}>
          <CopyPlus aria-hidden="true" />
          New pattern
        </button>
      )}
    </>
  );
}

function SongTools() {
  const { beat, edit, section, selectSection } = useStudio();
  const bars = beat.song.reduce((total, { bars: length }) => total + length, 0);
  const seconds = (bars * STEPS_PER_BAR * 60) / STEPS_PER_BEAT / beat.bpm;
  const index = beat.song.indexOf(section);

  return (
    <>
      <div role="group" aria-label="Add a section" className={styles.group}>
        <Plus aria-hidden="true" />
        {beat.patterns.map(({ id, bars: length }) => (
          <button
            key={id}
            type="button"
            title={`Add pattern ${getPatternName(beat, id)} to the end`}
            aria-label={`Add pattern ${getPatternName(beat, id)}`}
            className={styles.letter}
            onClick={() =>
              edit((old) =>
                addSection(old, createSection(id, Math.max(4, length))),
              )
            }
          >
            {getPatternName(beat, id)}
          </button>
        ))}
      </div>
      {section && (
        <div
          role="group"
          aria-label={`Section ${index + 1}`}
          className={styles.group}
        >
          <button
            type="button"
            aria-label="Move section earlier"
            disabled={index === 0}
            onClick={() =>
              edit((old) => moveSection(old, section.id, index - 1))
            }
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Move section later"
            disabled={index === beat.song.length - 1}
            onClick={() =>
              edit((old) => moveSection(old, section.id, index + 1))
            }
          >
            <ChevronRight aria-hidden="true" />
          </button>
          <button
            type="button"
            title="Copy this section"
            aria-label="Copy section"
            onClick={() => {
              const copy = { ...section, id: createId() };
              edit((old) => ({
                ...old,
                song: old.song.toSpliced(index + 1, 0, copy),
              }));
            }}
          >
            <CopyPlus aria-hidden="true" />
          </button>
          {[-1, 1].map((change) => (
            <button
              key={change}
              type="button"
              aria-label={change < 0 ? "Fewer bars" : "More bars"}
              disabled={section.bars + change < 1}
              onClick={() =>
                edit((old) =>
                  changeSection(old, section.id, {
                    bars: section.bars + change,
                  }),
                )
              }
            >
              {change < 0 ? "−" : "+"}
            </button>
          ))}
          <button
            type="button"
            title="Delete this section"
            aria-label="Delete section"
            onClick={() => {
              const next = beat.song[index + 1] ?? beat.song[index - 1];
              edit((old) => removeSection(old, section.id));
              if (next) selectSection(next.id);
            }}
          >
            <Trash2 aria-hidden="true" />
          </button>
        </div>
      )}
      <span className={styles.length}>
        {bars} bars, {formatSeconds(seconds)}
      </span>
    </>
  );
}

const TOOLS = { Steps: StepTools, Jam: JamTools, Song: SongTools };

export function RackBar() {
  const { view, changeView } = useStudio();
  const Tools = TOOLS[view];

  return (
    <div className={styles.bar}>
      <div role="group" aria-label="View" className={styles.views}>
        {VIEWS.map((name) => (
          <button
            key={name}
            type="button"
            title={HINTS[name]}
            aria-pressed={name === view}
            onClick={() => changeView(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <Tools />
      <p className={styles.hint}>{HINTS[view]}</p>
    </div>
  );
}
