import { Compass, Home } from "lucide-react";

import styles from "../styles.module.css";

const RINGS = [0, 1, 2];

type DockProps = {
  isDiving: boolean;
  onDive: () => void;
  isPlacesOpen: boolean;
  onPlacesToggle: () => void;
  onHome: () => void;
};

export function Dock({
  isDiving,
  onDive,
  isPlacesOpen,
  onPlacesToggle,
  onHome,
}: DockProps) {
  return (
    <div role="toolbar" aria-label="Travel" className={styles.dock}>
      <button
        type="button"
        aria-expanded={isPlacesOpen}
        onClick={onPlacesToggle}
      >
        <Compass aria-hidden="true" />
        Places
      </button>
      <button
        type="button"
        title="Space bar"
        data-diving={isDiving || undefined}
        onClick={onDive}
        className={styles.dive}
      >
        <svg aria-hidden="true" viewBox="-12 -12 24 24">
          {RINGS.map((ring) => (
            <circle
              key={ring}
              r={10}
              style={{ "--ring": ring } as React.CSSProperties}
            />
          ))}
        </svg>
        {isDiving ? "Stop" : "Dive"}
      </button>
      <button type="button" title="Home (0)" onClick={onHome}>
        <Home aria-hidden="true" />
        Home
      </button>
    </div>
  );
}
