import styles from "../styles.module.css";

type OrbProps = {
  isFull: boolean;
  /** How long growing or shrinking takes. */
  seconds: number;
  children: React.ReactNode;
};

export function Orb({ isFull, seconds, children }: OrbProps) {
  return (
    <div
      className={styles.orb}
      data-full={isFull || undefined}
      style={{ "--seconds": `${seconds}s` } as React.CSSProperties}
    >
      <div className={styles.glow}>
        <div className={styles.halo} />
        <div className={styles.core} />
      </div>
      <div className={styles.words}>{children}</div>
    </div>
  );
}
