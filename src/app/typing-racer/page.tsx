"use client";

import { Volume2, VolumeX } from "lucide-react";
import localFont from "next/font/local";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { City } from "./components/city";
import { LAPS, Menu } from "./components/menu";
import { Results } from "./components/results";
import { TextPanel } from "./components/text-panel";
import { Track } from "./components/track";
import { useMusic } from "./hooks/use-music";
import { useRace } from "./hooks/use-race";
import { bestStore } from "./lib/best";
import { getAccuracy, getRivalProgress, getWpm, type Mode } from "./lib/race";
import styles from "./styles.module.css";

const saira = localFont({
  src: "../../../public/fonts/saira-variable-latin.woff2",
  weight: "100 900",
});
const martianMono = localFont({
  src: "../../../public/fonts/martian-mono-variable-latin.woff2",
  weight: "100 800",
  variable: "--font-text",
});

/** Characters without a mistake that it takes for the longest flames. */
const FULL_BOOST = 60;

export default function TypingRacer() {
  const [mode, setMode] = useState<Mode>("PRO");
  const [laps, setLaps] = useState(1);
  const [isMusicOn, setIsMusicOn] = useState(true);
  const best = useSyncExternalStore(
    bestStore.subscribe,
    bestStore.get,
    () => 0,
  );
  const { race, isFinished, start, type, leave } = useRace();
  const viewRef = useRef<HTMLDivElement>(null);
  useMusic(isMusicOn);

  // The buttons look like keys, so the real keys do the same.
  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const isOnControl = (event.target as Element).closest?.("a, button");
    if (event.key === "Escape") leave();
    else if (event.key === "Enter" && !isOnControl && (!race || isFinished)) {
      start(mode, laps);
    } else if (!race && LAPS.includes(Number(event.key))) {
      setLaps(Number(event.key));
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return (
    <main
      className={`${saira.className} ${martianMono.variable} ${styles.root}`}
      data-driving={race !== null || undefined}
      onMouseDown={(event) => {
        // Clicks beside the text field shouldn't take its focus.
        const isField = event.target instanceof HTMLInputElement;
        if (race && !isFinished && !isField) event.preventDefault();
      }}
    >
      <City
        viewRef={viewRef}
        race={
          race && {
            length: race.text.length,
            progress: [
              race.position,
              ...race.rivals.map(
                (wpm) =>
                  race.text.length *
                  getRivalProgress(wpm, race.text.length, race.seconds),
              ),
            ],
            isWaiting: race.countdown > 0,
            mistakes: race.mistakes,
            boost: Math.min(1, race.streak / FULL_BOOST),
          }
        }
      />

      {!race && (
        <Menu
          mode={mode}
          onModeChange={setMode}
          laps={laps}
          onLapsChange={setLaps}
          best={best}
          onStart={() => start(mode, laps)}
          viewRef={viewRef}
        />
      )}

      {race && (
        <div className={styles.race}>
          <div ref={viewRef} className={styles.view}>
            {race.countdown > 0 && (
              <p
                key={race.countdown}
                aria-live="assertive"
                className={styles.countdown}
              >
                {race.countdown}
              </p>
            )}
          </div>
          {isFinished ? (
            <Results
              race={race}
              best={best}
              onRaceAgain={() => start(mode, laps)}
              onLeave={leave}
            />
          ) : (
            <div>
              <div className={styles.stats}>
                <div>
                  <span>
                    <b>{getWpm(race.position, race.seconds)}</b> WPM
                  </span>
                  <span>
                    <b>{getAccuracy(race.position, race.mistakes)}</b>%
                  </span>
                  <span>
                    <b>{race.seconds.toFixed(1)}</b>s
                  </span>
                </div>
                <button type="button" onClick={leave} className={styles.key}>
                  <small aria-hidden="true">Esc</small>
                  <b>Quit</b>
                </button>
              </div>
              <TextPanel race={race} onType={type} />
            </div>
          )}
          <Track race={race} />
        </div>
      )}

      <button
        type="button"
        aria-label={isMusicOn ? "Mute music" : "Play music"}
        onClick={() => setIsMusicOn(!isMusicOn)}
        className={`${styles.key} ${styles.music}`}
      >
        {isMusicOn ? (
          <Volume2 aria-hidden="true" />
        ) : (
          <VolumeX aria-hidden="true" />
        )}
      </button>
    </main>
  );
}
