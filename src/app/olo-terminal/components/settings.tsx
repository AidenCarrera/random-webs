import { Check, Settings as SettingsIcon } from "lucide-react";

import { type Theme, THEMES } from "../lib/themes";
import styles from "../styles.module.css";

const POPOVER_ID = "terminal-settings";

type SettingsProps = {
  theme: Theme;
  onChange: (theme: Theme) => void;
  onPreview: (theme: Theme | null) => void;
};

export function Settings({ theme, onChange, onPreview }: SettingsProps) {
  return (
    <>
      <button
        type="button"
        aria-label="Open settings"
        title="Settings"
        popoverTarget={POPOVER_ID}
        className="group relative grid size-7 cursor-pointer place-items-center rounded-md opacity-60 transition-[opacity,background-color] after:absolute after:-inset-2 hover:bg-white/5 hover:opacity-100"
      >
        <SettingsIcon
          aria-hidden="true"
          className="size-4 transition-transform duration-500 group-hover:rotate-90"
        />
      </button>

      <div
        id={POPOVER_ID}
        popover="auto"
        className={`${styles.settings} w-60 animate-in fade-in zoom-in-95 rounded-lg border border-(--border)/60 bg-(--panel) p-3 text-xs text-inherit shadow-xl`}
      >
        <div className="mb-2 font-bold tracking-wider uppercase opacity-80">
          Settings
        </div>
        <div
          className="mb-3 grid grid-cols-3 gap-2"
          onMouseLeave={() => onPreview(null)}
        >
          {THEMES.map((option) => (
            <button
              key={option.name}
              type="button"
              title={option.name}
              aria-label={option.name}
              aria-pressed={option.name === theme.name}
              popoverTarget={POPOVER_ID}
              popoverTargetAction="hide"
              onMouseEnter={() => onPreview(option)}
              onFocus={() => onPreview(option)}
              onBlur={() => onPreview(null)}
              onClick={() => {
                onChange(option);
                onPreview(null);
              }}
              className="grid h-10 cursor-pointer place-items-center rounded-md border opacity-75 transition-[opacity,translate] duration-200 ease-out hover:-translate-y-px hover:opacity-100"
              style={{
                backgroundColor: option.panel,
                borderColor: option.border,
                color: option.text,
              }}
            >
              {option.name === theme.name ? (
                <Check aria-hidden="true" className="size-4" />
              ) : (
                <span className="size-3 rounded-full border border-current" />
              )}
            </button>
          ))}
        </div>
        <ColorField
          label="Accent"
          value={theme.text}
          onChange={(color) =>
            onChange({ ...theme, name: "Custom", border: color, text: color })
          }
        />
        <ColorField
          label="Background"
          value={theme.bg}
          onChange={(color) =>
            onChange({ ...theme, name: "Custom", bg: color, panel: color })
          }
        />
      </div>
    </>
  );
}

type ColorFieldProps = {
  label: string;
  value: string;
  onChange: (color: string) => void;
};

function ColorField({ label, value, onChange }: ColorFieldProps) {
  return (
    <label className="mt-2 flex cursor-pointer items-center justify-between">
      <span className="opacity-75">{label}</span>
      <input
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${styles.swatch} h-7 w-10 cursor-pointer rounded-md border border-current/40`}
      />
    </label>
  );
}
