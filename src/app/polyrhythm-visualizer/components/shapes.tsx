import type { RefObject } from "react";

import { RHYTHMS, type Layer } from "../lib/rhythms";
import { onShape } from "../lib/views";
import styles from "../styles.module.css";

const SHAPE_PATHS = RHYTHMS.map(({ count }) => {
  const steps = count < 3 ? 48 : count;
  const points = Array.from({ length: steps }, (_, step) => {
    const { x, y } = onShape(count, step / steps);
    return `${(x * 18).toFixed(1)} ${(y * 18).toFixed(1)}`;
  });
  return `M${points.join("L")}z`;
});

// A triangle's middle is below the middle of its box.
const NUMBER_OFFSETS: Record<number, number> = { 3: 3 };

type ShapesProps = {
  shapesRef: RefObject<HTMLDivElement | null>;
  layers: Layer[];
  onToggle: (count: number) => void;
};

/** Every rhythm as a shape with one corner per beat. */
export function Shapes({ shapesRef, layers, onToggle }: ShapesProps) {
  return (
    <div
      ref={shapesRef}
      role="group"
      aria-label="Rhythms"
      className={styles.shapes}
    >
      {RHYTHMS.map(({ count, color }, index) => (
        <button
          key={count}
          type="button"
          aria-label={`${count} ${count === 1 ? "beat" : "beats"} per cycle`}
          aria-pressed={layers.some((layer) => layer.count === count)}
          onClick={() => onToggle(count)}
          style={{ "--color": color } as React.CSSProperties}
        >
          <svg viewBox="-22 -22 44 44">
            <path d={SHAPE_PATHS[index]} />
            <text y={5 + (NUMBER_OFFSETS[count] ?? 0)}>{count}</text>
          </svg>
        </button>
      ))}
    </div>
  );
}
