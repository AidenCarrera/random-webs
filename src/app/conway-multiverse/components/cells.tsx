type CellsProps = {
  /** Live cells are anything but 0. */
  cells: ArrayLike<number>;
  columns: number;
  /** Shows small patterns at the size they'd have in a square this wide. */
  minSize?: number;
};

export function Cells({ cells, columns, minSize = 0 }: CellsProps) {
  const rows = cells.length / columns;
  const width = Math.max(columns, minSize);
  const height = Math.max(rows, minSize);
  const path = Array.from(cells, (cell, index) =>
    cell
      ? `M${(index % columns) + 0.06} ${Math.floor(index / columns) + 0.06}h.88v.88h-.88z`
      : "",
  ).join("");

  return (
    <svg
      aria-hidden="true"
      viewBox={`${(columns - width) / 2} ${(rows - height) / 2} ${width} ${height}`}
      fill="currentColor"
    >
      <path d={path} />
    </svg>
  );
}
