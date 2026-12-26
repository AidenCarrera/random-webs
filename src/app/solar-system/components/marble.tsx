import { useEffect, useRef } from "react";

import type { Stage } from "../lib/stage";
import type { Outfit } from "../lib/system";

const PIXELS = 160;

type MarbleProps = Omit<Outfit, "moons"> & {
  stage: Stage | null;
  className: string;
};

/** A small portrait of a planet, rendered like the real one. */
export function Marble({
  stage,
  look,
  hue,
  seed,
  hasRings,
  className,
}: MarbleProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    stage.portraits.add(canvas, { look, hue, seed, hasRings, moons: 0 });
    return () => stage.portraits.cancel(canvas);
  }, [stage, look, hue, seed, hasRings]);

  return (
    <canvas
      ref={canvasRef}
      width={PIXELS}
      height={PIXELS}
      aria-hidden="true"
      // The rings need a picture that's twice as wide.
      className={`pointer-events-none max-w-none ${hasRings ? "scale-200" : ""} ${className}`}
    />
  );
}
