"use client";

import { Circle, MousePointer2, Settings2 } from "lucide-react";
import localFont from "next/font/local";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { ControlSlider } from "./components/control-slider";
import { SettingsPanel } from "./components/settings-panel";
import { Field, type Mode } from "./lib/field";
import { DEFAULT_SETTINGS, getLimits } from "./lib/settings";
import styles from "./styles.module.css";

const saira = localFont({
  src: "../../../public/fonts/saira-variable-latin.woff2",
  weight: "100 900",
});

const FRAME_MS = 1000 / 60;
const WHEEL_STEP = 250;
const RIGHT_BUTTON = 2;

const OPPOSITE = { attract: "repel", repel: "attract" } as const;

type Point = { x: number; y: number };

function midpoint(points: Point[]): Point | null {
  if (points.length === 0) return null;
  const sum = points.reduce((a, b) => ({ x: a.x + b.x, y: a.y + b.y }));
  return { x: sum.x / points.length, y: sum.y / points.length };
}

export default function ParticleCollider() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The mouse, or every finger, currently held on the field.
  const pointersRef = useRef(new Map<number, Point>());
  // What the main button does. The right button or a second finger does the
  // opposite.
  const [mode, setMode] = useState<Mode>("attract");
  // What the last press did, which the switch keeps showing afterwards.
  const [lastMode, setLastMode] = useState<Mode>("attract");
  const [chosenForce, setForce] = useState(2000);
  const [chosenCount, setCount] = useState(500);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const limits = getLimits(settings);
  const force = Math.min(chosenForce, limits.force.max);
  const count = Math.min(chosenCount, limits.count.max);

  const advance = useEffectEvent(
    (field: Field, ctx: CanvasRenderingContext2D, frames: number) => {
      const at = midpoint([...pointersRef.current.values()]);
      const beam = { mode: lastMode, force, at };
      field.setCount(count);
      field.step(frames, beam, settings);
      field.draw(ctx, beam, settings);
    },
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const field = new Field();

    const resize = () => {
      const { innerWidth, innerHeight } = window;
      const scale = Math.min(window.devicePixelRatio, 2);
      canvas.width = innerWidth * scale;
      canvas.height = innerHeight * scale;
      ctx.scale(scale, scale);
      field.resize(innerWidth, innerHeight);
    };
    resize();
    window.addEventListener("resize", resize);

    let lastTime = performance.now();
    const loop = (time: number) => {
      // Capped so particles don't jump after the tab was in the background.
      const frames = Math.min(3, Math.max(0, time - lastTime) / FRAME_MS);
      lastTime = time;
      advance(field, ctx, frames);
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animation);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const press = (event: React.PointerEvent) => {
    if (event.button !== 0 && event.button !== RIGHT_BUTTON) return;

    const pointers = pointersRef.current;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const isOpposite = event.button === RIGHT_BUTTON || pointers.size > 1;
    setLastMode(isOpposite ? OPPOSITE[mode] : mode);
  };

  const release = (event: React.PointerEvent) => {
    pointersRef.current.delete(event.pointerId);
  };

  const selectMode = (next: Mode) => {
    setMode(next);
    setLastMode(next);
  };

  return (
    <main
      data-mode={lastMode}
      className={`${styles.root} ${saira.className} fixed inset-0 overflow-hidden text-white select-none`}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 size-full cursor-crosshair touch-none"
        onContextMenu={(event) => event.preventDefault()}
        onPointerDown={press}
        onPointerMove={({ pointerId, clientX, clientY }) => {
          const pointers = pointersRef.current;
          if (!pointers.has(pointerId)) return;
          pointers.set(pointerId, { x: clientX, y: clientY });
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onWheel={(event) => {
          const next = force - Math.sign(event.deltaY) * WHEEL_STEP;
          setForce(
            Math.max(limits.force.min, Math.min(limits.force.max, next)),
          );
        }}
      />

      <header className="pointer-events-none absolute top-4 left-4 sm:top-6 sm:left-6">
        <h1 className="text-xl font-bold tracking-tighter sm:text-3xl">
          PARTICLE COLLIDER
        </h1>
        <p className="text-xs opacity-60">Quantum Simulation Environment</p>
      </header>

      <div className={styles.settingsCorner}>
        <button
          type="button"
          onClick={() => setIsSettingsOpen(!isSettingsOpen)}
          aria-label="Settings"
          aria-expanded={isSettingsOpen}
          className={`${styles.panel} ${styles.settingsButton}`}
        >
          <Settings2 className="size-5" />
        </button>
        {isSettingsOpen && (
          <SettingsPanel settings={settings} onChange={setSettings} />
        )}
      </div>

      <div className={styles.controls}>
        <div className={`${styles.panel} ${styles.modes}`}>
          <button
            type="button"
            onClick={() => selectMode("attract")}
            aria-pressed={lastMode === "attract"}
          >
            <Circle className="size-4 fill-current" />
            ATTRACT
          </button>
          <button
            type="button"
            onClick={() => selectMode("repel")}
            aria-pressed={lastMode === "repel"}
          >
            <MousePointer2 className="size-4" />
            REPEL
          </button>
        </div>
        <div className={`${styles.panel} ${styles.sliders}`}>
          <p className={styles.hint}>
            <span className="pointer-coarse:hidden">
              Left click to {mode}, right click to {OPPOSITE[mode]}
            </span>
            <span className="hidden pointer-coarse:inline">
              1 finger to {mode}, 2 fingers to {OPPOSITE[mode]}
            </span>
          </p>
          <ControlSlider
            label="FORCE"
            value={force}
            range={limits.force}
            onChange={setForce}
          />
          <ControlSlider
            label="PARTICLES"
            value={count}
            range={limits.count}
            onChange={setCount}
          />
        </div>
      </div>
    </main>
  );
}
