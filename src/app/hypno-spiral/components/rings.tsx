import { traceShape } from "../lib/outlines";
import type { Shape } from "../lib/settings";

const RING_COUNT = 4;

type RingsProps = {
  shape: Shape;
  colors: string[];
};

/** A tiny version of the real thing, with an outer ring to mark a choice. */
export function Rings({ shape, colors }: RingsProps) {
  return (
    <svg aria-hidden="true" viewBox="-26 -26 52 52">
      {Array.from({ length: RING_COUNT }, (_, index) => {
        // Spread over the whole palette, however many colors it has.
        const color = colors[Math.floor((index / RING_COUNT) * colors.length)];
        return (
          <path
            key={index}
            d={traceShape(shape, 5 + index * 5)}
            style={{ "--color": color } as React.CSSProperties}
          />
        );
      })}
      <path d={traceShape(shape, 26)} />
    </svg>
  );
}
