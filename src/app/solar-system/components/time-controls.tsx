import { Pause, Play } from "lucide-react";
import { useEffect, useRef } from "react";

import { formatDate, formatPace } from "../lib/format";
import type { Stage } from "../lib/stage";
import styles from "../styles.module.css";
import { Slider } from "./slider";

export const NORMAL_SPEED = 50;
const REFRESH_MS = 100;

/** Normal at the halfway mark on each side, with fine control around zero. */
export const toSpeed = (value: number) =>
  Math.sign(value) * (Math.abs(value) / NORMAL_SPEED) ** 4;

type TimeControlsProps = {
  stage: Stage | null;
  value: number;
  isPaused: boolean;
  onChange: (value: number) => void;
  onPause: () => void;
};

export function TimeControls({
  stage,
  value,
  isPaused,
  onChange,
  onPause,
}: TimeControlsProps) {
  const dateRef = useRef<HTMLSpanElement>(null);
  const paceRef = useRef<HTMLSpanElement>(null);

  // Written right to the page, since the date changes on every frame.
  useEffect(() => {
    if (!stage) return;
    const show = () => {
      dateRef.current!.textContent = formatDate(stage.days);
      paceRef.current!.textContent = formatPace(stage.pace);
    };
    show();
    const interval = setInterval(show, REFRESH_MS);
    return () => clearInterval(interval);
  }, [stage]);

  const width = Math.abs(value) / 2;
  const direction = value > 0 ? "to right" : "to left";

  return (
    <div className="flex w-full items-center gap-3 shrink-0 md:w-88 md:self-start lg:w-72 xl:w-84 lg:self-auto">
      <button
        type="button"
        onClick={onPause}
        aria-label={isPaused ? "Play" : "Pause"}
        className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-black transition-transform active:scale-92 [&_svg]:size-5 [&_svg]:fill-current"
      >
        {isPaused ? <Play className="ml-0.5" /> : <Pause strokeWidth={0} />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-3 text-sm tabular-nums">
          <span ref={dateRef} className="font-medium" />
          <span ref={paceRef} className="truncate text-white/65" />
        </div>
        <div className="[&_label>span:first-child]:sr-only">
          <Slider
            label="Speed of time"
            text={`${toSpeed(value).toFixed(2)} times normal`}
            value={value}
            min={-100}
            max={100}
            step={5}
            onChange={onChange}
            track={
              <>
                <span className="absolute left-1/2 h-2 w-0.5 -translate-x-1/2 -translate-y-0.75 rounded-full bg-white/50" />
                <span
                  className={styles.trail}
                  style={{
                    left: `${value > 0 ? 50 : 50 - width}%`,
                    width: `${width}%`,
                    background: `linear-gradient(${direction}, transparent, var(--star))`,
                  }}
                />
              </>
            }
          />
        </div>
      </div>
    </div>
  );
}
