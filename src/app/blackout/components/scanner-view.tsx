import { useEffect, useEffectEvent, type RefObject } from "react";

import { useDragToLook } from "../hooks/use-drag-to-look";
import type { Input } from "../lib/input";
import { lockPointer } from "../lib/pointer-lock";
import type { Progress } from "../lib/score";
import { Viewer } from "../lib/viewer";
import styles from "../styles.module.css";

const MAX_FRAME_SECONDS = 0.05;
const PROGRESS_MS = 250;
const MOUSE_SPEED = 0.0022;
const SPREAD_PER_PIXEL = 0.0004;

// Phones have less memory to spare.
const getMaxPoints = () =>
  window.matchMedia("(pointer: coarse)").matches ? 350_000 : 900_000;

type ScannerViewProps = {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  viewerRef: RefObject<Viewer | null>;
  input: Input;
  spread: number;
  onSpreadChange: (change: number) => void;
  isExploring: boolean;
  isPaused: boolean;
  onLook: (turn: number, tilt: number) => void;
  onPause: () => void;
  onResume: () => void;
  onLockChange: (isLocked: boolean) => void;
  onProgress: (progress: Progress) => void;
  onError: () => void;
};

/** The canvas, and what the mouse and keyboard do to it. */
export function ScannerView({
  canvasRef,
  viewerRef,
  input,
  spread,
  onSpreadChange,
  isExploring,
  isPaused,
  onLook,
  onPause,
  onResume,
  onLockChange,
  onProgress,
  onError,
}: ScannerViewProps) {
  const isPlaying = isExploring && !isPaused;
  const { startDrag, drag } = useDragToLook(onLook);
  const handleError = useEffectEvent(onError);

  const advance = useEffectEvent((viewer: Viewer, seconds: number) =>
    viewer.update(seconds, isPlaying ? input.read(spread) : null),
  );

  const reportProgress = useEffectEvent(({ survey }: Viewer) => {
    if (!survey) return;
    onProgress({
      scanned: survey.scanned,
      found: survey.found.size,
      seconds: survey.seconds,
    });
  });

  useEffect(() => {
    let viewer: Viewer;
    try {
      viewer = new Viewer(canvasRef.current!, getMaxPoints());
    } catch (error) {
      console.error("Failed to start Blackout:", error);
      handleError();
      return;
    }
    viewerRef.current = viewer;

    let lastTime = performance.now();
    const loop = (time: number) => {
      const seconds = Math.min(MAX_FRAME_SECONDS, (time - lastTime) / 1000);
      lastTime = time;
      advance(viewer, seconds);
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);
    const progress = setInterval(() => reportProgress(viewer), PROGRESS_MS);

    return () => {
      cancelAnimationFrame(animation);
      clearInterval(progress);
      viewer.close();
    };
  }, [canvasRef, viewerRef]);

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!isExploring) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "KeyP" && !event.repeat) {
      if (isPaused) onResume();
      else onPause();
      return;
    }
    if (isPaused) return;
    // Never resumes, since it also releases the mouse, and some browsers
    // report both.
    if (event.code === "Escape") onPause();

    if (event.code === "Space" || event.code.startsWith("Arrow")) {
      event.preventDefault();
    }
    if (event.code === "KeyE" || event.code === "KeyQ") {
      viewerRef.current?.survey?.sendPulse();
    }
    input.pressKey(event.code);
  });

  const handleLeave = useEffectEvent(() => {
    input.releaseAll();
    if (isPlaying) onPause();
  });

  const handleLockChange = useEffectEvent(() => {
    onLockChange(document.pointerLockElement === canvasRef.current);
  });

  useEffect(() => {
    const release = (event: KeyboardEvent) => input.releaseKey(event.code);
    const leave = () => handleLeave();
    const hide = () => {
      if (!document.hidden) return;
      viewerRef.current?.hide();
      handleLeave();
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", hide);
    document.addEventListener("pointerlockchange", handleLockChange);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", hide);
      document.removeEventListener("pointerlockchange", handleLockChange);
    };
  }, [input, viewerRef]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="A dark museum, drawn with the points that were scanned"
      className={styles.canvas}
      data-aiming={isPlaying || undefined}
      onPointerDown={(event) => {
        if (event.pointerType === "touch" || !isPlaying) startDrag(event);
      }}
      // Pointer events leave out a second button, and these don't.
      onMouseDown={(event) => {
        if (!isPlaying) return;
        if (document.pointerLockElement !== event.currentTarget) {
          lockPointer(event.currentTarget);
          return;
        }
        if (event.button === 0) input.holdTrigger(true);
        if (event.button === 2) viewerRef.current?.survey?.sendPulse();
      }}
      onMouseUp={(event) => {
        if (event.button === 0) input.holdTrigger(false);
      }}
      onPointerMove={(event) => {
        if (document.pointerLockElement === event.currentTarget) {
          onLook(event.movementX * MOUSE_SPEED, -event.movementY * MOUSE_SPEED);
        } else {
          drag(event);
        }
      }}
      onWheel={(event) => {
        if (isPlaying) onSpreadChange(event.deltaY * SPREAD_PER_PIXEL);
      }}
      onContextMenu={(event) => event.preventDefault()}
    />
  );
}
