import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import { useArrows } from "../hooks/use-arrows";
import type { Colors } from "../lib/colors";
import type { Labyrinth, Status } from "../lib/labyrinth";
import { findWall, Painter } from "../lib/painter";
import type { Point } from "../lib/plans";
import styles from "../styles.module.css";

const MAX_FRAME_SECONDS = 0.1;
/** Stops drawing this long after everything has come to rest. */
const REST_SECONDS = 2;
/** Closer to the explorer than this, the pointer doesn't lead anywhere. */
const CLOSE = 0.5;

type BoardProps = {
  labyrinthRef: RefObject<Labyrinth | null>;
  colors: Colors;
  isEditing: boolean;
  /** Runs when there is no maze yet. */
  onEmpty: () => void;
  onStatus: (status: Status) => void;
  onEdit: () => void;
};

/** Shows the maze, and lets people walk through it or change its walls. */
export function Board({
  labyrinthRef,
  colors,
  isEditing,
  onEmpty,
  onStatus,
  onEdit,
}: BoardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const painterRef = useRef<Painter>(null);
  const explorerRef = useRef<Labyrinth["explorer"]>(null);
  const hoveredWallRef = useRef<number | null>(null);
  /** Where the explorer is being led, in the units of the maze. */
  const pointerRef = useRef<Point | null>(null);
  /** Whether the pointer is putting walls up or taking them down. */
  const isBuildingRef = useRef<boolean | null>(null);
  const restSecondsRef = useRef(0);
  const getArrows = useArrows();

  const wake = () => {
    restSecondsRef.current = 0;
  };

  const getHeading = (labyrinth: Labyrinth): Point | null => {
    const arrows = getArrows();
    // As if it pointed to something far away.
    if (arrows) return { x: arrows.x * 99, y: arrows.y * 99 };
    if (!pointerRef.current) return null;
    const { x, y } = labyrinth.explorer.position;
    const heading = {
      x: pointerRef.current.x - x,
      y: pointerRef.current.y - y,
    };
    return Math.hypot(heading.x, heading.y) > CLOSE ? heading : null;
  };

  const advance = useEffectEvent(
    (context: CanvasRenderingContext2D, seconds: number) => {
      const labyrinth = labyrinthRef.current;
      if (!labyrinth) {
        onEmpty();
        return;
      }
      if (painterRef.current?.maze !== labyrinth.maze) {
        painterRef.current = new Painter(context, labyrinth.maze);
        hoveredWallRef.current = null;
        wake();
      }

      // Starting over replaces the explorer.
      if (explorerRef.current !== labyrinth.explorer) {
        explorerRef.current = labyrinth.explorer;
        wake();
      }

      const heading = getHeading(labyrinth);
      labyrinth.update(seconds, heading);
      onStatus(labyrinth.status);
      if (heading || !labyrinth.isStill) wake();
      restSecondsRef.current += seconds;
      if (restSecondsRef.current > REST_SECONDS) return;
      painterRef.current.draw(labyrinth, {
        colors,
        isEditing,
        hoveredWall: isEditing ? hoveredWallRef.current : null,
      });
    },
  );

  useEffect(() => {
    const canvas = canvasRef.current!;
    const context = canvas.getContext("2d")!;
    let lastTime: number | undefined;
    const loop = (time: number) => {
      const seconds = (time - (lastTime ?? time)) / 1000;
      lastTime = time;
      advance(context, Math.min(MAX_FRAME_SECONDS, seconds));
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);
    const observer = new ResizeObserver(() => {
      restSecondsRef.current = 0;
    });
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    restSecondsRef.current = 0;
  }, [isEditing, colors]);

  const locate = ({ nativeEvent }: React.PointerEvent) =>
    painterRef.current!.locate({
      x: nativeEvent.offsetX,
      y: nativeEvent.offsetY,
    });

  const edit = (labyrinth: Labyrinth, wall: number) => {
    labyrinth.setWall(wall, isBuildingRef.current!);
    onEdit();
    wake();
  };

  const press = (event: React.PointerEvent) => {
    const labyrinth = labyrinthRef.current;
    if (!labyrinth || !painterRef.current) return;
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const spot = locate(event);
    if (!isEditing) {
      pointerRef.current = spot;
      return;
    }
    const wall = findWall(labyrinth.maze, spot);
    if (wall === null || labyrinth.phase === "drafting") return;
    isBuildingRef.current = !labyrinth.maze.walls[wall].isStanding;
    edit(labyrinth, wall);
  };

  const move = (event: React.PointerEvent) => {
    const labyrinth = labyrinthRef.current;
    if (!labyrinth || !painterRef.current || !event.isPrimary) return;
    const spot = locate(event);
    if (!isEditing) {
      if (event.buttons === 0) pointerRef.current = null;
      else if (pointerRef.current) pointerRef.current = spot;
      return;
    }
    const wall = findWall(labyrinth.maze, spot);
    if (wall !== hoveredWallRef.current) wake();
    hoveredWallRef.current = wall;
    const isBuilding = event.buttons === 0 ? null : isBuildingRef.current;
    if (wall === null || isBuilding === null) return;
    if (labyrinth.maze.walls[wall].isStanding !== isBuilding) {
      edit(labyrinth, wall);
    }
  };

  const release = (event: React.PointerEvent) => {
    if (!event.isPrimary) return;
    pointerRef.current = null;
    isBuildingRef.current = null;
  };

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={
        isEditing
          ? "The maze. Pick a dashed line to build a wall there, or a wall to take it down."
          : "The maze. Use the arrow keys, or hold down where you want to go."
      }
      data-editing={isEditing || undefined}
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={() => {
        hoveredWallRef.current = null;
        wake();
      }}
      className={styles.canvas}
    />
  );
}
