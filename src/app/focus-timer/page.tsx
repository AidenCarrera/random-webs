"use client";

import localFont from "next/font/local";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { isTypingTarget } from "@/lib/keyboard";

import styles from "./styles.module.css";

const bigShoulders = localFont({
  src: "../../../public/fonts/big-shoulders-variable-latin.woff2",
  weight: "100 900",
});

const PRESETS = [
  { label: "5 min", minutes: 5 },
  { label: "25 min", minutes: 25 },
  { label: "1 hr", minutes: 60 },
];
const MAX_MINUTES = 99;

const twoDigits = (value: number) => value.toString().padStart(2, "0");

export default function FocusTimer() {
  const alarmRef = useRef<HTMLAudioElement>(null);
  const [duration, setDuration] = useState(25 * 60);
  const [remaining, setRemaining] = useState(duration);
  // When the countdown hits zero, or null while stopped.
  const [endsAt, setEndsAt] = useState<number | null>(null);
  // Minutes being typed, or null when not editing.
  const [draft, setDraft] = useState<string | null>(null);

  const isRunning = endsAt !== null;
  const isComplete = remaining === 0;
  const durationMinutes = duration / 60;
  const wholeSeconds = Math.ceil(remaining);
  const minutes = twoDigits(Math.floor(wholeSeconds / 60));
  const seconds = twoDigits(wholeSeconds % 60);

  // An interval keeps counting in background tabs, where animation frames stop.
  // The delay moves the sweep about one pixel per tick at the screen's edge.
  const tickDelay = Math.min(250, Math.max(16, duration / 5));

  useEffect(() => {
    if (endsAt === null) return;

    const tick = () => {
      const left = Math.max(0, (endsAt - Date.now()) / 1000);
      setRemaining(left);
      if (left > 0) return;
      setEndsAt(null);
      alarmRef.current!.volume = 0.7;
      alarmRef.current!.play().catch(console.error);
    };
    const interval = setInterval(tick, tickDelay);
    // Hidden tabs can slow intervals down to one a minute, but not this.
    const timeout = setTimeout(tick, endsAt - Date.now() + 5);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [endsAt, tickDelay]);

  const tabTitle = isRunning
    ? `${minutes}:${seconds} - Focus`
    : isComplete
      ? "Time's up - Focus"
      : null;

  useEffect(() => {
    if (!tabTitle) return;

    const pageTitle = document.title;
    document.title = tabTitle;
    return () => {
      document.title = pageTitle;
    };
  }, [tabTitle]);

  const setTimer = (nextDuration: number) => {
    setDuration(nextDuration);
    setRemaining(nextDuration);
    setEndsAt(null);
    setDraft(null);
    alarmRef.current!.pause();
  };

  const toggle = () => {
    if (isRunning) {
      setEndsAt(null);
      return;
    }

    const left = remaining || duration;
    setRemaining(left);
    setEndsAt(Date.now() + left * 1000);
    // Safari only lets the alarm play later if a click or key loads it first.
    alarmRef.current!.load();
  };

  const commitDraft = () => {
    const nextMinutes = Number(draft);
    if (nextMinutes > 0) setTimer(nextMinutes * 60);
    else setDraft(null);
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (isTypingTarget(event.target)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key.toLowerCase();
    if (key === " ") toggle();
    else if (key === "r") setTimer(duration);
    else if (isRunning) return;
    else if (key === "e") setDraft(String(durationMinutes));
    else if (key === "arrowup")
      setTimer(Math.min(MAX_MINUTES, durationMinutes + 1) * 60);
    else if (key === "arrowdown")
      setTimer(Math.max(1, durationMinutes - 1) * 60);
    else return;

    event.preventDefault();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <main
      className={`${bigShoulders.className} ${styles.dial}`}
      style={{ "--elapsed": 1 - remaining / duration } as React.CSSProperties}
    >
      <h1 className="sr-only">Focus Timer</h1>
      <audio ref={alarmRef} src="/focus-timer/alarm.mp3" preload="auto" />

      <div className={styles.face}>
        {draft === null ? (
          <button
            type="button"
            onClick={() => setDraft(String(durationMinutes))}
            disabled={isRunning}
            data-complete={isComplete}
            className={styles.time}
            title={isRunning ? undefined : "Click to edit duration (E)"}
          >
            <span>{minutes}</span>
            <span>:</span>
            <span>{seconds}</span>
          </button>
        ) : (
          <div className={styles.time}>
            <input
              value={draft}
              onChange={(event) =>
                setDraft(event.target.value.replace(/\D/g, ""))
              }
              onBlur={commitDraft}
              onFocus={(event) => event.target.select()}
              onKeyDown={(event) => {
                if (event.key === "Enter") commitDraft();
                if (event.key === "Escape") setDraft(null);
              }}
              aria-label="Minutes"
              inputMode="numeric"
              maxLength={2}
              autoFocus
            />
            <span>:</span>
            <span>00</span>
          </div>
        )}

        <div className={styles.controls}>
          <div className={styles.presets}>
            {PRESETS.map(({ label, minutes: presetMinutes }) => (
              <button
                key={label}
                type="button"
                onClick={() => setTimer(presetMinutes * 60)}
                disabled={isRunning}
                aria-pressed={durationMinutes === presetMinutes}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={toggle}
            title="Space"
            className={styles.start}
          >
            {isRunning ? "Pause" : "Start"}
          </button>
          <button type="button" onClick={() => setTimer(duration)} title="R">
            Reset
          </button>
        </div>
      </div>
    </main>
  );
}
