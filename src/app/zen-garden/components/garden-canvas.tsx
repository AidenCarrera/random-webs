import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import type { Spot } from "../lib/camera-rig";
import type { CursorShape } from "../lib/cursor";
import { SHORE, type Garden, type Item, type Point } from "../lib/garden";
import {
  carry,
  dig,
  plant,
  rake,
  spread,
  turn,
  type Gesture,
} from "../lib/gestures";
import type { Look } from "../lib/look";
import { getFoot } from "../lib/models";
import { pickFrom } from "../lib/random";
import type { GardenSound } from "../lib/sound";
import { Stage } from "../lib/stage";
import { getRakeWidth, type Tool, type ToolOptions } from "../lib/tools";

const TURN_PER_PIXEL = 0.006;
const ZOOM_PER_PIXEL = 0.0012;
// As in `event.buttons`.
const RIGHT_BUTTON = 2;
const MIDDLE_BUTTON = 4;

type GardenCanvasProps = {
  soundRef: RefObject<GardenSound | null>;
  garden: Garden;
  look: Look;
  tool: Tool;
  options: ToolOptions;
  isResting: boolean;
  onStage: (stage: Stage | null) => void;
  onError: () => void;
  onChange: (garden: Garden) => void;
};

const createItem = (
  { kinds, plantSize }: ToolOptions,
  [x, z]: Point,
): Item => ({
  id: crypto.randomUUID(),
  kind: pickFrom(kinds, Math.random),
  x,
  z,
  turn: Math.random() * Math.PI * 2,
  size: plantSize * (0.88 + Math.random() * 0.24),
});

function getCursorShape(tool: Tool, options: ToolOptions): CursorShape {
  switch (tool) {
    case "plant":
    case "turn":
      return null;
    case "rake":
      return { kind: "rake", width: getRakeWidth(options) };
    case "water":
      return { kind: "circle", width: options.waterWidth * SHORE };
    case "shovel":
      return { kind: "circle", width: options.sweepWidth };
  }
}

export function GardenCanvas({
  soundRef,
  garden,
  look,
  tool,
  options,
  isResting,
  onStage,
  onError,
  onChange,
}: GardenCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<Stage>(null);
  const gesture = useRef<Gesture>(null);
  /** The garden as the current gesture leaves it. */
  const latest = useRef(garden);
  const pointers = useRef(new Map<number, Spot>());
  /** Two fingers or another mouse button move the camera instead. */
  const isMovingCamera = useRef(false);

  const announce = useEffectEvent(onStage);
  const fail = useEffectEvent(onError);

  useEffect(() => {
    const canvas = canvasRef.current!;
    let stage: Stage;
    try {
      stage = new Stage(canvas, () => soundRef.current?.knock());
    } catch (error) {
      console.error("The garden can't be drawn:", error);
      fail();
      return;
    }
    stageRef.current = stage;
    announce(stage);

    const observer = new ResizeObserver(([{ contentRect }]) =>
      stage.resize(contentRect.width, contentRect.height),
    );
    observer.observe(canvas.parentElement!);
    // React listens for the wheel passively, which would also zoom the page.
    const zoom = (event: WheelEvent) => {
      event.preventDefault();
      stage.rig.zoomBy(Math.exp(event.deltaY * ZOOM_PER_PIXEL));
    };
    canvas.addEventListener("wheel", zoom, { passive: false });

    return () => {
      observer.disconnect();
      canvas.removeEventListener("wheel", zoom);
      stage.dispose();
      stageRef.current = null;
      announce(null);
    };
  }, [soundRef]);

  useEffect(() => {
    // Undoing halfway through a gesture ends it.
    gesture.current = null;
    stageRef.current?.show(garden);
  }, [garden]);
  useEffect(() => stageRef.current?.setLook(look), [look]);
  useEffect(() => stageRef.current?.setResting(isResting), [isResting]);
  useEffect(
    () => stageRef.current?.cursor.setShape(getCursorShape(tool, options)),
    [tool, options],
  );

  const show = (next: Garden) => {
    const before = latest.current;
    latest.current = next;
    stageRef.current?.show(next);
    const added = next.items.at(-1);
    if (added && next.items.length > before.items.length) {
      soundRef.current?.place(added.kind, added.x);
    } else if (next.items.length < before.items.length) {
      soundRef.current?.dig();
    }
  };

  const createGesture = (item: Item | null, point: Point): Gesture | null => {
    switch (tool) {
      case "plant":
        return item
          ? carry(garden, item, point)
          : plant(garden, point, (place) => createItem(options, place));
      case "rake":
        return rake(garden, point, {
          width: getRakeWidth(options),
          isWavy: options.isWavy,
          item,
          foot: item ? getFoot(item.kind) * item.size : 0,
        });
      case "water":
        return spread(garden, point, "water", options.waterWidth);
      case "turn":
        return item && turn(garden, item);
      case "shovel":
        return item
          ? dig(garden, item)
          : spread(garden, point, "smooth", options.sweepWidth);
    }
  };

  const start = (item: Item | null, point: Point) => {
    latest.current = garden;
    const next = createGesture(item, point);
    gesture.current = next;
    if (!next) return;
    if ((tool === "plant" || tool === "turn") && item) {
      stageRef.current?.touch(item);
      soundRef.current?.touch(item.kind, item.x);
    } else if (tool !== "rake") {
      show(next.move(point, item));
    }
  };

  const cancel = () => {
    if (!gesture.current) return;
    gesture.current = null;
    show(garden);
  };

  const getSpot = ({ clientX, clientY }: React.PointerEvent): Spot => {
    const box = canvasRef.current!.getBoundingClientRect();
    return { x: clientX - box.x, y: clientY - box.y };
  };

  const moveCamera = (event: React.PointerEvent, before: Spot, after: Spot) => {
    const rig = stageRef.current!.rig;
    const [first, second] = [...pointers.current.values()];
    pointers.current.set(event.pointerId, after);
    if (second) {
      const [nextFirst, nextSecond] = [...pointers.current.values()];
      rig.pinch([first, second], [nextFirst, nextSecond]);
    } else if (event.buttons & MIDDLE_BUTTON || event.shiftKey) {
      rig.pan(after.x - before.x, after.y - before.y);
    } else if (event.buttons & RIGHT_BUTTON) {
      rig.turnBy(
        (before.x - after.x) * TURN_PER_PIXEL,
        (after.y - before.y) * TURN_PER_PIXEL,
      );
    }
  };

  const handleDown = (event: React.PointerEvent) => {
    const stage = stageRef.current;
    if (!stage) return;
    const panel = document.querySelector<HTMLElement>(":popover-open");
    if (panel) {
      // Older iPhones don't close it by themselves.
      panel.hidePopover();
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const spot = getSpot(event);
    pointers.current.set(event.pointerId, spot);

    if (event.button !== 0 || pointers.current.size > 1) {
      cancel();
      isMovingCamera.current = true;
      stage.cursor.move(null);
    } else if (!isMovingCamera.current) {
      const { item, point } = stage.find(spot.x, spot.y);
      stage.cursor.move(point);
      start(item, point);
    }
  };

  const handleMove = (event: React.PointerEvent) => {
    const stage = stageRef.current;
    if (!stage) return;
    const spot = getSpot(event);
    const before = pointers.current.get(event.pointerId);
    if (isMovingCamera.current) {
      if (before) moveCamera(event, before, spot);
      return;
    }

    if (!before && event.pointerType !== "mouse") return;
    const { item, point } = stage.find(spot.x, spot.y);
    stage.cursor.move(point);
    if (!before || !gesture.current) return;
    pointers.current.set(event.pointerId, spot);
    show(gesture.current.move(point, item, spot.x - before.x));

    const speed = Math.hypot(spot.x - before.x, spot.y - before.y);
    if (tool === "rake") soundRef.current?.rake(speed);
    if (tool === "water" && Math.random() < 0.12) soundRef.current?.pour();
  };

  const handleUp = (event: React.PointerEvent) => {
    pointers.current.delete(event.pointerId);
    if (event.pointerType !== "mouse") stageRef.current?.cursor.move(null);
    if (gesture.current) {
      const next = gesture.current.end();
      gesture.current = null;
      show(next);
      if (tool === "rake") soundRef.current?.rake();
      onChange(next);
    }
    if (pointers.current.size === 0) isMovingCamera.current = false;
  };

  const count = garden.items.length;
  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`Your garden, with ${count} ${count === 1 ? "thing" : "things"} in it`}
      className={`absolute inset-0 size-full touch-none ${tool === "turn" ? "cursor-ew-resize" : "cursor-crosshair"}`}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={(event) => {
        cancel();
        handleUp(event);
      }}
      onPointerLeave={() => stageRef.current?.cursor.move(null)}
      onContextMenu={(event) => event.preventDefault()}
    />
  );
}
