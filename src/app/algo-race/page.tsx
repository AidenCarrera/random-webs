"use client";

import confetti from "canvas-confetti";
import { FastForward, Pause, Play, RotateCw, Shuffle } from "lucide-react";
import localFont from "next/font/local";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { isTypingTarget } from "@/lib/keyboard";

import { Lane } from "./components/lane";
import { Setup } from "./components/setup";
import { usePreparedRace } from "./hooks/use-prepared-race";
import { ALGORITHMS } from "./lib/algorithms";
import { formatFactor, formatPlace, formatRough } from "./lib/format";
import { ORDERS, SIZES } from "./lib/orders";
import { drawBars } from "./lib/painter";
import { countInversions, getSnapshots, RACE_MS } from "./lib/race";
import styles from "./styles.module.css";

const barlow = localFont({
  src: [
    {
      path: "../../../public/fonts/barlow-condensed-600-normal-latin.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../../public/fonts/barlow-condensed-700-italic-latin.woff2",
      weight: "700",
      style: "italic",
    },
  ],
  variable: "--font-barlow",
});

// Hidden tabs get no frames, and the race waits for them to come back.
const MAX_FRAME_MS = 1000;

/** Releases focus after a click, so the space bar starts and pauses again. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest("button")?.blur();
  }
}

export default function AlgoRace() {
  const canvasesRef = useRef<HTMLCanvasElement[]>([]);
  const tracksRef = useRef<HTMLDivElement>(null);
  const elapsedRef = useRef(0);

  const [order, setOrder] = useState(0);
  const [size, setSize] = useState(SIZES[1]);
  const [data, setData] = useState(() => ORDERS[0].create(SIZES[1]));
  const [phase, setPhase] = useState<"ready" | "running" | "paused">("ready");
  const [finishCount, setFinishCount] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const { runs, hasFailed } = usePreparedRace(data);

  const times = runs?.map(({ realMs }) => realMs) ?? [];
  /** Lanes from fastest to slowest. */
  const ranking = times
    .map((_, lane) => lane)
    .sort((a, b) => times[a] - times[b]);
  const isDone = finishCount === ALGORITHMS.length;
  const isWaiting = phase === "ready" && !isDone;

  const deal = (nextOrder = order, nextSize = size) => {
    elapsedRef.current = 0;
    setOrder(nextOrder);
    setSize(nextSize);
    setData(ORDERS[nextOrder].create(nextSize));
    setPhase("ready");
    setFinishCount(0);
  };

  const paint = useEffectEvent(() => {
    const elapsed = elapsedRef.current;
    const values = ALGORITHMS.map((_, lane) => {
      const run = runs?.[lane];
      if (!run || elapsed === 0) return { current: data, previous: data };
      const progress = elapsed / run.replayMs;
      const snapshots = getSnapshots(run, size, progress);
      return progress < 1
        ? snapshots
        : { current: snapshots.current, previous: snapshots.current };
    });
    ALGORITHMS.forEach(({ color }, lane) =>
      drawBars(canvasesRef.current[lane], values[lane], color),
    );

    const total = countInversions(data) || 1;
    values.forEach(({ current }, lane) => {
      const progress = Math.max(0, 1 - countInversions(current) / total);
      const track = tracksRef.current!.children[lane] as HTMLElement;
      track.style.setProperty("--progress", progress.toFixed(3));
    });
  });

  const finish = () => {
    setPhase("ready");
    if (pick === null) return;
    const isRight = pick === ranking[0];
    setStreak(isRight ? streak + 1 : 0);
    if (!isRight) return;
    void confetti({
      particleCount: 120,
      spread: 80,
      origin: { y: 0.6 },
      colors: [ALGORITHMS[pick].color, "#0f172a", "#ffffff"],
      disableForReducedMotion: true,
    });
  };

  const advance = useEffectEvent((ms: number) => {
    if (!runs) return;
    elapsedRef.current += Math.min(MAX_FRAME_MS, ms);
    paint();
    const count = runs.filter(
      ({ replayMs }) => replayMs <= elapsedRef.current,
    ).length;
    if (count === finishCount) return;
    setFinishCount(count);
    if (count === ALGORITHMS.length) finish();
  });

  useEffect(() => {
    if (phase !== "running") return;
    let lastTime = performance.now();
    const loop = (time: number) => {
      animation = requestAnimationFrame(loop);
      advance(Math.max(0, time - lastTime));
      lastTime = time;
    };
    let animation = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animation);
  }, [phase]);

  useEffect(() => paint(), [data]);

  useEffect(() => {
    const observer = new ResizeObserver(() => paint());
    canvasesRef.current.forEach((canvas) => observer.observe(canvas));
    return () => observer.disconnect();
  }, []);

  const press = () => {
    if (isDone) deal();
    else if (phase === "running") setPhase("paused");
    else if (runs) setPhase("running");
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== " " || isTypingTarget(event.target)) return;
    if (event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    if (!event.repeat) press();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const describe = () => {
    if (hasFailed) return "This browser can't run the race.";
    if (isDone) {
      const [winner, last] = [ranking[0], ranking.at(-1)!];
      const lead = formatFactor(times[last] / times[winner]);
      const result = `${ALGORITHMS[winner].name} wins, ${lead} times as fast as last place.`;
      if (pick === null) return result;
      if (pick !== winner) {
        const place = formatPlace(ranking.indexOf(pick) + 1);
        return `${result} Your pick came ${place}.`;
      }
      return `${result} You called it${streak > 1 ? `, ${streak} in a row` : ""}!`;
    }
    if (!isWaiting) {
      return `Slowed down ${formatRough(RACE_MS / Math.max(...times))} times.`;
    }
    if (!runs) return "Timing the real thing…";
    return pick === null
      ? "Six ways to sort the same bars. Pick a winner."
      : `You picked ${ALGORITHMS[pick].name}.`;
  };

  return (
    <main
      className={`${barlow.variable} ${styles.root}`}
      onClick={blurAfterClick}
    >
      <header className={styles.header}>
        <div className={styles.title}>
          <h1>Algo Race</h1>
          <p aria-live="polite">{describe()}</p>
        </div>
        <Setup
          order={order}
          onOrderChange={(next) => deal(next, size)}
          size={size}
          onSizeChange={(next) => deal(order, next)}
        />
        <div className={styles.buttons}>
          {isWaiting ? (
            <button
              type="button"
              title="Shuffle"
              aria-label="Shuffle"
              onClick={() => deal()}
            >
              <Shuffle aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              title="Skip to the end"
              aria-label="Skip to the end"
              disabled={isDone}
              onClick={() => {
                elapsedRef.current = RACE_MS;
                setPhase("running");
              }}
            >
              <FastForward aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            title="Space"
            disabled={!runs}
            onClick={press}
            className={styles.start}
          >
            {isDone ? (
              <>
                <RotateCw aria-hidden="true" /> New race
              </>
            ) : phase === "running" ? (
              <>
                <Pause aria-hidden="true" /> Pause
              </>
            ) : (
              <>
                <Play aria-hidden="true" />{" "}
                {phase === "paused" ? "Resume" : "Start"}
              </>
            )}
          </button>
        </div>
      </header>

      <div className={styles.lanes}>
        {ALGORITHMS.map((algorithm, lane) => {
          const place = ranking.indexOf(lane) + 1;
          const hasFinished = place > 0 && place <= finishCount;
          return (
            <Lane
              key={algorithm.name}
              algorithm={algorithm}
              canvasRef={(canvas) => {
                if (canvas) canvasesRef.current[lane] = canvas;
              }}
              result={
                hasFinished
                  ? {
                      place,
                      realMs: times[lane],
                      factor: times[lane] / times[ranking[0]],
                    }
                  : null
              }
              isPicked={pick === lane}
              canPick={isWaiting}
              onPick={() => setPick(pick === lane ? null : lane)}
            />
          );
        })}
      </div>

      <div ref={tracksRef} aria-hidden="true" className={styles.tracks}>
        {ALGORITHMS.map(({ name, color }) => (
          <div key={name} style={{ "--color": color } as React.CSSProperties} />
        ))}
      </div>
    </main>
  );
}
