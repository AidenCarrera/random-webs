import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import { loadFont } from "@/lib/load-font";
import { isTouchDevice } from "@/lib/touch";

import type { Fonts } from "../lib/artwork";
import type { Note } from "../lib/note";
import { CLOSE_ZOOM, NoteScene } from "../lib/note-scene";
import styles from "../styles.module.css";

const MAX_FRAME_SECONDS = 1 / 20;
const MAX_STEP_SECONDS = 1 / 120;
/** Any less than this and it was a tap. */
const DRAG_PIXELS = 6;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-30, 0],
  ArrowRight: [30, 0],
  ArrowUp: [0, -30],
  ArrowDown: [0, 30],
};

type Point = { x: number; y: number };

type NoteCanvasProps = {
  sceneRef: RefObject<NoteScene | null>;
  note: Note;
  label: string;
  faceMap: Uint8Array | null;
  isUv: boolean;
  fonts: Fonts;
  onError: () => void;
};

export function NoteCanvas({
  sceneRef,
  note,
  label,
  faceMap,
  isUv,
  fonts,
  onError,
}: NoteCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const travel = useRef(0);
  const isDrawn = useRef(false);

  const start = useEffectEvent((canvas: HTMLCanvasElement) => {
    try {
      return new NoteScene(canvas, {
        fonts,
        isCalm: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        isSmall: isTouchDevice(),
      });
    } catch (error) {
      console.error("Failed to start Currency Creator:", error);
      onError();
      return null;
    }
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const scene = start(canvas);
    if (!scene) return;
    sceneRef.current = scene;
    isDrawn.current = false;

    const observer = new ResizeObserver(() => scene.resize());
    observer.observe(canvas);

    // React listens passively, which would let the page zoom as well.
    const zoom = (event: WheelEvent) => {
      event.preventDefault();
      const speed = event.ctrlKey ? 0.01 : 0.0018;
      const at = { x: event.clientX, y: event.clientY };
      scene.zoomBy(Math.exp(-event.deltaY * speed), at);
    };
    canvas.addEventListener("wheel", zoom, { passive: false });

    let lastTime = performance.now();
    const loop = (time: number) => {
      let seconds = Math.min(MAX_FRAME_SECONDS, (time - lastTime) / 1000);
      lastTime = time;
      for (; seconds > 0; seconds -= MAX_STEP_SECONDS) {
        scene.step(Math.min(MAX_STEP_SECONDS, seconds));
      }
      if (isDrawn.current) scene.draw();
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animation);
      canvas.removeEventListener("wheel", zoom);
      observer.disconnect();
      scene.close();
      sceneRef.current = null;
    };
  }, [sceneRef]);

  useEffect(() => {
    let isStale = false;
    const print = async () => {
      // A canvas can't wait for a font the way the page does.
      await Promise.all([
        loadFont(`40px ${fonts.display}`),
        loadFont(`40px ${fonts.text}`),
      ]);
      if (isStale) return;
      sceneRef.current?.setNote(note);
      isDrawn.current = true;
    };
    void print();
    return () => {
      isStale = true;
    };
  }, [note, fonts, sceneRef]);

  useEffect(() => {
    if (faceMap) sceneRef.current?.setFace(faceMap);
  }, [faceMap, sceneRef]);

  useEffect(() => sceneRef.current?.setLamp(isUv), [isUv, sceneRef]);

  const toggleZoom = (at?: Point) => {
    const scene = sceneRef.current;
    scene?.zoomTo(scene.isClose ? 1 : CLOSE_ZOOM, at);
  };

  const release = (event: React.PointerEvent) => {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size > 0) return;
    sceneRef.current?.release();
    if (event.type !== "pointerup" || travel.current > DRAG_PIXELS) return;
    toggleZoom({ x: event.clientX, y: event.clientY });
  };

  return (
    <div className={styles.stage}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={label}
        tabIndex={0}
        className={styles.canvas}
        onPointerDown={(event) => {
          if (event.button !== 0 || pointers.current.size === 2) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          if (pointers.current.size === 0) travel.current = 0;
          else travel.current = Infinity;
          pointers.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
          });
          sceneRef.current?.hold();
        }}
        onPointerMove={(event) => {
          const last = pointers.current.get(event.pointerId);
          const scene = sceneRef.current;
          if (!last || !scene) return;
          const next = { x: event.clientX, y: event.clientY };
          const other = [...pointers.current].find(
            ([id]) => id !== event.pointerId,
          )?.[1];
          pointers.current.set(event.pointerId, next);
          if (other) {
            const spread = (point: Point) =>
              Math.max(20, Math.hypot(point.x - other.x, point.y - other.y));
            const middle = {
              x: (next.x + other.x) / 2,
              y: (next.y + other.y) / 2,
            };
            scene.zoomBy(spread(next) / spread(last), middle);
            return;
          }
          const [dx, dy] = [next.x - last.x, next.y - last.y];
          travel.current += Math.hypot(dx, dy);
          if (travel.current > DRAG_PIXELS) scene.drag(dx, dy);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.repeat) toggleZoom();
          const arrow = ARROWS[event.key];
          if (!arrow) return;
          event.preventDefault();
          sceneRef.current?.hold();
          sceneRef.current?.drag(...arrow);
        }}
        onKeyUp={() => sceneRef.current?.release()}
        onBlur={() => sceneRef.current?.release()}
        onPointerUp={release}
        onPointerCancel={release}
      />
    </div>
  );
}
