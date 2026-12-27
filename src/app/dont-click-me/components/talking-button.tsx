import styles from "../styles.module.css";

/** The one that shouldn't be clicked. It trembles more as it gets angry. */
export function TalkingButton({
  className = "",
  children,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={`${styles.button} ${className}`}
      {...props}
    >
      <span>{children}</span>
    </button>
  );
}
