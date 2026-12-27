import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import { Flock, type Pointer } from "../lib/flock";
import { Painter } from "../lib/painter";
import type { Settings } from "../lib/settings";
import styles from "../styles.module.css";

const STEP_MS = 1000 / 60;
/** Slow frames slow the flock down instead of making it jump. */
const MAX_STEPS = 1.8;
const STATS_MS = 500;
const RIGHT_BUTTON = 2;

export const TOOLS = ["Attract", "Repel", "Wall", "Erase"] as const;
export type Tool = (typeof TOOLS)[number];
const PULLS = { Attract: 1, Repel: -1, Wall: 0, Erase: 0 };

export type Stats = { neighbors: number; framesPerSecond: number };

type Point = { x: number; y: number };

const toPoint = ({ clientX, clientY }: React.PointerEvent): Point => ({
  x: clientX,
  y: clientY,
});

export type Simulation = { flock: Flock; painter: Painter };

type FlockCanvasProps = {
  simulationRef: RefObject<Simulation | null>;
  settings: Settings;
  isPaused: boolean;
  tool: Tool;
  onWallsChange: (hasWalls: boolean) => void;
  onStats: (stats: Stats) => void;
  onError: () => void;
};

export function FlockCanvas({
  simulationRef,
  settings,
  isPaused,
  tool,
  onWallsChange,
  onStats,
  onError,
}: FlockCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** Where the mouse and any fingers are pressing. */
  const pressesRef = useRef(new Map<number, Point>());
  const pointerRef = useRef<Pointer>({ x: 0, y: 0, pull: 0 });
  /** What the current press does, even if another tool is picked meanwhile. */
  const pressToolRef = useRef<Tool>(tool);
  const handleError = useEffectEvent(onError);

  const advance = useEffectEvent(
    ({ flock, painter }: Simulation, time: number) => {
      const steps = isPaused ? 0 : time;
      // Changes show up while it's paused as well.
      flock.populate(settings.rules);
      if (steps > 0) flock.step(steps, settings, pointerRef.current);
      painter.draw(flock, settings, steps);
    },
  );

  const report = useEffectEvent((framesPerSecond: number) => {
    if (!settings.hasStats) return;
    const { neighbors } = simulationRef.current!.flock;
    onStats({ neighbors, framesPerSecond });
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    let animation = 0;
    // Resizing clears the canvas, so it waits until right before a frame.
    let isResized = true;

    const start = () => {
      let painter: Painter;
      try {
        painter = new Painter(canvas);
      } catch (error) {
        console.error("Failed to start Boids Simulator:", error);
        handleError();
        return;
      }
      const flock =
        simulationRef.current?.flock ??
        new Flock(canvas.clientWidth, canvas.clientHeight);
      simulationRef.current = { flock, painter };
      isResized = true;

      let lastTime = performance.now();
      let frames = 0;
      let reportedAt = lastTime;
      const loop = (time: number) => {
        animation = requestAnimationFrame(loop);
        if (isResized) {
          flock.resize(canvas.clientWidth, canvas.clientHeight);
          painter.resize();
        }
        isResized = false;
        const steps = Math.max(0, (time - lastTime) / STEP_MS);
        lastTime = time;
        advance({ flock, painter }, Math.min(MAX_STEPS, steps));

        frames++;
        if (time - reportedAt < STATS_MS) return;
        report((frames * 1000) / (time - reportedAt));
        frames = 0;
        reportedAt = time;
      };
      animation = requestAnimationFrame(loop);
    };
    const pause = (event: Event) => {
      // Without this the browser never gives the context back.
      event.preventDefault();
      cancelAnimationFrame(animation);
    };

    const observer = new ResizeObserver(() => {
      isResized = true;
    });
    observer.observe(canvas);
    canvas.addEventListener("webglcontextlost", pause);
    canvas.addEventListener("webglcontextrestored", start);
    start();
    return () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", pause);
      canvas.removeEventListener("webglcontextrestored", start);
    };
  }, [simulationRef]);

  /** All fingers act as one, from the spot in between them. */
  const aim = () => {
    const pull = PULLS[pressToolRef.current];
    const presses = [...pressesRef.current.values()];
    const total = presses.length || 1;
    pointerRef.current = {
      x: presses.reduce((sum, { x }) => sum + x, 0) / total,
      y: presses.reduce((sum, { y }) => sum + y, 0) / total,
      pull: presses.length > 1 && pull !== 0 ? -1 : presses.length * pull,
    };
  };

  const editWalls = (from: Point, to: Point) => {
    const walls = simulationRef.current?.flock.walls;
    if (!walls) return;
    if (pressToolRef.current === "Erase") walls.erase([from, to]);
    else walls.add([from, to]);
    onWallsChange(walls.segments.length > 0);
  };

  const release = (event: React.PointerEvent) => {
    pressesRef.current.delete(event.pointerId);
    aim();
  };

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Hundreds of small arrows that flock together like birds"
      className={styles.canvas}
      data-tool={tool}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const point = toPoint(event);
        pressesRef.current.set(event.pointerId, point);
        const isRight = event.button === RIGHT_BUTTON;
        pressToolRef.current = isRight ? "Repel" : tool;
        // A click leaves a dot, or removes one.
        if (PULLS[pressToolRef.current] === 0) editWalls(point, point);
        aim();
      }}
      onPointerMove={(event) => {
        // Letting go outside the window can go unnoticed.
        if (event.buttons === 0) release(event);
        const last = pressesRef.current.get(event.pointerId);
        if (!last) return;
        const point = toPoint(event);
        if (PULLS[pressToolRef.current] === 0) {
          const isTooShort = Math.hypot(point.x - last.x, point.y - last.y) < 6;
          if (isTooShort) return;
          editWalls(last, point);
        }
        pressesRef.current.set(event.pointerId, point);
        aim();
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(event) => event.preventDefault()}
    />
  );
}
