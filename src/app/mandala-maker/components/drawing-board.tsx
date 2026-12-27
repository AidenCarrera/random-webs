import { useEffect, useRef, type RefObject } from "react";

import { MandalaCanvas } from "../lib/mandala-canvas";
import type { PenInput } from "../lib/pen";
import type { Stroke, Style } from "../lib/strokes";
import { Guides } from "./guides";

type DrawingBoardProps = {
  mandalaRef: RefObject<MandalaCanvas | null>;
  strokes: Stroke[];
  style: Style;
  isSquare: boolean;
  hasPreview: boolean;
  hasLines: boolean;
  onStrokeStart: () => void;
  onStroke: (stroke: Stroke) => void;
};

function toPenInput(event: React.PointerEvent): PenInput {
  const box = event.currentTarget.getBoundingClientRect();
  return {
    x: event.clientX - box.x - box.width / 2,
    y: event.clientY - box.y - box.height / 2,
    time: event.timeStamp,
    pressure: event.pointerType === "pen" ? event.pressure : null,
  };
}

export function DrawingBoard({
  mandalaRef,
  strokes,
  style,
  isSquare,
  hasPreview,
  hasLines,
  onStrokeStart,
  onStroke,
}: DrawingBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const markerRef = useRef<SVGCircleElement>(null);
  const pointerId = useRef<number>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const mandala = new MandalaCanvas(canvas);
    mandalaRef.current = mandala;

    const observer = new ResizeObserver(([{ contentRect }]) =>
      mandala.resize(contentRect.width, contentRect.height),
    );
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      mandala.stopReplay();
    };
  }, [mandalaRef]);

  useEffect(() => mandalaRef.current?.show(strokes), [mandalaRef, strokes]);

  const finish = (event: React.PointerEvent) => {
    if (event.pointerId !== pointerId.current) return;
    pointerId.current = null;
    const stroke = mandalaRef.current?.finish();
    if (stroke) onStroke(stroke);
  };

  return (
    <div
      className={`group relative overflow-hidden ${
        isSquare
          ? "aspect-square w-[min(100vw-1rem,100dvh-13rem)] rounded-2xl ring-1 ring-white/15"
          : "size-full"
      }`}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={(event) => {
          // A second finger or a resting palm shouldn't join the stroke.
          if (pointerId.current !== null || event.button !== 0) return;
          pointerId.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          onStrokeStart();
          mandalaRef.current?.start(style, toPenInput(event));
        }}
        onPointerMove={(event) => {
          const input = toPenInput(event);
          markerRef.current?.setAttribute("cx", String(input.x));
          markerRef.current?.setAttribute("cy", String(input.y));
          if (event.pointerId === pointerId.current) {
            mandalaRef.current?.move(input);
          }
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
        className="size-full cursor-crosshair touch-none bg-black"
      />
      <Guides
        markerRef={markerRef}
        segments={style.segments}
        isMirrored={style.isMirrored}
        size={style.size}
        hasPreview={hasPreview}
        hasLines={hasLines}
      />
    </div>
  );
}
