import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";

import { drawingStore, type Drawing } from "../lib/drawing";
import type { Grid } from "../lib/grid";
import styles from "../styles.module.css";
import { Sprite } from "./sprite";

const MAX_FRAMES = 8;

const GHOSTS = ["Off", "Before", "Both"] as const;
const PLAYBACKS = ["Loop", "Bounce"] as const;

export type Ghosts = (typeof GHOSTS)[number];
export type Playback = (typeof PLAYBACKS)[number];

type AnimationPanelProps = {
  drawing: Drawing;
  /** The frames in the order they play. */
  played: Grid[];
  framesPerSecond: number;
  onSpeedChange: (framesPerSecond: number) => void;
  ghosts: Ghosts;
  onGhostsChange: (ghosts: Ghosts) => void;
  playback: Playback;
  onPlaybackChange: (playback: Playback) => void;
};

type ChoiceProps<Option extends string> = {
  label: string;
  title: string;
  options: readonly Option[];
  value: Option;
  onChange: (option: Option) => void;
};

function Choice<Option extends string>({
  label,
  title,
  options,
  value,
  onChange,
}: ChoiceProps<Option>) {
  return (
    <div
      role="group"
      aria-label={label}
      title={title}
      className={`${styles.tabs} ${styles.choice}`}
    >
      <span aria-hidden="true">{label}</span>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

/** Every new frame starts as a copy, ready for a small change. */
export function AnimationPanel({
  drawing: { frames, current },
  played,
  framesPerSecond,
  onSpeedChange,
  ghosts,
  onGhostsChange,
  playback,
  onPlaybackChange,
}: AnimationPanelProps) {
  const [tick, setTick] = useState(0);
  const isAnimated = frames.length > 1;

  useEffect(() => {
    if (!isAnimated) return;
    const interval = setInterval(
      () => setTick((previous) => previous + 1),
      1000 / framesPerSecond,
    );
    return () => clearInterval(interval);
  }, [isAnimated, framesPerSecond]);

  return (
    <section
      aria-label="Animation"
      className={`${styles.panel} ${styles.animation}`}
    >
      <h2>Animate</h2>
      <div className={styles.preview}>
        <Sprite grid={played[tick % played.length]} />
      </div>

      <div className={styles.frames}>
        {frames.map((frame, index) => (
          <button
            key={index}
            type="button"
            aria-label={`Frame ${index + 1}`}
            aria-pressed={index === current}
            onClick={() => drawingStore.showFrame(index)}
            className={styles.frame}
          >
            <Sprite grid={frame} />
          </button>
        ))}
        {frames.length < MAX_FRAMES && (
          <button
            type="button"
            aria-label="Add a frame"
            title="Add a frame"
            onClick={() =>
              drawingStore.update({
                frames: frames.toSpliced(current + 1, 0, frames[current]),
                current: current + 1,
              })
            }
          >
            <Plus aria-hidden="true" />
          </button>
        )}
      </div>

      {isAnimated && (
        <>
          <div className={styles.speed}>
            <label>
              Speed
              <input
                type="range"
                min={1}
                max={12}
                value={framesPerSecond}
                onChange={(event) => onSpeedChange(event.target.valueAsNumber)}
                // Keeps the keyboard shortcuts working.
                onPointerUp={(event) => event.currentTarget.blur()}
                aria-valuetext={`${framesPerSecond} frames per second`}
                className={styles.slider}
              />
            </label>
            <button
              type="button"
              title={`Remove frame ${current + 1}`}
              aria-label={`Remove frame ${current + 1}`}
              onClick={() =>
                drawingStore.update({
                  frames: frames.toSpliced(current, 1),
                  current: Math.max(0, current - 1),
                })
              }
            >
              <X aria-hidden="true" />
            </button>
          </div>
          <Choice
            label="Ghost"
            title="Shows the frames around this one while you draw"
            options={GHOSTS}
            value={ghosts}
            onChange={onGhostsChange}
          />
          <Choice
            label="Play"
            title="Bounce plays forward, then backward"
            options={PLAYBACKS}
            value={playback}
            onChange={onPlaybackChange}
          />
        </>
      )}
    </section>
  );
}
