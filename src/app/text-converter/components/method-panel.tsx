import { CornerUpLeft } from "lucide-react";

import type { Settings } from "../lib/converters";
import type { Method } from "../lib/methods";
import styles from "../styles.module.css";
import { CipherWheel } from "./cipher-wheel";
import { ClipboardButton } from "./clipboard-button";
import { Panel } from "./panel";

type MethodPanelProps = Omit<
  React.ComponentProps<typeof Panel>,
  "title" | "color"
> & {
  method: Method;
  settings: Settings;
  onChangeSettings: (change: Partial<Settings>) => void;
  onReuse: () => void;
};

/** The panel of an encoding or a cipher, with the settings it has. */
export function MethodPanel({
  method: { id, title, help, color },
  settings,
  onChangeSettings,
  onReuse,
  actions,
  children,
  ...panelProps
}: MethodPanelProps) {
  const { value } = panelProps;

  return (
    <Panel
      title={title}
      help={help}
      color={color}
      className={id === "caesar" ? styles.withWheel : undefined}
      actions={
        <>
          {actions}
          {id === "vigenere" && (
            <label>
              Key
              <input
                value={settings.key}
                onChange={(event) =>
                  onChangeSettings({ key: event.target.value })
                }
                spellCheck={false}
                autoCorrect="off"
                autoComplete="off"
              />
            </label>
          )}
          {id === "atbash" && (
            <button
              type="button"
              aria-pressed={settings.isReversed}
              onClick={() =>
                onChangeSettings({ isReversed: !settings.isReversed })
              }
            >
              Reverse
            </button>
          )}
          <button
            type="button"
            aria-label="Reuse"
            title="Move this to the big box, to go again from there"
            disabled={!value}
            onClick={onReuse}
          >
            <CornerUpLeft aria-hidden="true" />
          </button>
          <ClipboardButton
            label="Copy"
            doneLabel="Copied"
            disabled={!value}
            onClick={() => navigator.clipboard.writeText(value)}
          />
        </>
      }
      {...panelProps}
    >
      {children}
      {id === "caesar" && (
        <CipherWheel
          shift={settings.shift}
          onChange={(shift) => onChangeSettings({ shift })}
        />
      )}
    </Panel>
  );
}
