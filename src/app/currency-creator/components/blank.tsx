import styles from "../styles.module.css";

type BlankProps = Omit<
  React.ComponentProps<"input">,
  "onChange" | "value" | "size"
> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

/** A gap to fill in, as wide as what's written in it. */
export function Blank({ label, value, onChange, ...props }: BlankProps) {
  return (
    // The hidden copy of the text sets the width.
    <span className={styles.blank} data-text={value || props.placeholder}>
      <input
        {...props}
        size={1}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
    </span>
  );
}
