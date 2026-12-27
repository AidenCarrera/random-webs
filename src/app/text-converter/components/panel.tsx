import { useId } from "react";

import styles from "../styles.module.css";

type PanelProps = {
  title: string;
  /** Explains the panel when pointing at its question mark. */
  help?: string;
  /** Written into the bottom edge. */
  footer?: string;
  color: string;
  value: string;
  /** Leave out for text that can only be read. */
  onEdit?: (value: string) => void;
  placeholder?: string;
  /** Lights up the border. */
  isActive?: boolean;
  /** Buttons for the top edge. */
  actions?: React.ReactNode;
  /** Shown next to the text, or instead of it. */
  children?: React.ReactNode;
  isTextHidden?: boolean;
  className?: string;
};

/** A box with its title and buttons set into the border. */
export function Panel({
  title,
  help,
  footer,
  color,
  value,
  onEdit,
  placeholder,
  isActive = false,
  actions,
  children,
  isTextHidden = false,
  className = "",
}: PanelProps) {
  const id = useId();

  return (
    <section
      aria-label={title}
      className={`${styles.panel} ${className}`}
      style={{ "--color": color } as React.CSSProperties}
      data-active={isActive || undefined}
    >
      <div className={styles.title}>
        <label htmlFor={id}>{title}</label>
        {help && (
          <span className={styles.help}>
            <button
              type="button"
              aria-label={`About ${title}`}
              aria-describedby={`${id}-help`}
            >
              ?
            </button>
            <span role="tooltip" id={`${id}-help`}>
              {help}
            </span>
          </span>
        )}
      </div>
      <div className={styles.actions}>{actions}</div>
      {!isTextHidden && (
        <textarea
          id={id}
          value={value}
          onChange={(event) => onEdit?.(event.target.value)}
          readOnly={!onEdit}
          placeholder={placeholder}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
        />
      )}
      {children}
      {footer && <p className={styles.footer}>{footer}</p>}
    </section>
  );
}
