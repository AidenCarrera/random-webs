import type { Shape } from "../lib/physics";

/** Stems from the root to a bud each. */
const STEMS: Record<Shape, [x: number, y: number][]> = {
  tree: [
    [4, 9],
    [8, 4],
    [16, 4],
    [20, 9],
  ],
  star: [
    [4, 8],
    [12, 3],
    [20, 8],
    [18, 19],
    [6, 19],
  ],
};
const ROOT_HEIGHT: Record<Shape, number> = { tree: 20, star: 12 };

export function ShapeIcon({ shape }: { shape: Shape }) {
  const y = ROOT_HEIGHT[shape];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-6 fill-none stroke-current [stroke-linecap:round] [stroke-width:1.5]"
    >
      {STEMS[shape].map(([budX, budY]) => (
        <g key={`${budX} ${budY}`}>
          <path
            d={`M12 ${y}Q${shape === "tree" ? 12 : (12 + budX) / 2} ${(y + budY) / 2} ${budX} ${budY}`}
          />
          <circle cx={budX} cy={budY} r={1.6} className="fill-current" />
        </g>
      ))}
      <circle cx={12} cy={y} r={2.2} className="fill-current" />
    </svg>
  );
}
