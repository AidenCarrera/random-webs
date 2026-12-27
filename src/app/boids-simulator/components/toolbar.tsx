import { BrickWall, Eraser, Expand, Shrink, Trash2 } from "lucide-react";

import styles from "../styles.module.css";
import { TOOLS, type Tool } from "./flock-canvas";

const ICONS = {
  Attract: Shrink,
  Repel: Expand,
  Wall: BrickWall,
  Erase: Eraser,
};

type ToolbarProps = {
  tool: Tool;
  onToolChange: (tool: Tool) => void;
  hasWalls: boolean;
  onWallsClear: () => void;
};

export function Toolbar({
  tool,
  onToolChange,
  hasWalls,
  onWallsClear,
}: ToolbarProps) {
  return (
    <div role="group" aria-label="Pointer" className={styles.toolbar}>
      {TOOLS.map((name, index) => {
        const Icon = ICONS[name];
        const shortcut = name === "Repel" ? "2 or right button" : index + 1;
        return (
          <button
            key={name}
            type="button"
            title={`${name} (${shortcut})`}
            aria-pressed={name === tool}
            onClick={() => onToolChange(name)}
          >
            <Icon aria-hidden="true" />
            {name}
          </button>
        );
      })}
      <button type="button" disabled={!hasWalls} onClick={onWallsClear}>
        <Trash2 aria-hidden="true" />
        Clear walls
      </button>
    </div>
  );
}
