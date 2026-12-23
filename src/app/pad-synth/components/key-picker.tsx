import { ChevronDown } from "lucide-react";

import { getKeyName, KEYS, type ScaleName } from "../lib/scales";
import styles from "../styles.module.css";

type KeyPickerProps = {
  /** Decides whether keys are written with sharps or flats. */
  scale: ScaleName;
  value: number;
  onChange: (key: number) => void;
};

export function KeyPicker({ scale, value, onChange }: KeyPickerProps) {
  return (
    <label className={`${styles.chip} ${styles.keyPicker}`} title="Key">
      {getKeyName(scale, value)}
      <ChevronDown className="size-3" aria-hidden="true" />
      <select
        aria-label="Key"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {KEYS.map((key) => (
          <option key={key} value={key}>
            {getKeyName(scale, key)}
          </option>
        ))}
      </select>
    </label>
  );
}
