import { ArrowRight, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";

import type { Beat } from "../lib/beat.ts";
import { getSound, isPitched } from "../lib/sounds.ts";
import { createStarter, STARTERS, type Starter } from "../lib/starters.ts";
import { loadAll, remove, type StoredBeat } from "../lib/store.ts";
import { ClipPreview } from "./clip-preview.tsx";
import styles from "./start-screen.module.css";

type StartScreenProps = {
  /** The beat that is open, if there is one to go back to. */
  current?: Beat;
  onPick: (
    beat: Beat,
    options: { shouldPlay: boolean; wasEdited: boolean },
  ) => void;
  onClose?: () => void;
};

const days = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

function StarterPad({
  starter,
  onPick,
}: {
  starter: Starter;
  onPick: () => void;
}) {
  const [{ tracks, patterns }] = useState(() => createStarter(starter));

  return (
    <button
      type="button"
      data-blank={starter.isBlank}
      className={styles.starter}
      onClick={onPick}
    >
      {!starter.isBlank && (
        <span className={styles.picture} aria-hidden="true">
          {tracks.map(({ id, sound, color }) => (
            <span key={id} style={{ color }}>
              <ClipPreview
                notes={patterns[0].clips[id] ?? []}
                bars={patterns[0].bars}
                isPitched={isPitched(getSound(sound)!)}
              />
            </span>
          ))}
        </span>
      )}
      <b>{starter.name}</b>
      <small>
        {starter.isBlank
          ? "Kick, snare, hats, bass, keys"
          : `${starter.bpm} BPM`}
      </small>
    </button>
  );
}

/** Pick a style, and it plays. From there on it's yours. */
export function StartScreen({ current, onPick, onClose }: StartScreenProps) {
  const [saved, setSaved] = useState<StoredBeat[]>([]);

  useEffect(() => {
    loadAll("beats").then(
      (beats) =>
        setSaved(
          beats
            .filter(({ isEdited }) => isEdited)
            .toSorted((a, b) => b.savedAt - a.savedAt),
        ),
      // Without storage there is simply nothing to list.
      () => {},
    );
  }, []);

  return (
    <div className={styles.screen}>
      <div className={styles.content}>
        <header>
          <h1>Beat Maker</h1>
          <p>Pick a style. It starts playing, and then you make it yours.</p>
          {onClose && (
            <button type="button" aria-label="Close" onClick={onClose}>
              <X aria-hidden="true" />
            </button>
          )}
        </header>
        <div className={styles.starters}>
          {STARTERS.map((starter) => (
            <StarterPad
              key={starter.name}
              starter={starter}
              onPick={() =>
                onPick(createStarter(starter), {
                  shouldPlay: !starter.isBlank,
                  wasEdited: false,
                })
              }
            />
          ))}
        </div>
        {saved.length > 0 && (
          <section aria-label="Your beats" className={styles.saved}>
            <h2>Your beats</h2>
            <ul>
              {saved.map(({ id, beat, savedAt }) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() =>
                      id === current?.id
                        ? onClose?.()
                        : onPick(beat, { shouldPlay: false, wasEdited: true })
                    }
                  >
                    <b>{beat.name || "Untitled"}</b>
                    <small>
                      {beat.bpm} BPM, {days.format(savedAt)}
                    </small>
                    <ArrowRight aria-hidden="true" />
                  </button>
                  {id !== current?.id && (
                    <button
                      type="button"
                      aria-label={`Delete ${beat.name}`}
                      onClick={() => {
                        setSaved(saved.filter((other) => other.id !== id));
                        void remove("beats", id);
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
