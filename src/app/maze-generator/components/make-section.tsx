import type { Colors } from "../lib/colors";
import { METHODS } from "../lib/methods";
import { SHAPES, type Shape } from "../lib/plans";
import styles from "../styles.module.css";
import { ColorPicker } from "./color-picker";
import { PathSlider } from "./path-slider";
import { ShapeIcon } from "./shape-icon";

export type Settings = {
  shape: Shape;
  /** An index into METHODS. */
  method: number;
  /** About how many rooms fit across. */
  size: number;
  /** The percentage of dead ends that get opened up. */
  loops: number;
};

type MakeSectionProps = {
  settings: Settings;
  onChange: (change: Partial<Settings>) => void;
  colors: Colors;
  onColorsChange: (change: Partial<Colors>) => void;
  isDrafting: boolean;
  onDraft: () => void;
  onSkip: () => void;
  isEditing: boolean;
  onEditingToggle: () => void;
};

export function MakeSection({
  settings,
  onChange,
  colors,
  onColorsChange,
  isDrafting,
  onDraft,
  onSkip,
  isEditing,
  onEditingToggle,
}: MakeSectionProps) {
  return (
    <section aria-label="Make a maze" className={styles.make}>
      <div role="group" aria-label="Shape" className={styles.shapes}>
        {SHAPES.map((shape) => (
          <button
            key={shape}
            type="button"
            title={shape}
            aria-label={shape}
            aria-pressed={settings.shape === shape}
            onClick={() => onChange({ shape })}
          >
            <ShapeIcon shape={shape} isColored={settings.shape === shape} />
          </button>
        ))}
      </div>

      <div role="group" aria-label="Method">
        <p className={styles.label}>
          Method
          <span>{METHODS[settings.method].note}</span>
        </p>
        <div className={styles.methods}>
          {METHODS.map(({ name, note }, method) => (
            <button
              key={name}
              type="button"
              title={note}
              aria-pressed={settings.method === method}
              onClick={() => onChange({ method })}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <PathSlider
        label="Size"
        text={`${settings.size} across`}
        value={settings.size}
        min={8}
        max={32}
        onChange={(size) => onChange({ size })}
      />
      <PathSlider
        label="Loops"
        text={settings.loops === 0 ? "Only one way" : `${settings.loops}%`}
        value={settings.loops}
        min={0}
        max={100}
        step={5}
        onChange={(loops) => onChange({ loops })}
      />

      <ColorPicker
        shape={settings.shape}
        colors={colors}
        onChange={onColorsChange}
      />

      <div className={styles.buttons}>
        {isEditing && (
          <p role="status">
            Pick a dashed line to build a wall there, or a wall to take it down.
          </p>
        )}
        {/* Skipping replaces the button, so a double click can't throw away
            the maze it just finished. */}
        <button
          type="button"
          title={isDrafting ? "Enter" : "G"}
          data-filled
          onClick={isDrafting ? onSkip : onDraft}
        >
          {isDrafting ? "Skip ahead" : "New maze"}
        </button>
        <button
          type="button"
          title="E"
          data-active={isEditing || undefined}
          onClick={onEditingToggle}
        >
          {isEditing ? "Done" : "Edit walls"}
        </button>
      </div>
    </section>
  );
}
