"use client";

import { SlidersHorizontal, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { ExportPreviewModal } from "@/components/ExportPreviewModal";
import { isTypingTarget } from "@/lib/keyboard";

import { Dock } from "./components/dock";
import { FluidCanvas } from "./components/fluid-canvas";
import { SettingsPanel } from "./components/settings-panel";
import { useMusic } from "./hooks/use-music";
import { useSettings } from "./hooks/use-settings";
import { BRUSHES } from "./lib/brushes";
import type { Fluid } from "./lib/fluid";
import { PALETTES } from "./lib/palettes";
import styles from "./styles.module.css";

const SIZE_PER_PIXEL = 0.05;

/** Releases focus after a click, so the shortcuts keep working. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest<HTMLElement>("button, input")?.blur();
  }
}

export default function FluidSimulation() {
  const fluidRef = useRef<Fluid>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const [settings, updateSettings] = useSettings();
  const [brush, setBrush] = useState(BRUSHES[0]);
  const [isFrozen, setIsFrozen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [snapshot, setSnapshot] = useState<string | null>(null);

  const { isMusicOn, isHintOpen } = settings;
  const audioRef = useMusic(isMusicOn && !hasFailed);

  const reset = () => {
    fluidRef.current?.reset();
    setIsFrozen(false);
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (snapshot) return;
    if (event.key === "Escape" && isSettingsOpen) {
      setIsSettingsOpen(false);
      settingsButtonRef.current?.focus();
    }
    if (isTypingTarget(event.target)) return;

    const key = event.key.toLowerCase();
    if (key === " " && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      setIsFrozen(!isFrozen);
    } else if (key === "r") reset();
    else if (key === "m") updateSettings({ isMusicOn: !isMusicOn });
    else if (BRUSHES[Number(key) - 1]) setBrush(BRUSHES[Number(key) - 1]);
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <main
        className={styles.root}
        style={
          {
            "--gradient": `linear-gradient(90deg, ${PALETTES[settings.palette].join(", ")})`,
            "--accent": PALETTES[settings.palette][3],
          } as React.CSSProperties
        }
        onClick={blurAfterClick}
      >
        <h1 className="sr-only">Fluid Simulation</h1>
        <audio
          ref={audioRef}
          src="/fluid-simulation/ethereal.mp3"
          loop
          preload="none"
        />

        <FluidCanvas
          fluidRef={fluidRef}
          settings={settings}
          brush={brush}
          isFrozen={isFrozen}
          onScroll={(distance) => {
            const size = settings.size - distance * SIZE_PER_PIXEL;
            updateSettings({ size: Math.min(100, Math.max(1, size)) });
          }}
          onError={() => setHasFailed(true)}
        />

        {hasFailed ? (
          <p role="alert" className={styles.error}>
            This browser can&apos;t run the fluid.
          </p>
        ) : (
          <>
            <div className={styles.corner}>
              <button
                type="button"
                title={isMusicOn ? "Mute (M)" : "Play music (M)"}
                aria-label={isMusicOn ? "Mute music" : "Play music"}
                onClick={() => updateSettings({ isMusicOn: !isMusicOn })}
              >
                {isMusicOn ? (
                  <Volume2 aria-hidden="true" />
                ) : (
                  <VolumeX aria-hidden="true" />
                )}
              </button>
              <button
                ref={settingsButtonRef}
                type="button"
                aria-expanded={isSettingsOpen}
                aria-controls="fluid-settings"
                onClick={() => setIsSettingsOpen(!isSettingsOpen)}
              >
                {isSettingsOpen ? (
                  <X aria-hidden="true" />
                ) : (
                  <SlidersHorizontal aria-hidden="true" />
                )}
                Settings
              </button>
            </div>

            {isSettingsOpen && (
              <SettingsPanel
                settings={settings}
                onChange={updateSettings}
                onDownload={() =>
                  setSnapshot(fluidRef.current!.capture(settings))
                }
              />
            )}

            <div className={styles.bottom}>
              {isHintOpen && (
                <div className={styles.hint}>
                  <p className="pointer-coarse:hidden">
                    Drag to paint. Scroll to size the brush. Freeze, paint, then
                    let it all go.
                  </p>
                  <p className="hidden pointer-coarse:block">
                    Paint with every finger. Freeze, paint, then let it all go.
                  </p>
                  <button
                    type="button"
                    onClick={() => updateSettings({ isHintOpen: false })}
                    aria-label="Close hint"
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>
              )}
              <Dock
                brush={brush}
                onBrushChange={setBrush}
                symmetry={settings.symmetry}
                onSymmetryChange={(symmetry) => updateSettings({ symmetry })}
                isFrozen={isFrozen}
                onFrozenChange={setIsFrozen}
                onReset={reset}
              />
            </div>
          </>
        )}
      </main>

      {/* Outside, or the home link would show through it. */}
      {snapshot && (
        <ExportPreviewModal
          title="Fluid Snapshot"
          description="Download this moment as an image or share it directly."
          fileName={`fluid-${settings.palette.toLowerCase()}.png`}
          imageSrc={snapshot}
          onClose={() => setSnapshot(null)}
        />
      )}
    </>
  );
}
