import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import { MagicBall } from "../lib/magic-ball";
import styles from "../styles.module.css";

const MAX_FRAME_SECONDS = 1 / 30;
const SLOW_FRAME_MS = 36;
const MAX_SLOW_FRAMES = 8;
/** Any less than this and it was a tap. */
const DRAG_PIXELS = 10;

type BallCanvasProps = {
  magicBallRef: RefObject<MagicBall | null>;
  rackRef: RefObject<HTMLElement | null>;
  onAsk: (isShaken: boolean) => void;
  onSettled: () => void;
  onError: () => void;
};

const toPoint = ({ clientX, clientY }: React.PointerEvent) => ({
  x: clientX,
  y: clientY,
});

export function BallCanvas({
  magicBallRef,
  rackRef,
  onAsk,
  onSettled,
  onError,
}: BallCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pressRef = useRef<{ id: number; x: number; y: number }>(null);

  const handleSettled = useEffectEvent(onSettled);
  const handleError = useEffectEvent(onError);

  useEffect(() => {
    let magicBall: MagicBall;
    try {
      magicBall = new MagicBall(canvasRef.current!, {
        rack: rackRef.current!,
        fontFamily: getComputedStyle(document.body).fontFamily,
        isCalm: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onSettled: () => handleSettled(),
      });
    } catch (error) {
      console.error("Failed to start Magic 8 Ball:", error);
      handleError();
      return;
    }
    magicBallRef.current = magicBall;

    let lastTime = performance.now();
    let slowFrames = 0;
    const loop = (time: number) => {
      const seconds = Math.min(MAX_FRAME_SECONDS, (time - lastTime) / 1000);
      slowFrames = time - lastTime > SLOW_FRAME_MS ? slowFrames + 1 : 0;
      lastTime = time;
      if (slowFrames === MAX_SLOW_FRAMES) {
        magicBall.simplify();
        slowFrames = 0;
      }
      // Two short steps keep the stiff springs from getting out of hand.
      magicBall.step(seconds / 2);
      magicBall.step(seconds / 2);
      magicBall.draw();
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(animation);
      magicBall.close();
    };
  }, [magicBallRef, rackRef]);

  const release = (event: React.PointerEvent) => {
    const press = pressRef.current;
    if (press?.id !== event.pointerId) return;
    pressRef.current = null;
    const isShaken = magicBallRef.current?.release() ?? false;
    const { x, y } = toPoint(event);
    const isTap = Math.hypot(x - press.x, y - press.y) < DRAG_PIXELS;
    if (isShaken || isTap) onAsk(isShaken);
  };

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={styles.canvas}
      onPointerDown={(event) => {
        const point = toPoint(event);
        const magicBall = magicBallRef.current;
        // Only the main button, and one finger at a time.
        if (event.button !== 0 || pressRef.current) return;
        if (!magicBall?.isUnder(point)) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        pressRef.current = { id: event.pointerId, ...point };
        magicBall.grab(point);
      }}
      onPointerMove={(event) => {
        const magicBall = magicBallRef.current;
        const point = toPoint(event);
        if (pressRef.current?.id === event.pointerId) magicBall?.drag(point);
        const isUnder = magicBall?.isUnder(point);
        event.currentTarget.style.cursor = isUnder ? "grab" : "";
      }}
      onPointerUp={release}
      onPointerCancel={(event) => {
        if (pressRef.current?.id !== event.pointerId) return;
        pressRef.current = null;
        magicBallRef.current?.release();
      }}
    />
  );
}
