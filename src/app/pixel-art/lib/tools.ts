import {
  Eraser,
  PaintBucket,
  Pencil,
  Pipette,
  type LucideIcon,
} from "lucide-react";

export type Tool = "draw" | "erase" | "fill" | "pick";

export const TOOLS: { id: Tool; Icon: LucideIcon }[] = [
  { id: "draw", Icon: Pencil },
  { id: "erase", Icon: Eraser },
  { id: "fill", Icon: PaintBucket },
  { id: "pick", Icon: Pipette },
];
