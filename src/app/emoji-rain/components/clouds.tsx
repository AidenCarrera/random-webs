import styles from "../styles.module.css";

const CLOUDS = [
  { top: "4%", width: 320, drift: 110, delay: -20, opacity: 0.9 },
  { top: "14%", width: 220, drift: 85, delay: -60, opacity: 0.7 },
  { top: "1%", width: 420, drift: 140, delay: -95, opacity: 0.75 },
  { top: "22%", width: 180, drift: 70, delay: -8, opacity: 0.55 },
];

export function Clouds() {
  return (
    <div aria-hidden="true" className={styles.clouds}>
      {CLOUDS.map(({ top, width, drift, delay, opacity }) => (
        <svg
          key={top}
          viewBox="0 0 200 80"
          style={{
            top,
            width,
            opacity,
            animationDuration: `${drift}s`,
            animationDelay: `${delay}s`,
          }}
        >
          <path d="M36 70 C14 70 6 54 16 42 C12 26 32 16 46 24 C52 8 80 4 94 18 C104 4 134 6 140 26 C160 18 184 30 180 48 C196 54 192 72 172 70 Z" />
        </svg>
      ))}
    </div>
  );
}
