"use client";

import localFont from "next/font/local";
import { useRef, useState } from "react";

import { downloadBlob } from "@/lib/canvasExport";

import { Legend } from "./components/legend";
import { ScannerView, type Progress } from "./components/scanner-view";
import { TouchControls } from "./components/touch-controls";
import { FIELD_OF_VIEW } from "./lib/cloud";
import { Input } from "./lib/input";
import { BEACONS } from "./lib/museum";
import { lockPointer, unlockPointer } from "./lib/pointer-lock";
import type { SurveyEvent } from "./lib/survey";
import type { Viewer } from "./lib/viewer";
import styles from "./styles.module.css";

const saira = localFont({
  src: "../../../public/fonts/saira-variable-latin.woff2",
  weight: "100 900",
});

const SPREAD = { min: 0.04, max: 0.5, start: 0.2 };

/** Only for screen readers, since everyone else can see it happen. */
const ANNOUNCEMENTS: Partial<Record<SurveyEvent, (found: number) => string>> = {
  beacon: (found) => `Beacon found. ${found} of ${BEACONS.length}.`,
  opened: () => "All beacons found. The exit is open.",
};

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export default function Blackout() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<Viewer>(null);
  const [input] = useState(() => new Input());
  const [stage, setStage] = useState<
    "intro" | "exploring" | "caught" | "dead" | "finished"
  >("intro");
  const [isMap, setIsMap] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isAlone, setIsAlone] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [spread, setSpread] = useState(SPREAD.start);
  const [progress, setProgress] = useState<Progress>({
    points: 0,
    found: 0,
    seconds: 0,
  });
  const [announcement, setAnnouncement] = useState("");
  const [hasFailed, setHasFailed] = useState(false);
  const isExploring = stage === "exploring";
  const isOnGround = isExploring && !isMap;

  const land = () => {
    // Whatever was held on the way up may have been let go of since.
    input.releaseAll();
    setIsMap(false);
    lockPointer(canvasRef.current!);
  };

  const liftOff = () => {
    setIsMap(true);
    unlockPointer();
  };

  const explore = () => {
    viewerRef.current?.begin(!isAlone, (event, found) => {
      setAnnouncement(ANNOUNCEMENTS[event]?.(found) ?? "");
      if (event === "beacon" || event === "opened") return;
      setStage(event);
      if (event !== "caught") liftOff();
    });
    viewerRef.current?.setMuted(isMuted);
    setStage("exploring");
    land();
  };

  const saveMap = async () => {
    const blob = await viewerRef.current?.capture();
    if (blob) downloadBlob(blob, "blackout-map.png");
  };

  const toggleSound = () => {
    setIsMuted(!isMuted);
    viewerRef.current?.setMuted(!isMuted);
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

  const score = `${progress.points.toLocaleString("en-US")} points in ${formatTime(progress.seconds)}`;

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
        isMap={isMap}
        onMapToggle={isMap ? land : liftOff}
        onLockChange={(next) => {
          setIsLocked(next);
          if (!next && isExploring) setIsMap(true);
        }}
        onProgress={setProgress}
        onError={() => setHasFailed(true)}
      />

      {isOnGround && (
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
            onLook={(turn, tilt) => viewerRef.current?.look(turn, tilt, false)}
            onPulse={() => viewerRef.current?.survey?.sendPulse()}
            onMap={liftOff}
          />
        </>
      )}

      {isExploring && (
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
          <p className={styles.kicker}>Blackout</p>
          <h1>Scan the dark.</h1>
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

      {isExploring && isMap && (
        <section aria-label="Paused" className={styles.panel}>
          <h2>{score}</h2>
          <div className={styles.actions}>
            <button type="button" onClick={land} className={styles.primary}>
              Back to the ground
            </button>
            <button type="button" onClick={toggleSound}>
              {isMuted ? "Unmute" : "Mute"}
            </button>
          </div>
          <Legend />
        </section>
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
          <p>{score}</p>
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
