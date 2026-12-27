import { useState } from "react";

import { randomBetween } from "../../lib/random";
import type { TrickProps } from "../../stages";
import styles from "../../styles.module.css";
import { TalkingButton } from "../talking-button";

/** One for every hit. The last one breaks the glass. */
const COMPLAINTS = [
  "That's my good glass",
  "Stop, it's cracking",
  "No no no no",
  "You broke it",
];

type Point = { x: number; y: number };

const lerp = (a: Point, b: Point, share: number) => ({
  x: a.x + (b.x - a.x) * share,
  y: a.y + (b.y - a.y) * share,
});
const toList = (points: Point[]) =>
  points.map(({ x, y }) => `${x},${y}`).join(" ");

/** Points around the edge of the pane, which is 100 by 100, with its corners. */
function pickEdgePoints() {
  const corners = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];
  return corners.flatMap((corner, index) => {
    const next = corners[(index + 1) % corners.length];
    return [
      corner,
      lerp(corner, next, randomBetween(0.2, 0.4)),
      lerp(corner, next, randomBetween(0.6, 0.8)),
    ];
  });
}

/** Cracks run from where it was hit and stop somewhere on the way out. */
const createCracks = (hit: Point) =>
  pickEdgePoints().map((edge) => {
    const end = lerp(hit, edge, randomBetween(0.3, 1));
    const bend = lerp(hit, end, 0.5);
    bend.x += randomBetween(-4, 4);
    bend.y += randomBetween(-4, 4);
    return [hit, bend, end];
  });

/** Every piece is a triangle between the hit and two points on the edge. */
const createShards = (hit: Point) =>
  pickEdgePoints().map((edge, index, edges) => ({
    points: [hit, edge, edges[(index + 1) % edges.length]],
    style: {
      "--fall-x": `${randomBetween(-30, 30)}px`,
      "--fall-turn": `${randomBetween(-120, 120)}deg`,
      animationDuration: `${randomBetween(700, 1200)}ms`,
    } as React.CSSProperties,
  }));

export function BehindGlass({ says, onCaught }: TrickProps) {
  const [hits, setHits] = useState(0);
  const [cracks, setCracks] = useState<Point[][]>([]);
  const [shards, setShards] = useState<ReturnType<typeof createShards>>([]);
  const isBroken = hits === COMPLAINTS.length;

  const hitGlass = (event: React.MouseEvent) => {
    const { x, y, width, height } = event.currentTarget.getBoundingClientRect();
    const hasPointer = event.detail > 0;
    const hit = {
      x: hasPointer ? ((event.clientX - x) / width) * 100 : 50,
      y: hasPointer ? ((event.clientY - y) / height) * 100 : 50,
    };
    const isBreaking = hits + 1 === COMPLAINTS.length;
    setHits(hits + 1);
    if (isBreaking) setShards(createShards(hit));
    else setCracks([...cracks, ...createCracks(hit)]);
  };

  return (
    <div className={styles.case}>
      <TalkingButton onClick={onCaught} disabled={!isBroken}>
        {[says, ...COMPLAINTS][hits]}
      </TalkingButton>
      {!isBroken && (
        <button type="button" aria-label="Glass" onClick={hitGlass} />
      )}
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
        {isBroken
          ? shards.map(({ points, style }, index) => (
              <polygon key={index} points={toList(points)} style={style} />
            ))
          : cracks.map((points, index) => (
              <polyline key={index} points={toList(points)} />
            ))}
      </svg>
    </div>
  );
}
