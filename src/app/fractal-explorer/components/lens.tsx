import { ArrowLeftRight } from "lucide-react";
import { useEffect, useRef } from "react";

import { useRenderer } from "../hooks/use-renderer";
import { toNumber } from "../lib/fixed";
import type { Place } from "../lib/orbit";
import { toStyle, type Settings } from "../lib/settings";
import {
  getDifference,
  JULIA_VIEW,
  MANDELBROT_VIEW,
  shiftPlace,
  SPAN,
} from "../lib/view";
import styles from "../styles.module.css";

const PATH_STEPS = 24;

/** Where the seed itself goes, step by step, on the Julia set it makes. */
function tracePath({ x, y }: Place) {
  const [seedX, seedY] = [toNumber(x), toNumber(y)];
  const points = ["0,0"];
  let [re, im] = [0, 0];
  for (let step = 0; step < PATH_STEPS && re * re + im * im < 9; step++) {
    [re, im] = [re * re - im * im + seedX, 2 * re * im + seedY];
    points.push(`${re},${-im}`);
  }
  return points.join(" ");
}

type LensProps = {
  /** The Julia set that is on screen, if there is one. */
  seed: Place | null;
  /** The spot on the Mandelbrot set that is being pointed at. */
  probe: Place;
  settings: Settings;
  onSeedChange: (seed: Place) => void;
  onSwap: () => void;
};

/** Every spot on the Mandelbrot set has a Julia set, and this shows the other. */
export function Lens({
  seed,
  probe,
  settings,
  onSeedChange,
  onSwap,
}: LensProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderer = useRenderer(canvasRef);

  useEffect(() => {
    const view = seed ? MANDELBROT_VIEW : { ...JULIA_VIEW, seed: probe };
    renderer?.renderSmoothly(view, toStyle(settings));
  }, [renderer, seed, probe, settings]);

  const drag = (event: React.PointerEvent) => {
    if (!seed || event.buttons === 0) return;
    const { left, top, width } = event.currentTarget.getBoundingClientRect();
    onSeedChange(
      shiftPlace(
        MANDELBROT_VIEW.center,
        ((event.clientX - left) / width - 0.5) * mapWidth,
        (0.5 - (event.clientY - top) / width) * mapWidth,
      ),
    );
  };

  const mapWidth = SPAN / MANDELBROT_VIEW.zoom;
  const marker = getDifference(seed ?? probe, MANDELBROT_VIEW.center);
  const reach = SPAN / JULIA_VIEW.zoom / 2;
  return (
    <div className={styles.lens}>
      <div className={styles.glass}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={
            seed
              ? "The Mandelbrot set. Drag across it to reshape the Julia set."
              : "The Julia set of the spot under the pointer"
          }
          data-draggable={seed !== null || undefined}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag(event);
          }}
          onPointerMove={drag}
          onClick={seed ? undefined : onSwap}
        />
        {seed ? (
          <span
            className={styles.seed}
            style={{
              left: `${50 + (marker.x / mapWidth) * 100}%`,
              top: `${50 - (marker.y / mapWidth) * 100}%`,
            }}
          />
        ) : (
          <svg
            aria-hidden="true"
            viewBox={`${-reach} ${-reach} ${reach * 2} ${reach * 2}`}
          >
            <polyline points={tracePath(probe)} />
          </svg>
        )}
      </div>
      <button type="button" onClick={onSwap}>
        <ArrowLeftRight aria-hidden="true" />
        {seed ? "Mandelbrot" : "Julia set"}
      </button>
    </div>
  );
}
