import styles from "../styles.module.css";

/** A small wedge that drives to the right, like the big one on the road. */
export function Car() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 27"
      fill="currentColor"
      className={styles.car}
    >
      <path d="M0 3H17V6H12V9H8V6H0Z" />
      <path d="M3 9 28 8 43 0H56L74 9 100 16V22H93A9 9 0 0 0 75 22H31A9 9 0 0 0 13 22H3Z" />
      <circle cx="22" cy="21" r="6" />
      <circle cx="84" cy="21" r="6" />
    </svg>
  );
}
