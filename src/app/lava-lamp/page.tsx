"use client";

import { X } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useState,
  useSyncExternalStore,
} from "react";

import { isTypingTarget } from "@/lib/keyboard";

import { Dock } from "./components/dock";
import { LampCanvas } from "./components/lamp-canvas";
import { useFullscreen } from "./hooks/use-fullscreen";
import { DEFAULT_SETTINGS, settingsStore } from "./lib/settings";
import { SHAPES } from "./lib/shapes";
import styles from "./styles.module.css";

/** Releases focus after a click, so the space bar works the lamp again. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest<HTMLElement>("button, [type='range']")?.blur();
  }
}

export default function LavaLamp() {
  const settings = useSyncExternalStore(
    settingsStore.subscribe,
    settingsStore.get,
    () => DEFAULT_SETTINGS,
  );
  const [isOn, setIsOn] = useState(true);
  const [hasFailed, setHasFailed] = useState(false);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== " " || event.repeat || isTypingTarget(event.target)) {
      return;
    }
    if (event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    setIsOn(!isOn);
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (hasFailed) {
    return (
      <main className={styles.root}>
        <p role="alert" className={styles.error}>
          This browser can&apos;t light the lamp.
        </p>
      </main>
    );
  }

  const { shape, wax, liquid, heat, isHintOpen } = settings;
  return (
    <main
      className={styles.root}
      style={{ "--wax": wax, "--liquid": liquid } as React.CSSProperties}
      onClick={blurAfterClick}
    >
      <h1 className="sr-only">Lava Lamp</h1>
      <LampCanvas
        shape={SHAPES.find(({ name }) => name === shape)!}
        colors={{ wax, liquid }}
        heat={heat / 100}
        isOn={isOn}
        onSwitch={() => setIsOn(!isOn)}
        onError={() => setHasFailed(true)}
      />
      {isHintOpen && (
        <div className={styles.hint}>
          <p>
            Pull the wax around. Tip the lamp by its cap. Tap the base to switch
            it off.
          </p>
          <button
            type="button"
            aria-label="Close hint"
            onClick={() => settingsStore.update({ isHintOpen: false })}
          >
            <X aria-hidden="true" />
          </button>
        </div>
      )}
      <Dock
        settings={settings}
        onChange={settingsStore.update}
        isOn={isOn}
        onSwitch={() => setIsOn(!isOn)}
        isFullscreen={isFullscreen}
        onFullscreenToggle={toggleFullscreen}
      />
    </main>
  );
}
