import { useEffect, useEffectEvent, useState, type RefObject } from "react";

import { Renderer } from "../lib/renderer";

/** Makes a renderer for the canvas, and a new one whenever the GPU drops it. */
export function useRenderer(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  onError?: () => void,
) {
  const [renderer, setRenderer] = useState<Renderer | null>(null);
  const handleError = useEffectEvent(() => onError?.());

  useEffect(() => {
    const canvas = canvasRef.current!;
    let current: Renderer | undefined;
    const create = () => {
      try {
        current = new Renderer(canvas);
        setRenderer(current);
      } catch (error) {
        console.error("Failed to start Fractal Explorer:", error);
        handleError();
      }
    };
    const drop = (event: Event) => {
      // Without this the browser never gives the context back.
      event.preventDefault();
      setRenderer(null);
    };

    create();
    canvas.addEventListener("webglcontextlost", drop);
    canvas.addEventListener("webglcontextrestored", create);
    return () => {
      current?.dispose();
      canvas.removeEventListener("webglcontextlost", drop);
      canvas.removeEventListener("webglcontextrestored", create);
    };
  }, [canvasRef]);

  return renderer;
}
