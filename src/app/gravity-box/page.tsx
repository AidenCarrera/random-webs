"use client";

import { Plus, Settings2, Trash2, Zap } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { isTypingTarget } from "@/lib/keyboard";
import { useIsTouchDevice } from "@/lib/touch";

import { GravityDial } from "./components/gravity-dial";
import { HoldButton } from "./components/hold-button";
import { Playfield, type Stage } from "./components/playfield";
import { RangeSlider } from "./components/range-slider";
import { SettingsPanel } from "./components/settings-panel";
import { requestTiltAccess, useTilt } from "./hooks/use-tilt";
import { Sandbox } from "./lib/sandbox";
import {
  DEFAULT_GRAVITY,
  DEFAULT_SETTINGS,
  fitBox,
  getMaxSize,
  limitLength,
  MAX_GRAVITY,
  MIN_SIDE,
  type Point,
  type Size,
} from "./lib/settings";
import styles from "./styles.module.css";

const ARROWS: Record<string, Point> = {
  ArrowUp: { x: 0, y: -0.5 },
  ArrowDown: { x: 0, y: 0.5 },
  ArrowLeft: { x: -0.5, y: 0 },
  ArrowRight: { x: 0.5, y: 0 },
};

// Stands in for the screen until it is measured.
const PLACEHOLDER_STAGE = { width: 1200, height: 800 };

export default function GravityBox() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [sandbox] = useState(() => new Sandbox());
  const [stage, setStage] = useState<Stage | null>(null);
  // Sides that haven't been changed keep fitting the screen.
  const [chosenSize, setChosenSize] = useState<Partial<Size>>({});
  const [gravity, setGravity] = useState(DEFAULT_GRAVITY);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [tilt, setTilt] = useState<"off" | "on" | "blocked">("off");
  const isTouchDevice = useIsTouchDevice();

  const max = getMaxSize(stage ?? PLACEHOLDER_STAGE);
  const box = fitBox(chosenSize, stage ?? PLACEHOLDER_STAGE);

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;

    const observer = new ResizeObserver(() => {
      const { x, y, width, height } = element.getBoundingClientRect();
      setStage({ x, y, width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useTilt(tilt === "on", setGravity);

  const steerGravity = (next: Point) => {
    setTilt("off");
    setGravity(next);
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const nudge = ARROWS[event.key];
    if (!nudge || isTypingTarget(event.target)) return;

    event.preventDefault();
    steerGravity(
      limitLength(
        { x: gravity.x + nudge.x, y: gravity.y + nudge.y },
        MAX_GRAVITY,
      ),
    );
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const resize = (size: Partial<Size>) =>
    setChosenSize({ ...chosenSize, ...size });

  const toggleTilt = async () => {
    if (tilt === "on") return steerGravity(DEFAULT_GRAVITY);
    setTilt((await requestTiltAccess()) ? "on" : "blocked");
  };

  const reset = () => {
    setSettings(DEFAULT_SETTINGS);
    setChosenSize({});
    steerGravity(DEFAULT_GRAVITY);
  };

  return (
    <main className={styles.root}>
      <Playfield
        sandbox={sandbox}
        stage={stage}
        box={box}
        physics={{ ...settings, gravity }}
        onResize={resize}
      />

      <div className={styles.toolbar}>
        <HoldButton
          label="Add (Hold)"
          onPress={() => sandbox.addShape(settings)}
        >
          <Plus />
        </HoldButton>
        <HoldButton
          label="Remove (Hold)"
          tone="danger"
          onPress={() => sandbox.removeShape()}
        >
          <Trash2 />
        </HoldButton>
        <div className={styles.divider} />
        <HoldButton
          label="Chaos"
          tone="primary"
          onPress={() => sandbox.throwShapes()}
        >
          <Zap />
        </HoldButton>
        <GravityDial gravity={gravity} onChange={steerGravity} />
        <div className={styles.divider} />
        <div className={styles.sliders}>
          <RangeSlider
            label="Width"
            value={box.width}
            range={{ min: MIN_SIDE, max: max.width }}
            onChange={(width) => resize({ width })}
          />
          <RangeSlider
            label="Height"
            value={box.height}
            range={{ min: MIN_SIDE, max: max.height }}
            onChange={(height) => resize({ height })}
          />
        </div>
        <button
          type="button"
          onClick={() => setIsSettingsOpen(!isSettingsOpen)}
          aria-label="Settings"
          aria-expanded={isSettingsOpen}
          className={styles.button}
        >
          <Settings2 />
        </button>

        {isSettingsOpen && (
          <SettingsPanel
            settings={settings}
            onChange={setSettings}
            onReset={reset}
          >
            {isTouchDevice && (
              <label className={styles.row}>
                {tilt === "blocked" ? "Tilt (no motion access)" : "Tilt"}
                <input
                  type="checkbox"
                  checked={tilt === "on"}
                  onChange={toggleTilt}
                />
              </label>
            )}
          </SettingsPanel>
        )}
      </div>

      <div ref={stageRef} className="pointer-events-none flex-1" />

      <h1 className={styles.title}>Gravity Box</h1>
    </main>
  );
}
