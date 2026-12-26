import { ORDERS, SIZES } from "../lib/orders";
import styles from "../styles.module.css";

type SetupProps = {
  order: number;
  onOrderChange: (order: number) => void;
  size: number;
  onSizeChange: (size: number) => void;
};

export function Setup({
  order,
  onOrderChange,
  size,
  onSizeChange,
}: SetupProps) {
  return (
    <>
      <div role="group" aria-label="Starting order" className={styles.options}>
        {ORDERS.map(({ name, picture }, index) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={index === order}
            onClick={() => onOrderChange(index)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 16">
              <path
                d={picture
                  .map((height, bar) => `M${bar * 3 + 1.5} 16v-${height * 2}`)
                  .join("")}
              />
            </svg>
          </button>
        ))}
      </div>
      <div role="group" aria-label="Number of bars" className={styles.options}>
        {SIZES.map((option) => (
          <button
            key={option}
            type="button"
            aria-label={`${option} bars`}
            aria-pressed={option === size}
            onClick={() => onSizeChange(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </>
  );
}
