"use client";

import { useState } from "react";

import { PhaseCountdown, TimeLeft } from "./components/countdowns";
import { Orb } from "./components/orb";
import { SettingsPanel, type PaletteId } from "./components/settings-panel";
import { useIdle } from "./hooks/use-idle";
import { useMusic } from "./hooks/use-music";
import { useSession } from "./hooks/use-session";
import { useWakeLock } from "./hooks/use-wake-lock";
import { describePhases, getPhases, type PatternId } from "./lib/patterns";
import styles from "./styles.module.css";

const HIDE_CONTROLS_MS = 4000;
const DEFAULT_SECONDS = 4;

export default function MindfulBreathe() {
  const [pattern, setPattern] = useState<PatternId>("even");
  const [evenSeconds, setEvenSeconds] = useState(DEFAULT_SECONDS);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [palette, setPalette] = useState<PaletteId>("dawn");
  const [isDark, setIsDark] = useState(false);
  const [hasMusic, setHasMusic] = useState(true);
  const [hasMusicFailed, setHasMusicFailed] = useState(false);
  const isIdle = useIdle(HIDE_CONTROLS_MS);

  const phases = getPhases(pattern, evenSeconds);
  const { step, completedBreaths, start, stop } = useSession(phases, minutes);
  const isBreathing = step !== null;

  useWakeLock(isBreathing);
  const audioRef = useMusic(isBreathing && hasMusic, () =>
    setHasMusicFailed(true),
  );

  const choosePattern = (next: PatternId) => {
    setPattern(next);
    if (isBreathing) start(getPhases(next, evenSeconds));
  };

  const renderWords = () => {
    if (step) {
      return (
        <>
          <p aria-live="polite" className={styles.label}>
            {step.phase.label}
          </p>
          <p aria-hidden="true" className={styles.count}>
            <PhaseCountdown
              key={step.phaseStartedAt}
              start={step.phaseStartedAt}
              seconds={step.phase.seconds}
            />
          </p>
        </>
      );
    }

    return (
      <button
        type="button"
        onClick={() => start(phases)}
        className={styles.orbButton}
      >
        {completedBreaths !== null && (
          <span className={styles.label}>Well done</span>
        )}
        <span className={styles.hint}>
          {completedBreaths === null
            ? "Tap to begin"
            : `${completedBreaths} breaths. Tap to go again.`}
        </span>
      </button>
    );
  };

  return (
    <main
      className={`${styles.root} ${styles.palette}`}
      data-palette={palette}
      data-dark={isDark || undefined}
      data-quiet={(isBreathing && isIdle) || undefined}
    >
      {/* 8 MB, so it only downloads once a session starts. */}
      <audio
        ref={audioRef}
        src="/mindful-breathe/ambient-music.mp3"
        loop
        preload="none"
      />

      <header className={styles.header}>
        <h1>Mindful Breathe</h1>
        <p>
          {step && minutes ? (
            <TimeLeft start={step.sessionStartedAt} seconds={minutes * 60} />
          ) : (
            "Find your inner peace"
          )}
        </p>
      </header>

      <Orb
        isFull={step?.phase.isFull ?? false}
        seconds={step?.phase.seconds ?? DEFAULT_SECONDS}
      >
        {renderWords()}
      </Orb>

      <div className={styles.controls}>
        <button
          type="button"
          onClick={stop}
          disabled={!isBreathing}
          className={styles.stop}
        >
          Stop
        </button>
        <SettingsPanel
          pattern={pattern}
          onPatternChange={choosePattern}
          description={describePhases(phases)}
          evenSeconds={evenSeconds}
          onEvenSecondsChange={setEvenSeconds}
          minutes={minutes}
          onMinutesChange={setMinutes}
          palette={palette}
          onPaletteChange={setPalette}
          isDark={isDark}
          onDarkChange={setIsDark}
          hasMusic={hasMusic}
          onMusicChange={(next) => {
            setHasMusic(next);
            setHasMusicFailed(false);
          }}
        />
        {hasMusicFailed && (
          <p role="alert" className={styles.error}>
            The music couldn&apos;t play.
          </p>
        )}
      </div>
    </main>
  );
}
