"use client";

import {
  CircleDot,
  Dices,
  Maximize,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { isTypingTarget } from "@/lib/keyboard";

import { MapPanel } from "./components/map-panel";
import { DIRECTIONS, getNeighbor } from "./components/minimap";
import { MultiverseCanvas } from "./components/multiverse-canvas";
import { RATES, Transport } from "./components/transport";
import { UniversePanel } from "./components/universe-panel";
import { useCalm } from "./hooks/use-calm";
import { useOpenRule } from "./hooks/use-open-rule";
import { createSoup, FIRST_SEED, rotate, type Pattern } from "./lib/patterns";
import type { Rule } from "./lib/rules";
import type { Report, Stage } from "./lib/stage";
import styles from "./styles.module.css";

const ZOOM_STEP = 1.6;

/** Releases focus after a click, so the shortcuts keep working. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest<HTMLElement>("button, input")?.blur();
  }
}

export default function ConwayMultiverse() {
  const stageRef = useRef<Stage>(null);
  const { rule, open, close } = useOpenRule();
  const isCalm = useCalm();
  /** Whether it was started or paused by hand. */
  const [choice, setChoice] = useState<boolean | null>(null);
  const [speed, setSpeed] = useState(3);
  const [seed, setSeed] = useState<Uint8Array>(FIRST_SEED);
  const [isSeedHeld, setIsSeedHeld] = useState(false);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const [pointedOut, setPointedOut] = useState<Rule | null>(null);
  const [showsFates, setShowsFates] = useState(true);
  const [stamp, setStamp] = useState<Pattern | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  const isPlaying = choice ?? !isCalm;
  const population = report?.population ?? null;
  const camera = () => stageRef.current?.camera;

  const step = () => {
    setChoice(false);
    stageRef.current?.step();
  };
  const scatter = () => {
    if (rule === null) setSeed(createSoup());
    else stageRef.current?.edit((world) => world.scatter());
  };
  const clear = () => stageRef.current?.edit((world) => world.clear());

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Escape" && rule !== null) close();
    if (isTypingTarget(event.target)) return;

    const key = event.key.toLowerCase();
    const direction = DIRECTIONS.find((entry) => entry.key === event.key);
    if (direction) {
      event.preventDefault();
      const next = rule === null ? null : getNeighbor(rule, direction);
      if (next !== null) open(next);
    } else if (key === "n") step();
    else if (key === "+" || key === "=") camera()?.zoomBy(ZOOM_STEP);
    else if (key === "-" || key === "_") camera()?.zoomBy(1 / ZOOM_STEP);
    else if (event.repeat) return;
    else if (key === " " && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      setChoice(!isPlaying);
    } else if (key === "x") scatter();
    else if (key === "0") camera()?.fit();
    else if (key === "c") clear();
    else if (key === "f") setShowsFates(!showsFates);
    else if (key === "r") {
      if (rule === null) setSeed(seed.slice());
      else if (stamp) setStamp(rotate(stamp));
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (hasFailed) {
    return (
      <main className={styles.root}>
        <p role="alert" className={styles.error}>
          This browser can&apos;t draw the multiverse.
        </p>
      </main>
    );
  }

  return (
    <main className={styles.root} onClick={blurAfterClick}>
      <h1 className={styles.title}>Conway Multiverse</h1>

      <MultiverseCanvas
        stageRef={stageRef}
        state={{
          seed,
          rule,
          isPlaying: isPlaying && !isSeedHeld,
          rate: RATES[speed],
          highlighted,
          pointedOut,
          showsFates,
          isCalm,
        }}
        report={report}
        stamp={stamp}
        onOpen={open}
        onReport={setReport}
        onError={() => setHasFailed(true)}
      />

      <Transport
        isPlaying={isPlaying}
        onPlayingChange={setChoice}
        onStep={step}
        speed={speed}
        onSpeedChange={setSpeed}
      >
        {rule === null ? (
          <>
            <button
              type="button"
              title="Start over (R)"
              aria-label="Start over"
              onClick={() => setSeed(seed.slice())}
            >
              <RotateCcw aria-hidden="true" />
            </button>
            <div role="group" aria-label="Zoom" className={styles.zoom}>
              <button
                type="button"
                title="Zoom out (−)"
                aria-label="Zoom out"
                onClick={() => camera()?.zoomBy(1 / ZOOM_STEP)}
              >
                <Minus aria-hidden="true" />
              </button>
              <button
                type="button"
                title="Zoom in (+)"
                aria-label="Zoom in"
                onClick={() => camera()?.zoomBy(ZOOM_STEP)}
              >
                <Plus aria-hidden="true" />
              </button>
              <button
                type="button"
                title="Whole map (0)"
                aria-label="Whole map"
                onClick={() => camera()?.fit()}
              >
                <Maximize aria-hidden="true" />
              </button>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              title="New soup (X)"
              aria-label="New soup"
              onClick={scatter}
            >
              <Dices aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Clear (C)"
              aria-label="Clear"
              onClick={clear}
            >
              <Trash2 aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Mark births and deaths (F)"
              aria-label="Mark births and deaths"
              aria-pressed={showsFates}
              onClick={() => setShowsFates(!showsFates)}
            >
              <CircleDot aria-hidden="true" />
            </button>
          </>
        )}
        <dl className={styles.stats}>
          <div>
            <dt>Gen</dt>
            <dd>
              <output aria-label="Generation">{report?.generation ?? 0}</output>
            </dd>
          </div>
          {population !== null && (
            <div>
              <dt>Cells</dt>
              <dd>
                <output aria-label="Population">{population}</output>
              </dd>
            </div>
          )}
        </dl>
      </Transport>

      {rule === null ? (
        <MapPanel
          seed={seed}
          onSeedChange={setSeed}
          onSeedHold={setIsSeedHeld}
          census={report?.census}
          highlighted={highlighted}
          onHighlight={setHighlighted}
          onPointOut={setPointedOut}
          onOpen={open}
        />
      ) : (
        <UniversePanel
          rule={rule}
          onRuleChange={open}
          stamp={stamp}
          onStampChange={setStamp}
          onClose={close}
        />
      )}
    </main>
  );
}
