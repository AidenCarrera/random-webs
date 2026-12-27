"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { ExportPreviewModal } from "@/components/ExportPreviewModal";
import { isTypingTarget } from "@/lib/keyboard";
import { useIsTouchDevice } from "@/lib/touch";

import {
  FlockCanvas,
  TOOLS,
  type Simulation,
  type Stats,
  type Tool,
} from "./components/flock-canvas";
import { Panel } from "./components/panel";
import { Toolbar } from "./components/toolbar";
import { useMediaQuery } from "./hooks/use-media-query";
import { PRESETS, randomizeRules, type Rules } from "./lib/rules";
import {
  DEFAULT_SETTINGS,
  settingsStore,
  TOUCH_MAX_COUNT,
} from "./lib/settings";
import styles from "./styles.module.css";

/** Releases focus after a click, so the shortcuts keep working. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest<HTMLElement>("button, input")?.blur();
  }
}

export default function BoidsSimulator() {
  const simulationRef = useRef<Simulation>(null);
  const settings = useSyncExternalStore(
    settingsStore.subscribe,
    settingsStore.get,
    () => DEFAULT_SETTINGS,
  );
  const isTouch = useIsTouchDevice();
  const isPhone = useMediaQuery("(max-width: 45em)");
  const isCalm = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [openChoice, setOpenChoice] = useState<boolean>();
  const [pauseChoice, setPauseChoice] = useState<boolean>();
  const [tool, setTool] = useState<Tool>("Attract");
  const [hasWalls, setHasWalls] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const isPaused = pauseChoice ?? isCalm;

  const applyRules = (rules: Rules) => {
    const count = isTouch
      ? Math.min(TOUCH_MAX_COUNT, rules.count)
      : rules.count;
    settingsStore.update({ rules: { ...rules, count } });
  };

  const restart = () => simulationRef.current?.flock.restart();

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (snapshot || isTypingTarget(event.target)) return;
    if (event.key === " " && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      setPauseChoice(!isPaused);
    } else if (event.key.toLowerCase() === "r") restart();
    else if (TOOLS[Number(event.key) - 1]) {
      setTool(TOOLS[Number(event.key) - 1]);
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (hasFailed) {
    return (
      <main className={styles.root}>
        <h1 className="sr-only">Boids Simulator</h1>
        <p role="alert" className={styles.error}>
          This browser can&apos;t draw the flock.
        </p>
      </main>
    );
  }

  return (
    <>
      <main className={styles.root} onClick={blurAfterClick}>
        <FlockCanvas
          simulationRef={simulationRef}
          settings={settings}
          isPaused={isPaused}
          tool={tool}
          onWallsChange={setHasWalls}
          onStats={setStats}
          onError={() => setHasFailed(true)}
        />

        {settings.hasStats && stats && (
          <dl aria-label="Stats" className={styles.stats}>
            <dt>Boids</dt>
            <dd>{settings.rules.count.toLocaleString("en-US")}</dd>
            <dt>Neighbors</dt>
            <dd>{Math.round(stats.neighbors)}</dd>
            <dt>Frame rate</dt>
            <dd>{Math.round(stats.framesPerSecond)}</dd>
          </dl>
        )}

        <Panel
          settings={settings}
          onChange={settingsStore.update}
          onPreset={(name) => applyRules(PRESETS[name])}
          onRandomize={() => applyRules(randomizeRules())}
          isPaused={isPaused}
          onPausedChange={setPauseChoice}
          onScatter={() => simulationRef.current?.flock.scatter()}
          onRestart={restart}
          onDownload={() => {
            const { flock, painter } = simulationRef.current!;
            setSnapshot(painter.capture(flock, settings));
          }}
          isTouch={isTouch}
          isOpen={openChoice ?? !isPhone}
          openChoice={openChoice}
          onOpenChange={setOpenChoice}
        />

        {/* After the panel, which moves it aside. */}
        <Toolbar
          tool={tool}
          onToolChange={setTool}
          hasWalls={hasWalls}
          onWallsClear={() => {
            simulationRef.current?.flock.walls.clear();
            setHasWalls(false);
          }}
        />
      </main>

      {/* Outside, or the home link would show through it. */}
      {snapshot && (
        <ExportPreviewModal
          title="Boids Snapshot"
          description="Download your flock as an image or share it directly."
          fileName="boids.png"
          imageSrc={snapshot}
          onClose={() => setSnapshot(null)}
        />
      )}
    </>
  );
}
