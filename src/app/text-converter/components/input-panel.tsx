import styles from "../styles.module.css";
import { ClipboardButton } from "./clipboard-button";
import { Panel } from "./panel";

type InputPanelProps = Omit<
  React.ComponentProps<typeof Panel>,
  "actions" | "onEdit"
> & {
  onEdit: (value: string) => void;
};

/** The big box to start from. */
export function InputPanel({ onEdit, ...panelProps }: InputPanelProps) {
  return (
    <Panel
      {...panelProps}
      onEdit={onEdit}
      className={styles.large}
      actions={
        <>
          <ClipboardButton
            label="Paste"
            doneLabel="Pasted"
            onClick={async () => onEdit(await navigator.clipboard.readText())}
          />
          <button type="button" onClick={() => onEdit("")}>
            Clear
          </button>
        </>
      }
    />
  );
}
