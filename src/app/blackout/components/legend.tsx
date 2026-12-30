import styles from "../styles.module.css";

// Space, E, and P work too.
const KEYS = [
  { keys: ["Hold click"], action: "Scan" },
  { keys: ["Right click"], action: "Send a pulse" },
  { keys: ["W", "A", "S", "D"], action: "Walk" },
  { keys: ["Shift"], action: "Run" },
  { keys: ["Scroll"], action: "Focus the beam" },
  { keys: ["Esc"], action: "Pause" },
];

const TOUCHES = [
  { keys: ["Left stick"], action: "Walk" },
  { keys: ["Drag"], action: "Look around" },
  { keys: ["Hold Scan"], action: "Scan, and drag to aim" },
  { keys: ["Pulse"], action: "Light up a room" },
];

/** Both are always there, and the styles pick the one for this device. */
export function Legend() {
  return [KEYS, TOUCHES].map((controls) => (
    <dl key={controls[0].action + controls.length} className={styles.legend}>
      {controls.map(({ keys, action }) => (
        <div key={action}>
          <dt>
            {keys.map((key) => (
              <kbd key={key}>{key}</kbd>
            ))}
          </dt>
          <dd>{action}</dd>
        </div>
      ))}
    </dl>
  ));
}
