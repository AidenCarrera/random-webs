import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import type { DiscoveryId } from "../lib/discoveries";
import { Material } from "../lib/materials";
import { Painter } from "../lib/painter";
import { LAST_WORLD_KEY, load, save } from "../lib/saves";
import { drawScene, SCENES } from "../lib/scenes";
import type { Tool } from "../lib/shelf";
import { step } from "../lib/step";
import { blow, paint, placeTap, strike, type Point } from "../lib/tools";
import { World } from "../lib/world";
import styles from "../styles.module.css";

const CELL_PIXELS = 4;
/** Bigger screens get bigger cells instead of more of them. */
const MAX_CELLS = 110_000;
const STEP_MS = 1000 / 60;
const MAX_STEPS = 6;
const STRIKE_GAP_MS = 180;
const RIGHT_BUTTON = 2;
const PIXELS_PER_SIZE = 50;

export const BRUSH = { min: 1, max: 20 };

export type Sandbox = { world: World; painter: Painter };

/** A finger or mouse that is down, and what it's doing. */
type Press = { from: Point; to: Point; tool: Tool; struckAt: number };

type WorldCanvasProps = {
  sandboxRef: RefObject<Sandbox | null>;
  tool: Tool;
  brush: number;
  onBrushChange: (brush: number) => void;
  isTap: boolean;
  isPaused: boolean;
  /** Steps per sixtieth of a second. */
  speed: number;
  onDiscover: (id: DiscoveryId) => void;
};

export function WorldCanvas({
  sandboxRef,
  tool,
  brush,
  onBrushChange,
  isTap,
  isPaused,
  speed,
  onDiscover,
}: WorldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const pressesRef = useRef(new Map<number, Press>());
  /** Scrolling that isn't enough for a new brush size yet. */
  const scrollRef = useRef(0);

  const discover = useEffectEvent(onDiscover);

  const work = (world: World, press: Press, time: number) => {
    const { from, to } = press;
    if (press.tool === "wind") blow(world, from, to, brush + 5);
    else if (press.tool === "lightning") {
      if (time - press.struckAt > STRIKE_GAP_MS) {
        strike(world, to.x);
        press.struckAt = time;
      }
    } else if (isTap && press.tool !== Material.EMPTY) {
      placeTap(world, to, press.tool);
    } else {
      paint(world, from, to, brush, press.tool);
    }
    press.from = to;
  };

  const advance = useEffectEvent(
    ({ world, painter }: Sandbox, steps: number, time: number) => {
      // Holding still keeps pouring.
      for (const press of pressesRef.current.values()) work(world, press, time);
      for (let i = 0; i < steps; i++) step(world);
      painter.draw(world);
    },
  );

  const getSteps = useEffectEvent((ms: number) =>
    isPaused ? 0 : (ms / STEP_MS) * speed,
  );

  useEffect(() => {
    const canvas = canvasRef.current!;
    const painter = new Painter(canvas, glowRef.current!);

    const getSize = () => {
      const { clientWidth, clientHeight } = canvas;
      const cell = Math.max(
        CELL_PIXELS,
        Math.sqrt((clientWidth * clientHeight) / MAX_CELLS),
      );
      return [
        Math.max(1, Math.round(clientWidth / cell)),
        Math.max(1, Math.round(clientHeight / cell)),
      ];
    };

    const [width, height] = getSize();
    const world = new World(width, height);
    const lastWorld = load(LAST_WORLD_KEY);
    if (lastWorld) world.open(lastWorld);
    else drawScene(world, SCENES[0]);
    world.onDiscover = discover;
    sandboxRef.current = { world, painter };

    let isResized = true;
    const observer = new ResizeObserver(() => {
      isResized = true;
    });
    observer.observe(canvas);

    let lastTime = performance.now();
    let pending = 0;
    const loop = (time: number) => {
      animation = requestAnimationFrame(loop);
      if (isResized) {
        const [columns, rows] = getSize();
        const hasChanged = columns !== world.width || rows !== world.height;
        if (hasChanged) world.resize(columns, rows);
        const cell = canvas.clientWidth / columns;
        ringRef.current!.style.setProperty("--cell", `${cell}px`);
        isResized = false;
      }
      pending += getSteps(Math.max(0, time - lastTime));
      lastTime = time;
      const steps = Math.min(MAX_STEPS, Math.floor(pending));
      pending = steps === MAX_STEPS ? 0 : pending - steps;
      advance({ world, painter }, steps, time);
    };
    let animation = requestAnimationFrame(loop);

    const saveWorld = () => {
      if (document.hidden) save(LAST_WORLD_KEY, world.getWhole());
    };
    document.addEventListener("visibilitychange", saveWorld);
    return () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
      document.removeEventListener("visibilitychange", saveWorld);
      // Also when leaving for another page of the site.
      save(LAST_WORLD_KEY, world.getWhole());
    };
  }, [sandboxRef]);

  const toCell = (event: React.PointerEvent): Point => {
    const { left, top, width, height } =
      event.currentTarget.getBoundingClientRect();
    const { world } = sandboxRef.current!;
    return {
      x: Math.floor(((event.clientX - left) / width) * world.width),
      y: Math.floor(((event.clientY - top) / height) * world.height),
    };
  };

  const release = (event: React.PointerEvent) =>
    pressesRef.current.delete(event.pointerId);

  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="A world of falling sand to draw in"
        className={styles.world}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          const isRight = event.button === RIGHT_BUTTON;
          const point = toCell(event);
          pressesRef.current.set(event.pointerId, {
            from: point,
            to: point,
            tool: isRight ? Material.EMPTY : tool,
            struckAt: 0,
          });
        }}
        onPointerMove={(event) => {
          ringRef.current!.style.translate = `${event.nativeEvent.offsetX}px ${event.nativeEvent.offsetY}px`;
          if (event.buttons === 0) release(event);
          const press = pressesRef.current.get(event.pointerId);
          if (press) press.to = toCell(event);
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onContextMenu={(event) => event.preventDefault()}
        onWheel={(event) => {
          // Trackpads send many tiny steps, and pinches count as scrolling.
          if (event.ctrlKey) return;
          scrollRef.current += event.deltaY / PIXELS_PER_SIZE;
          const change = Math.trunc(scrollRef.current);
          scrollRef.current -= change;
          const next = Math.max(BRUSH.min, brush - change);
          onBrushChange(Math.min(BRUSH.max, next));
        }}
      />
      <canvas ref={glowRef} aria-hidden="true" className={styles.glow} />
      <div
        ref={ringRef}
        aria-hidden="true"
        className={styles.ring}
        style={{ width: `calc(var(--cell) * ${brush * 2 + 1})` }}
      />
    </>
  );
}
