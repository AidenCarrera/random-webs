import { Droplet, Redo2, Rotate3d, Shovel, Sprout, Undo2 } from "lucide-react";

import type { ItemKind } from "../lib/items";
import { gardenStore } from "../lib/store";
import { TOOL_NAMES, TOOLS, type Tool, type ToolOptions } from "../lib/tools";
import styles from "../styles.module.css";
import { IconButton } from "./icon-button";
import { RakeIcon } from "./rake-icon";
import { Shelf } from "./shelf";
import { Slider } from "./slider";

const ICONS = {
  plant: Sprout,
  rake: RakeIcon,
  water: Droplet,
  turn: Rotate3d,
  shovel: Shovel,
};

const PATTERNS = [
  { name: "Lines", isWavy: false },
  { name: "Waves", isWavy: true },
];

type DockProps = {
  tool: Tool;
  onTool: (tool: Tool) => void;
  options: ToolOptions;
  onOptions: (change: Partial<ToolOptions>) => void;
  canUndo: boolean;
  canRedo: boolean;
  getPortrait: (kind: ItemKind) => string;
};

/** The tools, with the settings of the one in hand right above. */
export function Dock({
  tool,
  onTool,
  options,
  onOptions,
  canUndo,
  canRedo,
  getPortrait,
}: DockProps) {
  return (
    <section aria-label="Tools" className={styles.dock}>
      {tool === "plant" && (
        <Shelf
          kinds={options.kinds}
          onKinds={(kinds) => onOptions({ kinds })}
          getPortrait={getPortrait}
        >
          <Slider
            label="Size"
            value={options.plantSize}
            min={0.5}
            max={1.6}
            step={0.05}
            onChange={(plantSize) => onOptions({ plantSize })}
          />
        </Shelf>
      )}
      {tool === "rake" && (
        <div className={styles.options}>
          <div role="group" aria-label="Pattern" className={styles.tabs}>
            {PATTERNS.map(({ name, isWavy }) => (
              <button
                key={name}
                type="button"
                aria-pressed={options.isWavy === isWavy}
                onClick={() => onOptions({ isWavy })}
              >
                {name}
              </button>
            ))}
          </div>
          <Slider
            label="Width"
            value={options.tines}
            min={3}
            max={11}
            step={1}
            onChange={(tines) => onOptions({ tines })}
          />
        </div>
      )}
      {tool === "water" && (
        <div className={styles.options}>
          <Slider
            label="Width"
            value={options.waterWidth}
            min={1}
            max={5}
            step={0.1}
            onChange={(waterWidth) => onOptions({ waterWidth })}
          />
        </div>
      )}
      {tool === "shovel" && (
        <div className={styles.options}>
          <div className={styles.tabs}>
            <button
              type="button"
              onClick={() =>
                gardenStore.change({ ...gardenStore.get().garden, items: [] })
              }
            >
              Dig up everything
            </button>
            <button type="button" onClick={gardenStore.flatten}>
              Smooth all sand
            </button>
          </div>
          <Slider
            label="Width"
            value={options.sweepWidth}
            min={0.8}
            max={5}
            step={0.1}
            onChange={(sweepWidth) => onOptions({ sweepWidth })}
          />
        </div>
      )}

      <div className={styles.tools}>
        <IconButton label="Undo" disabled={!canUndo} onClick={gardenStore.undo}>
          <Undo2 />
        </IconButton>
        <div role="group" aria-label="Tool" className={styles.toolGroup}>
          {TOOL_NAMES.map((name, index) => {
            const Icon = ICONS[name];
            return (
              <button
                key={name}
                type="button"
                title={`${TOOLS[name].name} (${index + 1})`}
                aria-keyshortcuts={String(index + 1)}
                aria-pressed={name === tool}
                onClick={() => onTool(name)}
              >
                <Icon />
                {TOOLS[name].name}
                <kbd aria-hidden="true">{index + 1}</kbd>
              </button>
            );
          })}
        </div>
        <IconButton label="Redo" disabled={!canRedo} onClick={gardenStore.redo}>
          <Redo2 />
        </IconButton>
      </div>
    </section>
  );
}
