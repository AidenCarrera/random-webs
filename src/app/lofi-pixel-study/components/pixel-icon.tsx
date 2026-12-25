import styles from "../styles.module.css";

// One # is one pixel, as big as the pixels in the borders and sliders.
const ICONS = {
  play: ["##...", "###..", "####.", "#####", "####.", "###..", "##..."],
  pause: ["##.##", "##.##", "##.##", "##.##", "##.##", "##.##", "##.##"],
  previous: ["#...#", "#..##", "#.###", "#####", "#.###", "#..##", "#...#"],
  next: ["#...#", "##..#", "###.#", "#####", "###.#", "##..#", "#...#"],
  repeat: [
    ".....#..",
    ".######.",
    "#....#.#",
    "#......#",
    "#.#....#",
    ".######.",
    "..#.....",
  ],
  volume: [
    "...#....",
    "..##..#.",
    "####.#.#",
    "####.#.#",
    "####.#.#",
    "..##..#.",
    "...#....",
  ],
  muted: [
    "...#....",
    "..##....",
    "####.#.#",
    "####..#.",
    "####.#.#",
    "..##....",
    "...#....",
  ],
  cup: [
    ".#.#...",
    "..#.#..",
    ".......",
    "#####..",
    "#######",
    "#####.#",
    "######.",
    ".###...",
  ],
};

export type IconName = keyof typeof ICONS;

export function PixelIcon({ name }: { name: IconName }) {
  const rows = ICONS[name];
  const path = rows
    .flatMap((row, y) =>
      [...row].map((cell, x) => (cell === "#" ? `M${x} ${y}h1v1h-1z` : "")),
    )
    .join("");

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${rows[0].length} ${rows.length}`}
      shapeRendering="crispEdges"
      className={styles.icon}
      style={{ "--columns": rows[0].length } as React.CSSProperties}
    >
      <path d={path} />
    </svg>
  );
}
