import { useState } from "react";

import { useDragValue } from "../hooks/use-drag-value.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import styles from "./transport.module.css";

const BPM = { min: 50, max: 220 };

/** Drag it, or click it and type. */
export function Tempo() {
  const { beat, edit } = useStudio();
  const [draft, setDraft] = useState<string | null>(null);

  const change = (bpm: number) => edit((old) => ({ ...old, bpm }), "bpm");
  const drag = useDragValue({
    value: beat.bpm,
    ...BPM,
    step: 1,
    initial: beat.bpm,
    pixels: 340,
    onChange: change,
  });

  const commit = () => {
    const typed = Math.round(Number(draft));
    if (draft && typed > 0) {
      change(Math.min(BPM.max, Math.max(BPM.min, typed)));
    }
    setDraft(null);
  };

  return (
    <label className={styles.tempo} title="Drag up or down, or type">
      <input
        aria-label="Tempo"
        inputMode="numeric"
        value={draft ?? beat.bpm}
        maxLength={3}
        onPointerDown={drag.onPointerDown}
        onPointerMove={drag.onPointerMove}
        onLostPointerCapture={drag.onLostPointerCapture}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setDraft(event.target.value.replace(/\D/g, ""))}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          else if (event.key.startsWith("Arrow") && draft === null) {
            if (/Up|Down/.test(event.key)) drag.onKeyDown(event);
          }
        }}
      />
      <span>BPM</span>
    </label>
  );
}
