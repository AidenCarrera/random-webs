import {
  Camera,
  FolderOpen,
  Mountain,
  NotebookText,
  Pause,
  Play,
  FlipVertical2,
  Save,
  Trash2,
} from "lucide-react";

import { DISCOVERY_IDS } from "../lib/discoveries";
import styles from "../styles.module.css";

const SPEEDS = [0.5, 1, 2, 4];

export type Menu = "scenes" | "notebook" | null;

type TopBarProps = {
  isPaused: boolean;
  onPausedChange: (isPaused: boolean) => void;
  speed: number;
  onSpeedChange: (speed: number) => void;
  menu: Menu;
  onMenuChange: (menu: Menu) => void;
  foundCount: number;
  onFlip: () => void;
  onSave: () => void;
  onLoad: () => void;
  onClear: () => void;
  onDownload: () => void;
};

export function TopBar({
  isPaused,
  onPausedChange,
  speed,
  onSpeedChange,
  menu,
  onMenuChange,
  foundCount,
  onFlip,
  onSave,
  onLoad,
  onClear,
  onDownload,
}: TopBarProps) {
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
  const actions = [
    { label: "Turn upside down", Icon: FlipVertical2, onClick: onFlip },
    { label: "Save", Icon: Save, onClick: onSave },
    { label: "Go back to the save", Icon: FolderOpen, onClick: onLoad },
    { label: "Clear", Icon: Trash2, onClick: onClear },
    { label: "Download PNG", Icon: Camera, onClick: onDownload },
  ];

  return (
    <div role="toolbar" aria-label="World" className={styles.topBar}>
      <button
        type="button"
        title={isPaused ? "Play (Space)" : "Pause (Space)"}
        aria-label={isPaused ? "Play" : "Pause"}
        onClick={() => onPausedChange(!isPaused)}
      >
        {isPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
      </button>
      <button
        type="button"
        title="Change speed"
        aria-label={`Speed: ${speed} times`}
        onClick={() => onSpeedChange(nextSpeed)}
      >
        {speed === 0.5 ? "½" : speed}×
      </button>
      {actions.map(({ label, Icon, onClick }) => (
        <button
          key={label}
          type="button"
          title={label}
          aria-label={label}
          onClick={onClick}
        >
          <Icon aria-hidden="true" />
        </button>
      ))}
      <button
        type="button"
        title="Scenes"
        aria-label="Scenes"
        aria-expanded={menu === "scenes"}
        onClick={() => onMenuChange(menu === "scenes" ? null : "scenes")}
      >
        <Mountain aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Notebook"
        aria-label={`Notebook: ${foundCount} of ${DISCOVERY_IDS.length} found`}
        aria-expanded={menu === "notebook"}
        onClick={() => onMenuChange(menu === "notebook" ? null : "notebook")}
      >
        <NotebookText aria-hidden="true" />
        {foundCount}/{DISCOVERY_IDS.length}
      </button>
    </div>
  );
}
