import { useRef, useState } from "react";

import { EMPTY, fill, getMirrored, paintLine, type Grid } from "../lib/grid";
import type { Tool } from "../lib/tools";
import styles from "../styles.module.css";
import type { Reference } from "./paper-settings";
import { Sprite } from "./sprite";

type Stroke = {
  pointerId: number;
  /** The drawing it started on. */
  base: Grid;
  grid: Grid;
  color: string;
  /** Null while the pointer is outside. */
  last: number | null;
};

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

type PixelCanvasProps = {
  grid: Grid;
  size: number;
  before?: Grid;
  after?: Grid;
  reference: Reference | null;
  tool: Tool;
  color: string;
  isMirrored: boolean;
  hasLines: boolean;
  onChange: (grid: Grid) => void;
  onPick: (color: string) => void;
};

export function PixelCanvas({
  grid,
  size,
  before,
  after,
  reference,
  tool,
  color,
  isMirrored,
  hasLines,
  onChange,
  onPick,
}: PixelCanvasProps) {
  const stroke = useRef<Stroke>(null);
  // Only a finished stroke counts as a change, so undo takes back all of it.
  const [draft, setDraft] = useState<Grid | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const paint = tool === "erase" ? EMPTY : color;

  const locate = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - box.x) / box.width) * size);
    const y = Math.floor(((event.clientY - box.y) / box.height) * size);
    const isInside = x >= 0 && x < size && y >= 0 && y < size;
    return isInside ? y * size + x : null;
  };

  const extendStroke = (index: number | null) => {
    const current = stroke.current!;
    if (index !== null) {
      const from = current.last ?? index;
      current.grid = paintLine(
        current.grid,
        size,
        from,
        index,
        current.color,
        isMirrored,
      );
      setDraft(current.grid);
    }
    current.last = index;
  };

  /** Everything but strokes, which take more than a single pixel. */
  const applyTool = (index: number) => {
    if (tool === "pick") {
      onPick(grid[index]);
    } else if (tool === "fill") {
      const filled = fill(grid, size, index, color);
      const mirrored = getMirrored(index, size);
      onChange(isMirrored ? fill(filled, size, mirrored, color) : filled);
    } else {
      onChange(paintLine(grid, size, index, index, paint, isMirrored));
    }
  };

  const press = (event: React.PointerEvent<HTMLElement>) => {
    const index = locate(event);
    const isErasing = event.button === 2;
    if (index === null || stroke.current || event.button === 1) return;
    if (!isErasing && (tool === "fill" || tool === "pick")) {
      return applyTool(index);
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    stroke.current = {
      pointerId: event.pointerId,
      base: grid,
      grid,
      color: isErasing ? EMPTY : paint,
      last: index,
    };
    extendStroke(index);
  };

  const finishStroke = (event: React.PointerEvent) => {
    const current = stroke.current;
    if (event.pointerId !== current?.pointerId) return;
    // An undo in the middle of a stroke takes the stroke with it.
    if (current.base === grid) onChange(current.grid);
    stroke.current = null;
    setDraft(null);
  };

  const cursors = cursor === null ? [] : [cursor];
  if (cursor !== null && isMirrored && tool !== "pick") {
    cursors.push(getMirrored(cursor, size));
  }

  return (
    <div
      // The arrow keys move a cursor, which this role leaves to the page.
      role="application"
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      aria-label={`Canvas, ${size} by ${size} pixels. Move with the arrow keys and press space to ${tool}.`}
      className={styles.canvas}
      style={{ "--size": size } as React.CSSProperties}
      data-lines={hasLines || undefined}
      data-mirrored={isMirrored || undefined}
      onPointerDown={press}
      onPointerMove={(event) => {
        const index = locate(event);
        if (event.pointerType === "mouse") setCursor(index);
        const current = stroke.current;
        if (event.pointerId === current?.pointerId && index !== current.last) {
          extendStroke(index);
        }
      }}
      onPointerLeave={() => setCursor(null)}
      onLostPointerCapture={finishStroke}
      onContextMenu={(event) => event.preventDefault()}
      onBlur={() => setCursor(null)}
      onKeyDown={(event) => {
        const from = cursor ?? (size * (size + 1)) / 2;
        if (event.key in ARROWS) {
          const [x, y] = ARROWS[event.key];
          const column = Math.min(size - 1, Math.max(0, (from % size) + x));
          const row = Math.floor(from / size) + y;
          setCursor(Math.min(size - 1, Math.max(0, row)) * size + column);
        } else if (event.key === " " || event.key === "Enter") {
          applyTool(from);
        } else {
          return;
        }
        event.preventDefault();
      }}
    >
      {reference && (
        // oxlint-disable-next-line nextjs/no-img-element
        <img
          src={reference.src}
          alt=""
          style={{ opacity: reference.strength }}
        />
      )}
      <Sprite grid={draft ?? grid} before={before} after={after} />
      {cursors.map((index, copy) => (
        <span
          key={copy}
          className={styles.cursor}
          style={
            {
              "--x": index % size,
              "--y": Math.floor(index / size),
              background:
                tool === "pick"
                  ? undefined
                  : paint || "var(--paper, var(--checkers))",
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
