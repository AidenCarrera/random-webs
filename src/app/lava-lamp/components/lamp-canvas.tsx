import { useEffect, useEffectEvent, useRef } from "react";

import { Lamp, type LampPart, type LampState } from "../lib/lamp";
import styles from "../styles.module.css";

const MAX_FRAME_SECONDS = 1 / 20;
// Phones that save power draw 30 a second, which is fine.
const SLOW_FRAME_SECONDS = 1 / 24;
/** This much time in slow frames makes the picture coarser. */
const PATIENCE_SECONDS = 1;
const TAP_PIXELS = 6;

type Grab = { part: LampPart; x: number; y: number; distance: number };

type LampCanvasProps = LampState & {
  onSwitch: () => void;
  onError: () => void;
};

export function LampCanvas({ onSwitch, onError, ...state }: LampCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spaceRef = useRef<HTMLDivElement>(null);
  const lampRef = useRef<Lamp>(null);
  const grabRef = useRef<Grab>(null);
  const handleError = useEffectEvent(onError);

  const advance = useEffectEvent((lamp: Lamp, seconds: number) => {
    lamp.update(seconds, state);
    lamp.draw();
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const space = spaceRef.current!;
    let animation = 0;
    // Resizing clears the canvas, so it waits until right before a frame.
    let isResized = true;

    const start = () => {
      let lamp: Lamp;
      try {
        lamp = new Lamp(canvas);
      } catch (error) {
        console.error("Failed to start Lava Lamp:", error);
        handleError();
        return;
      }
      lampRef.current = lamp;
      isResized = true;

      let lastTime = performance.now();
      let slowSeconds = 0;
      const loop = (time: number) => {
        const seconds = Math.max(0, (time - lastTime) / 1000);
        lastTime = time;
        if (isResized) lamp.resize(space.getBoundingClientRect());
        isResized = false;
        advance(lamp, Math.min(MAX_FRAME_SECONDS, seconds));

        const isSlow = seconds > SLOW_FRAME_SECONDS;
        // Coming back from another tab makes for one very long frame.
        slowSeconds += isSlow ? Math.min(0.25, seconds) : -seconds;
        slowSeconds = Math.max(0, slowSeconds);
        if (slowSeconds > PATIENCE_SECONDS) {
          lamp.lowerQuality();
          isResized = true;
          slowSeconds = 0;
        }
        animation = requestAnimationFrame(loop);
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
    observer.observe(space);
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
  }, []);

  const release = () => {
    grabRef.current = null;
    lampRef.current?.release();
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={
          state.isOn
            ? "A glowing lava lamp with wax drifting up and down"
            : "A lava lamp that is switched off"
        }
        className="absolute inset-0 size-full touch-none"
        onPointerDown={(event) => {
          const { clientX: x, clientY: y } = event;
          const part = lampRef.current?.findPart(x, y) ?? null;
          if (!event.isPrimary || event.button !== 0 || !part) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.style.cursor = "grabbing";
          grabRef.current = { part, x, y, distance: 0 };
        }}
        onPointerMove={(event) => {
          const lamp = lampRef.current;
          if (!lamp || !event.isPrimary) return;
          const { clientX: x, clientY: y } = event;
          // Letting go outside the window can go unnoticed.
          if (event.buttons === 0) release();
          const grab = grabRef.current;
          if (!grab) {
            event.currentTarget.style.cursor = lamp.findPart(x, y)
              ? "grab"
              : "";
            return;
          }
          grab.distance = Math.max(
            grab.distance,
            Math.hypot(x - grab.x, y - grab.y),
          );
          if (grab.part === "wax") lamp.pullWax(x, y);
          else lamp.lean(x - grab.x, grab.y);
        }}
        onPointerUp={(event) => {
          const grab = grabRef.current;
          if (!grab || !event.isPrimary) return;
          event.currentTarget.style.cursor = "";
          release();
          if (grab.part === "base" && grab.distance < TAP_PIXELS) onSwitch();
        }}
        onPointerCancel={release}
      />
      <div ref={spaceRef} className={styles.space} />
    </>
  );
}
