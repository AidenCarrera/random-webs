import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import type { Settings } from "../lib/settings";
import { Spiral } from "../lib/spiral";

const MAX_FRAME_SECONDS = 0.1;
const REDUCED_MOTION_SPEED = 0.2;

type SpiralCanvasProps = {
  spiralRef: RefObject<Spiral | null>;
  settings: Settings;
  onZoom: (distance: number) => void;
  onError: () => void;
};

/** Where the pointer is on the canvas, from 0 to 1 on each axis. */
function locate({ clientX, clientY, currentTarget }: React.PointerEvent) {
  const { clientWidth, clientHeight } = currentTarget;
  return [clientX / clientWidth, clientY / clientHeight] as const;
}

export function SpiralCanvas({
  spiralRef,
  settings,
  onZoom,
  onError,
}: SpiralCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleError = useEffectEvent(onError);

  const advance = useEffectEvent((spiral: Spiral, seconds: number) => {
    spiral.step(seconds, settings);
    spiral.draw(settings);
  });

  useEffect(() => {
    let spiral: Spiral;
    try {
      spiral = new Spiral(canvasRef.current!);
    } catch (error) {
      console.error("Failed to start Hypno Spiral:", error);
      handleError();
      return;
    }
    spiralRef.current = spiral;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastTime = performance.now();
    const loop = (time: number) => {
      // Capped so the spiral doesn't jump after the tab was in the background.
      const seconds = Math.min(MAX_FRAME_SECONDS, (time - lastTime) / 1000);
      lastTime = time;
      advance(spiral, seconds * (calm.matches ? REDUCED_MOTION_SPEED : 1));
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animation);
  }, [spiralRef]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Glowing lines turning around the center of the screen"
      className="block size-full touch-none"
      onPointerMove={(event) => spiralRef.current?.moveTo(...locate(event))}
      onPointerDown={(event) => {
        spiralRef.current?.moveTo(...locate(event));
        spiralRef.current?.addRipple(...locate(event));
      }}
      onWheel={(event) => onZoom(event.deltaY)}
    />
  );
}
