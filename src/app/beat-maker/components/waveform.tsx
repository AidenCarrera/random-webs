import { use, useRef } from "react";

import { getRegion, FIRST_CHOP, type Sample } from "../engine/voice.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import type { Track } from "../lib/beat.ts";
import { changeTrack } from "../lib/edits.ts";
import styles from "./sound-panel.module.css";

const POINTS = 480;
const MIN_LENGTH = 0.01;

/** Traces the loudest moments along the top, and back along the bottom. */
function getOutline({ channels: [data] }: Sample) {
  const size = data.length / POINTS;
  const peaks = Array.from({ length: POINTS }, (_, i) => {
    let peak = 0;
    for (let j = Math.floor(i * size); j < (i + 1) * size; j++) {
      peak = Math.max(peak, Math.abs(data[j] ?? 0));
    }
    return peak;
  });
  const top = peaks.map((peak, i) => `${i} ${(50 - peak * 48).toFixed(1)}`);
  const bottom = peaks.map((peak, i) => `${i} ${(50 + peak * 48).toFixed(1)}`);
  return `M${top.join("L")}L${bottom.toReversed().join("L")}z`;
}

/** The sound itself. Drag its ends to trim it, or tap a chop to hear it. */
export function Waveform({ track }: { track: Track }) {
  const { edit, player } = useStudio();
  const ready = player.samples.get(track.sound);
  const sample = ready === undefined ? use(player.load(track.sound)) : ready;
  const dragged = useRef<"start" | "end">(null);

  if (!sample) return <p className={styles.missing}>This sound is missing.</p>;
  const { start, end, attack, hold, chops, isReversed } = track;
  const seconds = sample.channels[0].length / player.sampleRate;
  const rise = Math.min(end, start + attack / seconds);
  const fall = hold < 1 ? start + (end - start) * hold : end;

  const trim = (event: React.PointerEvent<HTMLElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - left) / width));
    const changes =
      dragged.current === "start"
        ? { start: Math.min(x, end - MIN_LENGTH) }
        : { end: Math.max(x, start + MIN_LENGTH) };
    edit(
      (old) => changeTrack(old, track.id, changes),
      `trim ${track.id} ${dragged.current}`,
    );
  };

  return (
    <div
      className={styles.waveform}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const { edge } = (event.target as HTMLElement).dataset;
        if (edge === "start" || edge === "end") {
          dragged.current = edge;
          return;
        }
        const { left, width } = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - left) / width;
        const chop = chops.findLastIndex((position) => position <= x);
        const pitch = chops.length > 0 ? FIRST_CHOP + chop : sample.root;
        player.press(track.id, pitch, 1);
        dragged.current = null;
      }}
      onPointerMove={(event) => {
        if (dragged.current) trim(event);
      }}
      onLostPointerCapture={() => {
        if (!dragged.current) {
          for (const index of chops.length ? chops.keys() : [0]) {
            const pitch = chops.length ? FIRST_CHOP + index : sample.root;
            player.release(track.id, pitch);
          }
        }
        dragged.current = null;
      }}
    >
      <svg
        viewBox={`0 0 ${POINTS} 100`}
        preserveAspectRatio="none"
        aria-hidden="true"
        data-reversed={isReversed || undefined}
      >
        <path d={getOutline(sample)} />
      </svg>
      <svg
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        aria-hidden="true"
        className={styles.envelope}
      >
        <path
          d={`M${start} 1L${rise} 0L${hold < 1 ? rise : end} 0Q${(rise + fall) / 2} ${hold < 1 ? 0.75 : 0} ${fall} ${hold < 1 ? 1 : 0}`}
        />
      </svg>
      {chops.map((position, index) => {
        const { end: chopEnd } = getRegion(track, FIRST_CHOP + index);
        return (
          <span
            key={position}
            className={styles.chop}
            style={{
              left: `${position * 100}%`,
              width: `${(chopEnd - position) * 100}%`,
            }}
          >
            {index + 1}
          </span>
        );
      })}
      <div
        className={styles.cut}
        style={{ left: 0, right: `${(1 - start) * 100}%` }}
      />
      <div className={styles.cut} style={{ left: `${end * 100}%`, right: 0 }} />
      <i data-edge="start" style={{ left: `${start * 100}%` }} />
      <i data-edge="end" style={{ left: `${end * 100}%` }} />
    </div>
  );
}
