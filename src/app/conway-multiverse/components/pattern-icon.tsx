import type { Pattern } from "../lib/patterns";
import { Cells } from "./cells";

const ICON_SIZE = 7;

export function PatternIcon({ rows }: Pattern) {
  return (
    <Cells
      cells={[...rows.join("")].map((cell) => (cell === "#" ? 1 : 0))}
      columns={rows[0].length}
      minSize={ICON_SIZE}
    />
  );
}
