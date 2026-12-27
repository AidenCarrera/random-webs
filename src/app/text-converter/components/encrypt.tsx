import { useState } from "react";

import { toBinary } from "../lib/bytes";
import {
  applyCase,
  CONVERTERS,
  DEFAULT_SETTINGS,
  type ConverterId,
  type Settings,
} from "../lib/converters";
import { METHODS } from "../lib/methods";
import styles from "../styles.module.css";
import { BitSwitches } from "./bit-switches";
import { InputPanel } from "./input-panel";
import { MethodPanel } from "./method-panel";

const count = (amount: number, unit: string) =>
  `${amount} ${unit}${amount === 1 ? "" : "s"}`;

/** Shows the text in every format at once. */
export function Encrypt() {
  // The box that was typed in last. The others all follow from it.
  const [source, setSource] = useState<{ id: ConverterId; value: string }>({
    id: "text",
    value: "Nothing to see here.",
  });
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isTypingBinary, setIsTypingBinary] = useState(false);

  const bytes = CONVERTERS[source.id].decode(source.value, settings);
  const getValue = (id: ConverterId) =>
    id === source.id ? source.value : CONVERTERS[id].encode(bytes, settings);
  const text = getValue("text");
  const update = (change: Partial<Settings>) =>
    setSettings({ ...settings, ...change });

  return (
    <>
      <div className={styles.side}>
        <InputPanel
          title="Text"
          help="Type here, or in any other box, and the rest follow. It's for learning and fun, not for real secrets."
          footer={`${count([...text].length, "character")}, ${count(bytes.length, "byte")}`}
          placeholder="Type something"
          color="#00ff9d"
          value={text}
          onEdit={(value) => setSource({ id: "text", value })}
          isActive={source.id === "text"}
        />
      </div>

      <div className={styles.panels}>
        {METHODS.map((method) => {
          const { id } = method;
          const value = getValue(id);
          const isSource = id === source.id;
          const isFlippingBits = id === "binary" && !isTypingBinary;
          const edit = (next: string) => setSource({ id, value: next });

          return (
            <MethodPanel
              key={id}
              method={method}
              value={value}
              onEdit={edit}
              isActive={isSource}
              isTextHidden={isFlippingBits}
              settings={settings}
              onChangeSettings={update}
              onReuse={() => setSource({ id: "text", value })}
              actions={
                <>
                  {id === "binary" && (
                    <button
                      type="button"
                      onClick={() => setIsTypingBinary(!isTypingBinary)}
                    >
                      {isTypingBinary ? "Flip bits" : "Type"}
                    </button>
                  )}
                  {id === "hex" && (
                    <button
                      type="button"
                      aria-label="Uppercase"
                      aria-pressed={settings.isUpperCase}
                      onClick={() => {
                        const isUpperCase = !settings.isUpperCase;
                        update({ isUpperCase });
                        // Hex that was typed is shown as it is, so change that too.
                        if (isSource) edit(applyCase(value, isUpperCase));
                      }}
                    >
                      {applyCase("abc", settings.isUpperCase)}
                    </button>
                  )}
                </>
              }
            >
              {isFlippingBits && (
                <BitSwitches
                  bytes={bytes}
                  onChange={(next) => edit(toBinary(next))}
                />
              )}
            </MethodPanel>
          );
        })}
      </div>
    </>
  );
}
