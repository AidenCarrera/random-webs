import { useEffect, useRef } from "react";

import type { Grid } from "../lib/grid";
import { drawGrid } from "../lib/picture";
import styles from "../styles.module.css";

type SpriteProps = {
  grid: Grid;
  /** Nearby frames, shown faintly where the grid is empty. */
  before?: Grid;
  after?: Grid;
};

export function Sprite({ grid, before, after }: SpriteProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(
    () => drawGrid(ref.current!, grid, before, after),
    [grid, before, after],
  );

  return <canvas ref={ref} aria-hidden="true" className={styles.sprite} />;
}
