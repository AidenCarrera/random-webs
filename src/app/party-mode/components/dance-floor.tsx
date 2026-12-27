import styles from "../styles.module.css";

const ROWS = 7;
const COLUMNS = 18;
const TILES = Array.from({ length: ROWS * COLUMNS }, (_, index) => ({
  row: Math.floor(index / COLUMNS),
  column: index % COLUMNS,
}));

/** Two sets of tiles, like a chessboard, that take turns lighting up. */
export function DanceFloor({ colors }: { colors: string[] }) {
  // White tiles look switched off next to the colored ones.
  const lights = colors.filter((color) => color !== "#ffffff");

  return (
    <div aria-hidden="true" className={styles.floor}>
      {[0, 1].map((turn) => (
        <div key={turn}>
          {TILES.filter(({ row, column }) => (row + column) % 2 === turn).map(
            ({ row, column }) => (
              <span
                key={`${row}-${column}`}
                style={{
                  gridArea: `${row + 1} / ${column + 1}`,
                  backgroundColor: lights[(row * 2 + column) % lights.length],
                }}
              />
            ),
          )}
        </div>
      ))}
    </div>
  );
}
