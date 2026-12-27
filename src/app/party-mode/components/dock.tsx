import { InfinityIcon, Volume2, VolumeX } from "lucide-react";

import { THEMES, type ThemeName } from "../lib/themes";
import styles from "../styles.module.css";

const THEME_NAMES = Object.keys(THEMES) as ThemeName[];

type DockProps = {
  theme: ThemeName;
  onThemeChange: (theme: ThemeName) => void;
  isMuted: boolean;
  onMutedChange: (isMuted: boolean) => void;
  isNonstop: boolean;
  onNonstopChange: (isNonstop: boolean) => void;
};

export function Dock({
  theme,
  onThemeChange,
  isMuted,
  onMutedChange,
  isNonstop,
  onNonstopChange,
}: DockProps) {
  return (
    <div className={styles.dock}>
      <div role="group" aria-label="Party theme">
        {THEME_NAMES.map((name) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={theme === name}
            onClick={() => onThemeChange(name)}
          >
            {THEMES[name].icon}
          </button>
        ))}
      </div>
      <div>
        <button
          type="button"
          title="Keep the party going"
          aria-label="Keep the party going"
          aria-pressed={isNonstop}
          onClick={() => onNonstopChange(!isNonstop)}
        >
          <InfinityIcon aria-hidden="true" />
        </button>
        <button
          type="button"
          title={isMuted ? "Unmute" : "Mute"}
          aria-label={isMuted ? "Unmute" : "Mute"}
          onClick={() => onMutedChange(!isMuted)}
        >
          {isMuted ? (
            <VolumeX aria-hidden="true" />
          ) : (
            <Volume2 aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
