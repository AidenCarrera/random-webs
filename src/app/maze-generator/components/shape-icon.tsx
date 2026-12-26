import { useId } from "react";

import type { Shape } from "../lib/plans";

/** A tiny maze of each shape: its floor, and its walls. */
const PATHS: Record<Shape, [floor: string, walls: string]> = {
  Square: ["M3 3h18v18H3z", "M9 3h12v18H3V3M9 3v6h6M9 15h6v6"],
  Round: [
    "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19z",
    "M12 2.5a9.5 9.5 0 1 1-6.7 2.8M12 16.75a4.75 4.75 0 1 1 3.36-1.39M12 2.5v4.75",
  ],
  Hexagon: [
    "M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z",
    "M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5M12 2.5v4.75l4.1 2.35v4.8L12 16.75l-4.1-2.35",
  ],
  Triangle: ["M12 3l10 17.5H2z", "M12 3l10 17.5H2L7 11.75M12 3v6l3.6 6.3H8.4"],
  Heart: [
    "M12 21C5 16 2.5 12.5 2.5 9A4.8 4.8 0 0 1 12 7.5 4.8 4.8 0 0 1 21.5 9c0 3.5-2.5 7-9.5 12z",
    "M12 7.5A4.8 4.8 0 0 1 21.5 9c0 3.5-2.5 7-9.5 12C5 16 2.5 12.5 2.5 9A4.8 4.8 0 0 1 6 4.3M12 7.5v7.5M16.5 9.5v2.5",
  ],
};

/** Enough of them to follow the color wheel, which SVG can't do. */
const STOPS = [0, 25, 50, 75, 100];

type ShapeIconProps = { shape: Shape; isColored: boolean };

export function ShapeIcon({ shape, isColored }: ShapeIconProps) {
  const id = useId();
  const [floor, walls] = PATHS[shape];
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      {isColored && (
        <linearGradient id={id} x2="1" y2="1">
          {STOPS.map((stop) => (
            <stop
              key={stop}
              offset={`${stop}%`}
              style={{
                stopColor: `color-mix(in oklch, var(--start), var(--end-color) ${stop}%)`,
              }}
            />
          ))}
        </linearGradient>
      )}
      <path d={floor} fill={isColored ? `url(#${id})` : "var(--floor)"} />
      <path
        d={walls}
        fill="none"
        stroke="var(--hedge)"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}
