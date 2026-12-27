import { useDeferredValue, useMemo, useState } from "react";

import type { Settings } from "../lib/converters";
import { crack, read, type Step } from "../lib/crack";
import { METHODS } from "../lib/methods";
import styles from "../styles.module.css";
import { ClipboardButton } from "./clipboard-button";
import { InputPanel } from "./input-panel";
import { MethodPanel } from "./method-panel";
import { Panel } from "./panel";

const describeStep = ({ id, settings }: Step) => {
  const title = METHODS.find((method) => method.id === id)!.title;
  if (id === "caesar") return `${title} +${settings.shift}`;
  if (id === "vigenere") return `${title} with key ${settings.key}`;
  if (id === "atbash" && settings.isReversed) return `${title} reversed`;
  return title;
};

/** Tries every way to read a secret and picks the most likely one. */
export function Decrypt() {
  const [secret, setSecret] = useState(
    "Aol aylhzbyl pz ibyplk bukly aol vsk vhr ayll.",
  );
  // What was set by hand, instead of what was cracked.
  const [changes, setChanges] = useState<Partial<Settings>>({});

  // Typing stays smooth when a long secret takes a moment.
  const deferredSecret = useDeferredValue(secret);
  const guess = useMemo(() => crack(deferredSecret), [deferredSecret]);
  const settings = { ...guess.settings, ...changes };
  const { steps, isLikely } = guess;
  const isPlain = steps.length === 0 && isLikely;
  const answer = isPlain || steps.length > 0 ? guess.text : "";

  const edit = (value: string) => {
    setSecret(value);
    setChanges({});
  };

  return (
    <>
      <div className={styles.side}>
        <InputPanel
          title="Secret"
          help="Paste a message from the other tab or anywhere else. All of it stays on your device."
          placeholder="Paste a secret message"
          color="#ff5cf4"
          value={secret}
          onEdit={edit}
        />
        <Panel
          title={isLikely || steps.length === 0 ? "Best guess" : "Wild guess"}
          help="Tries every format, shift and thousands of keys, then keeps what reads most like English. Longer messages are easier to crack."
          footer={
            isPlain
              ? "Not encrypted"
              : steps.map(describeStep).join(", then ") || undefined
          }
          placeholder={
            secret.trim()
              ? "No luck. Try turning the wheel, or a key of your own."
              : "The answer shows up here"
          }
          color="#00ff9d"
          value={answer}
          isActive={isLikely}
          className={styles.large}
          actions={
            <ClipboardButton
              label="Copy"
              doneLabel="Copied"
              disabled={!answer}
              onClick={() => navigator.clipboard.writeText(answer)}
            />
          }
        />
      </div>

      <div className={styles.panels}>
        {METHODS.map((method) => {
          const value = read(method.id, deferredSecret, settings) ?? "";
          return (
            <MethodPanel
              key={method.id}
              method={method}
              value={value}
              placeholder={deferredSecret.trim() && `Not ${method.title}`}
              isActive={isLikely && method.id === steps[0]?.id}
              settings={settings}
              onChangeSettings={(change) =>
                setChanges({ ...changes, ...change })
              }
              onReuse={() => edit(value)}
            />
          );
        })}
      </div>
    </>
  );
}
