import { useEffect, useEffectEvent, useRef } from "react";
import { Vector2 } from "three";

import { formatDays } from "../lib/format";
import { getYear, type Spot } from "../lib/orbit";
import { STAR_ID } from "../lib/shots";
import { Stage, type StageState } from "../lib/stage";
import type { Planet } from "../lib/system";

/** Moving this far turns a tap into a drag. */
const DRAG_PIXELS = 7;
const RADIANS_PER_PIXEL = 0.005;
const RIGHT_BUTTON = 2;
const PHONE_WIDTH = 768;

type Gesture = {
  kind: "turn" | "move" | "throw";
  /** The planet or star it started on. */
  id: string | null;
  start: Vector2;
  hasMoved: boolean;
};

type SpaceProps = Omit<StageState, "covered" | "isMoving"> & {
  isEditing: boolean;
  isThrowing: boolean;
  showNames: boolean;
  /** The planet that's being dragged. */
  movingId: string | null;
  onStage: (stage: Stage | null) => void;
  onPick: (id: string) => void;
  onMoveStart: (id: string) => void;
  onMove: (planet: Planet, spot: Spot) => void;
  onMoveEnd: (id: string) => void;
  onThrow: () => void;
  onCrash: (pan: number) => void;
  onError: () => void;
};

/** The view into space, and every way to touch it. */
export function Space({
  isEditing,
  isThrowing,
  showNames,
  movingId,
  onStage,
  onPick,
  onMoveStart,
  onMove,
  onMoveEnd,
  onThrow,
  onCrash,
  onError,
  ...state
}: SpaceProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage>(null);
  const namesRef = useRef(new Map<string, HTMLElement>());
  const pointersRef = useRef(new Map<number, Vector2>());
  const gestureRef = useRef<Gesture>(null);

  const handleStage = useEffectEvent(onStage);
  const handleCrash = useEffectEvent(onCrash);
  const handleError = useEffectEvent(onError);

  /** Puts each name under its planet, unless it would cover another one. */
  const moveNames = useEffectEvent((stage: Stage) => {
    const taken: { x: number; y: number; width: number }[] = [];
    for (const [id, name] of namesRef.current) {
      const place = stage.locate(id);
      const isClose = id === state.view.id && !state.view.isOrbit;
      if (!place || isClose) {
        name.style.opacity = "0";
        continue;
      }
      const { x } = place;
      const y = place.y + place.size + 6;
      const width = name.offsetWidth;
      const isFree = taken.every(
        (other) =>
          Math.abs(other.x - x) > (other.width + width) / 2 + 4 ||
          Math.abs(other.y - y) > 18,
      );
      if (isFree) taken.push({ x, y, width });
      name.style.opacity = isFree ? "1" : "0";
      name.style.translate = `calc(${x}px - 50%) ${y}px`;
    }
  });

  const advance = useEffectEvent((stage: Stage, seconds: number) => {
    const isPhone = frameRef.current!.clientWidth < PHONE_WIDTH;
    const covered = isPhone
      ? {
          top: state.view.id === null || isEditing ? 60 : 250,
          right: 0,
          bottom: isEditing ? 344 : 130,
        }
      : { top: 0, right: isEditing ? 340 : 0, bottom: 60 };
    stage.update(seconds, {
      ...state,
      covered,
      isMoving: movingId !== null,
    });
    moveNames(stage);
  });

  useEffect(() => {
    const frame = frameRef.current!;
    let stage: Stage;
    try {
      stage = new Stage({
        onCrash: handleCrash,
      });
    } catch (error) {
      console.error("Failed to start Solar System:", error);
      handleError();
      return;
    }
    stageRef.current = stage;
    frame.prepend(stage.canvas);
    handleStage(stage);

    // Resizing clears the canvas, so it waits until right before a frame.
    let isResized = true;
    const observer = new ResizeObserver(() => {
      isResized = true;
    });
    observer.observe(frame);

    let lastTime = performance.now();
    const loop = (time: number) => {
      const seconds = Math.max(0, time - lastTime) / 1000;
      lastTime = time;
      if (isResized) stage.resize(frame.clientWidth, frame.clientHeight);
      isResized = false;
      advance(stage, seconds);
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);

    // Not a React handler, which couldn't stop the page from zooming.
    const zoom = (event: WheelEvent) => {
      event.preventDefault();
      const strength = event.ctrlKey ? 0.01 : 0.0012;
      stage.zoom(Math.exp(event.deltaY * strength));
    };
    frame.addEventListener("wheel", zoom, { passive: false });

    return () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
      frame.removeEventListener("wheel", zoom);
      stageRef.current = null;
      handleStage(null);
      stage.dispose();
    };
  }, []);

  const press = (event: React.PointerEvent) => {
    const stage = stageRef.current;
    if (!stage) return;
    const pointers = pointersRef.current;
    if (event.isPrimary) pointers.clear();
    const start = new Vector2(event.clientX, event.clientY);
    pointers.set(event.pointerId, start);
    event.currentTarget.setPointerCapture(event.pointerId);

    if (pointers.size > 1) {
      if (gestureRef.current) endGesture(gestureRef.current, false);
      gestureRef.current = null;
      return;
    }
    const id = stage.pick(start.x, start.y);
    const canMove =
      id !== null &&
      id !== STAR_ID &&
      (state.view.id === null || (state.view.id === id && state.view.isOrbit));
    let kind: Gesture["kind"] = canMove ? "move" : "turn";
    if (isThrowing) kind = "throw";
    if (event.button === RIGHT_BUTTON) kind = "turn";
    gestureRef.current = { kind, id, start, hasMoved: false };
    if (kind === "throw") stage.aim(start, start);
  };

  const move = (event: React.PointerEvent) => {
    const stage = stageRef.current;
    const pointers = pointersRef.current;
    const last = pointers.get(event.pointerId);
    if (!stage || !last) return;
    const point = new Vector2(event.clientX, event.clientY);
    pointers.set(event.pointerId, point);

    const turnBy = (share: number) =>
      stage.turn(
        -(point.x - last.x) * RADIANS_PER_PIXEL * share,
        (point.y - last.y) * RADIANS_PER_PIXEL * share,
      );
    if (pointers.size > 1) {
      const [other] = [...pointers.values()].filter((item) => item !== point);
      stage.zoom(last.distanceTo(other) / point.distanceTo(other));
      turnBy(1 / pointers.size);
      return;
    }
    const gesture = gestureRef.current;
    if (!gesture) return;
    if (!gesture.hasMoved && point.distanceTo(gesture.start) < DRAG_PIXELS)
      return;
    if (!gesture.hasMoved && gesture.kind === "move") onMoveStart(gesture.id!);
    gesture.hasMoved = true;

    if (gesture.kind === "turn") turnBy(1);
    else if (gesture.kind === "throw") stage.aim(gesture.start, point);
    else {
      const planet = state.system.planets.find(({ id }) => id === gesture.id);
      const spot = planet && stage.getSpot(point.x, point.y, planet);
      if (planet && spot) onMove(planet, spot);
    }
  };

  const endGesture = (
    { kind, id, start, hasMoved }: Gesture,
    isDone: boolean,
    end = start,
  ) => {
    if (kind === "move" && hasMoved) onMoveEnd(id!);
    else if (kind === "throw") {
      if (isDone) {
        stageRef.current?.throw(start, end);
        onThrow();
      } else stageRef.current?.cancelAim();
    } else if (isDone && !hasMoved && id) onPick(id);
  };

  const release = (event: React.PointerEvent) => {
    const pointers = pointersRef.current;
    pointers.delete(event.pointerId);
    const gesture = gestureRef.current;
    // The finger that's left after a pinch keeps turning the camera.
    const [start] = pointers.values();
    gestureRef.current = start
      ? { kind: "turn", id: null, start, hasMoved: true }
      : null;
    if (!gesture) return;
    const isDone = event.type === "pointerup";
    endGesture(gesture, isDone, new Vector2(event.clientX, event.clientY));
  };

  return (
    <div
      ref={frameRef}
      role="img"
      aria-label={`${state.system.name}, seen from space`}
      className={`absolute inset-0 touch-none ${isThrowing ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"}`}
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      {showNames &&
        state.system.planets.map(({ id, name, distance }) => (
          <span
            key={id}
            ref={(element) => {
              if (element) namesRef.current.set(id, element);
              return () => void namesRef.current.delete(id);
            }}
            className="pointer-events-none absolute top-0 left-0 whitespace-nowrap text-[0.8125rem] font-medium text-white/80 opacity-0 transition-opacity duration-300 text-shadow-[0_0_6px_#000]"
          >
            {/* TRAPPIST-1 e is only e next to its neighbors. */}
            {name.replace(`${state.system.name} `, "")}
            {id === movingId &&
              ` · ${formatDays(getYear(distance, state.system.mass))}`}
          </span>
        ))}
    </div>
  );
}
