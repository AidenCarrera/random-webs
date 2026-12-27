import styles from "../styles.module.css";

type IconButtonProps = React.ComponentProps<"button"> & { label: string };

export function IconButton({ label, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={styles.iconButton}
      {...props}
    />
  );
}
