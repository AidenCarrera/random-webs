import styles from "../styles.module.css";

type OptionsProps<T extends string> = {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
};

export function Options<T extends string>({
  label,
  options,
  value,
  onChange,
}: OptionsProps<T>) {
  return (
    <div className={styles.row}>
      <span aria-hidden="true">{label}</span>
      <div role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === value}
            onClick={() => onChange(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
