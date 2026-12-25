import { useEffect, useRef, type RefObject } from "react";

import type { Tile } from "../lib/atlas";
import type { Point } from "../lib/camera";
import type { Stage } from "../lib/stage";

const DRAG_PIXELS = 5;
const THROW_MS = 60;
const WHEEL_ZOOM = 0.0018;
const PINCH_WHEEL_ZOOM = 0.01;
const TRACKPAD_HOLD_MS = 150;

const getDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Pixels from the middle of the canvas. */
export const locatePointer = ({
  nativeEvent: { offsetX, offsetY },
  currentTarget: { clientWidth, clientHeight },
}: React.PointerEvent): Point => ({
  x: offsetX - clientWidth / 2,
  y: offsetY - clientHeight / 2,
});

/** Mouse wheels turn a whole notch at a time, and trackpads send fine steps. */
function isWheelNotch(event: WheelEvent) {
  if (event.deltaX !== 0) return false;
  if (event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) return true;
  const { wheelDeltaY } = event as WheelEvent & { wheelDeltaY?: number };
  return !!wheelDeltaY && wheelDeltaY % 120 === 0;
}

type Press = {
  start: Point;
  hasMoved: boolean;
  time: number;
  /** In pixels per second. */
  speed: Point;
};

/** Drags, throws, zooms, and taps the map. */
export function useMapGestures(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  stageRef: RefObject<Stage | null>,
  isOn: boolean,
  onTap: (tile: Tile, isTouch: boolean) => void,
) {
  const pointersRef = useRef(new Map<number, Point>());
  const pressRef = useRef<Press>(null);

  // React's wheel listeners can't stop a trackpad pinch from zooming the page.
  useEffect(() => {
    if (!isOn) return;
    const canvas = canvasRef.current!;
    const controller = new AbortController();
    const { signal } = controller;
    let trackpadTime = -Infinity;
    let pinchScale = 1;
    const locate = ({ offsetX, offsetY }: MouseEvent) => ({
      x: offsetX - canvas.clientWidth / 2,
      y: offsetY - canvas.clientHeight / 2,
    });

    const scroll = (event: WheelEvent) => {
      event.preventDefault();
      const camera = stageRef.current?.camera;
      // A fast flick can pass for a notch, so a trackpad stays one for a bit.
      if (!isWheelNotch(event)) trackpadTime = event.timeStamp;
      const isTrackpad = event.timeStamp - trackpadTime < TRACKPAD_HOLD_MS;
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1;
      if (isTrackpad && !event.ctrlKey) {
        camera?.move({ x: -event.deltaX, y: -event.deltaY });
        return;
      }
      const speed = isTrackpad ? PINCH_WHEEL_ZOOM : WHEEL_ZOOM;
      camera?.zoomBy(Math.exp(-event.deltaY * lines * speed), locate(event));
    };
    // Safari has its own events for a trackpad pinch.
    const pinch = (event: Event) => {
      event.preventDefault();
      const { scale } = event as Event & { scale: number };
      const isTouch = pointersRef.current.size > 0;
      if (event.type === "gesturechange" && !isTouch) {
        const anchor = locate(event as MouseEvent);
        stageRef.current?.camera.pinch(scale / pinchScale, anchor);
      }
      pinchScale = scale;
    };
    canvas.addEventListener("wheel", scroll, { passive: false, signal });
    canvas.addEventListener("gesturestart", pinch, { signal });
    canvas.addEventListener("gesturechange", pinch, { signal });
    return () => controller.abort();
  }, [canvasRef, stageRef, isOn]);

  const press = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = locatePointer(event);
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
    const stage = stageRef.current;
    const at = locatePointer(event);
    if (event.pointerType === "mouse") stage?.point(at);
    const last = pointersRef.current.get(event.pointerId);
    if (!stage || !last) return;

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
      stage.camera.move({ x: travel.x / 2, y: travel.y / 2 });
      stage.camera.pinch(factor, middle);
      return;
    }

    stage.camera.move(travel);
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
    const stage = stageRef.current;
    const press = pressRef.current;
    const isTouch = event.pointerType !== "mouse";
    pointersRef.current.delete(event.pointerId);
    pressRef.current = null;
    if (!stage || !press || event.type === "pointercancel") return;
    if (press.hasMoved) {
      const isThrown = event.timeStamp - press.time < THROW_MS;
      if (isThrown) stage.camera.throw(press.speed);
      return;
    }
    stage.point(locatePointer(event));
    const tile = stage.hovered;
    if (isTouch) stage.point(null);
    if (tile) onTap(tile, isTouch);
  };

  return {
    onPointerDown: press,
    onPointerMove: move,
    onPointerUp: release,
    onPointerCancel: release,
    onPointerLeave: () => stageRef.current?.point(null),
  };
}
