import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import { getFlare } from "../lib/fall";
import { Renderer, type Scene } from "../lib/renderer";
import { FALL_SECONDS } from "../lib/shaders";
import type { Sheet } from "../lib/sheet";
import styles from "../styles.module.css";

const MAX_PIXEL_RATIO = 2;
const MAX_FRAME_SECONDS = 0.25;
// Phones that save power draw 30 a second, which is fine.
const SLOW_FRAME_SECONDS = 1 / 24;
/** This much time in slow frames makes the picture coarser. */
const PATIENCE_SECONDS = 1;
const RADIANS_PER_PIXEL = 0.004;
const MAX_TILT = 1.2;
/** Every letter makes the hole a little heavier. */
const GROWTH_PER_LETTER = 0.0024;

type VoidCanvasProps = {
  sceneRef: RefObject<Scene>;
  /** The message that is falling in. */
  sheet: Sheet | null;
  /** How much is waiting to be sent, in letters. */
  weight: number;
  /** Something else is slowing the page down for now. */
  isBusy: boolean;
  onSwallow: () => void;
  onError: () => void;
};

export function VoidCanvas({
  sceneRef,
  sheet,
  weight,
  isBusy,
  onSwallow,
  onError,
}: VoidCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spaceRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<Renderer>(null);
  const sizeRef = useRef(1);
  const dragRef = useRef({ x: 0, y: 0 });
  const handleError = useEffectEvent(onError);

  useEffect(() => {
    sceneRef.current.fallSeconds = 0;
    rendererRef.current?.setSheet(sheet);
  }, [sceneRef, sheet]);

  const addSheet = useEffectEvent((renderer: Renderer) =>
    renderer.setSheet(sheet),
  );

  const isSlow = useEffectEvent(
    (seconds: number) => !isBusy && seconds > SLOW_FRAME_SECONDS,
  );

  const advance = useEffectEvent((renderer: Renderer, seconds: number) => {
    const scene = sceneRef.current;
    scene.time += seconds;
    // Swells while there is something to swallow, and settles afterward.
    const size = 1 + weight * GROWTH_PER_LETTER + scene.flare * 0.16;
    sizeRef.current += (size - sizeRef.current) * (1 - Math.exp(-seconds * 5));

    if (sheet) {
      const wasFalling = scene.fallSeconds < FALL_SECONDS;
      scene.fallSeconds += seconds;
      if (wasFalling && scene.fallSeconds >= FALL_SECONDS) onSwallow();
    }
    scene.flare = sheet ? getFlare(scene.fallSeconds) : 0;

    renderer.draw({ ...scene, radius: scene.radius * sizeRef.current });
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const space = spaceRef.current!;
    const scene = sceneRef.current;
    scene.isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let animation = 0;
    // Resizing clears the canvas, so it waits until right before a frame.
    let isResized = true;

    const start = () => {
      let renderer: Renderer;
      try {
        renderer = new Renderer(canvas);
      } catch (error) {
        console.error("Failed to start Send to the Void:", error);
        handleError();
        return;
      }
      rendererRef.current = renderer;
      addSheet(renderer);
      isResized = true;

      let lastTime = performance.now();
      let slowSeconds = 0;
      let target = { x: 0, y: 0, radius: 1 };
      let isPlaced = false;
      const loop = (time: number) => {
        animation = requestAnimationFrame(loop);
        const seconds = Math.max(0, (time - lastTime) / 1000);
        lastTime = time;
        if (isResized) {
          const pixelRatio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
          renderer.resize(canvas.clientWidth, canvas.clientHeight, pixelRatio);
          const box = space.getBoundingClientRect();
          target = {
            x: box.left + box.width / 2,
            y: box.top + box.height / 2,
            radius: Math.min(box.height / 4.4, box.width / 7),
          };
        }
        isResized = false;
        // Glides over when the message takes up more or less room.
        const { center } = scene;
        const share = isPlaced ? 1 - Math.exp(-seconds * 5) : 1;
        isPlaced = true;
        center.x += (target.x - center.x) * share;
        center.y += (target.y - center.y) * share;
        scene.radius += (target.radius - scene.radius) * share;
        advance(renderer, Math.min(MAX_FRAME_SECONDS, seconds));

        // Coming back from another tab makes for one very long frame.
        slowSeconds += isSlow(seconds) ? Math.min(0.25, seconds) : -seconds;
        slowSeconds = Math.max(0, slowSeconds);
        if (slowSeconds > PATIENCE_SECONDS) {
          renderer.lowerQuality();
          isResized = true;
          slowSeconds = 0;
        }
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
    observer.observe(space);
    canvas.addEventListener("webglcontextlost", pause);
    canvas.addEventListener("webglcontextrestored", start);
    start();
    return () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", pause);
      canvas.removeEventListener("webglcontextrestored", start);
    };
  }, [sceneRef]);

  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="A black hole with a glowing violet disk"
        className={styles.void}
        onPointerDown={(event) => {
          if (!event.isPrimary) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragRef.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event) => {
          if (!event.isPrimary || event.buttons === 0) return;
          const { clientX: x, clientY: y } = event;
          const scene = sceneRef.current;
          const last = dragRef.current;
          dragRef.current = { x, y };
          scene.turn -= (x - last.x) * RADIANS_PER_PIXEL;
          const tilt = scene.tilt + (y - last.y) * RADIANS_PER_PIXEL;
          scene.tilt = Math.min(MAX_TILT, Math.max(-MAX_TILT, tilt));
        }}
      />
      <div ref={spaceRef} className={styles.space} />
    </>
  );
}
