import { useEffect, useEffectEvent, useRef } from "react";

import { ROOM_HEIGHT, ROOM_WIDTH } from "../lib/rooms";
import { Scene, type SceneState } from "../lib/scene";
import styles from "../styles.module.css";

// Slow enough to look like an old game, and easy on laptop batteries.
const FRAME_MS = 1000 / 12;
const MAX_FRAME_SECONDS = 0.25;

type RoomViewProps = SceneState & {
  hasScanlines: boolean;
  onLampClick: (index: number) => void;
  onCatClick: () => void;
};

/** The room, scaled up in whole steps so its pixels stay square. */
export function RoomView({
  hasScanlines,
  onLampClick,
  onCatClick,
  ...state
}: RoomViewProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { room, lamps } = state;

  const draw = useEffectEvent((scene: Scene, time: number, seconds: number) =>
    scene.draw(state, time, seconds),
  );

  useEffect(() => {
    const scene = new Scene(canvasRef.current!);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let time = 0;
    let lastFrame = performance.now();

    const loop = (now: number) => {
      animation = requestAnimationFrame(loop);
      if (now - lastFrame < FRAME_MS) return;
      const seconds = Math.min(MAX_FRAME_SECONDS, (now - lastFrame) / 1000);
      lastFrame = now;
      if (!calm.matches) time += seconds;
      draw(scene, time, seconds);
    };
    let animation = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animation);
  }, []);

  // Phones only fit part of the room, so they start where the cat is.
  useEffect(() => {
    const frame = frameRef.current!;
    const observer = new ResizeObserver(() => {
      const catPosition = (room.cat.x / ROOM_WIDTH) * frame.scrollWidth;
      frame.scrollLeft = catPosition - frame.clientWidth / 2;
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [room]);

  return (
    <div ref={frameRef} className={styles.room}>
      <div
        className={styles.art}
        style={
          {
            "--columns": ROOM_WIDTH,
            "--rows": ROOM_HEIGHT,
          } as React.CSSProperties
        }
      >
        <canvas ref={canvasRef} role="img" aria-label={room.name} />
        {hasScanlines && <div className={styles.scanlines} />}
        {room.lamps.map(({ x, y, size }, index) => (
          <button
            key={`${room.id}-${index}`}
            type="button"
            aria-label={`Lamp ${index + 1}`}
            aria-pressed={lamps[index]}
            onClick={() => onLampClick(index)}
            style={
              { "--x": x, "--y": y, "--size": size } as React.CSSProperties
            }
          />
        ))}
        <button
          type="button"
          aria-label="Pet the cat"
          onClick={onCatClick}
          style={
            {
              "--x": room.cat.x,
              "--y": room.cat.y - 7,
              "--size": 11,
            } as React.CSSProperties
          }
        />
      </div>
    </div>
  );
}
