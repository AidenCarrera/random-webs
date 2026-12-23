import { useEffect, useEffectEvent, useRef } from "react";

import type { Physics, Sandbox } from "../lib/sandbox";
import type { Point, Size } from "../lib/settings";

/** The free space below the toolbar, which the box is centered in. */
export type Stage = Size & Point;

type Resize = {
  pointerId: number;
  walls: Point;
  /** Where on the wall it was grabbed, measured from its inner edge. */
  grip: Point;
};

type PlayfieldProps = {
  sandbox: Sandbox;
  /** Null until measured. */
  stage: Stage | null;
  box: Size;
  physics: Physics;
  onResize: (size: Partial<Size>) => void;
};

function getCursor(sandbox: Sandbox, point: Point) {
  if (sandbox.isOnShape(point)) return "grab";

  const { x, y } = sandbox.wallsAt(point);
  if (x && y) return x === y ? "nwse-resize" : "nesw-resize";
  if (x) return "ew-resize";
  return y ? "ns-resize" : "";
}

/** Draws the box, and lets pointers throw shapes and drag the walls. */
export function Playfield({
  sandbox,
  stage,
  box,
  physics,
  onResize,
}: PlayfieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const resizeRef = useRef<Resize>(null);

  const center = {
    x: stage ? stage.x + stage.width / 2 : 0,
    y: stage ? stage.y + stage.height / 2 : 0,
  };

  const advance = useEffectEvent(
    (ctx: CanvasRenderingContext2D, scale: number, ms: number) => {
      if (!stage || !sandbox.step(ms, box, physics)) return;

      ctx.resetTransform();
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.scale(scale, scale);
      ctx.translate(center.x, center.y);
      sandbox.draw(ctx);
    },
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let scale = 1;
    const resize = () => {
      scale = Math.min(window.devicePixelRatio, 2);
      canvas.width = window.innerWidth * scale;
      canvas.height = window.innerHeight * scale;
      // Resizing clears the canvas.
      sandbox.wake();
    };
    resize();
    window.addEventListener("resize", resize);

    let lastTime = performance.now();
    const loop = (time: number) => {
      advance(ctx, scale, Math.max(0, time - lastTime));
      lastTime = time;
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animation);
      window.removeEventListener("resize", resize);
    };
  }, [sandbox]);

  const toBox = ({ clientX, clientY }: React.PointerEvent): Point => ({
    x: clientX - center.x,
    y: clientY - center.y,
  });

  const press = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;

    const { currentTarget: canvas, pointerId } = event;
    const point = toBox(event);
    canvas.setPointerCapture(pointerId);
    if (sandbox.grab(pointerId, point)) {
      canvas.style.cursor = "grabbing";
      return;
    }

    const walls = sandbox.wallsAt(point);
    if (resizeRef.current || (!walls.x && !walls.y)) return;
    resizeRef.current = {
      pointerId,
      walls,
      grip: {
        x: point.x * walls.x - box.width / 2,
        y: point.y * walls.y - box.height / 2,
      },
    };
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const point = toBox(event);
    const resize = resizeRef.current;

    if (resize?.pointerId === event.pointerId) {
      const { walls, grip } = resize;
      // The box stays centered, so both sides move at once.
      onResize({
        ...(walls.x && { width: 2 * (point.x * walls.x - grip.x) }),
        ...(walls.y && { height: 2 * (point.y * walls.y - grip.y) }),
      });
    } else if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      sandbox.drag(event.pointerId, point);
    } else {
      event.currentTarget.style.cursor = getCursor(sandbox, point);
    }
  };

  const release = (event: React.PointerEvent<HTMLCanvasElement>) => {
    sandbox.release(event.pointerId);
    if (resizeRef.current?.pointerId === event.pointerId) {
      resizeRef.current = null;
    }
    event.currentTarget.style.cursor = getCursor(sandbox, toBox(event));
  };

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 size-full touch-none"
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
    />
  );
}
