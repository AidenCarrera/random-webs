import { useRef, type RefObject } from "react";

import type { Pattern } from "../lib/patterns";
import type { Stage } from "../lib/stage";
import { locatePointer } from "./use-map-gestures";

const RIGHT_BUTTON = 2;

/** Draws in the open universe, with a pencil or a stamp. */
export function useDrawing(
  stageRef: RefObject<Stage | null>,
  stamp: Pattern | null,
) {
  const strokeRef = useRef<{ value: 0 | 1; last: number }>(null);

  /** Shows what a click would fill. */
  const preview = (event: React.PointerEvent) => {
    const stage = stageRef.current;
    if (!stage?.world) return;
    const cell = stage.getCell(locatePointer(event));
    const isStamping = stamp && !strokeRef.current;
    const filled = isStamping ? stage.world.getStamp(stamp, cell) : [cell];
    stage.preview(cell < 0 ? [] : filled);
  };

  const press = (event: React.PointerEvent) => {
    const stage = stageRef.current;
    const cell = stage?.getCell(locatePointer(event)) ?? -1;
    if (!stage?.world || cell < 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);

    const isRight = event.button === RIGHT_BUTTON;
    if (stamp && !isRight) {
      stage.edit((world) => world.paint(world.getStamp(stamp, cell), 1));
      return;
    }
    const value = isRight || stage.world.alive[cell] ? 0 : 1;
    strokeRef.current = { value, last: cell };
    stage.isHeld = true;
    stage.edit((world) => world.paint([cell], value));
  };

  const move = (event: React.PointerEvent) => {
    const stage = stageRef.current;
    const stroke = strokeRef.current;
    if (event.pointerType === "mouse" || stroke) preview(event);
    const cell = stage?.getCell(locatePointer(event)) ?? -1;
    if (!stage || !stroke || cell < 0) return;
    stage.edit((world) =>
      world.paint(world.getLine(stroke.last, cell), stroke.value),
    );
    stroke.last = cell;
  };

  const release = (event: React.PointerEvent) => {
    const stage = stageRef.current;
    strokeRef.current = null;
    if (!stage) return;
    stage.isHeld = false;
    if (event.pointerType !== "mouse") stage.preview([]);
  };

  const leave = () => {
    if (!strokeRef.current) stageRef.current?.preview([]);
  };

  return {
    onPointerDown: press,
    onPointerMove: move,
    onPointerUp: release,
    onPointerCancel: release,
    onPointerLeave: leave,
  };
}
