import { PALETTES, toGradient } from "../lib/palettes";
import { BRUSHES, type Style } from "../lib/strokes";
import styles from "../styles.module.css";

type BrushPanelProps = {
  id: string;
  style: Style;
  customColor: string;
  onChange: (changes: Partial<Style>) => void;
  onCustomColor: (color: string) => void;
  children: React.ReactNode;
};

export function BrushPanel({
  id,
  style,
  customColor,
  onChange,
  onCustomColor,
  children,
}: BrushPanelProps) {
  const { brush, colors } = style;

  return (
    <div
      id={id}
      popover="auto"
      role="dialog"
      aria-label="Brush"
      className={styles.panel}
    >
      <div role="group" aria-label="Brush" className={styles.brushes}>
        {BRUSHES.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={brush === name}
            onClick={() => onChange({ brush: name })}
          >
            {name}
          </button>
        ))}
      </div>

      <div role="group" aria-label="Color" className={styles.colors}>
        <label
          title="Custom color"
          data-active={colors.length === 1 || undefined}
          style={{ background: customColor }}
        >
          <input
            type="color"
            aria-label="Custom color"
            value={customColor}
            // Picking the same color again should still switch back to it.
            onClick={() => onChange({ colors: [customColor] })}
            onChange={(event) => onCustomColor(event.target.value)}
          />
        </label>
        {PALETTES.map((palette) => (
          <button
            key={palette.name}
            type="button"
            title={palette.name}
            aria-label={palette.name}
            aria-pressed={colors === palette.colors}
            onClick={() => onChange({ colors: palette.colors })}
            style={{ background: toGradient(palette.colors) }}
          />
        ))}
      </div>
      {children}
    </div>
  );
}
