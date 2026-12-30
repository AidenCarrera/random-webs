import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import { useRenderer } from "../hooks/use-renderer";
import type { Camera, Point } from "../lib/camera";
import type { Place } from "../lib/orbit";
import type { Renderer } from "../lib/renderer";
import { toStyle, type Settings } from "../lib/settings";
import { getPixelSize, shiftPlace } from "../lib/view";

const MAX_FRAME_SECONDS = 0.1;
const FLOW_SPEED = 0.25;

// Still views get smoother with every pass, within reason on slow devices.
const MIN_PASSES = 4;
const MAX_PASSES = 24;
const MAX_PASS_SECONDS = 1.5;

// Moving ones get fewer pixels, if that's what it takes to keep up.
const SLOW_FRAME = 1 / 25;
const MIN_SCALE = 0.35;
const SCALE_DOWN = 0.9;
const SCALE_UP = 1.002;

const DRAG_PIXELS = 5;
const THROW_MS = 60;
const WHEEL_ZOOM = 0.0022;
const PINCH_WHEEL_ZOOM = 0.012;
const DOUBLE_CLICK_ZOOM = 4;

const getDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Pixels from the middle of the canvas, with y pointing up. */
const locate = (
  { clientX, clientY }: { clientX: number; clientY: number },
  { clientWidth, clientHeight }: Element,
): Point => ({ x: clientX - clientWidth / 2, y: clientHeight / 2 - clientY });

type Press = {
  start: Point;
  hasMoved: boolean;
  time: number;
  /** In pixels per second. */
  speed: Point;
};

type FractalCanvasProps = {
  camera: Camera;
  rendererRef: RefObject<Renderer | null>;
  settings: Settings;
  onMove: () => void;
  /** The mouse is over this place. */
  onHover: (place: Place) => void;
  onClick: (place: Place, isTouch: boolean) => void;
  onError: () => void;
};

export function FractalCanvas({
  camera,
  rendererRef,
  settings,
  onMove,
  onHover,
  onClick,
  onError,
}: FractalCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointersRef = useRef(new Map<number, Point>());
  const pressRef = useRef<Press>(null);
  const renderer = useRenderer(canvasRef, onError);
  const handleMove = useEffectEvent(onMove);
  const getSettings = useEffectEvent(() => settings);

  useEffect(() => {
    if (!renderer) return;
    const canvas = canvasRef.current!;
    rendererRef.current = renderer;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastTime: number | undefined;
    let last: { view?: object; settings?: Settings; isDiving?: boolean } = {};
    let stillSeconds = 0;
    let shift = 0;
    let scale = 1;

    const loop = (time: number) => {
      const elapsed = (time - (lastTime ?? time)) / 1000;
      const seconds = Math.min(MAX_FRAME_SECONDS, elapsed);
      lastTime = time;
      const current = getSettings();
      const style = toStyle(current, shift);
      camera.isCalm = calm.matches;
      camera.update(
        seconds,
        { width: canvas.clientWidth, height: canvas.clientHeight },
        style.detail,
      );

      const { view, isDiving } = camera;
      const isMoving = view !== last.view || current.flow > 0;
      if (view !== last.view || isDiving !== last.isDiving) handleMove();
      if (isMoving || current !== last.settings) renderer.restart();
      last = { view, settings: current, isDiving };
      // Real time, because capped frames would let slow devices go on for longer.
      stillSeconds = renderer.passes === 0 ? 0 : stillSeconds + elapsed;
      shift -= seconds * (current.flow / 100) * FLOW_SPEED;

      if (isMoving) {
        const change = seconds > SLOW_FRAME ? SCALE_DOWN : SCALE_UP;
        scale = Math.min(1, Math.max(MIN_SCALE, scale * change));
      }
      const passes = stillSeconds < MAX_PASS_SECONDS ? MAX_PASSES : MIN_PASSES;
      if (renderer.passes < passes) {
        renderer.render(view, style, isMoving ? scale : 1);
      }
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);

    // A new size starts over by itself, but only when something is drawn.
    const observer = new ResizeObserver(() => renderer.restart());
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
    };
  }, [camera, renderer, rendererRef]);

  // React's wheel listeners can't stop a trackpad pinch from zooming the page.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const controller = new AbortController();
    const { signal } = controller;
    const zoom = (event: WheelEvent) => {
      event.preventDefault();
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1;
      const speed = event.ctrlKey ? PINCH_WHEEL_ZOOM : WHEEL_ZOOM;
      const factor = Math.exp(-event.deltaY * lines * speed);
      camera.zoomBy(factor, locate(event, canvas));
    };
    // Safari has its own events for a trackpad pinch.
    let pinchScale = 1;
    const pinch = (event: Event) => {
      event.preventDefault();
      const { scale } = event as Event & { scale: number };
      const isTouch = pointersRef.current.size > 0;
      if (event.type === "gesturechange" && !isTouch) {
        const anchor = locate(event as MouseEvent, canvas);
        camera.zoomBy(scale / pinchScale, anchor);
      }
      pinchScale = scale;
    };
    canvas.addEventListener("wheel", zoom, { passive: false, signal });
    canvas.addEventListener("gesturestart", pinch, { signal });
    canvas.addEventListener("gesturechange", pinch, { signal });
    return () => controller.abort();
  }, [camera]);

  const getSize = () => ({
    width: canvasRef.current!.clientWidth,
    height: canvasRef.current!.clientHeight,
  });

  const getPlace = ({ x, y }: Point) => {
    const pixel = getPixelSize(camera.view.zoom, getSize());
    return shiftPlace(camera.view.center, x * pixel, y * pixel);
  };

  const press = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = locate(event, event.currentTarget);
    pointersRef.current.set(event.pointerId, at);
    const isAlone = pointersRef.current.size === 1;
    pressRef.current = isAlone
      ? {
          start: at,
          hasMoved: false,
          time: event.timeStamp,
          speed: { x: 0, y: 0 },
        }
      : null;
  };

  const move = (event: React.PointerEvent) => {
    const at = locate(event, event.currentTarget);
    const last = pointersRef.current.get(event.pointerId);
    if (!last) {
      if (event.pointerType === "mouse") onHover(getPlace(at));
      return;
    }

    const press = pressRef.current;
    if (press && !press.hasMoved) {
      if (getDistance(press.start, at) < DRAG_PIXELS) return;
      press.hasMoved = true;
    }
    pointersRef.current.set(event.pointerId, at);
    const travel = { x: at.x - last.x, y: at.y - last.y };

    const other = [...pointersRef.current].find(
      ([id]) => id !== event.pointerId,
    )?.[1];
    if (other) {
      const middle = { x: (at.x + other.x) / 2, y: (at.y + other.y) / 2 };
      const factor =
        getDistance(at, other) / Math.max(1, getDistance(last, other));
      camera.move({ x: travel.x / 2, y: travel.y / 2 }, getSize());
      camera.pinch(factor, middle, getSize());
      return;
    }

    camera.move(travel, getSize());
    if (press) {
      // Smoothed, because single events are only a pixel or two apart.
      const seconds = Math.max(1, event.timeStamp - press.time) / 1000;
      press.speed = {
        x: press.speed.x * 0.7 + (travel.x / seconds) * 0.3,
        y: press.speed.y * 0.7 + (travel.y / seconds) * 0.3,
      };
      press.time = event.timeStamp;
    }
  };

  const release = (event: React.PointerEvent) => {
    const press = pressRef.current;
    pointersRef.current.delete(event.pointerId);
    pressRef.current = null;
    if (!press || event.type === "pointercancel") return;
    if (!press.hasMoved) {
      const place = getPlace(locate(event, event.currentTarget));
      onClick(place, event.pointerType !== "mouse");
    } else if (event.timeStamp - press.time < THROW_MS) {
      camera.throw(press.speed);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="The edge of a fractal, which never runs out of detail"
      className="block size-full cursor-grab touch-none active:cursor-grabbing"
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onDoubleClick={(event) =>
        camera.zoomBy(DOUBLE_CLICK_ZOOM, locate(event, event.currentTarget))
      }
    />
  );
}
