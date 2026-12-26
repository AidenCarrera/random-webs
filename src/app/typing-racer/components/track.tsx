import type { Race } from "../hooks/use-race";
import { getRivalProgress } from "../lib/race";
import styles from "../styles.module.css";
import { Car } from "./car";

/** The colors of the cars on the road, a bit brighter. */
export const RIVALS = [
  { name: "VAPOR", color: "#f3ead6" },
  { name: "GLITCH", color: "#a6f03c" },
];

export function Track({ race }: { race: Race }) {
  const { text, rivals, seconds, position } = race;
  const progress = position / text.length;
  const runners = [
    { name: "YOU", color: "#ff4a2b", progress },
    ...RIVALS.map((rival, index) => ({
      ...rival,
      progress: getRivalProgress(rivals[index], text.length, seconds),
    })),
  ];
  const place = runners.filter((runner) => runner.progress > progress).length;

  return (
    <section
      aria-label={
        progress < 1
          ? `Track. You are number ${place + 1} of ${runners.length}.`
          : "Track"
      }
      className={styles.track}
    >
      {runners.map(({ name, color, progress }) => (
        <div key={name} style={{ color }} className={styles.lane}>
          <span>{name}</span>
          <div style={{ "--progress": progress } as React.CSSProperties}>
            <div>
              <Car />
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
