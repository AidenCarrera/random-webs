import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from "lucide-react";
import type { RefObject } from "react";

import type { Commit } from "../lib/history";
import type { Show, Summary } from "../lib/show";
import { Face } from "./face";
import { Timeline } from "./timeline";

const STEP_BUTTON =
  "grid size-10 place-items-center rounded-full text-(--muted) transition-colors hover:text-white disabled:opacity-30 [&_svg]:size-4 [&_svg]:fill-current";
const SPEED_BUTTON =
  "grid h-10 w-7 place-items-center rounded-full text-(--muted) transition-colors hover:text-white disabled:opacity-30 [&_svg]:size-4";

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en", { dateStyle: "medium" });

type TransportProps = {
  timelineRef: RefObject<HTMLDivElement | null>;
  commits: Commit[];
  summary: Summary;
  runners: Show["runners"];
  speed: number;
  /** From slow to fast. */
  speeds: number[];
  onSpeedChange: (speed: number) => void;
  onToggle: () => void;
  onSeek: (cursor: number) => void;
};

/** What is happening, and the controls for when it happens. */
export function Transport({
  timelineRef,
  commits,
  summary: { cursor, isPlaying },
  runners,
  speed,
  speeds,
  onSpeedChange,
  onToggle,
  onSeek,
}: TransportProps) {
  const commit = commits[cursor - 1] as Commit | undefined;
  const runner = commit && runners.get(commit.author.id);
  const speedIndex = speeds.indexOf(speed);
  const step = (change: number) => onSeek(cursor + change);

  return (
    <section
      aria-label="Playback"
      className="flex flex-col gap-3 [@media(max-height:30rem)]:gap-1"
    >
      <div className="flex min-h-11 items-center gap-3">
        {runner ? (
          <>
            <Face runner={runner} className="size-9" />
            <div className="min-w-0">
              <p className="truncate text-base leading-snug font-semibold sm:text-lg">
                {commit.message || "No message"}
              </p>
              <p className="truncate text-xs text-(--muted) tabular-nums sm:text-sm">
                {commit.author.name}
                <span className="mx-1.5 opacity-50">/</span>
                {formatDate(commit.date)}
                {commit.lines && (
                  <>
                    <span className="mx-1.5 opacity-50">/</span>
                    <span className="text-[#4ade80]">
                      +{commit.lines.added.toLocaleString("en")}
                    </span>{" "}
                    <span className="text-[#fb7185]">
                      −{commit.lines.removed.toLocaleString("en")}
                    </span>
                  </>
                )}
              </p>
            </div>
          </>
        ) : (
          <p className="text-base text-(--muted) sm:text-lg">
            Every repository starts as a seed.
          </p>
        )}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-2 gap-y-2 sm:gap-x-5 sm:grid-cols-[auto_1fr_auto]">
        <div className="col-start-2 row-start-2 flex items-center sm:col-start-1 sm:row-start-1">
          <button
            type="button"
            aria-label="Previous commit"
            title="Previous commit (←)"
            disabled={cursor === 0}
            onClick={() => step(-1)}
            className={STEP_BUTTON}
          >
            <SkipBack aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={isPlaying ? "Pause" : "Play"}
            title={isPlaying ? "Pause (space)" : "Play (space)"}
            onClick={onToggle}
            className="grid size-13 place-items-center rounded-full bg-radial-[at_35%_30%] from-white via-[#d3dfff] to-[#7f9cf0] text-(--night) shadow-[0_0_20px_-4px_rgb(143_178_255/0.4)] transition duration-300 hover:shadow-[0_0_26px_0_rgb(143_178_255/0.5)] active:scale-95 [&_svg]:size-5 [&_svg]:fill-current"
          >
            {isPlaying ? (
              <Pause aria-hidden="true" />
            ) : (
              <Play aria-hidden="true" className="translate-x-0.5" />
            )}
          </button>
          <button
            type="button"
            aria-label="Next commit"
            title="Next commit (→)"
            disabled={cursor === commits.length}
            onClick={() => step(1)}
            className={STEP_BUTTON}
          >
            <SkipForward aria-hidden="true" />
          </button>
        </div>
        <Timeline
          ref={timelineRef}
          commits={commits}
          cursor={cursor}
          onSeek={onSeek}
        />
        <div className="col-start-1 row-start-2 -ml-1.5 flex items-center sm:col-start-3 sm:row-start-1 sm:-mr-1.5 sm:ml-0 sm:self-start sm:justify-self-end">
          <button
            type="button"
            aria-label="Slower"
            title="Slower"
            disabled={speedIndex === 0}
            onClick={() => onSpeedChange(speeds[speedIndex - 1])}
            className={SPEED_BUTTON}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <output
            aria-label="Speed"
            className="w-12 text-center font-semibold text-(--pale) tabular-nums"
          >
            {speed}×
          </output>
          <button
            type="button"
            aria-label="Faster"
            title="Faster"
            disabled={speedIndex === speeds.length - 1}
            onClick={() => onSpeedChange(speeds[speedIndex + 1])}
            className={SPEED_BUTTON}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
        <p className="col-start-3 row-start-2 text-right text-xs text-(--muted) tabular-nums sm:row-start-1 sm:self-end sm:text-sm">
          <span className="font-semibold text-white">{cursor}</span> of{" "}
          {commits.length}
        </p>
      </div>
    </section>
  );
}
