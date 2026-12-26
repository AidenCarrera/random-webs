import type { RefObject } from "react";

import type { Commit } from "../lib/history";
import { getPulse } from "../lib/pulse";

const drawBars = (heights: number[]) =>
  heights
    .map((height, index) => (height ? `M${index + 0.5} 0V${height}` : ""))
    .join("");

type TimelineProps = {
  /** Gets `--played`, how far along the show is. */
  ref: RefObject<HTMLDivElement | null>;
  commits: Commit[];
  cursor: number;
  onSeek: (cursor: number) => void;
};

/** The repository's pulse: what was added above, what was removed below. */
export function Timeline({ ref, commits, cursor, onSeek }: TimelineProps) {
  const pulse = getPulse(commits);
  const bars = (
    <svg
      aria-hidden="true"
      viewBox={`0 -1.06 ${pulse.length} 1.7`}
      preserveAspectRatio="none"
      className="absolute inset-0 size-full overflow-visible fill-none [stroke-linecap:round] [stroke-width:1.25px] sm:[stroke-width:2.5px] *:[vector-effect:non-scaling-stroke]"
    >
      <path
        className="stroke-[#4ade80]"
        d={drawBars(pulse.map(({ added }) => -added))}
      />
      <path
        className="stroke-[#fb7185]"
        d={drawBars(pulse.map(({ removed }) => removed * 0.6))}
      />
    </svg>
  );

  return (
    <div
      ref={ref}
      className="relative col-span-full h-14 rounded-sm outline-offset-4 has-focus-visible:outline-1 has-focus-visible:outline-white/50 sm:col-span-1 sm:h-16 [@media(max-height:30rem)]:h-11"
    >
      <div className="opacity-20">{bars}</div>
      <div className="absolute inset-0 [clip-path:inset(-4px_calc(100%-var(--played,0%))_-4px_-4px)]">
        {bars}
      </div>
      <div className="absolute inset-y-0 left-(--played,0%) w-px bg-linear-to-b from-transparent via-(--pale) to-transparent">
        <span className="absolute top-[62%] left-1/2 size-2.5 -translate-1/2 rounded-full bg-[#e8efff] shadow-[0_0_12px_2px_rgb(143_178_255/0.7)]" />
      </div>
      <input
        type="range"
        aria-label="Commit"
        min={0}
        max={commits.length}
        value={cursor}
        onChange={(event) => onSeek(event.target.valueAsNumber)}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}
