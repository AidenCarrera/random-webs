import { useEffect, useEffectEvent, useRef } from "react";

import { Stage, type Scene } from "../lib/stage";
import styles from "../styles.module.css";

const MAX_FRAME_SECONDS = 0.05;
const REDUCED_MOTION_SPEED = 0.4;

export function RainCanvas({ emojis, weather, color }: Scene) {
  const rainRef = useRef<HTMLCanvasElement>(null);
  const pileRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<Stage>(null);

  const advance = useEffectEvent((stage: Stage, seconds: number) =>
    stage.step(seconds, { emojis, weather, color }),
  );

  useEffect(() => {
    const stage = new Stage(rainRef.current!, pileRef.current!);
    stageRef.current = stage;
    const observer = new ResizeObserver(() => stage.resize());
    observer.observe(rainRef.current!);

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastTime = performance.now();
    const loop = (time: number) => {
      // Capped so the rain doesn't jump after the tab was in the background.
      const seconds = Math.min(MAX_FRAME_SECONDS, (time - lastTime) / 1000);
      lastTime = time;
      advance(stage, seconds * (calm.matches ? REDUCED_MOTION_SPEED : 1));
      frame = requestAnimationFrame(loop);
    };
    let frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <>
      <canvas ref={pileRef} aria-hidden="true" className={styles.canvas} />
      <canvas
        ref={rainRef}
        aria-hidden="true"
        className={styles.canvas}
        onPointerDown={(event) => {
          if (!event.isPrimary) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          stageRef.current?.hold(event.clientX, event.clientY);
        }}
        onPointerMove={(event) => {
          // Touches are always captured, the second finger's too.
          if (!event.isPrimary) return;
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          stageRef.current?.hold(event.clientX, event.clientY);
        }}
        onLostPointerCapture={(event) => {
          if (event.isPrimary) stageRef.current?.letGo();
        }}
      />
    </>
  );
}
