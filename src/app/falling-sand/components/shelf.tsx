import { SHELF, SHELF_ITEMS, type Tool } from "../lib/shelf";
import styles from "../styles.module.css";
import { Swatch } from "./swatch";
import { BRUSH } from "./world-canvas";

type ShelfProps = {
  tool: Tool;
  onToolChange: (tool: Tool) => void;
  brush: number;
  onBrushChange: (brush: number) => void;
  isTap: boolean;
  onTapChange: (isTap: boolean) => void;
};

export function Shelf({
  tool,
  onToolChange,
  brush,
  onBrushChange,
  isTap,
  onTapChange,
}: ShelfProps) {
  const selected = SHELF_ITEMS.find((item) => item.tool === tool)!;

  return (
    <div className={styles.shelf}>
      <div className={styles.info}>
        <h1>Falling Sand</h1>
        <p aria-live="polite">
          <strong>{selected.name}.</strong> {selected.description}
        </p>
      </div>

      <div className={styles.items}>
        {SHELF.map((group) => (
          <div key={group[0].name}>
            {group.map((item) => (
              <button
                key={item.name}
                type="button"
                title={`${item.name} (${item.shortcut})`}
                aria-pressed={item.tool === tool}
                onClick={() => onToolChange(item.tool)}
              >
                <Swatch tool={item.tool} />
                {item.name}
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className={styles.brush}>
        <label>
          Brush
          <input
            type="range"
            {...BRUSH}
            value={brush}
            onChange={(event) => onBrushChange(event.target.valueAsNumber)}
            style={
              {
                "--place": (brush - BRUSH.min) / (BRUSH.max - BRUSH.min),
              } as React.CSSProperties
            }
          />
        </label>
        <button
          type="button"
          title="Put up taps that never stop pouring (P)"
          aria-pressed={isTap}
          onClick={() => onTapChange(!isTap)}
        >
          Endless tap
        </button>
      </div>
    </div>
  );
}
