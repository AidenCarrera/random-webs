"use client";

import localFont from "next/font/local";
import { useRef, useState } from "react";

import { downloadBlob } from "@/lib/canvasExport";

import { Legend } from "./components/legend";
import { PauseMenu } from "./components/pause-menu";
import { ScannerView } from "./components/scanner-view";
import { TouchControls } from "./components/touch-controls";
import { FIELD_OF_VIEW } from "./lib/cloud";
import { Input } from "./lib/input";
import { BEACONS } from "./lib/museum";
import { lockPointer, unlockPointer } from "./lib/pointer-lock";
import { getScore, type Progress } from "./lib/score";
import type { SurveyEvent } from "./lib/survey";
import type { Viewer } from "./lib/viewer";
import styles from "./styles.module.css";

const saira = localFont({
  src: "../../../public/fonts/saira-variable-latin.woff2",
  weight: "100 900",
});

const SPREAD = { min: 0.04, max: 0.2, start: 0.14 };

/** Only for screen readers, since everyone else can see it happen. */
const ANNOUNCEMENTS: Partial<Record<SurveyEvent, (found: number) => string>> = {
  beacon: (found) => `Beacon found. ${found} of ${BEACONS.length}.`,
  opened: () => "All beacons found. The exit is open.",
};

const formatPoints = (points: number) => points.toLocaleString("en-US");

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export default function Blackout() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<Viewer>(null);
  const [input] = useState(() => new Input());
  const [stage, setStage] = useState<
    "intro" | "exploring" | "caught" | "dead" | "finished"
  >("intro");
  const [isPaused, setIsPaused] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isAlone, setIsAlone] = useState(false);
  const [volume, setVolume] = useState(1);
  const [lookSpeed, setLookSpeed] = useState(1);
  const [spread, setSpread] = useState(SPREAD.start);
  const [progress, setProgress] = useState<Progress>({
    scanned: 0,
    found: 0,
    seconds: 0,
  });
  const [announcement, setAnnouncement] = useState("");
  const [hasFailed, setHasFailed] = useState(false);
  const isExploring = stage === "exploring";
  const isPlaying = isExploring && !isPaused;

  const resume = () => {
    // Whatever was held before the pause may have been let go of since.
    input.releaseAll();
    setIsPaused(false);
    lockPointer(canvasRef.current!);
  };

  const pause = () => {
    setIsPaused(true);
    unlockPointer();
  };

  const look = (turn: number, tilt: number) => {
    if (!isPaused) viewerRef.current?.look(turn * lookSpeed, tilt * lookSpeed);
  };

  const explore = () => {
    viewerRef.current?.begin(!isAlone, (event, found) => {
      setAnnouncement(ANNOUNCEMENTS[event]?.(found) ?? "");
      if (event === "beacon" || event === "opened") return;
      setStage(event);
      if (event !== "caught") unlockPointer();
    });
    viewerRef.current?.setVolume(volume);
    setStage("exploring");
    resume();
  };

  const leave = () => {
    viewerRef.current?.leave();
    setIsPaused(false);
    setStage("intro");
  };

  const saveMap = async () => {
    const blob = await viewerRef.current?.capture();
    if (blob) downloadBlob(blob, "blackout-map.png");
  };

  const changeVolume = (next: number) => {
    setVolume(next);
    viewerRef.current?.setVolume(next);
  };

  const options = (
    <div role="group" aria-label="Company" className={styles.options}>
      <button
        type="button"
        aria-pressed={!isAlone}
        onClick={() => setIsAlone(false)}
      >
        Not alone
      </button>
      <button
        type="button"
        aria-pressed={isAlone}
        onClick={() => setIsAlone(true)}
      >
        Alone
      </button>
    </div>
  );

  const score = getScore(progress, stage === "finished");
  const result = `${formatPoints(score.total)} points in ${formatTime(progress.seconds)}`;

  return (
    <main className={`${saira.className} ${styles.page}`}>
      <ScannerView
        canvasRef={canvasRef}
        viewerRef={viewerRef}
        input={input}
        spread={spread}
        onSpreadChange={(change) =>
          setSpread((current) =>
            Math.min(SPREAD.max, Math.max(SPREAD.min, current + change)),
          )
        }
        isExploring={isExploring}
        isPaused={isPaused}
        onLook={look}
        onPause={pause}
        onResume={resume}
        onLockChange={(next) => {
          setIsLocked(next);
          if (!next && isExploring) setIsPaused(true);
        }}
        onProgress={setProgress}
        onError={() => setHasFailed(true)}
      />

      {isPlaying && (
        <>
          <div
            aria-hidden="true"
            className={styles.crosshair}
            style={{
              width: `${(Math.tan(spread) / Math.tan(FIELD_OF_VIEW / 2)) * 100}dvh`,
            }}
          />
          {!isLocked && (
            <p className={`${styles.cue} pointer-coarse:hidden`}>
              Click to look around
            </p>
          )}
          <TouchControls
            input={input}
            onLook={look}
            onPulse={() => viewerRef.current?.survey?.sendPulse()}
            onPause={pause}
          />
        </>
      )}

      {isPlaying && (
        <p
          className={styles.hud}
          data-open={progress.found === BEACONS.length || undefined}
        >
          <span className="sr-only">
            Beacons found: {progress.found} of {BEACONS.length}
          </span>
          {BEACONS.map((_, index) => (
            <span
              key={index}
              aria-hidden="true"
              className={styles.beacon}
              data-found={index < progress.found || undefined}
            />
          ))}
        </p>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {stage === "intro" && (
        <section className={styles.intro}>
          <h1>Blackout</h1>
          {hasFailed ? (
            <p role="alert">This browser can&apos;t draw the museum.</p>
          ) : (
            <>
              <p>Find the four beacons, then the way out.</p>
              {options}
              <button
                type="button"
                onClick={explore}
                className={styles.primary}
              >
                Power on the scanner
              </button>
              <Legend />
              <p className={styles.credits}>
                Sounds by Oculus{" "}
                <a href="/blackout/CREDITS.txt" target="_blank">
                  and others
                </a>
              </p>
            </>
          )}
        </section>
      )}

      {isExploring && isPaused && (
        <PauseMenu
          volume={volume}
          onVolumeChange={changeVolume}
          lookSpeed={lookSpeed}
          onLookSpeedChange={setLookSpeed}
          onResume={resume}
          onRestart={explore}
          onLeave={leave}
        />
      )}

      {stage === "dead" && (
        <section className={styles.panel}>
          <h2>It caught up with you.</h2>
          {options}
          <button type="button" onClick={explore} className={styles.primary}>
            Try again
          </button>
        </section>
      )}

      {stage === "finished" && (
        <section className={styles.panel}>
          <h2>You found the way out.</h2>
          <p>{result}</p>
          <dl className={styles.tally}>
            {[
              { name: "Scanned", points: progress.scanned },
              { name: "Beacons", points: score.beacons },
              { name: "Time", points: score.time },
            ].map(({ name, points }) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{formatPoints(points)}</dd>
              </div>
            ))}
          </dl>
          {options}
          <div className={styles.actions}>
            <button type="button" onClick={explore} className={styles.primary}>
              Survey again
            </button>
            <button type="button" onClick={saveMap}>
              Save the map
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
