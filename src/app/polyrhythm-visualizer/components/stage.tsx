import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import type { Metronome } from "../lib/metronome";
import { Painter, type Scene } from "../lib/painter";
import { getCycleSeconds, getStrikes } from "../lib/rhythms";
import styles from "../styles.module.css";

const FLASH_SECONDS = 0.25;
const DRAG_PIXELS = 6;
const RADIANS_PER_PIXEL = 0.006;

type StageProps = Omit<Scene, "position"> & {
  metronome: Metronome;
  /** The shapes to flash, in order of their counts. */
  shapesRef: RefObject<HTMLDivElement | null>;
  onBeatToggle: (count: number, beat: number) => void;
};

export function Stage({
  metronome,
  shapesRef,
  onBeatToggle,
  ...scene
}: StageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spaceRef = useRef<HTMLDivElement>(null);
  const painterRef = useRef<Painter>(null);
  const dragRef = useRef({ startX: 0, startY: 0, x: 0, y: 0, isTap: false });

  const flashShapes = (position: number) => {
    const cycleSeconds = getCycleSeconds(scene.bpm);
    const start = Math.max(0, position - FLASH_SECONDS / cycleSeconds);
    for (const layer of scene.layers) {
      const strike = getStrikes([layer], start, position).at(-1);
      const age = strike ? (position - strike.position) * cycleSeconds : 1;
      const shape = shapesRef.current?.children[layer.count - 1];
      (shape as HTMLElement | undefined)?.style.setProperty(
        "--flash",
        Math.max(0, 1 - age / FLASH_SECONDS).toFixed(2),
      );
    }
  };

  const advance = useEffectEvent((painter: Painter, seconds: number) => {
    const { position } = metronome;
    painter.paint({ ...scene, position }, seconds);
    flashShapes(position);
  });

  useEffect(() => {
    const painter = new Painter(canvasRef.current!);
    painterRef.current = painter;

    // Resizing clears the canvas, so it waits until right before a frame.
    let isResized = true;
    const space = spaceRef.current!;
    const observer = new ResizeObserver(() => {
      isResized = true;
    });
    observer.observe(space);

    let lastTime = performance.now();
    const loop = (time: number) => {
      if (isResized) painter.resize(space.getBoundingClientRect());
      isResized = false;
      advance(painter, Math.min(0.05, (time - lastTime) / 1000));
      lastTime = time;
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`${scene.layers.map(({ count }) => count).join(" against ")} beats around a cycle`}
        className="absolute inset-0 size-full touch-none"
        onPointerDown={(event) => {
          if (!event.isPrimary) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          const { clientX: x, clientY: y } = event;
          dragRef.current = { startX: x, startY: y, x, y, isTap: true };
        }}
        onPointerMove={(event) => {
          if (!event.isPrimary) return;
          const painter = painterRef.current!;
          const { clientX: x, clientY: y } = event;
          const isOnBeat = painter.findBeat(x, y) !== undefined;
          event.currentTarget.style.cursor = isOnBeat ? "pointer" : "";
          if (event.buttons === 0) return;

          const drag = dragRef.current;
          painter.orbit(
            (x - drag.x) * RADIANS_PER_PIXEL,
            (y - drag.y) * RADIANS_PER_PIXEL,
          );
          drag.x = x;
          drag.y = y;
          if (Math.hypot(x - drag.startX, y - drag.startY) > DRAG_PIXELS) {
            drag.isTap = false;
          }
        }}
        onClick={(event) => {
          if (!dragRef.current.isTap) return;
          const found = painterRef.current!.findBeat(
            event.clientX,
            event.clientY,
          );
          if (found) onBeatToggle(found.count, found.beat);
        }}
      />
      <div ref={spaceRef} className={styles.space} />
      {/* For keyboards and screen readers. Each one shows up in focus. */}
      <div role="group" aria-label="Beats">
        {scene.layers.flatMap(({ count, beats }) =>
          beats.map((isOn, beat) => (
            <button
              key={`${count}-${beat}`}
              type="button"
              aria-pressed={isOn}
              onClick={() => onBeatToggle(count, beat)}
              className={styles.beat}
            >
              Beat {beat + 1} of {count}
            </button>
          )),
        )}
      </div>
    </>
  );
}
