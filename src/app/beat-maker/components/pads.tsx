import { ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";

import { isTypingTarget } from "@/lib/keyboard";

import { PUNCHES, type PunchName } from "../engine/punch.ts";
import { FIRST_CHOP } from "../engine/voice.ts";
import { useRecorder } from "../hooks/use-recorder.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import { getHomePitch } from "../lib/edits.ts";
import { getNoteName, getScalePitch } from "../lib/scales.ts";
import styles from "./pads.module.css";

const PAD_COUNT = 16;
/** Pad 1 is at the bottom left, the way drum machines count. */
const KEYS = "zxcvasdfqwer1234";
const KEY_VELOCITY = 0.9;
const PUNCH_NAMES = Object.keys(PUNCHES) as PunchName[];

export type Bank = "Tracks" | "Keys" | "Effects";

type Pad = {
  label: string;
  color?: string;
  /** The key of the beat, to find the way around by. */
  isRoot?: boolean;
  /** Whose level lights it up. */
  level?: string;
  press?: (velocity: number) => void;
  release?: () => void;
};

type PadsProps = {
  /** Tracks to drum on, notes of one track, or effects on everything. */
  bank: Bank;
  hasKeyboard: boolean;
};

export function Pads({ bank, hasKeyboard }: PadsProps) {
  const studio = useStudio();
  const { beat, player, track } = studio;
  const { press, release, takes, keepTakes } = useRecorder();
  const [octave, setOctave] = useState(0);
  const [held, setHeld] = useState<number[]>([]);
  const hasOctaves = bank === "Keys" && track?.chops.length === 0;

  const getPad = (index: number): Pad => {
    if (bank === "Effects") {
      const name = PUNCH_NAMES[index];
      return {
        label: name,
        color: "var(--ink)",
        press: () => player.punch(name, true),
        release: () => player.punch(name, false),
      };
    }
    if (bank === "Keys") {
      if (!track || (track.chops.length > 0 && index >= track.chops.length)) {
        return { label: "" };
      }
      const home = getHomePitch(studio.getSoundOf(track), beat);
      const pitch =
        track.chops.length > 0
          ? FIRST_CHOP + index
          : getScalePitch(index, beat, home + octave * 12);
      return {
        label: track.chops.length > 0 ? `${index + 1}` : getNoteName(pitch),
        color: track.color,
        isRoot: track.chops.length === 0 && pitch % 12 === beat.key,
        press: (velocity) => press(track.id, pitch, velocity),
        release: () => release(track.id, pitch),
      };
    }
    const owner = beat.tracks[index];
    if (!owner) return { label: "" };
    const pitch = getHomePitch(studio.getSoundOf(owner), beat);
    return {
      label: owner.name,
      color: owner.color,
      level: owner.id,
      press(velocity) {
        press(owner.id, pitch, velocity);
        studio.selectTrack(owner.id);
      },
      release: () => release(owner.id, pitch),
    };
  };

  const pads = Array.from({ length: PAD_COUNT }, (_, index) => getPad(index));

  const pressPad = (index: number, velocity: number) => {
    setHeld((old) => [...old, index]);
    pads[index].press?.(velocity);
  };
  const releasePad = (index: number) => {
    if (!held.includes(index)) return;
    setHeld((old) => old.filter((other) => other !== index));
    pads[index].release?.();
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (isTypingTarget(event.target)) return;
    const index = KEYS.indexOf(event.key.toLowerCase());
    if (event.key.length === 1 && index >= 0) pressPad(index, KEY_VELOCITY);
  });
  const handleKeyUp = useEffectEvent((event: KeyboardEvent) => {
    const index = KEYS.indexOf(event.key.toLowerCase());
    if (event.key.length === 1 && index >= 0) releasePad(index);
  });
  // A key that is let go in another window never tells this one.
  const handleBlur = useEffectEvent(() => held.forEach(releasePad));

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  return (
    <div className={styles.pads}>
      {(hasOctaves || takes.length > 0) && (
        <div className={styles.bar}>
          {hasOctaves && (
            <div role="group" aria-label="Octave" className={styles.octave}>
              <button
                type="button"
                aria-label="Octave down"
                disabled={octave <= -2}
                onClick={() => setOctave(octave - 1)}
              >
                <ChevronDown aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Octave up"
                disabled={octave >= 2}
                onClick={() => setOctave(octave + 1)}
              >
                <ChevronUp aria-hidden="true" />
              </button>
              Octave
            </div>
          )}
          {takes.length > 0 && (
            <button
              type="button"
              title="Adds what you just played to the pattern"
              className={styles.keep}
              onClick={keepTakes}
            >
              <Sparkles aria-hidden="true" />
              Keep {takes.length} {takes.length === 1 ? "hit" : "hits"}
            </button>
          )}
        </div>
      )}

      <div className={styles.grid}>
        {pads.map(({ label, color, isRoot, level }, index) => (
          <button
            key={index}
            type="button"
            disabled={!label}
            data-held={held.includes(index) || undefined}
            data-selected={
              (bank === "Tracks" && track?.name === label) || undefined
            }
            data-root={isRoot || undefined}
            data-level={level}
            className={styles.pad}
            style={
              {
                "--color": color,
                // Counts up from the bottom row.
                order: 12 - Math.floor(index / 4) * 4 + (index % 4),
              } as React.CSSProperties
            }
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              const { top, height } =
                event.currentTarget.getBoundingClientRect();
              // Harder toward the top.
              const y = (event.clientY - top) / height;
              pressPad(index, 1 - y * 0.4);
            }}
            onLostPointerCapture={() => releasePad(index)}
            onContextMenu={(event) => event.preventDefault()}
            onClick={(event) => {
              if (event.detail > 0) return;
              pads[index].press?.(KEY_VELOCITY);
              pads[index].release?.();
            }}
          >
            <span>{label}</span>
            {hasKeyboard && <kbd>{KEYS[index].toUpperCase()}</kbd>}
          </button>
        ))}
      </div>
    </div>
  );
}
