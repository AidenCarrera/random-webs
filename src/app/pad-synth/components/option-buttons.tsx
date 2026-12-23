import styles from "../styles.module.css";

type OptionButtonsProps<T extends string> = {
  label: string;
  options: readonly T[];
  value: T;
  onSelect: (option: T) => void;
  /** Defaults to the option's own name. */
  renderOption?: (option: T) => React.ReactNode;
};

/** A row or grid of buttons where one is always pressed in. */
export function OptionButtons<T extends string>({
  label,
  options,
  value,
  onSelect,
  renderOption = (option) => option,
}: OptionButtonsProps<T>) {
  return (
    <div role="group" aria-label={label} className={styles.options}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onSelect(option)}
          aria-pressed={option === value}
          className={styles.button}
        >
          {renderOption(option)}
        </button>
      ))}
    </div>
  );
}
