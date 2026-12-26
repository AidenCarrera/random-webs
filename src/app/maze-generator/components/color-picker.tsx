import { SCHEMES, toStyle, type Colors } from "../lib/colors";
import type { Shape } from "../lib/plans";
import styles from "../styles.module.css";
import { ShapeIcon } from "./shape-icon";

const PARTS: { part: keyof Colors; name: string; label: string }[] = [
  { part: "walls", name: "Walls", label: "Wall color" },
  { part: "start", name: "Start", label: "Path color at the start" },
  { part: "end", name: "End", label: "Path color at the end" },
];

/** Gives up focus once the picker closes, so the shortcuts work again. */
function blurAfterPick(input: HTMLInputElement) {
  const blur = () => input.blur();
  input.addEventListener("change", blur);
  return () => input.removeEventListener("change", blur);
}

type ColorPickerProps = {
  /** The shape of the examples. */
  shape: Shape;
  colors: Colors;
  onChange: (change: Partial<Colors>) => void;
};

export function ColorPicker({ shape, colors, onChange }: ColorPickerProps) {
  const selected = Object.keys(SCHEMES).find((name) =>
    PARTS.every(({ part }) => SCHEMES[name][part] === colors[part]),
  );
  return (
    <div role="group" aria-label="Colors">
      <p className={styles.label}>
        Colors
        <span>{selected ?? "Custom"}</span>
      </p>
      <div
        role="group"
        aria-label="Color scheme"
        className={`${styles.shapes} ${styles.schemes}`}
      >
        {Object.entries(SCHEMES).map(([name, scheme]) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={name === selected}
            onClick={() => onChange(scheme)}
          >
            <span style={toStyle(scheme)}>
              <ShapeIcon shape={shape} isColored />
            </span>
          </button>
        ))}
      </div>
      <div className={styles.wells}>
        {PARTS.map(({ part, name, label }) => (
          <label key={part}>
            {name}
            <input
              ref={blurAfterPick}
              type="color"
              aria-label={label}
              value={colors[part]}
              onChange={(event) => onChange({ [part]: event.target.value })}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
