import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import { PULL, type Brush } from "../lib/brushes";
import { Fluid } from "../lib/fluid";
import type { Settings } from "../lib/settings";
import { OVERSCAN } from "../lib/shaders";
import { getRadius, type Point } from "../lib/strokes";
import styles from "../styles.module.css";

const MAX_FRAME_SECONDS = 1 / 30;
const RIGHT_BUTTON = 2;

const locate = ({
  clientX,
  clientY,
  currentTarget,
}: React.PointerEvent): Point => ({
  x: 0.5 + (clientX / currentTarget.clientWidth - 0.5) / OVERSCAN,
  y: 0.5 - (clientY / currentTarget.clientHeight - 0.5) / OVERSCAN,
});

type FluidCanvasProps = {
  fluidRef: RefObject<Fluid | null>;
  settings: Settings;
  brush: Brush;
  isFrozen: boolean;
  onScroll: (distance: number) => void;
  onError: () => void;
};

export function FluidCanvas({
  fluidRef,
  settings,
  brush,
  isFrozen,
  onScroll,
  onError,
}: FluidCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const handleError = useEffectEvent(onError);

  const advance = useEffectEvent((fluid: Fluid, seconds: number) => {
    fluid.step(seconds, settings, isFrozen);
    fluid.draw(settings);
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    let animation = 0;

    const start = () => {
      let fluid: Fluid;
      try {
        fluid = new Fluid(canvas);
      } catch (error) {
        console.error("Failed to start Fluid Simulation:", error);
        handleError();
        return;
      }
      fluidRef.current = fluid;

      let lastTime: number | undefined;
      const loop = (time: number) => {
        const seconds = (time - (lastTime ?? time)) / 1000;
        lastTime = time;
        advance(fluid, Math.min(MAX_FRAME_SECONDS, seconds));
        animation = requestAnimationFrame(loop);
      };
      animation = requestAnimationFrame(loop);
    };
    const pause = (event: Event) => {
      // Without this the browser never gives the context back.
      event.preventDefault();
      cancelAnimationFrame(animation);
    };

    start();
    canvas.addEventListener("webglcontextlost", pause);
    canvas.addEventListener("webglcontextrestored", start);
    return () => {
      cancelAnimationFrame(animation);
      fluidRef.current?.dispose();
      canvas.removeEventListener("webglcontextlost", pause);
      canvas.removeEventListener("webglcontextrestored", start);
    };
  }, [fluidRef]);

  const release = (event: React.PointerEvent) =>
    fluidRef.current?.strokes.release(event.pointerId);

  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Glowing particles in a fluid that follows your strokes"
        className="block size-full cursor-crosshair touch-none"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          fluidRef.current?.strokes.press(
            event.pointerId,
            locate(event),
            event.button === RIGHT_BUTTON ? PULL : brush,
          );
        }}
        onPointerMove={(event) => {
          // Letting go outside the window can go unnoticed.
          if (event.buttons === 0) release(event);
          fluidRef.current?.strokes.move(event.pointerId, locate(event));
          ringRef.current!.style.translate = `${event.clientX}px ${event.clientY}px`;
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onContextMenu={(event) => event.preventDefault()}
        onWheel={(event) => onScroll(event.deltaY)}
      />
      <div
        ref={ringRef}
        aria-hidden="true"
        className={styles.ring}
        style={{ width: `${getRadius(settings.size) * 200}vh` }}
      />
    </>
  );
}
