import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import type { Item } from "../lib/overlay";
import type { Show } from "../lib/show";
import { Viewer, type Look } from "../lib/viewer";

const CLICK_PIXELS = 6;
const MOUSE_REACH = 14;
const TOUCH_REACH = 26;
const WHEEL_ZOOM = 0.0016;
const PINCH_WHEEL_ZOOM = 0.012;

type Point = { x: number; y: number };

const getDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

type TreeCanvasProps = {
  show: Show;
  viewerRef: RefObject<Viewer | null>;
  /** The part of the page that no controls cover. */
  openRef: RefObject<HTMLElement | null>;
  look: Look;
  isFilming: boolean;
  onFrame: () => void;
  /** Something was clicked, or null for the empty sky. */
  onSelect: (item: Item | null) => void;
  onError: () => void;
};

export function TreeCanvas({
  show,
  viewerRef,
  openRef,
  look,
  isFilming,
  onFrame,
  onSelect,
  onError,
}: TreeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLCanvasElement>(null);
  const pointersRef = useRef(new Map<number, Point>());
  /** How far the pointer has gone since it went down. */
  const travelRef = useRef(0);
  const handleFrame = useEffectEvent(onFrame);
  const handleError = useEffectEvent(onError);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const open = openRef.current!;
    let viewer: Viewer;
    try {
      viewer = new Viewer(show, canvas, labelsRef.current!, handleFrame);
    } catch (error) {
      console.error("Failed to start Repo Visualizer:", error);
      handleError();
      return;
    }
    viewerRef.current = viewer;

    const observer = new ResizeObserver(() => {
      const { width, height, right, bottom } = canvas.getBoundingClientRect();
      const inside = open.getBoundingClientRect();
      viewer.resize(
        { width, height },
        {
          top: inside.top,
          left: inside.left,
          right: right - inside.right,
          bottom: bottom - inside.bottom,
        },
      );
    });
    observer.observe(canvas);
    observer.observe(open);
    return () => {
      observer.disconnect();
      viewer.dispose();
      viewerRef.current = null;
    };
  }, [show, viewerRef, openRef]);

  useEffect(() => viewerRef.current?.setLook(look), [look, show, viewerRef]);

  // React's wheel listeners can't stop a trackpad pinch from zooming the page.
  useEffect(() => {
    const labels = labelsRef.current!;
    const zoom = (event: WheelEvent) => {
      event.preventDefault();
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1;
      const speed = event.ctrlKey ? PINCH_WHEEL_ZOOM : WHEEL_ZOOM;
      viewerRef.current?.zoomBy(
        Math.exp(-event.deltaY * lines * speed),
        event.clientX,
        event.clientY,
      );
    };
    labels.addEventListener("wheel", zoom, { passive: false });
    return () => labels.removeEventListener("wheel", zoom);
  }, [viewerRef]);

  const press = (event: React.PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const { clientX: x, clientY: y } = event;
    pointersRef.current.set(event.pointerId, { x, y });
    const isAlone = pointersRef.current.size === 1;
    // A second finger can't end in a click.
    travelRef.current = isAlone ? 0 : Infinity;
  };

  const move = (event: React.PointerEvent) => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const at = { x: event.clientX, y: event.clientY };
    const pointers = pointersRef.current;
    const last = pointers.get(event.pointerId);
    if (!last) {
      const item = viewer.pick(at.x, at.y, MOUSE_REACH);
      viewer.setHighlight(item);
      labelsRef.current!.style.cursor = item ? "pointer" : "";
      return;
    }

    const x = at.x - last.x;
    const y = at.y - last.y;
    travelRef.current += Math.hypot(x, y);
    pointers.set(event.pointerId, at);
    if (travelRef.current < CLICK_PIXELS) return;

    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      viewer.slide(x / 2, y / 2);
      viewer.zoomBy(
        getDistance(at, other) / Math.max(1, getDistance(last, other)),
        (at.x + other.x) / 2,
        (at.y + other.y) / 2,
      );
    } else {
      viewer.slide(x, y);
    }
  };

  const release = (event: React.PointerEvent) => {
    if (!pointersRef.current.delete(event.pointerId)) return;
    const viewer = viewerRef.current;
    if (!viewer || event.type === "pointercancel") return;
    if (travelRef.current >= CLICK_PIXELS) return;
    const isTouch = event.pointerType === "touch";
    const reach = isTouch ? TOUCH_REACH : MOUSE_REACH;
    const item = viewer.pick(event.clientX, event.clientY, reach);
    viewer.setHighlight(item);
    onSelect(item);
  };

  const canvasClass = `absolute inset-0 size-full ${isFilming ? "object-contain" : "cursor-grab touch-none active:cursor-grabbing"}`;

  return (
    <div
      className={`absolute inset-0 ${isFilming ? "pointer-events-none" : ""}`}
    >
      <canvas ref={canvasRef} className={canvasClass} />
      <canvas
        ref={labelsRef}
        role="img"
        aria-label="A tree of light. Folders are its branches and files are its buds."
        className={canvasClass}
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={() => viewerRef.current?.setHighlight(null)}
        onContextMenu={(event) => event.preventDefault()}
      />
    </div>
  );
}
