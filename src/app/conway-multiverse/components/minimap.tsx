import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
} from "lucide-react";

import {
  COLUMNS,
  GRID,
  locate,
  MAP_SIZE,
  ROWS,
  ruleAt,
  TILE,
  type Tile,
} from "../lib/atlas";
import { LANDMARKS } from "../lib/landmarks";
import { ruleString, type Rule } from "../lib/rules";
import styles from "../styles.module.css";

/** Steps to the neighboring rules, in the order of the arrow keys. */
export const DIRECTIONS = [
  { key: "ArrowUp", column: 0, row: -1, side: "up", Icon: ChevronUp },
  { key: "ArrowLeft", column: -1, row: 0, side: "left", Icon: ChevronLeft },
  { key: "ArrowRight", column: 1, row: 0, side: "right", Icon: ChevronRight },
  { key: "ArrowDown", column: 0, row: 1, side: "down", Icon: ChevronDown },
];

export function getNeighbor(
  rule: Rule,
  { column, row }: { column: number; row: number },
) {
  const tile = locate(rule);
  if (!tile) return null;
  const next = { column: tile.column + column, row: tile.row + row };
  const isOnMap =
    Math.min(next.column, next.row) >= 0 &&
    Math.max(next.column, next.row) < GRID;
  return isOnMap ? ruleAt(next) : null;
}

const LANDMARK_TILES = LANDMARKS.map(({ rule }) => locate(rule)!);
const BIG_TILE = TILE * 2.5;

const Mark = ({ column, row, size = TILE }: Tile & { size?: number }) => (
  <rect
    x={COLUMNS.starts[column] + (TILE - size) / 2}
    y={ROWS.starts[row] + (TILE - size) / 2}
    width={size}
    height={size}
  />
);

type MinimapProps = {
  rule: Rule;
  onChange: (rule: Rule) => void;
};

/** The whole map in miniature. Dragging across it bends the laws of nature. */
export function Minimap({ rule, onChange }: MinimapProps) {
  const tile = locate(rule);

  const pick = (event: React.PointerEvent) => {
    if (event.buttons === 0) return;
    const box = event.currentTarget.getBoundingClientRect();
    const find = (starts: number[], share: number) =>
      Math.max(
        0,
        starts.findLastIndex((start) => start <= share * MAP_SIZE),
      );
    const next = ruleAt({
      column: find(COLUMNS.starts, (event.clientX - box.x) / box.width),
      row: find(ROWS.starts, (event.clientY - box.y) / box.height),
    });
    if (next !== rule) onChange(next);
  };

  return (
    <div role="group" aria-label="Travel" className={styles.travel}>
      <svg
        role="img"
        aria-label={
          tile
            ? `Column ${tile.column + 1} and row ${tile.row + 1} of the map`
            : "Not on the map"
        }
        viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pick(event);
        }}
        onPointerMove={pick}
      >
        {ROWS.families.flatMap((birth) =>
          COLUMNS.families.map((survival) => (
            <rect
              key={birth.label + survival.label}
              x={survival.start}
              y={birth.start}
              width={survival.end - survival.start}
              height={birth.end - birth.start}
            />
          )),
        )}
        <g className={styles.landmarkMarks}>
          {LANDMARK_TILES.map((landmark) => (
            <Mark key={`${landmark.column}-${landmark.row}`} {...landmark} />
          ))}
        </g>
        {tile && (
          <g className={styles.here}>
            <Mark {...tile} size={BIG_TILE} />
          </g>
        )}
      </svg>
      <div>
        {DIRECTIONS.map(({ side, Icon, ...step }) => {
          const next = getNeighbor(rule, step);
          const label =
            next === null
              ? `Can't travel ${side}`
              : `Travel to ${ruleString(next)}`;
          return (
            <button
              key={side}
              type="button"
              aria-label={label}
              title={label}
              disabled={next === null}
              onClick={() => next !== null && onChange(next)}
              style={{ gridArea: side }}
            >
              <Icon aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
