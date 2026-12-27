import styles from "../styles.module.css";

const PENNANT_COUNT = 22;
const SAG = 28;

export function Bunting({ colors }: { colors: string[] }) {
  return (
    <div aria-hidden="true" className={styles.bunting}>
      <svg viewBox="0 0 100 10" preserveAspectRatio="none">
        <path d="M0 0 Q50 12 100 0" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: PENNANT_COUNT }, (_, index) => {
        const along = index / (PENNANT_COUNT - 1);
        return (
          <span
            key={index}
            style={{
              background: colors[index % colors.length],
              marginTop: Math.round(Math.sin(along * Math.PI) * SAG),
              animationDelay: `${(index % 7) * -0.35}s`,
            }}
          />
        );
      })}
    </div>
  );
}
