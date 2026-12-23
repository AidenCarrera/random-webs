import {
  DEFAULT_GRAVITY,
  limitLength,
  MAX_GRAVITY,
  type Point,
} from "../lib/settings";
import styles from "../styles.module.css";

// Pulls weaker than this snap to weightlessness.
const DEAD_ZONE = 0.25;
// How far the knob can travel, in the drawing's units.
const TRAVEL = 22;

/** Such as "100% down" or "50% up left". */
function describe({ x, y }: Point) {
  const strength = Math.hypot(x, y);
  if (strength === 0) return "None";

  const words = [`${Math.round(strength * 100)}%`];
  if (Math.abs(y) > strength * 0.4) words.push(y > 0 ? "down" : "up");
  if (Math.abs(x) > strength * 0.4) words.push(x > 0 ? "right" : "left");
  return words.join(" ");
}

type GravityDialProps = {
  gravity: Point;
  onChange: (gravity: Point) => void;
};

/** Drag the knob to choose which way shapes fall, and how hard. */
export function GravityDial({ gravity, onChange }: GravityDialProps) {
  const pointAt = (event: React.PointerEvent) => {
    const { x, y, width } = event.currentTarget.getBoundingClientRect();
    const scale = MAX_GRAVITY / (width / 2);
    const next = limitLength(
      {
        x: (event.clientX - x - width / 2) * scale,
        y: (event.clientY - y - width / 2) * scale,
      },
      MAX_GRAVITY,
    );
    onChange(Math.hypot(next.x, next.y) < DEAD_ZONE ? { x: 0, y: 0 } : next);
  };

  const knob = {
    x: (gravity.x / MAX_GRAVITY) * TRAVEL,
    y: (gravity.y / MAX_GRAVITY) * TRAVEL,
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Gravity"
      aria-valuemin={0}
      aria-valuemax={MAX_GRAVITY * 100}
      aria-valuenow={Math.round(Math.hypot(gravity.x, gravity.y) * 100)}
      aria-valuetext={describe(gravity)}
      title="Gravity (arrow keys, double click to reset)"
      className={styles.dial}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        pointAt(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          pointAt(event);
        }
      }}
      onDoubleClick={() => onChange(DEFAULT_GRAVITY)}
    >
      <svg viewBox="-32 -32 64 64" aria-hidden="true">
        <line x2={knob.x} y2={knob.y} />
        <circle r="3" />
        <circle cx={knob.x} cy={knob.y} r="7" />
      </svg>
    </div>
  );
}
